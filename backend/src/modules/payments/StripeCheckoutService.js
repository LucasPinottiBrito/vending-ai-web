const { createHash, randomUUID, timingSafeEqual } = require("node:crypto");
const mysql = require("../../shared/config/mysql");
const ApiError = require("../../shared/utils/ApiError");
const InventoryDAO = require("../machines/InventoryDAO");
const SaleDAO = require("../orders/SaleDAO");
const SaleItemDAO = require("../orders/SaleItemDAO");
const SaleService = require("../orders/SaleService");
const DispenseCommandDAO = require("../orders/DispenseCommandDAO");
const DispenseCommandService = require("../orders/DispenseCommandService");
const StripeCheckoutDAO = require("./StripeCheckoutDAO");
const { PIX_SECONDS, stripeErrorDetails } = require("./StripeGateway");

const MINUTE = 60_000;
const START_WINDOW = 5 * MINUTE;
const POLL = 5_000;
const RECONCILE_EXPIRED = 60_000;
const REFUND_RETRY_WINDOW = 23 * 60 * MINUTE;
const WEBHOOK_EVENTS = new Set([
  "checkout.session.completed",
  "checkout.session.expired",
  "checkout.session.async_payment_succeeded",
  "checkout.session.async_payment_failed",
]);

const hash = (token) => createHash("sha256").update(token).digest("hex");
const next = (delay = POLL) => new Date(Date.now() + delay);

async function transaction(db, operation) {
  await db.beginTransaction();
  try {
    const result = await operation();
    await db.commit();
    return result;
  } catch (error) {
    await db.rollback();
    throw error;
  }
}

class StripeCheckoutService {
  constructor(settings, gateway, dispense = new DispenseCommandService()) {
    this.settings = settings;
    this.gateway = gateway;
    this.dispense = dispense;
    this.orders = new StripeCheckoutDAO();
    this.inventory = new InventoryDAO();
    this.sales = new SaleDAO();
    this.items = new SaleItemDAO();
    this.commands = new DispenseCommandDAO();
    this.checkoutRules = new SaleService();
  }

  async withOrderLock(id, wait, operation) {
    const db = await mysql.getPool().getConnection();
    const lock = `vending-stripe:${id}`;
    let acquired = false;
    try {
      const [[row]] = await db.query("SELECT GET_LOCK(?, ?) AS acquired", [lock, wait]);
      acquired = row.acquired === 1;
      return acquired ? await operation(db) : undefined;
    } finally {
      try {
        if (acquired) await db.query("SELECT RELEASE_LOCK(?)", [lock]);
      } finally {
        db.release();
      }
    }
  }

  async reserve(target, tokenHash) {
    const db = await mysql.getPool().getConnection();
    try {
      return await transaction(db, async () => {
        const existing = await this.orders.find(tokenHash, db, true);
        if (existing) return existing;
        const inventory = await this.inventory.findForCheckout(target, db, { forUpdate: true });
        if (!inventory) throw new ApiError(404, "Produto não encontrado nesse slot.", "INVENTORY_NOT_FOUND");
        this.checkoutRules.validateCheckoutTarget(inventory);
        const total = Number(inventory.price_cents);
        if (total < 50) throw new ApiError(422, "O preço mínimo para Pix é R$ 0,50.", "STRIPE_MINIMUM");
        if (!await this.inventory.reserve(inventory.id, 1, db)) {
          throw new ApiError(409, "Produto sem estoque.", "OUT_OF_STOCK");
        }
        const sale = await this.sales.create({
          user_id: null, machine_id: target.machine_id, status: "CREATED",
          payment_method: "STRIPE", total_cents: total,
        }, db);
        const order = {
          id: randomUUID(), token_hash: tokenHash, sale_id: sale.id, inventory_id: inventory.id,
          slot_id: target.slot_id, product_id: target.product_id, product_name: inventory.product_name,
          return_origin: this.settings.returnOrigin, payment_configuration: this.settings.paymentConfiguration,
          checkout_deadline: next(START_WINDOW), dispatch_status: "AWAITING_PAYMENT",
        };
        await this.items.create({
          sale_id: sale.id, product_id: target.product_id, slot_id: target.slot_id,
          quantity: 1, unit_price_cents: total, total_cents: total,
        }, db);
        await this.orders.create(order, db);
        return order;
      });
    } catch (error) {
      // A simultaneous retry can commit the same token while this request is reserving.
      if (["ER_DUP_ENTRY", "ER_LOCK_DEADLOCK", "OUT_OF_STOCK"].includes(error.code)) {
        const existing = await this.orders.find(tokenHash, db, true);
        if (existing) return existing;
      }
      throw error;
    } finally {
      db.release();
    }
  }

  async start(target, token) {
    if (!this.settings.enabled) {
      throw new ApiError(503, "Novas compras com Stripe estão desativadas.", "STRIPE_DISABLED");
    }
    if (target.machine_id !== this.settings.machineId) {
      throw new ApiError(409, "Stripe indisponível para esta máquina.", "STRIPE_MACHINE");
    }
    const tokenHash = hash(token);
    const order = await this.reserve(target, tokenHash);
    if (Number(order.slot_id) !== target.slot_id || Number(order.product_id) !== target.product_id) {
      throw new ApiError(409, "A tentativa já está vinculada a outro produto.", "STRIPE_ATTEMPT_CONFLICT");
    }

    const reply = await this.withOrderLock(order.id, 8, async (db) => {
      const current = await this.orders.find(order.id, db);
      if (current.status === "CREATING") await this.reconcile(current, db);
      return this.orders.find(order.id, db);
    });
    if (!reply) throw new ApiError(503, "Checkout sendo criado. Tente novamente.", "STRIPE_BUSY");
    return this.view(reply);
  }

  async get(id, token) {
    const order = await this.orders.find(id);
    if (!order || !timingSafeEqual(Buffer.from(order.token_hash), Buffer.from(hash(token)))) {
      throw new ApiError(404, "Pedido não encontrado neste navegador.", "STRIPE_ORDER_NOT_FOUND");
    }
    return this.view(order);
  }

  async listForAdmin() {
    return (await this.orders.recent()).map((order) => ({
      id: order.id,
      sale_id: Number(order.sale_id),
      product_name: order.product_name,
      amount_cents: Number(order.total_cents),
      payment_status: order.status,
      delivery_status: this.view(order).delivery_status,
    }));
  }

  view(order) {
    let delivery = "WAITING";
    if (order.sale_status === "DISPENSED") delivery = "DELIVERED";
    else if (["FAILED", "REFUNDED"].includes(order.sale_status)) delivery = "FAILED";
    else if (order.dispatch_status === "REVIEW") delivery = "REVIEW";
    else if (order.command_id) delivery = "DISPENSING";
    const checkoutOpen = order.dispatch_status === "AWAITING_PAYMENT" &&
      order.status === "OPEN" && Date.now() < +order.checkout_deadline;
    return {
      id: order.id, product_name: order.product_name, amount_cents: Number(order.total_cents),
      payment_status: order.status, delivery_status: delivery,
      checkout_url: checkoutOpen ? order.session_url : null,
      expires_at: order.pix_deadline || order.checkout_deadline,
    };
  }

  async acceptEvent(event) {
    if (event.livemode !== false || !WEBHOOK_EVENTS.has(event.type)) return;
    const session = event.data.object;
    const id = session.metadata?.vending_checkout;
    const order = id && await this.orders.find(id);
    if (!order || session.client_reference_id !== order.id ||
        (order.session_id && session.id !== order.session_id)) return;
    const db = await mysql.getPool().getConnection();
    try {
      await transaction(db, async () => {
        if (await this.orders.recordEvent({
          id: event.id, checkoutId: order.id, sessionId: session.id, type: event.type,
        }, db)) {
          await this.orders.update(order.id, { next_check_at: new Date() }, db);
        }
      });
    } finally {
      db.release();
    }
  }

  async tick() {
    for (const { id } of await this.orders.due()) {
      try {
        await this.withOrderLock(id, 0, async (db) => {
          const order = await this.orders.find(id, db);
          if (!order.next_check_at || +order.next_check_at > Date.now()) return;
          await this.orders.update(id, { next_check_at: next() }, db);
          await this.reconcile(order, db);
        });
      } catch (error) {
        console.error("[stripe-checkout] reconciliation failed", id, stripeErrorDetails(error));
      }
    }
  }

  async endReservation(order, db, status, reason, followUp = null) {
    await transaction(db, async () => {
      if (order.command_id && ["READY", "MQTT_READY"].includes(order.dispatch_status)) {
        await this.commands.update(order.command_id, {
          status: "EXPIRED", completed_at: new Date(), last_error: reason,
        }, db);
      }
      if (order.reservation_active) await this.inventory.releaseReserved(order.inventory_id, 1, db);
      await this.sales.update(order.sale_id, { status: "FAILED", failure_reason: reason }, db);
      await this.orders.update(order.id, {
        status, reservation_active: false, session_url: null, next_check_at: followUp,
      }, db);
    });
  }

  async reconcile(order, db) {
    if (order.status === "PAID") return this.reconcileDelivery(order, db);
    if (order.status === "REFUND_PENDING") return this.reconcileRefund(order, db);
    if (["REFUNDED", "REVIEW"].includes(order.status)) {
      return this.orders.update(order.id, { next_check_at: null }, db);
    }

    // Orders created for simulated delivery must never start a physical dispense.
    const deadline = order.dispatch_status === "AWAITING_PAYMENT" ? +order.checkout_deadline : 0;
    const sessionId = order.session_id || await this.orders.eventSession(order.id, db);
    if (!sessionId) {
      if (Date.now() >= deadline) return this.endReservation(order, db, "EXPIRED", "Checkout expirado");
      const session = await this.gateway.createSession(order);
      if (!this.matches(order, session) || !session.url) {
        return this.endReservation(order, db, "REVIEW", "Sessão Stripe divergente");
      }
      return this.orders.update(order.id, { session_id: session.id, session_url: session.url, status: "OPEN" }, db);
    }

    let session;
    try {
      session = await this.gateway.session(sessionId);
      if (session.status === "open" && Date.now() >= deadline) {
        await this.gateway.expireSession(sessionId);
        session = await this.gateway.session(sessionId);
      }
    } catch (error) {
      if (order.reservation_active && Date.now() >= +(order.pix_deadline || new Date(deadline + PIX_SECONDS * 1000))) {
        return this.endReservation(order, db, "EXPIRED", "Prazo de pagamento encerrado", next(RECONCILE_EXPIRED));
      }
      throw error;
    }
    if (!this.matches(order, session)) {
      return this.endReservation(order, db, "REVIEW", "Sessão Stripe divergente");
    }
    const intent = session.payment_intent;
    if (session.payment_status === "paid" && intent?.status === "succeeded" &&
        intent.amount_received === Number(order.total_cents) && intent.currency === "brl") {
      await this.orders.update(order.id, { session_id: session.id, payment_intent_id: intent.id, session_url: null }, db);
      return this.authorizeDelivery(order, db);
    }
    if (session.payment_status === "paid") {
      return this.endReservation(order, db, "REVIEW", "Pagamento Stripe divergente");
    }
    if (session.status === "expired" || (session.status === "complete" &&
        ["canceled", "requires_payment_method"].includes(intent?.status))) {
      return this.endReservation(order, db, "EXPIRED", "Pagamento não concluído");
    }
    if (session.status === "complete") {
      const expires = intent?.next_action?.pix_display_qr_code?.expires_at;
      const pixDeadline = new Date(Math.min(
        expires ? expires * 1000 : Infinity,
        deadline + PIX_SECONDS * 1000,
      ));
      if (Date.now() >= +pixDeadline || !order.reservation_active) {
        return this.endReservation(order, db, "EXPIRED", "Prazo de pagamento encerrado", next(RECONCILE_EXPIRED));
      }
      return this.orders.update(order.id, { status: "PIX_PENDING", pix_deadline: pixDeadline, session_url: null }, db);
    }
  }

  matches(order, session) {
    return session.livemode === false && session.mode === "payment" &&
      (!order.session_id || order.session_id === session.id) &&
      session.client_reference_id === order.id && session.metadata?.vending_checkout === order.id &&
      session.currency === "brl" && session.amount_total === Number(order.total_cents);
  }

  async authorizeDelivery(order, db) {
    await transaction(db, async () => {
      const sale = await this.sales.findByIdForUpdate(order.sale_id, db);
      const inventory = await this.inventory.findForCheckout(order, db, { forUpdate: true });
      let available = order.dispatch_status === "AWAITING_PAYMENT" && order.reservation_active && inventory &&
        Number(inventory.id) === Number(order.inventory_id) && Number(inventory.quantity_reserved) > 0;
      if (available) {
        try {
          this.checkoutRules.validateCheckoutTarget(inventory);
        } catch (error) {
          if (!(error instanceof ApiError)) throw error;
          available = false;
        }
      }
      if (!available) {
        if (order.reservation_active) await this.inventory.releaseReserved(order.inventory_id, 1, db);
        await this.sales.update(sale.id, { status: "FAILED", failure_reason: "Sem reserva ou máquina indisponível" }, db);
        return this.orders.update(order.id, {
          status: "REFUND_PENDING", reservation_active: false, next_check_at: new Date(),
        }, db);
      }
      const command = await this.commands.create({
        command_uuid: order.id, sale_id: sale.id, machine_id: sale.machine_id,
        product_id: order.product_id, slot_id: order.slot_id, motor_id: inventory.motor_id,
        sensor_column_id: inventory.sensor_column_id, status: "PENDING",
        mqtt_topic: `vending/${sale.machine_id}/actions`,
        payload_json: this.checkoutRules.buildDispensePayload({ commandUuid: order.id, sale, inventory }),
      }, db);
      await this.sales.update(sale.id, { status: "AUTHORIZED" }, db);
      await this.orders.update(order.id, {
        status: "PAID", command_id: command.id, dispatch_status: "MQTT_READY", next_check_at: new Date(),
      }, db);
    });
  }

  async reconcileDelivery(order, db) {
    if (order.sale_status === "DISPENSED") {
      return this.orders.update(order.id, { reservation_active: false, next_check_at: null }, db);
    }
    if (order.sale_status === "FAILED") {
      return this.orders.update(order.id, { status: "REFUND_PENDING", reservation_active: false }, db);
    }
    if (order.dispatch_status === "READY") {
      return this.endReservation(order, db, "REFUND_PENDING", "Pedido criado para entrega simulada", new Date());
    }
    const command = await this.commands.findById(order.command_id, db);
    const payload = typeof command.payload_json === "string" ? JSON.parse(command.payload_json) : command.payload_json;
    if (order.dispatch_status !== "MQTT_READY") {
      if (Date.now() >= Date.parse(payload.expires_at)) {
        await this.orders.update(order.id, { dispatch_status: "REVIEW", next_check_at: next(RECONCILE_EXPIRED) }, db);
      }
      return;
    }
    if (Date.now() >= Date.parse(payload.expires_at)) {
      return this.endReservation(order, db, "REFUND_PENDING", "Comando não enviado", new Date());
    }

    const inventory = await this.inventory.findForCheckout(order, db);
    if (!inventory || Number(inventory.id) !== Number(order.inventory_id) ||
        Number(inventory.quantity_reserved) < 1 ||
        Number(inventory.motor_id) !== Number(command.motor_id) ||
        Number(inventory.sensor_column_id) !== Number(command.sensor_column_id) ||
        inventory.slot_code !== payload.slot_code) {
      return this.endReservation(order, db, "REFUND_PENDING", "Reserva ou slot alterado antes da retirada", new Date());
    }
    try {
      this.checkoutRules.validateCheckoutTarget(inventory);
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      return this.endReservation(order, db, "REFUND_PENDING", "Máquina indisponível para retirada", new Date());
    }
    if (!this.dispense.canPublish()) return;

    // Persist the attempt first. A restart or a lost broker acknowledgment must not send it again.
    await this.orders.update(order.id, { dispatch_status: "SENDING" }, db);
    const published = await this.dispense.publishPendingCommand(command);
    if (published.status !== "PENDING") {
      await this.orders.update(order.id, { dispatch_status: "SENT" }, db);
    }
  }

  async reconcileRefund(order, db) {
    if (!order.refund_requested_at) {
      await this.orders.update(order.id, { refund_requested_at: new Date() }, db);
    }
    let refund;
    if (order.refund_id) {
      refund = await this.gateway.getRefund(order.refund_id);
    } else if (order.refund_requested_at && Date.now() - +order.refund_requested_at > REFUND_RETRY_WINDOW) {
      const refunds = await this.gateway.listRefunds(order.payment_intent_id);
      refund = refunds.data.find((item) => item.metadata?.vending_checkout === order.id);
    } else {
      refund = await this.gateway.refund(order);
    }
    if (!refund || refund.payment_intent !== order.payment_intent_id ||
        refund.amount !== Number(order.total_cents) || ["failed", "canceled"].includes(refund.status)) {
      return this.orders.update(order.id, { status: "REVIEW", next_check_at: null, refund_id: refund?.id || null }, db);
    }
    if (refund.status === "succeeded") {
      return transaction(db, async () => {
        await this.sales.update(order.sale_id, { status: "REFUNDED" }, db);
        await this.orders.update(order.id, { status: "REFUNDED", refund_id: refund.id, next_check_at: null }, db);
      });
    }
    return this.orders.update(order.id, { refund_id: refund.id, next_check_at: next(RECONCILE_EXPIRED) }, db);
  }
}

module.exports = StripeCheckoutService;

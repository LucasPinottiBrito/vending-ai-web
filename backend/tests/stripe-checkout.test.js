const { randomBytes, randomUUID } = require("node:crypto");
const express = require("express");
const request = require("supertest");
const mysql = require("../src/shared/config/mysql");
const errorMiddleware = require("../src/shared/middlewares/error_middleware");
const { signToken } = require("../src/shared/utils/jwt");
const MachineEventService = require("../src/modules/machines/MachineEventService");
const MqttService = require("../src/modules/machines/MqttService");
const DispenseCommandService = require("../src/modules/orders/DispenseCommandService");
const StripeCheckoutService = require("../src/modules/payments/StripeCheckoutService");
const { StripeGateway, stripeSettings } = require("../src/modules/payments/StripeGateway");
const { mountStripeWebhook, mountStripeCheckout } = require("../src/modules/payments/StripeCheckoutRoutes");

const token = () => randomBytes(32).toString("hex");
const settings = {
  key: "rk_test_fixture", webhookSecret: "whsec_fixture",
  paymentConfiguration: "pmc_fixture", returnOrigin: "http://192.168.0.67:3000",
  machineId: 1, enabled: true,
};

const describeIsolated = process.env.STRIPE_CHECKOUT_DB_ISOLATED === "1" ? describe : describe.skip;

describe("Stripe sandbox configuration", () => {
  test("enables with test credentials in the normal Compose environment", () => {
    expect(stripeSettings({
      NODE_ENV: "development",
      STRIPE_TEST_ENABLED: "true",
      STRIPE_API_KEY: "rk_test_fixture",
      STRIPE_WEBHOOK_SECRET: "",
      STRIPE_PAYMENT_CONFIGURATION: "pmc_fixture",
      STRIPE_RETURN_ORIGIN: "http://localhost:3000",
    })).toMatchObject({ enabled: true, machineId: 1 });
  });

  test("still refuses live Stripe credentials", () => {
    expect(() => stripeSettings({
      NODE_ENV: "development",
      STRIPE_TEST_ENABLED: "true",
      STRIPE_API_KEY: "sk_live_fixture",
      STRIPE_WEBHOOK_SECRET: "whsec_fixture",
      STRIPE_PAYMENT_CONFIGURATION: "pmc_fixture",
      STRIPE_RETURN_ORIGIN: "http://localhost:3000",
    })).toThrow("Invalid Stripe test settings");
  });

  test("disables new orders while keeping a test key for existing orders", () => {
    expect(stripeSettings({ STRIPE_TEST_ENABLED: "false" })).toBeNull();
    expect(stripeSettings({
      STRIPE_TEST_ENABLED: "false", STRIPE_API_KEY: settings.key,
    })).toMatchObject({ enabled: false, key: settings.key });
  });
});

describeIsolated("Stripe checkout against a disposable seeded database", () => {
  let service;
  let gateway;
  let app;
  let target;
  let inventoryId;
  let client;
  let dispense;

  function machineResult(payload, type) {
    return new MachineEventService().processMqttMessage(
      `vending/${target.machine_id}/events`,
      JSON.stringify({ ...payload, type }),
    );
  }

  async function stock(quantity) {
    await mysql.query(
      "UPDATE inventory SET quantity_available = ?, quantity_reserved = 0 WHERE id = ?", [quantity, inventoryId],
    );
  }

  async function reserved() {
    const [[row]] = await mysql.query("SELECT quantity_reserved FROM inventory WHERE id = ?", [inventoryId]);
    return Number(row.quantity_reserved);
  }

  function checkout(visitor) {
    return request(app).post("/api/checkout/stripe").set("Authorization", `Bearer ${visitor}`).send(target);
  }

  async function current(id) {
    return service.orders.find(id);
  }

  async function wake(id) {
    await service.orders.update(id, { next_check_at: new Date(0) });
    await service.tick();
  }

  async function event(session, type = "checkout.session.completed", id = randomUUID()) {
    const body = JSON.stringify({ id, type, livemode: false, data: { object: session } });
    const signature = gateway.client.webhooks.generateTestHeaderString({ payload: body, secret: settings.webhookSecret });
    await request(app).post("/webhooks/stripe").type("json").set("Stripe-Signature", signature).send(body).expect(200);
  }

  function paid(session) {
    session.status = "complete";
    session.payment_status = "paid";
    session.payment_intent = {
      id: `pi_${session.id}`, status: "succeeded", amount_received: session.amount_total, currency: "brl",
    };
  }

  beforeAll(async () => {
    const [[row]] = await mysql.query(
      "SELECT id, machine_id, slot_id, product_id FROM inventory WHERE machine_id = 1 ORDER BY id LIMIT 1",
    );
    inventoryId = row.id;
    target = { machine_id: Number(row.machine_id), slot_id: Number(row.slot_id), product_id: Number(row.product_id) };
  });

  beforeEach(async () => {
    // These tests use a disposable seeded database and quiesce previous test orders.
    await mysql.query("UPDATE stripe_checkouts SET next_check_at = NULL");
    await mysql.query("UPDATE machines SET status = 'ONLINE', is_active = 1, last_seen_at = UTC_TIMESTAMP() WHERE id = 1");
    await mysql.query("UPDATE slots SET is_enabled = 1 WHERE id = ?", [target.slot_id]);
    await stock(2);
    gateway = new StripeGateway(settings);
    const sessions = new Map();
    gateway.createSession = jest.fn(async (order) => {
      const session = {
        id: `cs_test_${order.id}`, url: "https://checkout.stripe.com/test-fixture",
        livemode: false, mode: "payment", client_reference_id: order.id,
        metadata: { vending_checkout: order.id }, currency: "brl",
        amount_total: Number(order.total_cents), status: "open", payment_status: "unpaid",
      };
      sessions.set(session.id, session);
      return session;
    });
    gateway.session = jest.fn(async (id) => sessions.get(id));
    gateway.expireSession = jest.fn(async (id) => { sessions.get(id).status = "expired"; });
    gateway.refund = jest.fn(async (order) => ({
      id: `re_${order.id}`, payment_intent: order.payment_intent_id,
      amount: Number(order.total_cents), status: "succeeded",
    }));
    client = {
      connected: true,
      publish: jest.fn((_topic, _body, _options, ack) => ack()),
    };
    dispense = new DispenseCommandService(undefined, new MqttService(client));
    service = new StripeCheckoutService({ ...settings }, gateway, dispense);
    app = express();
    mountStripeWebhook(app, service);
    app.use(express.json());
    mountStripeCheckout(app, service);
    app.use(errorMiddleware);
  });

  afterAll(() => mysql.closePool());

  test("only one visitor reserves the last unit and a retry reuses the session", async () => {
    await stock(1);
    const visitors = [token(), token()];
    const replies = await Promise.all(visitors.map(checkout));
    expect(replies.map((reply) => reply.status).sort()).toEqual([200, 409]);
    const winner = replies.findIndex((reply) => reply.status === 200);
    const order = replies[winner].body.data;
    const replay = await checkout(visitors[winner]).expect(200);
    expect(replay.body.data.id).toBe(order.id);
    expect(gateway.createSession).toHaveBeenCalledTimes(1);
    expect(await reserved()).toBe(1);
    await request(app).get(`/api/checkout/stripe/${order.id}`).set("Authorization", `Bearer ${token()}`).expect(404);
    const guest = await request(app).get(`/api/checkout/stripe/${order.id}`).set("Authorization", `Bearer ${visitors[winner]}`).expect(200);
    expect(guest.body.data.payment_status).toBe("OPEN");
    await request(app).get("/api/admin/checkout/stripe").expect(401);
    const [[admin]] = await mysql.query("SELECT id FROM users WHERE role = 'ADMIN' AND is_active = 1 LIMIT 1");
    const adminView = await request(app).get("/api/admin/checkout/stripe")
      .set("Authorization", `Bearer ${signToken({ id: admin.id })}`).expect(200);
    expect(adminView.body.data.orders).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: order.id, payment_status: "OPEN" }),
    ]));
    expect(adminView.body.data.orders.find((entry) => entry.id === order.id)).not.toHaveProperty("checkout_url");
  });

  test("a signed Pix confirmation generates one command across restarts and duplicate events", async () => {
    const { body } = await checkout(token()).expect(200);
    const id = body.data.id;
    const session = await gateway.session((await current(id)).session_id);
    session.status = "complete";
    session.payment_intent = {
      status: "requires_action",
      next_action: { pix_display_qr_code: { expires_at: Math.floor(Date.now() / 1000) + 240 } },
    };
    await request(app).post("/webhooks/stripe").type("json").set("Stripe-Signature", "fake").send("{}").expect(400);
    await event(session);
    await service.tick();
    expect((await current(id)).status).toBe("PIX_PENDING");
    expect((await current(id)).command_id).toBeNull();
    expect(await reserved()).toBe(1);
    expect(client.publish).not.toHaveBeenCalled();

    paid(session);
    const duplicate = randomUUID();
    await event(session, "checkout.session.async_payment_succeeded", duplicate);
    await event(session, "checkout.session.async_payment_succeeded", duplicate);
    service = new StripeCheckoutService(settings, gateway, dispense);
    await service.tick();
    await wake(id);
    await wake(id);
    expect(client.publish).toHaveBeenCalledTimes(1);
    const [topic, bodySent, options] = client.publish.mock.calls[0];
    expect(topic).toBe("vending/1/actions");
    expect(options).toEqual({ qos: 1, retain: false });
    const payload = JSON.parse(bodySent);
    expect(payload).toMatchObject({
      type: "DISPENSE", machine_id: 1, command_id: Number((await current(id)).command_id),
    });
    expect((await current(id)).sale_status).toBe("AUTHORIZED");
    expect(await reserved()).toBe(1);
    await machineResult(payload, "SENSOR_TRIGGERED");
    await machineResult(payload, "DISPENSE_SUCCESS");
    await wake(id);
    const order = await current(id);
    const [[count]] = await mysql.query("SELECT COUNT(*) AS total FROM dispense_commands WHERE sale_id = ?", [order.sale_id]);
    expect(Number(count.total)).toBe(1);
    expect(order.sale_status).toBe("DISPENSED");
    expect(await reserved()).toBe(0);
  });

  test("a late payment is refunded without a command", async () => {
    const { body } = await checkout(token()).expect(200);
    const id = body.data.id;
    const session = await gateway.session((await current(id)).session_id);
    await service.orders.update(id, { checkout_deadline: new Date(0) });
    await wake(id);
    expect(gateway.expireSession).toHaveBeenCalledTimes(1);
    expect(await reserved()).toBe(0);
    paid(session);
    await event(session, "checkout.session.async_payment_succeeded");
    await service.tick();
    await wake(id);
    await wake(id);
    expect((await current(id)).status).toBe("REFUNDED");
    expect((await current(id)).command_id).toBeNull();
    expect(gateway.refund).toHaveBeenCalledTimes(1);
  });

  test("a divergent payment goes to review and releases the held stock", async () => {
    const { body } = await checkout(token()).expect(200);
    const id = body.data.id;
    const session = await gateway.session((await current(id)).session_id);
    session.amount_total += 1;
    paid(session);
    await event(session);
    await service.tick();
    expect((await current(id)).status).toBe("REVIEW");
    expect((await current(id)).command_id).toBeNull();
    expect(await reserved()).toBe(0);
  });

  test.each(["failure", "silent"])("physical fulfillment outcome %s never repeats the dispatch", async (outcome) => {
    const { body } = await checkout(token()).expect(200);
    const id = body.data.id;
    const session = await gateway.session((await current(id)).session_id);
    paid(session);
    // No webhook here: the restart worker reconciles a missed event.
    await wake(id);
    await wake(id);
    const first = await current(id);
    if (outcome === "failure") {
      await machineResult(JSON.parse(client.publish.mock.calls[0][1]), "DISPENSE_FAILED");
    }
    service = new StripeCheckoutService(settings, gateway, dispense);
    await wake(id);
    await wake(id);
    const last = await current(id);
    expect(client.publish).toHaveBeenCalledTimes(1);
    expect(last.command_id).toBe(first.command_id);
    if (outcome === "failure") {
      expect(last.sale_status).toBe("REFUNDED");
      expect(gateway.refund).toHaveBeenCalledTimes(1);
      expect(await reserved()).toBe(0);
    } else {
      expect(last.sale_status).toBe("AUTHORIZED");
      expect(gateway.refund).not.toHaveBeenCalled();
      expect(await reserved()).toBe(1);
      await mysql.query(
        "UPDATE dispense_commands SET payload_json = JSON_SET(payload_json, '$.expires_at', ?) WHERE id = ?",
        [new Date(0).toISOString(), last.command_id],
      );
      await wake(id);
      expect((await current(id)).dispatch_status).toBe("REVIEW");
      expect(gateway.refund).not.toHaveBeenCalled();
    }
  });

  test("a paid order is refunded without MQTT if the heartbeat expires before dispatch", async () => {
    const { body } = await checkout(token()).expect(200);
    const id = body.data.id;
    paid(await gateway.session((await current(id)).session_id));
    await wake(id);
    expect((await current(id)).dispatch_status).toBe("MQTT_READY");
    await mysql.query("UPDATE machines SET last_seen_at = NULL WHERE id = 1");
    await wake(id);
    await wake(id);
    expect(client.publish).not.toHaveBeenCalled();
    expect((await current(id)).status).toBe("REFUNDED");
    expect(await reserved()).toBe(0);
  });

  test("disabled Stripe rejects new checkouts and reconciles an existing purchase", async () => {
    const { body } = await checkout(token()).expect(200);
    const id = body.data.id;
    service.settings.enabled = false;
    await checkout(token()).expect(503);
    paid(await gateway.session((await current(id)).session_id));
    await wake(id);
    await wake(id);
    expect(client.publish).toHaveBeenCalledTimes(1);
  });
});

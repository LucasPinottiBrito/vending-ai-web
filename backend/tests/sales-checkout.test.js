const request = require("supertest");

const app = require("../src/app");
const mysql = require("../src/shared/config/mysql");
const audit = require("./helpers/audit");

const runId = Date.now();
const userEmail = `sale.user.${runId}@example.com`;
const slugPrefix = `sale-machine-${runId}`;
const skuPrefix = `SALE-PROD-${runId}`;
const slotCodePrefix = `T${String(runId).slice(-8)}`;

async function cleanup() {
  const [users] = await mysql.query("SELECT id FROM users WHERE email = ?", [userEmail]);
  const userIds = users.map((user) => user.id);

  const [machines] = await mysql.query("SELECT id FROM machines WHERE slug LIKE ?", [
    `${slugPrefix}%`,
  ]);
  const machineIds = machines.map((machine) => machine.id);

  const [products] = await mysql.query("SELECT id FROM products WHERE sku LIKE ?", [`${skuPrefix}%`]);
  const productIds = products.map((product) => product.id);

  const [slots] = await mysql.query("SELECT id FROM slots WHERE code LIKE ?", [`${slotCodePrefix}%`]);
  const slotIds = slots.map((slot) => slot.id);

  if (userIds.length > 0) {
    await mysql.query("DELETE FROM dispense_commands WHERE sale_id IN (SELECT id FROM sales WHERE user_id IN (?))", [userIds]);
    await mysql.query("DELETE FROM sale_items WHERE sale_id IN (SELECT id FROM sales WHERE user_id IN (?))", [userIds]);
    await mysql.query("DELETE FROM wallet_transactions WHERE user_id IN (?)", [userIds]);
    await mysql.query("DELETE FROM sales WHERE user_id IN (?)", [userIds]);
    await mysql.query("DELETE FROM payments WHERE user_id IN (?)", [userIds]);
    await mysql.query("DELETE FROM wallets WHERE user_id IN (?)", [userIds]);
    await mysql.query("DELETE FROM users WHERE id IN (?)", [userIds]);
  }

  if (machineIds.length > 0) {
    await mysql.query("DELETE FROM inventory WHERE machine_id IN (?)", [machineIds]);
    await mysql.query("DELETE FROM slots WHERE machine_id IN (?)", [machineIds]);
    await mysql.query("DELETE FROM machines WHERE id IN (?)", [machineIds]);
  }

  if (slotIds.length > 0) {
    await mysql.query("DELETE FROM inventory WHERE slot_id IN (?)", [slotIds]);
    await mysql.query("DELETE FROM slots WHERE id IN (?)", [slotIds]);
  }

  if (productIds.length > 0) {
    await mysql.query("DELETE FROM inventory WHERE product_id IN (?)", [productIds]);
  }

  if (productIds.length > 0) {
    await mysql.query("DELETE FROM products WHERE id IN (?)", [productIds]);
  }
  await audit.deleteLogs({
    $or: [
      { username: userEmail },
      { "after.slug": { $regex: `^${slugPrefix}` } },
      { "after.sku": { $regex: `^${skuPrefix}` } },
    ],
  });
}

async function registerUser() {
  const response = await request(app)
    .post("/api/auth/register")
    .send({
      name: "Sale Test User",
      email: userEmail,
      password: "StrongPass123",
    })
    .expect(201);

  return {
    user: response.body.data.user,
    token: response.body.data.token,
  };
}

async function createFixture({
  suffix,
  priceCents = 700,
  stock = 2,
  reserved = 0,
  machineStatus = "ONLINE",
  lastSeenAt = new Date(),
}) {
  const [productResult] = await mysql.query(
    `INSERT INTO products (sku, name, category, price_cents, is_active)
     VALUES (?, ?, ?, ?, 1)`,
    [`${skuPrefix}-${suffix}`, `Produto Checkout ${suffix}`, "Checkout", priceCents],
  );
  const [machineResult] = await mysql.query(
    `INSERT INTO machines (name, slug, location, status, last_seen_at, is_active)
     VALUES (?, ?, ?, ?, ?, 1)`,
    [
      `Maquina Checkout ${suffix}`,
      `${slugPrefix}-${suffix.toLowerCase()}`,
      "Bloco T",
      machineStatus,
      lastSeenAt,
    ],
  );
  const [slotResult] = await mysql.query(
    `INSERT INTO slots (machine_id, code, motor_id, sensor_column_id, is_enabled)
     VALUES (?, ?, ?, ?, 1)`,
    [machineResult.insertId, `S${suffix}`, machineResult.insertId + 10, machineResult.insertId + 20],
  );
  const [inventoryResult] = await mysql.query(
    `INSERT INTO inventory
      (machine_id, slot_id, product_id, quantity_available, quantity_reserved, min_quantity_alert)
     VALUES (?, ?, ?, ?, ?, 0)`,
    [machineResult.insertId, slotResult.insertId, productResult.insertId, stock, reserved],
  );

  return {
    product_id: productResult.insertId,
    machine_id: machineResult.insertId,
    slot_id: slotResult.insertId,
    inventory_id: inventoryResult.insertId,
  };
}

async function createPhysicalMachineIncompatibleFixture({ suffix, priceCents = 700, stock = 2 }) {
  await mysql.query("UPDATE machines SET status = 'ONLINE', last_seen_at = ? WHERE id = 1", [new Date()]);

  const [productResult] = await mysql.query(
    `INSERT INTO products (sku, name, category, price_cents, is_active)
     VALUES (?, ?, ?, ?, 1)`,
    [`${skuPrefix}-${suffix}`, `Produto Fisico ${suffix}`, "Checkout", priceCents],
  );
  const [slotResult] = await mysql.query(
    `INSERT INTO slots (machine_id, code, motor_id, sensor_column_id, is_enabled)
     VALUES (1, ?, 99, 99, 1)`,
    [`${slotCodePrefix}-${suffix}`],
  );
  const [inventoryResult] = await mysql.query(
    `INSERT INTO inventory
      (machine_id, slot_id, product_id, quantity_available, quantity_reserved, min_quantity_alert)
     VALUES (1, ?, ?, ?, 0, 0)`,
    [slotResult.insertId, productResult.insertId, stock],
  );

  return {
    product_id: productResult.insertId,
    machine_id: 1,
    slot_id: slotResult.insertId,
    inventory_id: inventoryResult.insertId,
  };
}

async function setWalletBalance(userId, balanceCents) {
  await mysql.query("UPDATE wallets SET balance_cents = ? WHERE user_id = ?", [balanceCents, userId]);
}

async function getWallet(userId) {
  const [rows] = await mysql.query("SELECT id, user_id, balance_cents FROM wallets WHERE user_id = ?", [
    userId,
  ]);
  return rows[0] || null;
}

async function getInventory(id) {
  const [rows] = await mysql.query(
    "SELECT id, quantity_available, quantity_reserved FROM inventory WHERE id = ?",
    [id],
  );
  return rows[0] || null;
}

async function getSaleRows(userId) {
  const [rows] = await mysql.query("SELECT * FROM sales WHERE user_id = ? ORDER BY id ASC", [userId]);
  return rows;
}

async function getWalletTransactions(userId) {
  const [rows] = await mysql.query(
    "SELECT * FROM wallet_transactions WHERE user_id = ? ORDER BY id ASC",
    [userId],
  );
  return rows;
}

async function getSaleItems(saleId) {
  const [rows] = await mysql.query("SELECT * FROM sale_items WHERE sale_id = ?", [saleId]);
  return rows;
}

async function getDispenseCommands(saleId) {
  const [rows] = await mysql.query("SELECT * FROM dispense_commands WHERE sale_id = ?", [saleId]);
  return rows;
}

async function getRefunds(userId, saleId) {
  const [rows] = await mysql.query(
    "SELECT * FROM wallet_transactions WHERE user_id = ? AND sale_id = ? AND type = 'REFUND'",
    [userId, saleId],
  );
  return rows;
}

async function getCheckoutLogs() {
  return audit.findLogs({
      username: userEmail,
      table: { $in: ["sales", "sale_items", "wallets", "wallet_transactions", "inventory", "dispense_commands"] },
    }, { timestamp: 1 });
}

describe("sales checkout routes", () => {
  let auth;
  let successFixture;
  let saleId;

  beforeAll(async () => {
    await cleanup();
    auth = await registerUser();
  });

  afterAll(async () => {
    await cleanup();
    await mysql.closePool();
  });

  test("checks out one product with sufficient wallet balance", async () => {
    successFixture = await createFixture({ suffix: "OK", priceCents: 700, stock: 3 });
    await setWalletBalance(auth.user.id, 2000);

    const response = await request(app)
      .post("/api/sales/checkout")
      .set("Authorization", `Bearer ${auth.token}`)
      .set("Idempotency-Key", `checkout-${runId}-ok`)
      .send({
        machine_id: successFixture.machine_id,
        slot_id: successFixture.slot_id,
        product_id: successFixture.product_id,
      })
      .expect(201);

    expect(response.body.data.sale).toMatchObject({
      user_id: auth.user.id,
      machine_id: successFixture.machine_id,
      status: "AUTHORIZED",
      payment_method: "WALLET",
      total_cents: 700,
    });
    expect(response.body.data.sale_item).toMatchObject({
      product_id: successFixture.product_id,
      slot_id: successFixture.slot_id,
      quantity: 1,
      unit_price_cents: 700,
      total_cents: 700,
    });
    expect(response.body.data.dispense_command).toMatchObject({
      machine_id: successFixture.machine_id,
      product_id: successFixture.product_id,
      slot_id: successFixture.slot_id,
      status: "PENDING",
    });
    expect(response.body.data.wallet.balance_cents).toBe(1300);
    expect(response.body.data.idempotent).toBe(false);

    saleId = response.body.data.sale.id;
  });

  test("debits wallet, reserves stock and creates sale records", async () => {
    const wallet = await getWallet(auth.user.id);
    const inventory = await getInventory(successFixture.inventory_id);
    const sales = await getSaleRows(auth.user.id);
    const transactions = await getWalletTransactions(auth.user.id);
    const saleItems = await getSaleItems(saleId);
    const commands = await getDispenseCommands(saleId);

    expect(wallet.balance_cents).toBe(1300);
    expect(inventory.quantity_available).toBe(3);
    expect(inventory.quantity_reserved).toBe(1);
    expect(sales.some((sale) => sale.id === saleId && sale.status === "AUTHORIZED")).toBe(true);
    expect(transactions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          sale_id: saleId,
          type: "DEBIT",
          amount_cents: 700,
          status: "COMPLETED",
          reference_type: "SALE",
        }),
      ]),
    );
    expect(saleItems).toHaveLength(1);
    expect(commands).toHaveLength(1);
    expect(commands[0].status).toBe("PENDING");
  });

  test("returns existing sale for duplicate checkout with same idempotency key", async () => {
    const response = await request(app)
      .post("/api/sales/checkout")
      .set("Authorization", `Bearer ${auth.token}`)
      .set("Idempotency-Key", `checkout-${runId}-ok`)
      .send({
        machine_id: successFixture.machine_id,
        slot_id: successFixture.slot_id,
        product_id: successFixture.product_id,
      })
      .expect(200);

    const wallet = await getWallet(auth.user.id);
    const inventory = await getInventory(successFixture.inventory_id);
    const commands = await getDispenseCommands(saleId);

    expect(response.body.data.idempotent).toBe(true);
    expect(response.body.data.sale.id).toBe(saleId);
    expect(wallet.balance_cents).toBe(1300);
    expect(inventory.quantity_reserved).toBe(1);
    expect(commands).toHaveLength(1);
  });

  test("blocks checkout without enough balance and keeps data unchanged", async () => {
    const fixture = await createFixture({ suffix: "NOSALDO", priceCents: 1200, stock: 2 });
    await setWalletBalance(auth.user.id, 500);
    const salesBefore = (await getSaleRows(auth.user.id)).length;

    const response = await request(app)
      .post("/api/sales/checkout")
      .set("Authorization", `Bearer ${auth.token}`)
      .send({
        machine_id: fixture.machine_id,
        slot_id: fixture.slot_id,
        product_id: fixture.product_id,
      })
      .expect(402);

    const wallet = await getWallet(auth.user.id);
    const inventory = await getInventory(fixture.inventory_id);
    const salesAfter = (await getSaleRows(auth.user.id)).length;

    expect(response.body.error.code).toBe("INSUFFICIENT_BALANCE");
    expect(wallet.balance_cents).toBe(500);
    expect(inventory.quantity_reserved).toBe(0);
    expect(salesAfter).toBe(salesBefore);
  });

  test("blocks checkout without available stock", async () => {
    const fixture = await createFixture({ suffix: "NOSTOCK", priceCents: 400, stock: 1, reserved: 1 });
    await setWalletBalance(auth.user.id, 5000);

    const response = await request(app)
      .post("/api/sales/checkout")
      .set("Authorization", `Bearer ${auth.token}`)
      .send({
        machine_id: fixture.machine_id,
        slot_id: fixture.slot_id,
        product_id: fixture.product_id,
      })
      .expect(409);

    const inventory = await getInventory(fixture.inventory_id);

    expect(response.body.error.code).toBe("OUT_OF_STOCK");
    expect(inventory.quantity_available).toBe(1);
    expect(inventory.quantity_reserved).toBe(1);
  });

  test("blocks checkout when machine is offline", async () => {
    const fixture = await createFixture({ suffix: "OFFLINE", priceCents: 500, stock: 2, machineStatus: "OFFLINE" });
    await setWalletBalance(auth.user.id, 5000);

    const response = await request(app)
      .post("/api/sales/checkout")
      .set("Authorization", `Bearer ${auth.token}`)
      .send({
        machine_id: fixture.machine_id,
        slot_id: fixture.slot_id,
        product_id: fixture.product_id,
      })
      .expect(409);

    expect(response.body.error.code).toBe("MACHINE_NOT_AVAILABLE");
  });

  test("blocks checkout when machine heartbeat is older than one minute", async () => {
    const fixture = await createFixture({
      suffix: "STALEHB",
      priceCents: 500,
      stock: 2,
      machineStatus: "ONLINE",
      lastSeenAt: new Date(Date.now() - 61_000),
    });
    await setWalletBalance(auth.user.id, 5000);
    const walletBefore = await getWallet(auth.user.id);
    const inventoryBefore = await getInventory(fixture.inventory_id);
    const salesBefore = (await getSaleRows(auth.user.id)).length;

    const response = await request(app)
      .post("/api/sales/checkout")
      .set("Authorization", `Bearer ${auth.token}`)
      .send({
        machine_id: fixture.machine_id,
        slot_id: fixture.slot_id,
        product_id: fixture.product_id,
      })
      .expect(409);

    const walletAfter = await getWallet(auth.user.id);
    const inventoryAfter = await getInventory(fixture.inventory_id);
    const salesAfter = (await getSaleRows(auth.user.id)).length;

    expect(response.body.error.code).toBe("MACHINE_NOT_AVAILABLE");
    expect(walletAfter.balance_cents).toBe(walletBefore.balance_cents);
    expect(inventoryAfter.quantity_available).toBe(inventoryBefore.quantity_available);
    expect(inventoryAfter.quantity_reserved).toBe(inventoryBefore.quantity_reserved);
    expect(salesAfter).toBe(salesBefore);
  });

  test("expires stale dispense command on sale detail and refunds only once", async () => {
    const fixture = await createFixture({ suffix: "EXPIRE", priceCents: 600, stock: 2 });
    await setWalletBalance(auth.user.id, 5000);

    const checkout = await request(app)
      .post("/api/sales/checkout")
      .set("Authorization", `Bearer ${auth.token}`)
      .set("Idempotency-Key", `checkout-${runId}-expire`)
      .send({
        machine_id: fixture.machine_id,
        slot_id: fixture.slot_id,
        product_id: fixture.product_id,
      })
      .expect(201);

    const expiredSaleId = checkout.body.data.sale.id;
    const expiredCommandId = checkout.body.data.dispense_command.id;
    const staleDate = new Date(Date.now() - 61_000);

    await mysql.query("UPDATE dispense_commands SET created_at = ?, published_at = ? WHERE id = ?", [
      staleDate,
      staleDate,
      expiredCommandId,
    ]);

    const firstResponse = await request(app)
      .get(`/api/sales/${expiredSaleId}`)
      .set("Authorization", `Bearer ${auth.token}`)
      .expect(200);
    const secondResponse = await request(app)
      .get(`/api/sales/${expiredSaleId}`)
      .set("Authorization", `Bearer ${auth.token}`)
      .expect(200);

    const wallet = await getWallet(auth.user.id);
    const inventory = await getInventory(fixture.inventory_id);
    const commands = await getDispenseCommands(expiredSaleId);
    const refunds = await getRefunds(auth.user.id, expiredSaleId);

    expect(firstResponse.body.data.sale).toMatchObject({
      id: expiredSaleId,
      status: "REFUNDED",
      failure_reason: "Processing timeout",
    });
    expect(secondResponse.body.data.sale.status).toBe("REFUNDED");
    expect(commands[0]).toMatchObject({
      id: expiredCommandId,
      status: "EXPIRED",
    });
    expect(inventory.quantity_available).toBe(2);
    expect(inventory.quantity_reserved).toBe(0);
    expect(wallet.balance_cents).toBe(5000);
    expect(refunds).toHaveLength(1);
    expect(refunds[0].amount_cents).toBe(600);
  });

  test("checks out physical channel 9 on the shared barrier", async () => {
    const fixture = await createPhysicalMachineIncompatibleFixture({ suffix: "CH9" });
    await mysql.query("UPDATE slots SET motor_id=9, sensor_column_id=1 WHERE id=?", [fixture.slot_id]);
    await setWalletBalance(auth.user.id, 5000);
    const response = await request(app).post("/api/sales/checkout")
      .set("Authorization", `Bearer ${auth.token}`)
      .send({ machine_id: 1, slot_id: fixture.slot_id, product_id: fixture.product_id })
      .expect(201);
    expect(response.body.data.dispense_command.motor_id).toBe(9);
  });

  test("blocks checkout for physical machine slot unsupported by ESP before side effects", async () => {
    const fixture = await createPhysicalMachineIncompatibleFixture({
      suffix: "BADHW",
      priceCents: 600,
      stock: 2,
    });
    await setWalletBalance(auth.user.id, 5000);
    const walletBefore = await getWallet(auth.user.id);
    const inventoryBefore = await getInventory(fixture.inventory_id);
    const salesBefore = (await getSaleRows(auth.user.id)).length;

    const response = await request(app)
      .post("/api/sales/checkout")
      .set("Authorization", `Bearer ${auth.token}`)
      .send({
        machine_id: fixture.machine_id,
        slot_id: fixture.slot_id,
        product_id: fixture.product_id,
      })
      .expect(409);

    const walletAfter = await getWallet(auth.user.id);
    const inventoryAfter = await getInventory(fixture.inventory_id);
    const salesAfter = (await getSaleRows(auth.user.id)).length;
    const commands = await getDispenseCommands(salesAfter > salesBefore ? saleId : 0);

    expect(response.body.error.code).toBe("SLOT_HARDWARE_NOT_SUPPORTED");
    expect(walletAfter.balance_cents).toBe(walletBefore.balance_cents);
    expect(inventoryAfter.quantity_available).toBe(inventoryBefore.quantity_available);
    expect(inventoryAfter.quantity_reserved).toBe(inventoryBefore.quantity_reserved);
    expect(salesAfter).toBe(salesBefore);
    expect(commands).toHaveLength(0);
  });

  test("lists sales, gets sale by id and purchase history", async () => {
    const listResponse = await request(app)
      .get("/api/sales")
      .set("Authorization", `Bearer ${auth.token}`)
      .expect(200);
    expect(listResponse.body.data.sales).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: saleId, total_cents: 700 })]),
    );

    const detailResponse = await request(app)
      .get(`/api/sales/${saleId}`)
      .set("Authorization", `Bearer ${auth.token}`)
      .expect(200);
    expect(detailResponse.body.data.sale).toMatchObject({ id: saleId, status: "AUTHORIZED" });
    expect(detailResponse.body.data.items).toHaveLength(1);
    expect(detailResponse.body.data.dispense_commands).toHaveLength(1);

    const purchasesResponse = await request(app)
      .get("/api/users/me/purchases")
      .set("Authorization", `Bearer ${auth.token}`)
      .expect(200);
    expect(purchasesResponse.body.data.purchases).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: saleId })]),
    );
  });

  test("records MySQL audit logs for checkout side effects", async () => {
    const logs = await getCheckoutLogs();

    expect(logs.some((log) => log.event_type === "CREATE" && log.table === "sales")).toBe(true);
    expect(logs.some((log) => log.event_type === "CREATE" && log.table === "sale_items")).toBe(true);
    expect(logs.some((log) => log.event_type === "UPDATE" && log.table === "wallets")).toBe(true);
    expect(logs.some((log) => log.event_type === "CREATE" && log.table === "wallet_transactions")).toBe(true);
    expect(logs.some((log) => log.event_type === "UPDATE" && log.table === "inventory")).toBe(true);
    expect(logs.some((log) => log.event_type === "CREATE" && log.table === "dispense_commands")).toBe(true);
  });
});

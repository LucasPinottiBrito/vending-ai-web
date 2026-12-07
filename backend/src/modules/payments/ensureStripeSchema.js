const mysql = require("../../shared/config/mysql");

async function exists(connection, tableName) {
  const [[row]] = await connection.query(
    "SELECT COUNT(*) AS count FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?",
    [tableName],
  );
  return Number(row.count) > 0;
}

async function ensureStripeSchema() {
  const connection = await mysql.getPool().getConnection();
  let locked = false;
  try {
    const [[lock]] = await connection.query("SELECT GET_LOCK('vending-stripe-schema', 10) AS acquired");
    locked = lock.acquired === 1;
    if (!locked) throw new Error("Could not acquire the Stripe schema migration lock");

    const checkoutTableExists = await exists(connection, "stripe_checkouts");
    if (!checkoutTableExists) {
      const [[constraint]] = await connection.query(
        `SELECT COUNT(*) AS count FROM information_schema.table_constraints
         WHERE constraint_schema = DATABASE() AND table_name = 'sales'
           AND constraint_name = 'chk_sales_payment_method'`,
      );
      if (Number(constraint.count) > 0) {
        await connection.query("ALTER TABLE sales DROP CHECK chk_sales_payment_method");
      }
      await connection.query("ALTER TABLE sales MODIFY user_id BIGINT UNSIGNED NULL");
      await connection.query(
        "ALTER TABLE sales ADD CONSTRAINT chk_sales_payment_method CHECK (payment_method IN ('WALLET', 'STRIPE'))",
      );
    }

    await connection.query(`CREATE TABLE IF NOT EXISTS stripe_checkouts (
      id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
      token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
      sale_id BIGINT UNSIGNED NOT NULL UNIQUE,
      inventory_id BIGINT UNSIGNED NOT NULL,
      slot_id BIGINT UNSIGNED NOT NULL,
      product_id BIGINT UNSIGNED NOT NULL,
      product_name VARCHAR(160) NOT NULL,
      return_origin VARCHAR(255) NOT NULL,
      payment_configuration VARCHAR(255) NOT NULL,
      status VARCHAR(24) NOT NULL DEFAULT 'CREATING',
      reservation_active BOOLEAN NOT NULL DEFAULT TRUE,
      checkout_deadline DATETIME(3) NOT NULL,
      pix_deadline DATETIME(3) NULL,
      session_id VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin UNIQUE,
      session_url TEXT NULL,
      payment_intent_id VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin UNIQUE,
      command_id BIGINT UNSIGNED NULL UNIQUE,
      dispatch_status VARCHAR(16) NULL,
      refund_id VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin UNIQUE,
      refund_requested_at DATETIME(3) NULL,
      next_check_at DATETIME(3) NULL,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      INDEX idx_stripe_checkouts_due (next_check_at),
      FOREIGN KEY (sale_id) REFERENCES sales(id),
      FOREIGN KEY (inventory_id) REFERENCES inventory(id),
      FOREIGN KEY (command_id) REFERENCES dispense_commands(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

    await connection.query(`CREATE TABLE IF NOT EXISTS stripe_checkout_events (
      event_id VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
      checkout_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      session_id VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      event_type VARCHAR(80) NOT NULL,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      FOREIGN KEY (checkout_id) REFERENCES stripe_checkouts(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  } finally {
    try {
      if (locked) await connection.query("SELECT RELEASE_LOCK('vending-stripe-schema')");
    } finally {
      connection.release();
    }
  }
}

module.exports = ensureStripeSchema;

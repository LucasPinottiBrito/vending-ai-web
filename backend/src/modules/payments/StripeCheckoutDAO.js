const mysql = require("../../shared/config/mysql");

const orderSelect = `SELECT c.*, s.machine_id, s.total_cents, s.status AS sale_status
  FROM stripe_checkouts c JOIN sales s ON s.id = c.sale_id`;

class StripeCheckoutDAO {
  async find(value, db = mysql, byToken = false) {
    const [rows] = await db.query(
      `${orderSelect} WHERE c.${byToken ? "token_hash" : "id"} = ?`, [value],
    );
    return rows[0] || null;
  }

  async create(order, db) {
    await db.query(
      `INSERT INTO stripe_checkouts
        (id, token_hash, sale_id, inventory_id, slot_id, product_id, product_name,
         return_origin, payment_configuration, checkout_deadline, dispatch_status, next_check_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(3))`,
      [order.id, order.token_hash, order.sale_id, order.inventory_id, order.slot_id,
        order.product_id, order.product_name, order.return_origin,
        order.payment_configuration, order.checkout_deadline, order.dispatch_status],
    );
  }

  async update(id, changes, db = mysql) {
    const fields = Object.keys(changes);
    // Every field name comes from service code, never from an HTTP body.
    await db.query(
      `UPDATE stripe_checkouts SET ${fields.map((key) => `\`${key}\` = ?`).join(", ")} WHERE id = ?`,
      [...Object.values(changes), id],
    );
  }

  async due() {
    const [rows] = await mysql.query(
      `SELECT id FROM stripe_checkouts
       WHERE next_check_at <= UTC_TIMESTAMP(3) ORDER BY next_check_at LIMIT 20`,
    );
    return rows;
  }

  async recent() {
    const [rows] = await mysql.query(`${orderSelect} ORDER BY c.created_at DESC LIMIT 100`);
    return rows;
  }

  async recordEvent(event, db) {
    const [result] = await db.query(
      `INSERT IGNORE INTO stripe_checkout_events (event_id, checkout_id, session_id, event_type)
       VALUES (?, ?, ?, ?)`,
      [event.id, event.checkoutId, event.sessionId, event.type],
    );
    return result.affectedRows === 1;
  }

  async eventSession(id, db) {
    const [rows] = await db.query(
      "SELECT session_id FROM stripe_checkout_events WHERE checkout_id = ? ORDER BY created_at LIMIT 1", [id],
    );
    return rows[0]?.session_id;
  }
}

module.exports = StripeCheckoutDAO;

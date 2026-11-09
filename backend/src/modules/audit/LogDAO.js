const { randomUUID } = require("node:crypto");
const mysql = require("../../shared/config/mysql");
const { readDocument } = require("./storage");

class LogDAO {
  async create(data) {
    const id = data._id ? String(data._id) : randomUUID();
    const document = { ...data, _id: id, timestamp: new Date(data.timestamp || Date.now()).toISOString() };
    await mysql.query(
      "INSERT INTO audit_logs (id, timestamp, event_type, user_id, username, endpoint, status_code, payload) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [id, document.timestamp.slice(0, 23).replace('T', ' '), document.event_type,
        document.user_id ?? null, document.username ?? null, document.endpoint ?? null,
        document.status_code ?? null, JSON.stringify(document)],
    );
    return { ...document, timestamp: new Date(document.timestamp) };
  }

  async findById(id) {
    const [rows] = await mysql.query("SELECT id, payload FROM audit_logs WHERE id = ?", [String(id)]);
    return readDocument(rows[0]);
  }

  async findAll(filters = {}) {
    const conditions = [];
    const params = [];
    const add = (column, value) => { conditions.push(column + ' = ?'); params.push(value); };
    if (filters.event_type) add('event_type', filters.event_type);
    if (filters.user) add(/^\d+$/.test(String(filters.user)) ? 'user_id' : 'username', filters.user);
    if (filters.user_id) add('user_id', Number(filters.user_id));
    if (filters.endpoint) add('endpoint', filters.endpoint);
    if (filters.status_code) add('status_code', Number(filters.status_code));
    for (const [key, operator] of [['start_date', '>='], ['end_date', '<=']]) {
      if (filters[key]) {
        conditions.push('timestamp ' + operator + ' ?');
        params.push(new Date(filters[key]).toISOString().slice(0, 23).replace('T', ' '));
      }
    }
    const limit = Math.max(1, Math.min(1000, Number(filters.limit) || 100));
    params.push(limit);
    const [rows] = await mysql.query(
      'SELECT id, payload FROM audit_logs' + (conditions.length ? ' WHERE ' + conditions.join(' AND ') : '') +
      ' ORDER BY timestamp DESC, id DESC LIMIT ?', params,
    );
    return rows.map(readDocument);
  }
}

module.exports = LogDAO;

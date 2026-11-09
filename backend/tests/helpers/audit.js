// Integration-test access to the real MySQL audit table. Predicates select
// fixtures; imported history is never eligible for test cleanup.
const mysql = require("../../src/shared/config/mysql");
const { readDocument } = require("../../src/modules/audit/storage");
const since = new Date(Date.now() - 1000).toISOString().slice(0, 23).replace('T', ' ');

function matches(log, query) {
  return Object.entries(query).every(([key, expected]) => {
    if (key === '$or') return expected.some(option => matches(log, option));
    const actual = key.split('.').reduce((value, part) => value?.[part], log);
    if (expected instanceof RegExp) return expected.test(String(actual ?? ''));
    if (expected && typeof expected === 'object' && !(expected instanceof Date)) {
      return Object.entries(expected).every(([operator, operand]) => {
        if (operator === '$regex') return new RegExp(operand).test(String(actual ?? ''));
        if (operator === '$in') return operand.includes(actual);
        if (operator === '$gte') return actual >= operand;
        if (operator === '$lte') return actual <= operand;
        throw new Error(`Unsupported fixture predicate ${operator}`);
      });
    }
    return actual === expected;
  });
}

async function findLogs(query = {}, sort = { timestamp: 1 }) {
  const [rows] = await mysql.query("SELECT id, payload FROM audit_logs WHERE source = 'runtime' AND created_at >= ?", [since]);
  const logs = rows.map(readDocument).filter(log => matches(log, query));
  return logs.sort((a, b) => (new Date(a.timestamp) - new Date(b.timestamp)) * (sort.timestamp || 1));
}
async function findLog(query, options = {}) { return (await findLogs(query, options.sort || { timestamp: -1 }))[0] || null; }
async function deleteLogs(query) {
  if (!Object.keys(query).length) throw new Error('Fixture cleanup requires a predicate');
  const ids = (await findLogs(query)).map(log => log._id);
  if (ids.length) await mysql.query("DELETE FROM audit_logs WHERE source = 'runtime' AND id IN (?)", [ids]);
}
module.exports = { findLogs, findLog, deleteLogs };

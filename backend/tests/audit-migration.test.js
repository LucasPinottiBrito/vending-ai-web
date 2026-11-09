const { randomUUID } = require("node:crypto");
const { BSON } = require("mongodb");
const mysql = require("../src/shared/config/mysql");
const LogDAO = require("../src/modules/audit/LogDAO");
const LogService = require("../src/modules/audit/LogService");
const { pruneAccessLogs } = require("../src/modules/audit/storage");
const { migrateAudit } = require("../scripts/migrate-audit.cjs");

const repository = new LogDAO();
const logger = new LogService(repository);
const ids = [];
const username = `audit.${randomUUID()}@example.com`;
async function create(fields) {
  const log = await logger.create({ timestamp: new Date(), event_type: 'CREATE', username, ...fields });
  ids.push(log._id);
  return log;
}
afterAll(async () => {
  if (ids.length) await mysql.query('DELETE FROM audit_logs WHERE id IN (?)', [ids]);
  await mysql.closePool();
});

test('MySQL audit preserves nested fields and supports combined SQL filters', async () => {
  const log = await create({ timestamp: new Date('2026-01-02T03:04:05.678Z'), user_id: 901,
    endpoint: '/audit-fixture', status_code: 201, response_time_ms: 0, details: { nested: { zero: 0, list: [1, null, 'á'] } } });
  expect((await repository.findById(log._id)).details).toEqual(log.details);
  expect((await repository.findById(log._id)).response_time_ms).toBe(0);
  const filters = { user: username, event_type: 'CREATE', user_id: 901, endpoint: '/audit-fixture', status_code: 201,
    start_date: '2026-01-02T03:04:05.678Z', end_date: '2026-01-02T03:04:05.678Z' };
  expect((await repository.findAll(filters)).map(item => item._id)).toEqual([log._id]);
  expect((await repository.findAll({ ...filters, user: '901' })).map(item => item._id)).toEqual([log._id]);
  expect(await repository.findAll({ ...filters, status_code: 500 })).toEqual([]);
  expect(await repository.findAll({ ...filters, event_type: 'create' })).toEqual([]);
  expect(await repository.findAll({ ...filters, endpoint: '/AUDIT-FIXTURE' })).toEqual([]);
});

test('retention removes only expired runtime access logs, preserving business and imported history', async () => {
  const oldAccess = await create({ timestamp: new Date('2000-01-01'), event_type: 'REQUEST_ACCESS' });
  const business = await create({ timestamp: new Date('2000-01-01') });
  const imported = await create({ timestamp: new Date('2000-01-01'), event_type: 'REQUEST_ACCESS' });
  await mysql.query("UPDATE audit_logs SET source = 'mongodb' WHERE id = ?", [imported._id]);
  await pruneAccessLogs(90);
  expect(await repository.findById(oldAccess._id)).toBeNull();
  expect(await repository.findById(business._id)).not.toBeNull();
  expect(await repository.findById(imported._id)).not.toBeNull();
  expect(await pruneAccessLogs(0)).toBe(0);
});

test('migration verifies full BSON, resumes without duplication and rejects altered rows', async () => {
  const connection = await mysql.getPool().getConnection();
  try {
    // Session-local table isolates migration fixtures from imported production history.
    await connection.query('CREATE TEMPORARY TABLE audit_migration_fixture LIKE audit_logs');
    const isolated = { query: (sql, params) => connection.query(sql.replace(/\baudit_logs\b/g, 'audit_migration_fixture'), params) };
    const document = { _id: new BSON.ObjectId(), timestamp: new Date('2026-01-02T03:04:05.678Z'),
      event_type: 'CREATE', user_id: 123, details: { precise: BSON.Decimal128.fromString('1.25') },
      custom_legacy_field: { date: new Date('2020-01-01') } };
    const documents = [document];
    const source = { countDocuments: async () => documents.length, find: () => ({ sort: () => ({
      async *[Symbol.asyncIterator]() { yield* documents; },
    }) }) };
    expect(await migrateAudit(source, isolated)).toMatchObject({ inserted: 1, verified: 1, targetCount: 1 });
    expect(await migrateAudit(source, isolated)).toMatchObject({ inserted: 0, verified: 1, targetCount: 1 });
    const recovered = { _id: randomUUID(), timestamp: new Date(), event_type: 'CREATE', details: { recovered: true } };
    await connection.query(
      'INSERT INTO audit_migration_fixture (id, timestamp, event_type, payload) VALUES (?, ?, ?, ?)',
      [recovered._id, recovered.timestamp, recovered.event_type, JSON.stringify(recovered)],
    );
    documents.push(recovered);
    expect(await migrateAudit(source, isolated)).toMatchObject({ inserted: 0, verified: 2, targetCount: 2, runtimeVerified: 1 });
    await connection.query("UPDATE audit_migration_fixture SET legacy_document = JSON_OBJECT('altered', true)");
    await expect(migrateAudit(source, isolated)).rejects.toThrow('verification failure');
  } finally {
    await connection.query('DROP TEMPORARY TABLE IF EXISTS audit_migration_fixture');
    connection.release();
  }
});

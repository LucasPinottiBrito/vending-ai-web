const { createHash } = require("node:crypto");
const { MongoClient, BSON } = require("mongodb");
const mysql = require("../src/shared/config/mysql");
const { ensureAuditSchema } = require("../src/modules/audit/storage");

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])]));
  }
  return value;
}
const stable = (value) => JSON.stringify(canonical(value));
const digest = (value) => createHash("sha256").update(stable(value)).digest("hex");
const parseJson = (value) => typeof value === "string" ? JSON.parse(value) : value;

async function migrateAudit(collection, db = mysql) {
  await ensureAuditSchema();
  const expected = await collection.countDocuments();
  let inserted = 0;
  let verified = 0;
  let runtimeVerified = 0;
  for await (const document of collection.find({}).sort({ _id: 1 })) {
    const id = String(document._id);
    const legacy = BSON.EJSON.serialize(document, { relaxed: false });
    const hash = digest(legacy);
    const payload = JSON.parse(JSON.stringify(document));
    payload._id = id;
    payload.timestamp = new Date(document.timestamp).toISOString();
    const [existing] = await db.query("SELECT id FROM audit_logs WHERE id = ?", [id]);
    if (!existing.length) {
      await db.query(
      `INSERT INTO audit_logs
       (id, source, timestamp, event_type, user_id, username, endpoint, status_code, payload, legacy_document, legacy_sha256)
       VALUES (?, 'mongodb', ?, ?, ?, ?, ?, ?, ?, ?, ?)
       `,
      [id, payload.timestamp.slice(0, 23).replace('T', ' '), document.event_type,
        document.user_id ?? null, document.username ?? null, document.endpoint ?? null,
        document.status_code ?? null, JSON.stringify(payload), JSON.stringify(legacy), hash],
    );
      inserted++;
    }
    const [rows] = await db.query("SELECT * FROM audit_logs WHERE id = ?", [id]);
    const row = rows[0];
    const payloadMatches = stable(parseJson(row.payload)) === stable(payload);
    // A previous rollback may have copied native MySQL UUID logs into Mongo.
    // Recognize that exact payload without relabeling it or inserting a duplicate.
    const recoveredRuntime = row.source === 'runtime' && !row.legacy_document && payloadMatches;
    if (!recoveredRuntime && (row.source !== 'mongodb' || row.legacy_sha256 !== hash ||
        digest(parseJson(row.legacy_document)) !== hash || !payloadMatches)) {
      throw new Error(`Audit migration conflict or verification failure for ${id}`);
    }
    if (recoveredRuntime) runtimeVerified++;
    verified++;
  }
  const [counts] = await db.query("SELECT COUNT(*) AS total FROM audit_logs WHERE source = 'mongodb'");
  const targetCount = Number(counts[0].total) + runtimeVerified;
  if (verified !== expected || verified !== targetCount ||
      await collection.countDocuments() !== expected) {
    throw new Error('Audit counts differ; stop legacy writers and retry migration before switching');
  }
  return { sourceCount: expected, targetCount, verified, inserted, runtimeVerified,
    verification: 'Every legacy BSON document and API payload verified; restart is idempotent' };
}

async function main() {
  const uri = process.env.MONGO_URI;
  if (!uri) throw new Error('MONGO_URI is required for the migration tool only');
  const client = new MongoClient(uri);
  try {
    await client.connect();
    console.log(JSON.stringify(await migrateAudit(client.db().collection('logs')), null, 2));
  } finally {
    await client.close();
    await mysql.closePool();
  }
}
if (require.main === module) main().catch((error) => { console.error(error.message); process.exitCode = 1; });
module.exports = { migrateAudit, canonical, digest, stable };

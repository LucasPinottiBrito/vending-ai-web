// Recovery tool only. Run with backend stopped before starting the legacy API.
const { MongoClient, BSON } = require("mongodb");
const mysql = require("../src/shared/config/mysql");
const { digest } = require("./migrate-audit.cjs");
const parse = (value) => typeof value === 'string' ? JSON.parse(value) : value;

async function syncAudit(collection) {
  let verified = 0;
  let afterId = '';
  while (true) {
    const [rows] = await mysql.query('SELECT id, payload, legacy_document FROM audit_logs WHERE id > ? ORDER BY id LIMIT 200', [afterId]);
    if (!rows.length) break;
    for (const row of rows) {
      const document = row.legacy_document
        ? BSON.EJSON.deserialize(parse(row.legacy_document), { relaxed: false })
        : { ...parse(row.payload), _id: row.id, timestamp: new Date(parse(row.payload).timestamp) };
      await collection.updateOne({ _id: document._id }, { $setOnInsert: document }, { upsert: true });
      const recovered = await collection.findOne({ _id: document._id });
      if (digest(BSON.EJSON.serialize(recovered, { relaxed: false })) !== digest(BSON.EJSON.serialize(document, { relaxed: false }))) {
        throw new Error(`Rollback document conflict for ${row.id}`);
      }
      verified++;
      afterId = row.id;
    }
  }
  const [counts] = await mysql.query('SELECT COUNT(*) AS total FROM audit_logs');
  const sourceCount = Number(counts[0].total);
  if (verified !== sourceCount) throw new Error('Audit changed during recovery; stop writers and retry');
  return { sourceCount, verified, destinationCount: await collection.countDocuments() };
}

async function main() {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is required');
  const client = new MongoClient(process.env.MONGO_URI);
  try {
    await client.connect();
    console.log(JSON.stringify(await syncAudit(client.db().collection('logs')), null, 2));
  } finally { await client.close(); await mysql.closePool(); }
}
if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });
module.exports = { syncAudit };

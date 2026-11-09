const mysql = require("../src/shared/config/mysql");

describe("database connections", () => {
  afterAll(async () => {
    await mysql.closePool();
  });

  test("MySQL connection executes SELECT 1", async () => {
    const [rows] = await mysql.query("SELECT 1 AS ok");

    expect(rows).toEqual([{ ok: 1 }]);
  });

  test("MySQL audit table is available", async () => {
    const [rows] = await mysql.query("SELECT COUNT(*) AS total FROM audit_logs");
    const result = { ok: rows[0].total >= 0 ? 1 : 0 };

    expect(result).toMatchObject({ ok: 1 });
  });
});

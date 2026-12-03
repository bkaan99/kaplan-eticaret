import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../../tests/support/test-db";

describe("foreign key indeksleri", () => {
  let t: TestDb;
  beforeAll(async () => {
    t = await createTestDb();
  });
  afterAll(async () => {
    await t.close();
  });

  it("her ilişki sütunu bir indeksin ilk sütunudur", async () => {
    const { results } = await t.d1
      .prepare(
        `SELECT m.name AS "table", f."from" AS "column"
         FROM sqlite_master m, pragma_foreign_key_list(m.name) f
         WHERE m.type = 'table' AND m.name NOT GLOB '_cf*' AND m.name NOT GLOB 'sqlite*'
           AND NOT EXISTS (
             SELECT 1 FROM pragma_index_list(m.name) l, pragma_index_info(l.name) i
             WHERE i.seqno = 0 AND i.name = f."from"
           )`,
      )
      .all();
    expect(results).toEqual([]);
  });
});

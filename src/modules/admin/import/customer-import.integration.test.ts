import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { like } from "drizzle-orm";
import { user, type Db } from "@/db";
import { createTestDb, type TestDb } from "../../../../tests/support/test-db";
import { D1CustomerImportRepository } from "./customer-import.repository";
import { CustomerImportService } from "./customer-import.service";

describe("müşteri içe aktarma (veritabanı)", () => {
  const tag = randomUUID().slice(0, 8);
  const actor = { userId: null as unknown as string, ip: null };
  let t: TestDb;
  let db: Db;
  let service: CustomerImportService;

  beforeAll(async () => {
    t = await createTestDb();
    db = t.db;
    service = new CustomerImportService(
      new D1CustomerImportRepository(() => db),
    );
  });
  afterAll(async () => {
    await t.close();
  });

  it("yüzlerce müşteriyi parolasız açar, tekrar çalıştırınca hepsini atlar", async () => {
    const lines = Array.from(
      { length: 130 },
      (_, i) =>
        `musteri${i}-${tag}@example.com\tMüşteri ${i} Deneme\t0${(i % 9) + 1}/03/2024`,
    );
    const csv = ["E-posta\tAd Soyad\tKayıt tarihi", ...lines].join("\n");

    const first = await service.run(csv, { dryRun: false }, actor);
    expect(first).toMatchObject({
      created: 130,
      skippedExisting: 0,
      issues: [],
    });

    const rows = await db
      .select()
      .from(user)
      .where(like(user.email, `%-${tag}@example.com`));
    expect(rows).toHaveLength(130);
    const sample = rows.find((r) => r.email === `musteri5-${tag}@example.com`)!;
    expect(sample).toMatchObject({
      passwordHash: null,
      type: "CUSTOMER",
      firstName: "Müşteri 5",
      lastName: "Deneme",
      emailVerifiedAt: null,
      isActive: true,
    });
    expect(sample.createdAt.toISOString().slice(0, 10)).toBe("2024-03-06");

    const again = await service.run(csv, { dryRun: false }, actor);
    expect(again).toMatchObject({ created: 0, skippedExisting: 130 });
  });
});

import { describe, expect, it } from "vitest";
import {
  CustomerImportService,
  looksLikeBotName,
  parseLegacyDate,
  splitFullName,
  type CustomerImportRepository,
  type ImportedCustomer,
} from "./customer-import.service";

const actor = { userId: "admin", ip: null };

class FakeRepo implements CustomerImportRepository {
  created: ImportedCustomer[] = [];
  constructor(private readonly existing: string[] = []) {}
  async existingEmails(emails: string[]) {
    return emails.filter((e) => this.existing.includes(e));
  }
  async createCustomers(customers: ImportedCustomer[]) {
    this.created.push(...customers);
    return customers.length;
  }
}

// Eski siteden (OpenCart) indirilen listenin biçimi: BOM + sekmeyle ayrılı.
const OPENCART =
  "﻿E-posta\tAd Soyad\tKayıt tarihi\n" +
  "Ayse@Example.com\tAyşe Nur Yılmaz\t06/10/2026\n" +
  "mehmet@example.com\tMehmet\t30/08/2024\n";

describe("CustomerImportService", () => {
  it("eski site listesini önizler, kayıtlıları atlar ve hiçbir şey yazmaz", async () => {
    const repo = new FakeRepo(["mehmet@example.com"]);
    const report = await new CustomerImportService(repo).run(
      OPENCART,
      { dryRun: true },
      actor,
    );
    expect(report).toEqual({
      dryRun: true,
      totalRows: 2,
      created: 1,
      skippedExisting: 1,
      suspicious: [],
      skippedSuspicious: true,
      issues: [],
    });
    expect(repo.created).toEqual([]);
  });

  it("hesapları parolasız, ad/soyad ayrılmış ve kayıt tarihiyle açar", async () => {
    const repo = new FakeRepo();
    const report = await new CustomerImportService(repo).run(
      OPENCART,
      { dryRun: false },
      actor,
    );
    expect(report.created).toBe(2);
    expect(repo.created[0]).toEqual({
      email: "ayse@example.com",
      firstName: "Ayşe Nur",
      lastName: "Yılmaz",
      phone: null,
      createdAt: new Date(Date.UTC(2026, 9, 6, 12, 0)),
    });
    expect(repo.created[1]).toMatchObject({
      firstName: "Mehmet",
      lastName: "",
    });
  });

  it("satır hatası varsa hiçbir hesap açmaz (ya hep ya hiç)", async () => {
    const repo = new FakeRepo();
    const report = await new CustomerImportService(repo).run(
      "e_posta;ad;soyad;kayit_tarihi\n" +
        "a@example.com;Ali;Veli;01/01/2025\n" +
        "gecersiz;Can;Kaya;\n" +
        "A@example.com;Ali;Veli;\n" +
        "b@example.com;Bora;Er;31/02/2025\n",
      { dryRun: false },
      actor,
    );
    expect(report.created).toBe(0);
    expect(report.issues.map((i) => i.row)).toEqual([3, 4, 5]);
    expect(repo.created).toEqual([]);
  });

  it("e-posta veya ad sütunu yoksa reddeder", async () => {
    const service = new CustomerImportService(new FakeRepo());
    await expect(
      service.run("ad_soyad\nAli Veli\n", { dryRun: true }, actor),
    ).rejects.toThrow("e_posta");
    await expect(
      service.run("e_posta\na@example.com\n", { dryRun: true }, actor),
    ).rejects.toThrow("ad_soyad");
  });
});

describe("şüpheli (bot) kayıtlar", () => {
  const csv =
    "E-posta\tAd Soyad\n" +
    "gercek@example.com\tAyşe Yılmaz\n" +
    "bot@example.com\tRalphNer RalphNerBF\n";

  it("varsayılan olarak atlar ve raporda listeler", async () => {
    const repo = new FakeRepo();
    const report = await new CustomerImportService(repo).run(
      csv,
      { dryRun: false },
      actor,
    );
    expect(report.created).toBe(1);
    expect(report.suspicious).toEqual([
      { row: 3, email: "bot@example.com", name: "RalphNer RalphNerBF" },
    ]);
    expect(repo.created.map((c) => c.email)).toEqual(["gercek@example.com"]);
  });

  it("istenirse onları da açar", async () => {
    const repo = new FakeRepo();
    const report = await new CustomerImportService(repo).run(
      csv,
      { dryRun: false, skipSuspicious: false },
      actor,
    );
    expect(report.created).toBe(2);
    expect(report.skippedSuspicious).toBe(false);
  });

  it("gerçek adları şüpheli saymaz", () => {
    expect(looksLikeBotName("RalphNer RalphNerBF")).toBe(true);
    expect(looksLikeBotName("Ali Ali")).toBe(false);
    expect(looksLikeBotName("Şükrü Şükrüoğlu")).toBe(false);
    expect(looksLikeBotName("Ayşe Nur Yılmaz")).toBe(false);
  });
});

describe("yardımcılar", () => {
  it("gün/ay/yıl ve ISO tarihleri okur, taşan tarihi reddeder", () => {
    expect(parseLegacyDate("06/10/2026")?.toISOString()).toBe(
      "2026-10-06T12:00:00.000Z",
    );
    expect(parseLegacyDate("2024-08-30")?.toISOString().slice(0, 10)).toBe(
      "2024-08-30",
    );
    expect(parseLegacyDate("31/02/2025")).toBeNull();
    expect(parseLegacyDate("")).toBeNull();
  });

  it("ad soyadı son kelimeden ayırır", () => {
    expect(splitFullName("  Ayşe  Nur Yılmaz ")).toEqual({
      firstName: "Ayşe Nur",
      lastName: "Yılmaz",
    });
    expect(splitFullName("Cher")).toEqual({ firstName: "Cher", lastName: "" });
  });
});

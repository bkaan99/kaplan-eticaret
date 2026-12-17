import { withActor } from "@/shared/audit/audit-logger";
import { ValidationError } from "@/shared/errors";
import { parseCsvRecords } from "@/shared/csv-parse";
import type { Actor, AuditLogger } from "@/shared/audit";
import { normalizeHeader } from "./headers";
import { MAX_IMPORT_ROWS, type RowIssue } from "./import.types";

/** İçe aktarılan müşteri: parolasız, e-postası doğrulanmamış hesap olarak açılır. */
export interface ImportedCustomer {
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  /** Eski sitedeki kayıt tarihi; bilinmiyorsa içe aktarma anı. */
  createdAt: Date | null;
}

export interface CustomerImportRepository {
  /** Verilen e-postalardan sistemde (müşteri veya personel) zaten kayıtlı olanlar. */
  existingEmails(emails: string[]): Promise<string[]>;
  createCustomers(customers: ImportedCustomer[]): Promise<number>;
}

export interface CustomerImportReport {
  dryRun: boolean;
  totalRows: number;
  /** Yeni açılacak (önizleme) veya açılan hesap sayısı */
  created: number;
  /** Sistemde zaten kayıtlı olduğu için atlanan e-postalar */
  skippedExisting: number;
  /** Bot/spam kaydına benzeyen satırlar (atlandıysa açılmaz) */
  suspicious: { row: number; email: string; name: string }[];
  /** Şüpheli satırlar atlandı mı */
  skippedSuspicious: boolean;
  issues: RowIssue[];
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Spam botlarının kayıt kalıbı: soyad, adın tekrarı + iki büyük harf
 * ("RalphNer RalphNerBF"). Gerçek bir müşteri adının buna uyması çok düşük ihtimal.
 */
export function looksLikeBotName(fullName: string): boolean {
  return /^(\p{L}+)\s+\1\p{Lu}{2}$/u.test(fullName.trim());
}
const NAME_MAX = 60;

/** "dd/mm/yyyy", "dd.mm.yyyy" veya ISO tarih; geçersizse null. */
export function parseLegacyDate(raw: string | undefined): Date | null {
  const value = raw?.trim();
  if (!value) return null;
  const tr =
    /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})(?:\s+(\d{1,2}):(\d{2}))?/.exec(value);
  if (tr) {
    const [, d, m, y, hh = "12", mm = "0"] = tr;
    const date = new Date(
      Date.UTC(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm)),
    );
    // 31/02 gibi taşan tarihleri reddet.
    return date.getUTCDate() === Number(d) &&
      date.getUTCMonth() === Number(m) - 1
      ? date
      : null;
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  return null;
}

/** "Ayşe Nur Yılmaz" → ad "Ayşe Nur", soyad "Yılmaz". */
export function splitFullName(full: string): {
  firstName: string;
  lastName: string;
} {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: "", lastName: "" };
  if (parts.length === 1) return { firstName: parts[0]!, lastName: "" };
  return {
    firstName: parts.slice(0, -1).join(" "),
    lastName: parts[parts.length - 1]!,
  };
}

/**
 * Eski siteden alınan müşteri listesini parolasız hesap olarak içe aktarır.
 * Sütunlar: e_posta (zorunlu), ad_soyad veya ad + soyad, isteğe bağlı telefon
 * ve kayit_tarihi. Sistemde kayıtlı e-postalar atlanır; satır hatası varsa
 * hiçbir hesap açılmaz. Müşteri "Şifremi unuttum" veya Google ile giriş yapar.
 */
export class CustomerImportService {
  constructor(
    private readonly repository: CustomerImportRepository,
    private readonly audit: AuditLogger = {
      log: async () => {},
      purgeOlderThan: async () => 0,
    },
  ) {}

  async run(
    csv: string,
    options: { dryRun: boolean; skipSuspicious?: boolean },
    actor: Actor,
  ): Promise<CustomerImportReport> {
    const skipSuspicious = options.skipSuspicious ?? true;
    const { headers, records } = parseCsvRecords(csv, normalizeHeader);

    const emailColumn = ["e_posta", "eposta", "email", "e_mail"].find((h) =>
      headers.includes(h),
    );
    if (!emailColumn) {
      throw new ValidationError("Eksik sütun: e_posta");
    }
    const hasFullName = headers.includes("ad_soyad");
    if (!hasFullName && !headers.includes("ad")) {
      throw new ValidationError("Eksik sütun: ad_soyad (veya ad ve soyad)");
    }
    if (records.length === 0) throw new ValidationError("Dosyada satır yok");
    if (records.length > MAX_IMPORT_ROWS) {
      throw new ValidationError(
        `Tek dosyada en fazla ${MAX_IMPORT_ROWS} satır işlenebilir`,
      );
    }

    const issues: RowIssue[] = [];
    const parsed: ImportedCustomer[] = [];
    const suspicious: CustomerImportReport["suspicious"] = [];
    const seen = new Set<string>();

    records.forEach((record, index) => {
      const row = index + 2;
      const email = (record[emailColumn] ?? "").trim().toLowerCase();
      if (!EMAIL.test(email) || email.length > 254) {
        issues.push({ row, message: "Geçerli bir e-posta adresi girin" });
        return;
      }
      if (seen.has(email)) {
        issues.push({
          row,
          message: `E-posta dosyada tekrar ediyor: ${email}`,
        });
        return;
      }
      seen.add(email);

      const fullName = hasFullName
        ? (record.ad_soyad ?? "")
        : `${record.ad ?? ""} ${record.soyad ?? ""}`;
      if (looksLikeBotName(fullName)) {
        suspicious.push({ row, email, name: fullName.trim() });
        if (skipSuspicious) return;
      }

      const name = hasFullName
        ? splitFullName(record.ad_soyad ?? "")
        : {
            firstName: (record.ad ?? "").trim(),
            lastName: (record.soyad ?? "").trim(),
          };
      const rawDate = record.kayit_tarihi;
      const createdAt = parseLegacyDate(rawDate);
      if (rawDate?.trim() && !createdAt) {
        issues.push({
          row,
          message: "Kayıt tarihi gün/ay/yıl biçiminde olmalı",
        });
        return;
      }

      parsed.push({
        email,
        // Ad zorunlu alan; eski kayıtta boşsa nötr bir değer kullanılır.
        firstName: name.firstName.slice(0, NAME_MAX) || "Müşteri",
        lastName: name.lastName.slice(0, NAME_MAX),
        phone: (record.telefon ?? "").trim().slice(0, 30) || null,
        createdAt,
      });
    });

    const existing = new Set(
      (await this.repository.existingEmails(parsed.map((c) => c.email))).map(
        (email) => email.toLowerCase(),
      ),
    );
    const fresh = parsed.filter((customer) => !existing.has(customer.email));

    // Satır hatası olan dosya kısmen uygulanmaz: ya hep ya hiç.
    const canApply = issues.length === 0 && fresh.length > 0;
    let created = fresh.length;
    if (!options.dryRun) {
      created = canApply ? await this.repository.createCustomers(fresh) : 0;
      if (created > 0) {
        await this.audit.log(
          withActor(actor, {
            action: "customer.import",
            entityType: "User",
            entityId: "bulk",
            // Kişisel veri denetim kaydına yazılmaz; yalnızca sayılar.
            after: {
              created,
              skippedExisting: existing.size,
              skippedSuspicious: skipSuspicious ? suspicious.length : 0,
            },
          }),
        );
      }
    }

    return {
      dryRun: options.dryRun,
      totalRows: records.length,
      created,
      skippedExisting: parsed.length - fresh.length,
      suspicious,
      skippedSuspicious: skipSuspicious,
      issues,
    };
  }
}

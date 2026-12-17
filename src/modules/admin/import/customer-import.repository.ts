import { inArray, sql } from "drizzle-orm";
import { chunk, newId, runBatch, user, type Db } from "@/db";
import type {
  CustomerImportRepository,
  ImportedCustomer,
} from "./customer-import.service";

/** D1 sorgu başına en fazla 100 bağlı parametre; User tablosunda 14 sütun var. */
const ROWS_PER_INSERT = 6;

export class D1CustomerImportRepository implements CustomerImportRepository {
  constructor(private readonly db: () => Db) {}

  async existingEmails(emails: string[]): Promise<string[]> {
    const found: string[] = [];
    for (const part of chunk(emails)) {
      const rows = await this.db()
        .select({ email: user.email })
        .from(user)
        .where(inArray(sql`lower(${user.email})`, part));
      found.push(...rows.map((row) => row.email));
    }
    return found;
  }

  /** Tek batch (atomik); arada kaydolmuş e-posta varsa o satır sessizce atlanır. */
  async createCustomers(customers: ImportedCustomer[]): Promise<number> {
    const db = this.db();
    const now = new Date();
    const queries = chunk(customers, ROWS_PER_INSERT).map((part) =>
      db
        .insert(user)
        .values(
          part.map((customer) => ({
            id: newId(),
            email: customer.email,
            passwordHash: null,
            firstName: customer.firstName,
            lastName: customer.lastName,
            phone: customer.phone,
            type: "CUSTOMER" as const,
            emailVerifiedAt: null,
            createdAt: customer.createdAt ?? now,
            updatedAt: now,
          })),
        )
        .onConflictDoNothing({ target: user.email })
        .returning({ id: user.id }),
    );
    const results = (await runBatch(db, queries)) as { id: string }[][];
    return results.reduce((sum, rows) => sum + rows.length, 0);
  }
}

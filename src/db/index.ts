import type { D1Database } from "@cloudflare/workers-types";
import {
  count,
  getTableName,
  sql,
  type AnyColumn,
  type SQL,
  type SQLWrapper,
} from "drizzle-orm";
import type { SQLiteTable } from "drizzle-orm/sqlite-core";
import { drizzle, type DrizzleD1Database } from "drizzle-orm/d1";
import * as schema from "./schema";

export * from "./schema";
export { dec, decimal, json, newId, timestamp } from "./types";

export type Db = DrizzleD1Database<typeof schema>;

/** D1 binding'inden Drizzle istemcisi. */
export function createDb(d1: D1Database): Db {
  // DB_QUERY_LOG=1: her SQL ifadesini konsola yazar (sayfa başına sorgu sayısını ölçmek için).
  const logger =
    typeof process !== "undefined" && process.env?.["DB_QUERY_LOG"] === "1"
      ? {
          logQuery: (query: string) =>
            console.log(`[sql] ${query.slice(0, 90)}`),
        }
      : undefined;
  return drizzle(d1, { schema, logger });
}

type BatchQuery = Parameters<Db["batch"]>[0][number];

/**
 * D1'de interaktif transaction yok; sorgular tek `batch` içinde atomik çalışır
 * (hepsi ya da hiçbiri). Boş liste güvenle yok sayılır.
 */
export async function runBatch(
  db: Db,
  queries: BatchQuery[],
): Promise<unknown[]> {
  if (queries.length === 0) return [];
  return db.batch(queries as [BatchQuery, ...BatchQuery[]]);
}

/** SQLite benzersizlik (UNIQUE / PRIMARY KEY) kısıtı ihlali mi? Drizzle hatayı `cause` içinde sarar. */
export function isUniqueViolation(error: unknown): boolean {
  for (let e: unknown = error, depth = 0; e && depth < 4; depth++) {
    const message = String((e as { message?: unknown }).message ?? "");
    if (
      /UNIQUE constraint failed|PRIMARY KEY constraint failed|SQLITE_CONSTRAINT/i.test(
        message,
      )
    ) {
      return true;
    }
    e = (e as { cause?: unknown }).cause;
  }
  return false;
}

/**
 * `contains` karşılığı: büyük/küçük harfe duyarsız alt dize araması. SQLite `LIKE` yalnızca ASCII harflerde
 * duyarsızdır; Türkçe harfler (Ü/ü, İ/ı…) için aranan metnin küçük/büyük harf varyantları da denenir.
 * Kullanıcı girdisindeki `%`, `_` ve `\` joker olarak yorumlanmaz.
 */
export function containsText(column: SQLWrapper, value: string): SQL {
  const variants = [
    ...new Set([
      value,
      value.toLowerCase(),
      value.toLocaleLowerCase("tr-TR"),
      value.toUpperCase(),
      value.toLocaleUpperCase("tr-TR"),
    ]),
  ];
  const like = (text: string) => {
    const escaped = text.replace(/[\\%_]/g, (ch) => `\\${ch}`);
    return sql`${column} LIKE ${`%${escaped}%`} ESCAPE '\\'`;
  };
  return sql`(${sql.join(variants.map(like), sql` OR `)})`;
}

/** Türkçe harfleri ASCII karşılığına indirip küçültür ("Turşu" → "tursu"). */
const TURKISH_FOLD: ReadonlyArray<readonly [string, string]> = [
  ["ş", "s"],
  ["Ş", "s"],
  ["ı", "i"],
  ["İ", "i"],
  ["ğ", "g"],
  ["Ğ", "g"],
  ["ü", "u"],
  ["Ü", "u"],
  ["ö", "o"],
  ["Ö", "o"],
  ["ç", "c"],
  ["Ç", "c"],
];

export function foldText(value: string): string {
  let out = value;
  for (const [from, to] of TURKISH_FOLD) out = out.split(from).join(to);
  return out.toLowerCase();
}

/**
 * Esnek metin araması: sorgudaki her kelime sütunda (Türkçe harf ve büyük/küçük
 * harf farkı gözetmeden) geçmelidir; kelime sırası önemsizdir.
 * "tursu salatalik" → "Ev Usulü Salatalık Turşusu" ile eşleşir.
 */
export function matchesWords(column: SQLWrapper, value: string): SQL | null {
  // En fazla 6 kelime: D1 sorgu başına bağlı parametre sayısını sınırlar.
  const words = foldText(value).split(/\s+/).filter(Boolean).slice(0, 6);
  if (words.length === 0) return null;
  // Harf eşlemesi sabit olduğu için parametre yerine SQL'e gömülür.
  let folded: SQL = sql`${column}`;
  for (const [from, to] of TURKISH_FOLD) {
    folded = sql`replace(${folded}, ${sql.raw(`'${from}'`)}, ${sql.raw(`'${to}'`)})`;
  }
  const target = sql`lower(${folded})`;
  return sql.join(
    words.map((word) => {
      const escaped = word.replace(/[\\%_]/g, (ch) => `\\${ch}`);
      return sql`${target} LIKE ${`%${escaped}%`} ESCAPE '\\'`;
    }),
    sql` AND `,
  );
}

/** `COUNT(*)` kısayolu: tablodaki (isteğe bağlı koşula uyan) satır sayısı. */
export async function countWhere(
  db: Db,
  table: SQLiteTable,
  where?: SQL,
): Promise<number> {
  const [row] = await db.select({ n: count() }).from(table).where(where);
  return row!.n;
}

/**
 * Seçim listesinde ilişkili satır sayısı veren alt sorgu. Drizzle, tek tablolu sorguda
 * `${tablo.sutun}` ifadesini tablo adı olmadan yazar; alt sorgu içinde `"id"` o zaman iç
 * tabloya bağlanıp sayımı hep 0 yapar. Bu yüzden iki taraf da tablo adıyla yazılır.
 */
export function relatedCount(
  foreignKey: AnyColumn,
  parentKey: AnyColumn,
): SQL<number> {
  const qualified = (column: AnyColumn) =>
    sql`${sql.identifier(getTableName(column.table))}.${sql.identifier(column.name)}`;
  const child = sql.identifier(getTableName(foreignKey.table));
  return sql<number>`(SELECT count(*) FROM ${child} WHERE ${qualified(foreignKey)} = ${qualified(parentKey)})`;
}

/** D1 sorgu başına en fazla 100 bağlı parametre kabul eder; uzun `IN (...)` listeleri bu boyutta parçalanır. */
export const D1_MAX_IN = 90;

export function chunk<T>(items: readonly T[], size = D1_MAX_IN): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size)
    out.push(items.slice(i, i + size));
  return out;
}

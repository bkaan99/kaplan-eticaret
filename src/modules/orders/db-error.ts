/**
 * Hata zincirinde (Drizzle `cause` ile sarar) verilen metin geçiyor mu? Veritabanı
 * trigger'larının `RAISE(ABORT, '...')` mesajlarını tanımak için kullanılır.
 */
export function hasErrorText(error: unknown, text: string): boolean {
  for (let e: unknown = error, depth = 0; e && depth < 4; depth++) {
    if (String((e as { message?: unknown }).message ?? "").includes(text)) {
      return true;
    }
    e = (e as { cause?: unknown }).cause;
  }
  return false;
}

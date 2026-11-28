/**
 * Ürün formundaki hataların hangi sekmeye ait olduğunu bulur ve kullanıcıya tek bir
 * anlaşılır mesaj üretir. React'ten bağımsızdır.
 */

export type ProductTab = "basic" | "variants" | "media" | "seo" | "attributes";

export const TAB_ORDER: ProductTab[] = [
  "basic",
  "variants",
  "media",
  "seo",
  "attributes",
];

export const TAB_NAMES: Record<ProductTab, string> = {
  basic: "Temel Bilgiler",
  variants: "Varyantlar",
  media: "Görseller",
  seo: "SEO",
  attributes: "Nitelikler",
};

/** Alan anahtarı ("variants.1.price", "name" ...) → sekme. */
export function tabForField(key: string): ProductTab {
  if (key.startsWith("variants") || key.startsWith("options"))
    return "variants";
  if (key.startsWith("images")) return "media";
  if (key === "seoTitle" || key === "seoDescription") return "seo";
  if (key.startsWith("attributeValueIds")) return "attributes";
  return "basic";
}

/** Hata içeren sekmeler (sekme sırasıyla). */
export function tabsWithErrors(
  fieldErrors: Record<string, string>,
  hasVariantIssues = false,
): ProductTab[] {
  const found = new Set<ProductTab>(
    Object.keys(fieldErrors).map((key) => tabForField(key)),
  );
  if (hasVariantIssues) found.add("variants");
  return TAB_ORDER.filter((tab) => found.has(tab));
}

/** Kaydetmeden önce temel alanların istemci denetimi (sunucuyla aynı mesajlar). */
export function validateBasics(input: {
  name: string;
  categoryId: string;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (input.name.trim().length < 2) {
    errors["name"] = "Ürün adı en az 2 karakter olmalı";
  }
  if (!input.categoryId) errors["categoryId"] = "Kategori seçin";
  return errors;
}

/** "Eksik veya hatalı alanlar var: Temel Bilgiler, Varyantlar sekmesine bakın." */
export function invalidMessage(tabs: ProductTab[], detail?: string): string {
  if (tabs.length === 0) return detail ?? "Kaydedilemedi";
  const names = tabs.map((tab) => TAB_NAMES[tab]).join(", ");
  const where =
    tabs.length === 1
      ? `${names} sekmesindeki kırmızı işaretli alanları düzeltin.`
      : `${names} sekmelerindeki kırmızı işaretli alanları düzeltin.`;
  return detail && !/eksik veya hatalı|işaretli alan/i.test(detail)
    ? `${detail} (${where})`
    : `Eksik veya hatalı alanlar var. ${where}`;
}

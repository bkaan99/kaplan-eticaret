/**
 * Yeniden sıralanan ürünlere mevcut sıra değerlerini koruyarak yeni konum verir.
 * Değerler benzersizse ürünler aynı küresel yuvalarda kalır; yalnızca kendi
 * aralarındaki sıra değişir. Eşit değerlerde 0'dan başlayan sıra yazılır.
 */
export function assignSortSlots(currentSlots: readonly number[]): number[] {
  const slots = [...currentSlots].sort((a, b) => a - b);
  if (new Set(slots).size === slots.length) return slots;
  return slots.map((_, index) => index);
}

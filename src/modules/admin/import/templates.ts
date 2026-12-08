/**
 * İndirilebilir CSV şablonları. Örnek satırlar mağazanın kendi kataloğuna göredir
 * (seed'deki "klasik-tursular" kategorisi ve "Kaplan" markası); şablon olduğu gibi
 * içe aktarılabilmelidir (bkz. import.integration.test.ts).
 */
export const IMPORT_TEMPLATES = {
  urunler: {
    headers: [
      "urun_adi",
      "kategori",
      "marka",
      "aciklama",
      "durum",
      "kdv",
      "sku",
      "barkod",
      "fiyat",
      "indirimsiz_fiyat",
      "stok",
      "secenek1",
      "deger1",
      "secenek2",
      "deger2",
      "gorsel",
    ],
    rows: [
      [
        "Ev Usulü Salatalık Turşusu",
        "klasik-tursular",
        "Kaplan",
        "Taş tuzu, sarımsak ve dereotuyla kurulan çıtır salatalık turşusu",
        "taslak",
        1,
        "EV-USULU-SALATALIK-500G",
        "",
        "149,90",
        "",
        25,
        "Boyut",
        "500 g",
        "",
        "",
        "/placeholder.svg",
      ],
      [
        "Ev Usulü Salatalık Turşusu",
        "klasik-tursular",
        "",
        "",
        "",
        "",
        "EV-USULU-SALATALIK-1KG",
        "",
        "249,90",
        "",
        12,
        "Boyut",
        "1 kg",
        "",
        "",
        "",
      ],
    ],
  },
  stok: {
    headers: ["sku", "stok"],
    rows: [
      ["EV-USULU-SALATALIK-500G", 30],
      ["EV-USULU-SALATALIK-1KG", 12],
    ],
  },
  guncelle: {
    headers: ["sku", "fiyat", "indirimsiz_fiyat", "stok"],
    rows: [
      ["EV-USULU-SALATALIK-500G", "139,90", "149,90", 30],
      ["EV-USULU-SALATALIK-1KG", "", "-", 12],
    ],
  },
} as const;

export type ImportTemplateType = keyof typeof IMPORT_TEMPLATES;

import { describe, expect, it } from "vitest";
import {
  invalidMessage,
  tabForField,
  tabsWithErrors,
  validateBasics,
} from "./product-form-errors";

describe("tabForField", () => {
  it("alan anahtarını sekmeye eşler", () => {
    expect(tabForField("name")).toBe("basic");
    expect(tabForField("categoryId")).toBe("basic");
    expect(tabForField("variants.1.price")).toBe("variants");
    expect(tabForField("options")).toBe("variants");
    expect(tabForField("images.0.url")).toBe("media");
    expect(tabForField("seoTitle")).toBe("seo");
    expect(tabForField("attributeValueIds")).toBe("attributes");
  });
});

describe("tabsWithErrors", () => {
  it("hatalı sekmeleri sekme sırasıyla, tekrarsız verir", () => {
    expect(
      tabsWithErrors({
        "variants.0.price": "x",
        name: "y",
        "variants.1.sku": "z",
      }),
    ).toEqual(["basic", "variants"]);
  });

  it("istemci varyant sorunu varyant sekmesini ekler", () => {
    expect(tabsWithErrors({}, true)).toEqual(["variants"]);
    expect(tabsWithErrors({}, false)).toEqual([]);
  });
});

describe("validateBasics", () => {
  it("ad ve kategori eksikse sunucuyla aynı mesajları verir", () => {
    expect(validateBasics({ name: " ", categoryId: "" })).toEqual({
      name: "Ürün adı en az 2 karakter olmalı",
      categoryId: "Kategori seçin",
    });
  });
  it("geçerliyse boş döner", () => {
    expect(validateBasics({ name: "Turşu", categoryId: "c1" })).toEqual({});
  });
});

describe("invalidMessage", () => {
  it("sekme adlarını listeler", () => {
    expect(invalidMessage(["basic", "variants"])).toBe(
      "Eksik veya hatalı alanlar var. Temel Bilgiler, Varyantlar sekmelerindeki kırmızı işaretli alanları düzeltin.",
    );
    expect(invalidMessage(["variants"])).toContain("Varyantlar sekmesindeki");
  });
  it("sunucu mesajını korur ve nerede olduğunu ekler", () => {
    expect(invalidMessage(["variants"], "SKU tekrar ediyor")).toBe(
      "SKU tekrar ediyor (Varyantlar sekmesindeki kırmızı işaretli alanları düzeltin.)",
    );
  });
  it("sunucunun genel 'işaretli alanları kontrol edin' mesajını tekrarlamaz", () => {
    expect(
      invalidMessage(["variants"], "Lütfen işaretli alanları kontrol edin"),
    ).toBe(
      "Eksik veya hatalı alanlar var. Varyantlar sekmesindeki kırmızı işaretli alanları düzeltin.",
    );
  });
  it("sekme yoksa ayrıntıyı ya da genel mesajı verir", () => {
    expect(invalidMessage([], "Kaydedilemedi, tekrar deneyin")).toBe(
      "Kaydedilemedi, tekrar deneyin",
    );
    expect(invalidMessage([])).toBe("Kaydedilemedi");
  });
});

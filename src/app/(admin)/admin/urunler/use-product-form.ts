"use client";

import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import type {
  EditableProduct,
  FormReferences,
} from "@/modules/admin/catalog/product-admin.repository";
import { generateCombinations } from "@/modules/admin/catalog/product.schema";
import { slugify } from "@/shared/slug";
import { saveProductAction } from "./actions";
import {
  invalidMessage,
  tabsWithErrors,
  validateBasics,
  type ProductTab,
} from "./product-form-errors";
import {
  addRow,
  baseSkuFrom,
  canDisableAxis,
  defaultVariantRow,
  disableAxis,
  enableAxis,
  fillMissingSkus,
  removeRow,
  renameAxis,
  setRowValue,
  skuForValue,
  validateRows,
  type OptionRow,
  type RowIssues,
  type VariantRow,
  type VariantState,
} from "./variant-rows";

export type { OptionRow, VariantRow };

export interface ImageRow {
  url: string;
  alt: string;
  forOption: string; // "Renk\u0000Siyah" veya ""
}

export const emptyProduct: EditableProduct = {
  id: "",
  name: "",
  slug: "",
  description: "",
  status: "DRAFT",
  categoryId: "",
  brandId: null,
  taxRate: "1",
  trackInventory: true,
  isFeatured: false,
  desi: null,
  weightGram: null,
  seoTitle: "",
  seoDescription: "",
  ingredients: "",
  allergens: "",
  shelfLife: "",
  attributeValueIds: [],
  options: [],
  variants: [],
  images: [],
};

export function comboKey(
  options: OptionRow[],
  values: Record<string, string>,
): string {
  return options.map((option) => values[option.name.trim()] ?? "").join("|");
}

export function parseValues(raw: string): string[] {
  return [
    ...new Set(
      raw
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean),
    ),
  ];
}

export interface UseProductFormProps {
  product?: EditableProduct;
  references: FormReferences;
  mode: "create" | "edit";
  /** Kaydetme hatalı alanlar yüzünden durunca ilk hatalı sekme bildirilir. */
  onInvalid?: (tab: ProductTab) => void;
}

export function useProductForm({
  product,
  references,
  mode,
  onInvalid,
}: UseProductFormProps) {
  const initial = product ?? emptyProduct;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);

  const [name, setName] = useState(initial.name);
  const [slug, setSlug] = useState(mode === "edit" ? initial.slug : "");
  const slugManualRef = useRef(false);
  const [description, setDescription] = useState(initial.description ?? "");
  const [status, setStatus] = useState(initial.status);
  const [categoryId, setCategoryId] = useState(initial.categoryId);
  const [brandId, setBrandId] = useState(initial.brandId ?? "");
  const [taxRate, setTaxRate] = useState(initial.taxRate);
  const [trackInventory, setTrackInventory] = useState(initial.trackInventory);
  const [isFeatured, setIsFeatured] = useState(initial.isFeatured);
  const [desi, setDesi] = useState(initial.desi ?? "");
  const [weightGram, setWeightGram] = useState(
    initial.weightGram === null ? "" : String(initial.weightGram),
  );
  const [seoTitle, setSeoTitle] = useState(initial.seoTitle ?? "");
  const [seoDescription, setSeoDescription] = useState(
    initial.seoDescription ?? "",
  );
  const [ingredients, setIngredients] = useState(initial.ingredients ?? "");
  const [allergens, setAllergens] = useState(initial.allergens ?? "");
  const [shelfLife, setShelfLife] = useState(initial.shelfLife ?? "");
  const [attributeValueIds, setAttributeValueIds] = useState<string[]>(
    initial.attributeValueIds,
  );
  const [options, setOptions] = useState<OptionRow[]>(
    initial.options.map((o) => ({ name: o.name, values: o.values.join(", ") })),
  );
  const [variants, setVariants] = useState<VariantRow[]>(() =>
    initial.variants.length === 0
      ? [defaultVariantRow()]
      : initial.variants.map((v) => ({
          id: v.id,
          sku: v.sku,
          barcode: v.barcode ?? "",
          price: v.price,
          compareAtPrice: v.compareAtPrice ?? "",
          stockQuantity: String(v.stockQuantity),
          isActive: v.isActive,
          optionValues: v.optionValues,
        })),
  );
  const [images, setImages] = useState<ImageRow[]>(
    initial.images.map((image) => ({
      url: image.url,
      alt: image.alt ?? "",
      forOption: image.forOption
        ? `${image.forOption.option}\u0000${image.forOption.value}`
        : "",
    })),
  );

  const [uploadError, setUploadError] = useState<string | null>(null);

  async function uploadImage(file: File, index: number) {
    setUploadError(null);
    // Dosya kırpma dialogunda zaten optimize edilmiş gelir.
    const body = new FormData();
    body.set("file", file);

    try {
      const response = await fetch("/admin/yukle", { method: "POST", body });
      const result = (await response.json()) as {
        url?: string;
        error?: string;
      };
      if (!response.ok || !result.url) {
        setUploadError(result.error ?? "Yükleme başarısız");
        return;
      }
      const url = result.url;
      setImages((rows) =>
        rows.map((row, i) => (i === index ? { ...row, url } : row)),
      );
    } catch {
      setUploadError("Yükleme başarısız, bağlantınızı kontrol edin");
    }
  }

  const parsedOptions = useMemo(
    () =>
      options
        .map((option) => ({
          name: option.name.trim(),
          values: parseValues(option.values),
        }))
        .filter((option) => option.name && option.values.length > 0),
    [options],
  );

  /**
   * Seçeneklerden varyant satırlarını (fiyat alanları dahil) üretir/günceller.
   * Var olan satırlar (kimlik, fiyat, stok) korunur; yalnızca yeni kombinasyonlar eklenir.
   * Seçenek alanlarından çıkılınca (blur) ve "Listeyi Yenile" ile çalışır; her tuş
   * vuruşunda çalışmaz, çünkü yazarken ara değerler satırları silip fiyatı kaybettirirdi.
   */
  function generateVariants() {
    const combos = generateCombinations(parsedOptions);
    const generatedBase = baseSkuFrom(slug, name);

    setVariants((current) => {
      const existing = new Map(
        current.map((v) => [comboKey(options, v.optionValues), v]),
      );
      const basePrice = current[0]?.price ?? "";

      return combos.map((combo) => {
        const found = existing.get(comboKey(options, combo));
        if (found) return { ...found, optionValues: combo };

        const suffix = Object.values(combo)
          .map((value) => skuForValue("", value).replace(/^-/, ""))
          .filter(Boolean)
          .join("-");
        return {
          sku: suffix ? `${generatedBase}-${suffix}` : generatedBase,
          barcode: "",
          price: basePrice,
          compareAtPrice: "",
          stockQuantity: "0",
          isActive: true,
          optionValues: combo,
        };
      });
    });
  }

  /** Alan düzenlenince o alanın eski hata işareti kalkar (kaydedince yeniden denetlenir). */
  function clearFieldError(key: string) {
    setFieldErrors((current) => {
      if (!(key in current)) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }
  function clearing<T>(setter: (value: T) => void, key: string) {
    return (value: T) => {
      setter(value);
      clearFieldError(key);
    };
  }

  /** Sade varyant düzenleyicisi; yalnızca 2+ seçenek eksenli ürünler eski düzenleyiciyi kullanır. */
  const simpleVariants = options.length <= 1;
  const [variantIssues, setVariantIssues] = useState<Record<number, RowIssues>>(
    {},
  );
  const baseSku = baseSkuFrom(slug, name);

  function applyVariantState(change: (state: VariantState) => VariantState) {
    const next = change({ options, variants });
    setOptions(next.options);
    setVariants(next.variants);
    setVariantIssues({});
    setFieldErrors((current) =>
      Object.fromEntries(
        Object.entries(current).filter(
          ([key]) => !key.startsWith("variants") && !key.startsWith("options"),
        ),
      ),
    );
  }

  const variantEditor = {
    addRow: (value?: string) =>
      applyVariantState((state) => addRow(state, baseSku, value)),
    setRowValue: (index: number, value: string) =>
      applyVariantState((state) => setRowValue(state, baseSku, index, value)),
    renameAxis: (newName: string) =>
      applyVariantState((state) => renameAxis(state, newName)),
    removeRow: (index: number) =>
      applyVariantState((state) => removeRow(state, index)),
    enableAxis: () => applyVariantState((state) => enableAxis(state, baseSku)),
    disableAxis: () => applyVariantState((state) => disableAxis(state)),
    canDisableAxis: canDisableAxis({ options, variants }),
  };

  function updateVariant(index: number, patch: Partial<VariantRow>) {
    setVariants((rows) =>
      rows.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    );
    // Düzenlenen alanın eski hata işareti kalkar (yeniden kaydedince tekrar denetlenir).
    for (const field of ["price", "compareAtPrice", "stockQuantity", "sku"]) {
      if (field in patch) clearFieldError(`variants.${index}.${field}`);
    }
    setVariantIssues((current) => {
      const issues = current[index];
      if (!issues) return current;
      const next = { ...issues };
      if ("price" in patch) delete next.price;
      if ("compareAtPrice" in patch) delete next.compareAtPrice;
      if ("stockQuantity" in patch) delete next.stockQuantity;
      const rest = { ...current };
      delete rest[index];
      return Object.keys(next).length > 0 ? { ...rest, [index]: next } : rest;
    });
  }

  function toggleAttribute(valueId: string) {
    setAttributeValueIds((ids) =>
      ids.includes(valueId)
        ? ids.filter((id) => id !== valueId)
        : [...ids, valueId],
    );
  }

  function submit() {
    setError(null);
    setSaved(false);

    // İstemci denetimi: temel alanlar ve (sade düzenleyicideki) varyantlar birlikte
    // kontrol edilir; hepsi tek mesajda, hangi sekmede olduğuyla bildirilir.
    let submitVariants = variants;
    const basicErrors = validateBasics({ name, categoryId });
    let issues: Record<number, RowIssues> = {};
    if (simpleVariants) {
      // SKU girilmediyse ürün adından önerilir (tek alan eksikliği yüzünden kayıt düşmesin).
      const filled = fillMissingSkus({ options, variants }, baseSku);
      // Üretilen SKU yalnızca bu kayıtta kullanılır (ekranda dondurulmaz): ürün adı
      // sonradan değişirse öneri de güncel adla yeniden üretilir.
      submitVariants = filled.variants;
      issues = validateRows(filled);
    }
    setVariantIssues(issues);
    const hasVariantIssues = Object.keys(issues).length > 0;
    if (Object.keys(basicErrors).length > 0 || hasVariantIssues) {
      setFieldErrors(basicErrors);
      const tabs = tabsWithErrors(basicErrors, hasVariantIssues);
      setError(invalidMessage(tabs));
      if (tabs[0]) onInvalid?.(tabs[0]);
      return;
    }

    const payload = {
      name,
      slug,
      description,
      status,
      categoryId,
      brandId,
      taxRate,
      trackInventory,
      isFeatured,
      desi,
      weightGram,
      seoTitle,
      seoDescription,
      ingredients,
      allergens,
      shelfLife,
      attributeValueIds,
      options: parsedOptions,
      variants: submitVariants.map((variant) => ({
        id: variant.id,
        sku: variant.sku,
        barcode: variant.barcode,
        price: variant.price,
        compareAtPrice: variant.compareAtPrice,
        stockQuantity: variant.stockQuantity,
        isActive: variant.isActive,
        optionValues: variant.optionValues,
      })),
      images: images
        .filter((image) => image.url.trim())
        .map((image) => {
          const [option, value] = image.forOption.split("\u0000");
          return {
            url: image.url,
            alt: image.alt,
            forOption:
              image.forOption && option && value ? { option, value } : null,
          };
        }),
    };

    startTransition(async () => {
      const result = await saveProductAction(
        mode === "edit" ? initial.id : null,
        payload,
      );
      if (!result.ok) {
        const serverErrors = result.fieldErrors ?? {};
        const tabs = tabsWithErrors(serverErrors);
        setError(
          tabs.length > 0
            ? invalidMessage(tabs, result.error)
            : (result.error ?? "Kaydedilemedi"),
        );
        setFieldErrors(serverErrors);
        if (tabs[0]) onInvalid?.(tabs[0]);
        return;
      }

      setFieldErrors({});
      if (mode === "create" && result.id) {
        router.push(`/admin/urunler/${result.id}`);
      } else {
        setSaved(true);
        router.refresh();
      }
    });
  }

  const imageOptionChoices = parsedOptions.flatMap((option) =>
    option.values.map((value) => ({
      key: `${option.name}\u0000${value}`,
      label: `${option.name}: ${value}`,
    })),
  );

  return {
    references,
    pending,
    error,
    fieldErrors,
    saved,
    name,
    setName: (nextName: string) => {
      clearing(setName, "name")(nextName);
      if (!slugManualRef.current) {
        clearing(setSlug, "slug")(slugify(nextName));
      }
    },
    slug,
    setSlug: (nextSlug: string) => {
      slugManualRef.current = nextSlug.trim().length > 0;
      clearing(setSlug, "slug")(nextSlug);
    },
    description,
    setDescription: clearing(setDescription, "description"),
    status,
    setStatus: clearing(setStatus, "status"),
    categoryId,
    setCategoryId: clearing(setCategoryId, "categoryId"),
    brandId,
    setBrandId: clearing(setBrandId, "brandId"),
    taxRate,
    setTaxRate: clearing(setTaxRate, "taxRate"),
    trackInventory,
    setTrackInventory,
    isFeatured,
    setIsFeatured,
    desi,
    setDesi: clearing(setDesi, "desi"),
    weightGram,
    setWeightGram: clearing(setWeightGram, "weightGram"),
    seoTitle,
    setSeoTitle: clearing(setSeoTitle, "seoTitle"),
    seoDescription,
    setSeoDescription: clearing(setSeoDescription, "seoDescription"),
    ingredients,
    setIngredients: clearing(setIngredients, "ingredients"),
    allergens,
    setAllergens: clearing(setAllergens, "allergens"),
    shelfLife,
    setShelfLife: clearing(setShelfLife, "shelfLife"),
    attributeValueIds,
    toggleAttribute,
    options,
    setOptions,
    simpleVariants,
    variantEditor,
    variantIssues,
    skuPrefix: baseSku,
    variants,
    updateVariant,
    generateVariants,
    images,
    setImages,
    uploadImage,
    uploadError,
    imageOptionChoices,
    submit,
  };
}

export type ProductFormState = ReturnType<typeof useProductForm>;

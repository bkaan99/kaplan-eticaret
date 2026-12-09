"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";
import { EASE_OUT } from "@/components/motion/motion";
import type { ProductDetail } from "@/modules/catalog/catalog.types";
import { formatMoney } from "@/shared/money";
import { useProductView } from "./use-product-view";
import { ProductGallery } from "./product-gallery";
import { ProductOptions } from "./product-options";
import { ProductPurchaseActions } from "./product-purchase-actions";
import { ProductAccordions } from "./product-accordions";

export function ProductView({
  product,
  wishlistEnabled,
  highlights,
  shippingInfo,
}: {
  product: ProductDetail;
  wishlistEnabled: boolean;
  /** Sepet butonunun altında gösterilen güven maddeleri */
  highlights?: ReactNode;
  /** "Kargo ve iade" bölümünün içeriği */
  shippingInfo?: ReactNode;
}) {
  const state = useProductView(product);
  const { variant } = state;

  const discountPct =
    variant?.compareAtPrice && Number(variant.compareAtPrice) > Number(variant.price)
      ? Math.round(
          ((Number(variant.compareAtPrice) - Number(variant.price)) /
            Number(variant.compareAtPrice)) *
            100,
        )
      : null;

  return (
    <div className="grid items-start gap-8 md:grid-cols-12 lg:gap-12">
      {/* Sol Sütun: Ürün Görsel Galerisi (Masaüstünde Sabit) */}
      <div className="md:col-span-6 lg:col-span-6 md:sticky md:top-24">
        <ProductGallery state={state} />
      </div>

      {/* Sağ Sütun: Başlık, Fiyat, Seçenekler ve Satın Alma */}
      <motion.div
        className="flex flex-col gap-6 md:col-span-6 lg:col-span-6"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.08, ease: EASE_OUT }}
      >
        <div className="flex flex-col gap-2">
          {product.brand?.name ? (
            <span className="text-xs font-medium tracking-wide text-slate-500 uppercase">
              {product.brand.name}
            </span>
          ) : null}
          <h1 className="font-display text-3xl leading-tight font-bold tracking-tight text-slate-900 sm:text-4xl">
            {product.name}
          </h1>
          {product.attributes.length > 0 ? (
            <ul className="mt-1 flex flex-wrap gap-1.5">
              {product.attributes.flatMap((attribute) =>
                attribute.values.map((value) => (
                  <li
                    key={`${attribute.name}-${value}`}
                    className="rounded-full border border-slate-200 px-2.5 py-0.5 text-xs text-slate-600"
                  >
                    {value}
                  </li>
                )),
              )}
            </ul>
          ) : null}
        </div>

        {!product.priceVisible ? (
          <p className="rounded-2xl border border-border bg-white p-4 text-sm">
            Fiyatları görmek için bayi girişi yapın.{" "}
            <a href="/giris" className="underline">
              Giriş yap
            </a>{" "}
            veya{" "}
            <a href="/bayi-basvuru" className="underline">
              bayi olun
            </a>
            .
          </p>
        ) : variant ? (
          <div className="flex flex-col gap-1 border-b border-slate-200/80 pb-5">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <motion.span
                key={variant.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, ease: EASE_OUT }}
                className={`text-3xl font-bold tabular-nums ${variant.compareAtPrice ? "text-brand-pepper" : "text-primary"}`}
              >
                {formatMoney(variant.price, variant.currency)}
              </motion.span>
              {variant.compareAtPrice ? (
                <span className="text-base text-slate-400 line-through tabular-nums">
                  {formatMoney(variant.compareAtPrice, variant.currency)}
                </span>
              ) : null}
              {discountPct ? (
                <span className="text-xs font-bold text-brand-pepper">
                  -%{discountPct}
                </span>
              ) : null}
            </div>
            <p className="text-xs text-slate-500">
              KDV dahil{!variant.inStock ? " · Tükendi" : ""}
            </p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Fiyatı görmek için seçenekleri belirleyin.
          </p>
        )}

        <ProductOptions product={product} state={state} />

        <ProductPurchaseActions
          product={product}
          state={state}
          wishlistEnabled={wishlistEnabled}
          highlights={highlights}
        />

        <ProductAccordions product={product} shippingInfo={shippingInfo} />
      </motion.div>
    </div>
  );
}

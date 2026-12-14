import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AccessDenied } from "@/components/admin/access-denied";
import { AdminLoading } from "@/components/admin/admin-list";
import { PageHeader } from "@/components/admin/page-header";
import { buttonVariants } from "@/components/ui/button";
import { getProductAdminService } from "@/modules/admin/container";
import { adminPage } from "@/modules/admin/guard";
import { PERMISSIONS } from "@/shared/permissions";
import { ProductSortEditor } from "./product-sort-editor";

export const metadata: Metadata = { title: "Ürün sıralama" };

async function SortContent({
  searchParams,
}: Pick<PageProps<"/admin/urunler/siralama">, "searchParams">) {
  const user = await adminPage(PERMISSIONS.PRODUCT_READ);
  if (!user) return <AccessDenied />;

  const service = getProductAdminService();
  const params = await searchParams;
  const rawCategory =
    typeof params["kategori"] === "string" ? params["kategori"] : "";
  const references = await service.references();
  const categoryId = references.categories.some((item) => item.id === rawCategory)
    ? rawCategory
    : null;
  const products = await service.listForSort(categoryId ?? undefined);
  const canWrite = user.permissions.includes(PERMISSIONS.PRODUCT_WRITE);

  return (
    <>
      <PageHeader
        title="Ürün sıralama"
        description="Vitrindeki Önerilen sırasını belirleyin. Müşteri fiyat veya isim seçerse o sıra kullanılır."
        actions={
          <Link
            href="/admin/urunler"
            className={buttonVariants({ variant: "outline" })}
          >
            Ürünlere dön
          </Link>
        }
      />

      <form
        action="/admin/urunler/siralama"
        className="mb-4 flex flex-wrap items-end gap-2"
      >
        <label className="flex min-w-56 flex-col gap-1 text-[12px] font-medium text-slate-600">
          Kategori
          <select
            name="kategori"
            defaultValue={categoryId ?? ""}
            className="h-10 rounded-lg border border-slate-200 bg-white px-2.5 text-[13px] text-slate-700 outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 sm:h-9"
          >
            <option value="">Tüm ürünler</option>
            {references.categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className="h-10 rounded-lg bg-slate-900 px-3.5 text-[13px] font-medium text-white hover:bg-slate-800 sm:h-9"
        >
          Göster
        </button>
      </form>

      <ProductSortEditor
        key={`${categoryId ?? "all"}:${products.map((item) => item.id).join(",")}`}
        categoryId={categoryId}
        products={products}
        canWrite={canWrite}
      />
    </>
  );
}

export default function ProductSortPage({
  searchParams,
}: PageProps<"/admin/urunler/siralama">) {
  return (
    <Suspense fallback={<AdminLoading label="Sıralama yükleniyor…" />}>
      <SortContent searchParams={searchParams} />
    </Suspense>
  );
}

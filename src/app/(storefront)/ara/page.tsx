import type { Metadata } from "next";
import { Suspense } from "react";
import {
  FilterPanel,
  hasVisibleFilters,
} from "@/components/storefront/filter-panel";
import { MobileFilterDrawer } from "@/components/storefront/mobile-filter-drawer";
import { Pagination } from "@/components/storefront/pagination";
import { ProductGrid } from "@/components/storefront/product-grid";
import { SortLinks } from "@/components/storefront/sort-links";
import { getRequestPricing } from "@/modules/b2b/pricing-identity";
import { catalogService } from "@/modules/catalog/container";
import {
  applyListingFilterSettings,
  parseListQuery,
  toSearchString,
} from "@/modules/catalog/query-params";
import { getCachedListingFilterSettings } from "@/modules/settings/cached";
import { absoluteUrl } from "@/shared/site-url";

export async function generateMetadata({
  searchParams,
}: PageProps<"/ara">): Promise<Metadata> {
  const query = parseListQuery(await searchParams);
  const isSearch = Boolean(query.search && query.search.trim().length > 0);
  const hasFilters = Boolean(
    (query.sort && query.sort !== "manual") ||
    (query.brandSlugs && query.brandSlugs.length > 0) ||
    (query.attributeFilters &&
      Object.keys(query.attributeFilters).length > 0) ||
    query.minPrice !== undefined ||
    query.maxPrice !== undefined,
  );

  const page = query.page ?? 1;

  if (isSearch) {
    return {
      title: `“${query.search}” Arama Sonuçları`,
      alternates: { canonical: absoluteUrl("/ara") },
      robots: { index: false, follow: true },
    };
  }

  const title = page > 1 ? `Tüm Ürünler - Sayfa ${page}` : "Tüm Ürünler";
  const description =
    "Kaplan Turşu ürünlerinin tamamını keşfedin: doğal fermente turşular, şalgam ve özel karışımlar.";

  return {
    title,
    description,
    // Sayfalama otoritesini bölmemek için canonical her zaman /ara.
    alternates: { canonical: absoluteUrl("/ara") },
    robots:
      hasFilters || page > 1
        ? { index: false, follow: true }
        : { index: true, follow: true },
    openGraph: {
      title,
      description,
      type: "website",
    },
  };
}

async function SearchContent({
  searchParams,
}: Pick<PageProps<"/ara">, "searchParams">) {
  const filterSettings = await getCachedListingFilterSettings();
  const query = applyListingFilterSettings(
    parseListQuery(await searchParams),
    filterSettings,
  );
  const isSearch = Boolean(query.search && query.search.trim().length > 0);
  const result = await catalogService.list(query, await getRequestPricing());
  const showFilters = hasVisibleFilters(
    result.attributeFacets,
    result.brandFacet,
    filterSettings,
  );

  const title = isSearch
    ? `“${query.search}” için ${result.total} sonuç`
    : `Tüm Ürünler (${result.total} ürün)`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {!isSearch ? (
          <p className="text-sm text-muted-foreground">
            Geleneksel fermantasyon yöntemiyle hazırlanan tüm doğal turşularımız
            ve lezzetlerimiz.
          </p>
        ) : null}
      </div>
      <div
        className={`grid gap-8 ${showFilters ? "lg:grid-cols-[240px_1fr]" : ""}`}
      >
        {showFilters ? (
          <aside className="hidden lg:block" aria-label="Filtreler">
            <FilterPanel
              action="/ara"
              query={query}
              attributeFacets={result.attributeFacets}
              brandFacet={result.brandFacet}
              showBrand={filterSettings.brand}
              showPrice={filterSettings.price}
            />
          </aside>
        ) : null}
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {showFilters ? (
              <MobileFilterDrawer>
                <FilterPanel
                  action="/ara"
                  query={query}
                  attributeFacets={result.attributeFacets}
                  brandFacet={result.brandFacet}
                  showBrand={filterSettings.brand}
                  showPrice={filterSettings.price}
                />
              </MobileFilterDrawer>
            ) : null}
            <SortLinks basePath="/ara" query={query} />
          </div>
          {result.items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border py-16 text-center">
              <p className="text-muted-foreground">
                {isSearch
                  ? "Aradığınız kriterlere uygun ürün bulunamadı."
                  : "Henüz listelenecek ürün bulunmuyor."}
              </p>
            </div>
          ) : (
            <>
              <ProductGrid products={result.items} />
              <Pagination
                page={result.page}
                totalPages={result.totalPages}
                hrefFor={(page) => `/ara${toSearchString(query, { page })}`}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function SearchPage({ searchParams }: PageProps<"/ara">) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Yükleniyor...</p>}>
      <SearchContent searchParams={searchParams} />
    </Suspense>
  );
}

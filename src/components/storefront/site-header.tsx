import Link from "next/link";
import { Suspense } from "react";
import { isFeatureEnabled } from "@/config/features";
import { storefrontContact } from "@/config/storefront-contact";
import { getCategoryTree } from "@/modules/catalog/cached";
import { getCachedMenu } from "@/modules/content/cached";
import {
  getCachedContactSettings,
  getCachedShippingSettings,
} from "@/modules/settings/cached";
import { formatMoney } from "@/shared/money";
import { HeaderNav } from "./header-nav";
import { BidonThumb, HeartIcon, TruckIcon } from "./icons";
import { Logo } from "./logo";
import { MobileNav } from "./mobile-nav";
import { SearchForm } from "./search-form";
import {
  StorefrontShellActions,
  StorefrontShellProvider,
} from "./storefront-shell";

async function MobileNavContainer() {
  const [tree, extra, contact, shipping] = await Promise.all([
    getCategoryTree(),
    getCachedMenu("header"),
    getCachedContactSettings(),
    getCachedShippingSettings(),
  ]);

  return (
    <MobileNav
      categories={tree}
      extraItems={extra.map((item) => ({ label: item.label, url: item.url }))}
      sitePhone={storefrontContact.phone}
      sitePhoneTel={storefrontContact.phoneTel}
      siteEmail={contact.email}
      workingHours={contact.workingHours ?? undefined}
      freeShippingThreshold={shipping.freeShippingThreshold}
      wishlistEnabled={isFeatureEnabled("wishlist")}
      b2bEnabled={isFeatureEnabled("b2b")}
    />
  );
}

async function CategoryNav() {
  const [tree, extra] = await Promise.all([
    getCategoryTree(),
    getCachedMenu("header"),
  ]);

  return (
    <HeaderNav
      items={[
        { href: "/ara", label: "Tüm Ürünler" },
        ...tree.map((category) => ({
          href: `/kategori/${category.slug}`,
          label: category.name,
        })),
        ...extra.map((item) => ({ href: item.url, label: item.label })),
      ]}
    />
  );
}

function BuilderLink() {
  return (
    <Link
      href="/kendi-tursunu-yap"
      className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full bg-primary py-1 pr-4 pl-2 text-[13px] font-extrabold whitespace-nowrap text-white transition-colors hover:bg-brand-dark"
    >
      <BidonThumb width={16} height={20} />
      Kendi Turşunu Yap
    </Link>
  );
}

function WholesaleLink() {
  return (
    <Link
      href="/toptan"
      className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full border border-primary/20 bg-primary/5 py-1 pr-4 pl-2.5 text-[13px] font-extrabold whitespace-nowrap text-primary transition-colors hover:border-primary/40 hover:bg-primary/10"
    >
      <TruckIcon width={16} height={16} />
      Toptan Teklif
    </Link>
  );
}

const iconLinkClass =
  "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-primary transition-colors hover:bg-primary/5";

const secondaryLinkClass =
  "rounded-full px-2.5 py-2 text-[13px] font-bold whitespace-nowrap text-primary transition-colors hover:text-brand-dark hover:underline";

async function FreeShippingBanner() {
  const shipping = await getCachedShippingSettings();
  return (
    <div className="bg-brand-dark text-white">
      <div className="mx-auto flex max-w-6xl items-center justify-center gap-2 px-4 py-1.5 text-center text-xs font-medium">
        <TruckIcon width={14} height={14} className="shrink-0 text-amber-300" />
        <p className="text-white/90">
          <strong className="font-bold text-white">
            {formatMoney(shipping.freeShippingThreshold)}
          </strong>{" "}
          ve üzeri siparişlerde{" "}
          <strong className="font-bold text-amber-300">kargo ücretsiz</strong>
        </p>
      </div>
    </div>
  );
}

export async function SiteHeader() {
  return (
    <>
      {/* Üst duyuru bandı: sayfayla birlikte kayar; D1 çağrısı Suspense içinde */}
      <Suspense
        fallback={
          <div className="bg-brand-dark text-white">
            <div className="mx-auto flex max-w-6xl items-center justify-center px-4 py-1.5 text-xs">
              &nbsp;
            </div>
          </div>
        }
      >
        <FreeShippingBanner />
      </Suspense>

      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        {/* Satır 1: logo (sol) · arama (orta) · aksiyonlar (sağ). Tam genişlik;
            dar ekranda arama alt satıra iner. */}
        <div className="mx-auto grid w-full max-w-[1600px] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 px-4 py-3 md:grid-cols-[minmax(0,1fr)_minmax(0,40rem)_minmax(0,1fr)] md:gap-x-6 lg:px-8 2xl:px-12">
          <div className="justify-self-start">
            <Logo showBadge />
          </div>
          <SearchForm className="order-last col-span-2 w-full min-w-0 md:order-none md:col-span-1" />
          <div className="flex shrink-0 items-center gap-0.5 justify-self-end sm:gap-1">
            <Link
              href="/siparis-sorgula"
              className={`${iconLinkClass} max-md:hidden`}
              aria-label="Sipariş takibi"
              title="Sipariş takibi"
            >
              <TruckIcon />
            </Link>
            {isFeatureEnabled("wishlist") ? (
              <Link
                href="/favoriler"
                className={`${iconLinkClass} max-md:hidden`}
                aria-label="Favoriler"
                title="Favoriler"
              >
                <HeartIcon />
              </Link>
            ) : null}
            {/* Sepet/hesap/admin — tek shell isteği; mobilde Admin hamburger içinde */}
            <StorefrontShellProvider>
              <div className="flex items-center gap-0.5 sm:gap-1">
                <StorefrontShellActions accountClassName={iconLinkClass} />
              </div>
              <Suspense fallback={<div className="h-10 w-10 md:hidden" />}>
                <MobileNavContainer />
              </Suspense>
            </StorefrontShellProvider>
          </div>
        </div>

        {/* Satır 2: öne çıkan bağlantılar · kategoriler · mağaza ve iletişim */}
        <div className="hidden border-t border-slate-100 md:block">
          <div className="mx-auto flex w-full max-w-[1600px] items-center gap-2 px-4 py-1.5 lg:px-8 2xl:px-12">
            <div className="flex shrink-0 items-center gap-2">
              <BuilderLink />
              <WholesaleLink />
            </div>
            <div className="min-w-0 flex-1">
              <Suspense fallback={<div className="h-9" />}>
                <CategoryNav />
              </Suspense>
            </div>
            <div className="hidden shrink-0 items-center lg:flex">
              <a
                href={storefrontContact.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={secondaryLinkClass}
              >
                Mağazamız
              </a>
              <Link href="/iletisim" className={secondaryLinkClass}>
                İletişim
              </Link>
            </div>
          </div>
        </div>
      </header>
    </>
  );
}

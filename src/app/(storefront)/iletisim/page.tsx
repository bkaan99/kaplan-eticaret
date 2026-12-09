import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/storefront/json-ld";
import {
  ArrowRightIcon,
  ClockIcon,
  LeafIcon,
  MailIcon,
  MapPinIcon,
  PhoneIcon,
  TruckIcon,
  WhatsAppIcon,
} from "@/components/storefront/icons";
import { siteConfig } from "@/config/site.config";
import { storefrontContact } from "@/config/storefront-contact";
import { getCachedContactSettings } from "@/modules/settings/cached";
import { absoluteUrl } from "@/shared/site-url";
import { ContactForm } from "./contact-form";

export const metadata: Metadata = {
  title: "İletişim & Fabrika Satış Mağazası",
  description: `${siteConfig.name} iletişim bilgileri, telefon, WhatsApp destek hattı, fabrika satış mağazası adresi ve iletişim formu.`,
  alternates: { canonical: absoluteUrl("/iletisim") },
  openGraph: {
    title: `İletişim & Fabrika Satış Mağazası | ${siteConfig.name}`,
    description: `${siteConfig.name} iletişim bilgileri, telefon, WhatsApp destek hattı, fabrika satış mağazası adresi ve iletişim formu.`,
    url: absoluteUrl("/iletisim"),
    type: "website",
    images: [
      {
        url: absoluteUrl("/images/hero/hero-tursu-kavanozlar.jpg"),
        width: 1200,
        height: 630,
        alt: `${siteConfig.name} İletişim & Fabrika Satış Mağazası`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `İletişim & Fabrika Satış Mağazası | ${siteConfig.name}`,
    description: `${siteConfig.name} telefon, WhatsApp, adres ve iletişim formu.`,
    images: [absoluteUrl("/images/hero/hero-tursu-kavanozlar.jpg")],
  },
};

export default async function ContactPage() {
  const contact = await getCachedContactSettings();

  const phoneDisplay = contact.phone || storefrontContact.phone;
  const phoneTel = contact.phone
    ? contact.phone.replace(/\s/g, "")
    : storefrontContact.phoneTel;

  const whatsappDisplay = contact.whatsapp || storefrontContact.phone;
  const whatsappHref = `https://wa.me/${(
    contact.whatsapp || storefrontContact.phoneTel
  ).replace(/\D/g, "")}?text=${encodeURIComponent(
    "Merhaba, Kaplan Turşu ürünleri hakkında bilgi almak istiyorum.",
  )}`;

  const emailDisplay = contact.email || siteConfig.contact.email;
  const addressDisplay = contact.address || storefrontContact.address;
  const workingHours = contact.workingHours;
  const { latitude, longitude } = storefrontContact.geo;
  const mapEmbedUrl = `https://www.google.com/maps?q=${latitude},${longitude}&z=16&hl=tr&output=embed`;

  return (
    <>
      {/* Schema.org BreadcrumbList */}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            {
              "@type": "ListItem",
              position: 1,
              name: "Ana Sayfa",
              item: absoluteUrl("/"),
            },
            {
              "@type": "ListItem",
              position: 2,
              name: "İletişim",
              item: absoluteUrl("/iletisim"),
            },
          ],
        }}
      />

      {/* Schema.org ContactPage & LocalBusiness */}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ContactPage",
          name: `İletişim - ${siteConfig.name}`,
          url: absoluteUrl("/iletisim"),
          mainEntity: {
            "@type": ["Store", "LocalBusiness"],
            name: siteConfig.name,
            telephone: phoneDisplay,
            email: emailDisplay,
            priceRange: "₺₺",
            logo: absoluteUrl("/images/logo/kaplan-badge-logo.jpg"),
            image: [
              absoluteUrl("/images/hero/hero-tursu-kavanozlar.jpg"),
              absoluteUrl("/images/logo/kaplan-badge-logo.jpg"),
            ],
            address: {
              "@type": "PostalAddress",
              ...storefrontContact.postalAddress,
            },
            geo: {
              "@type": "GeoCoordinates",
              ...storefrontContact.geo,
            },
            hasMap: storefrontContact.mapsUrl,
            openingHoursSpecification: {
              "@type": "OpeningHoursSpecification",
              dayOfWeek: [...storefrontContact.openingHours.daysOfWeek],
              opens: storefrontContact.openingHours.opens,
              closes: storefrontContact.openingHours.closes,
            },
            sameAs: [
              storefrontContact.instagramUrl,
              storefrontContact.trendyolUrl,
            ],
          },
        }}
      />

      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 py-4 sm:py-8">
        {/* Üst Koyu Yeşil Hero Şeridi */}
        <div className="relative overflow-hidden rounded-3xl bg-primary px-6 py-8 text-white shadow-lg shadow-primary/10 sm:px-10 sm:py-10">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-xs font-bold text-amber-300">
                <LeafIcon width={13} height={13} />
                Doğrudan Üreticiden
              </span>
              <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
                İletişim &amp; Fabrika Satış Mağazası
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-white/80 sm:text-base">
                Geleneksel ev usulü Çubuk turşularımız, toptan/restoran sipariş
                talepleriniz veya aklınıza takılan tüm sorular için bize
                dilediğiniz kanaldan ulaşabilirsiniz.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href={`tel:${phoneTel}`}
                className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-xs font-bold text-primary transition hover:bg-slate-100"
              >
                <PhoneIcon width={15} height={15} />
                <span>{phoneDisplay}</span>
              </a>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-[#25d366] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#20ba5a]"
              >
                <WhatsAppIcon width={16} height={16} />
                <span>WhatsApp Destek</span>
              </a>
              <a
                href={storefrontContact.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/20"
              >
                <MapPinIcon width={15} height={15} />
                <span>Yol Tarifi</span>
              </a>
            </div>
          </div>
        </div>

        {/* Ana 2 Kolonlu Grid: Sol İletişim Bilgileri, Sağ Mesaj Formu */}
        <div className="grid items-start gap-8 lg:grid-cols-12">
          {/* Sol Kolon (5 Sütun) */}
          <div className="flex flex-col gap-6 lg:col-span-5">
            {/* İletişim Kanalları Kartı */}
            <div className="divide-y divide-slate-100 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
              <a
                href={`tel:${phoneTel}`}
                className="group flex items-start gap-3.5 pb-4"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-primary transition group-hover:bg-primary group-hover:text-white">
                  <PhoneIcon width={18} height={18} />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-400">
                    Telefon
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900 group-hover:text-primary">
                    {phoneDisplay}
                  </p>
                </div>
              </a>

              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-start gap-3.5 py-4"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#25d366]/15 text-[#1ca850] transition group-hover:bg-[#25d366] group-hover:text-white">
                  <WhatsAppIcon width={19} height={19} />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-400">
                    WhatsApp Destek
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900 group-hover:text-[#1ca850]">
                    {whatsappDisplay}
                  </p>
                </div>
              </a>

              <a
                href={`mailto:${emailDisplay}`}
                className="group flex items-start gap-3.5 py-4"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-primary transition group-hover:bg-primary group-hover:text-white">
                  <MailIcon width={18} height={18} />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-400">
                    E-Posta
                  </p>
                  <p className="mt-0.5 truncate text-sm font-bold text-slate-900 group-hover:text-primary">
                    {emailDisplay}
                  </p>
                </div>
              </a>

              <div className="flex items-start gap-3.5 py-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-primary">
                  <MapPinIcon width={18} height={18} />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-400">
                    Fabrika Satış Mağazası
                  </p>
                  <p className="mt-0.5 text-sm leading-relaxed font-medium text-slate-800">
                    {addressDisplay}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 pt-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-primary">
                  <ClockIcon width={18} height={18} />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-400">
                    Çalışma &amp; Ziyaret Saatleri
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">
                    {workingHours || "Pazartesi – Pazar · 09:00 – 19:00"}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Taze turşularımızı yerinde tadıp doğrudan teslim
                    alabilirsiniz.
                  </p>
                </div>
              </div>
            </div>

            {/* Toptan & Restoran Tedarik Kartı */}
            <div className="flex flex-col gap-3 rounded-3xl bg-brand-dark p-6 text-white">
              <div className="flex items-center gap-2.5">
                <TruckIcon width={20} height={20} className="text-amber-300" />
                <h2 className="text-sm font-bold text-white">
                  Toptan &amp; Restoran Siparişleri
                </h2>
              </div>
              <p className="text-xs leading-relaxed text-white/75">
                Restoranlar, oteller, lokantalar ve şarküteriler için 5 LT, 10
                LT ve 18 LT bidon ambalajlarda düzenli toptan sevkiyat
                yapıyoruz.
              </p>
              <div className="mt-1">
                <Link
                  href="/toptan"
                  className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-4 py-2 text-xs font-extrabold text-brand-dark transition hover:bg-amber-300"
                >
                  <span>Toptan Fiyat Teklifi Al</span>
                  <ArrowRightIcon width={13} height={13} />
                </Link>
              </div>
            </div>
          </div>

          {/* Sağ Kolon: İletişim Mesaj Formu (7 Sütun) */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-9 lg:col-span-7">
            <div className="mb-6">
              <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                Bize Mesaj Gönderin
              </h2>
              <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                Sorunuzu veya talebinizi aşağıdaki form ile iletin, aynı gün
                içinde size geri dönüş yapalım.
              </p>
            </div>
            <ContactForm />
          </div>
        </div>

        {/* Alt Tam Genişlik Harita Kartı */}
        <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-6 py-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2.5">
              <MapPinIcon width={18} height={18} className="text-primary" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Fabrika Satış Mağazası Konumu
                </h2>
                <p className="text-xs text-slate-500">{addressDisplay}</p>
              </div>
            </div>
            <a
              href={storefrontContact.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 self-start rounded-full bg-primary px-4 py-2 text-xs font-bold text-white transition hover:bg-brand-dark sm:self-auto"
            >
              <span>Google Haritalar&apos;da Aç</span>
              <ArrowRightIcon width={13} height={13} />
            </a>
          </div>
          <iframe
            title={`${siteConfig.name} konumu — Google Haritalar`}
            src={mapEmbedUrl}
            className="block h-72 w-full border-0 sm:h-80"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
        </div>
      </div>
    </>
  );
}

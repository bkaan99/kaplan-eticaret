import { getCachedBanners } from "@/modules/content/cached";
import type { BannerView } from "@/modules/content/content.repository";
import { HeroSlider, type HeroSlide } from "./hero-slider";

function toSlide(banner: BannerView): HeroSlide {
  return {
    id: banner.id,
    eyebrow: banner.eyebrow,
    title: banner.title,
    highlight: banner.highlight,
    description: banner.description,
    primaryCta:
      banner.linkUrl && banner.ctaLabel
        ? { label: banner.ctaLabel, href: banner.linkUrl }
        : null,
    secondaryCta:
      banner.secondaryLinkUrl && banner.secondaryCtaLabel
        ? { label: banner.secondaryCtaLabel, href: banner.secondaryLinkUrl }
        : null,
    imageUrl: banner.imageUrl,
    imageAlt: [banner.title, banner.highlight].filter(Boolean).join(" "),
  };
}

/**
 * Ana sayfanın üstündeki büyük banner. Slaytlar yönetim panelindeki
 * İçerik → Ana sayfa bannerlarından gelir (aktif ve yayın tarihi uygun olanlar).
 */
export async function HomeHero() {
  const slides = (await getCachedBanners())
    .filter((banner) => banner.placement === "HERO")
    .map(toSlide);

  if (slides.length === 0) {
    // Panelde hiç aktif slayt yoksa banner gizlenir; sayfanın H1'i korunur.
    return (
      <h1 className="sr-only">
        Kaplan Turşu — Geleneksel ev yapımı çubuk turşuları ve şalgam suyu
      </h1>
    );
  }
  return <HeroSlider slides={slides} />;
}

export type BannerPlacement = "HERO" | "PROMO";

export interface BannerRow {
  id: string;
  placement: BannerPlacement;
  title: string;
  highlight: string | null;
  eyebrow: string | null;
  description: string | null;
  imageUrl: string;
  linkUrl: string | null;
  ctaLabel: string | null;
  secondaryLinkUrl: string | null;
  secondaryCtaLabel: string | null;
  sortOrder: number;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
}

export interface PageRow {
  id: string;
  title: string;
  slug: string;
  content: string;
  isPublished: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
}

export interface MenuItemRow {
  label: string;
  url: string;
}

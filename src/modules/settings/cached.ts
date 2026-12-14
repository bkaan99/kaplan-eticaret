import { unstable_cache } from "next/cache";
import type { ShippingConfig } from "@/modules/checkout/shipping";
import { settingsService } from "./container";
import type {
  ContactSettings,
  ListingFilterSettings,
  ShippingSettings,
} from "./settings.types";

export const getCachedContactSettings: () => Promise<ContactSettings> =
  unstable_cache(
    () => settingsService.getContactSettings(),
    ["contact_settings_cache"],
    // OpenNext'te etiket önbelleği tanımlı değil: `revalidateTag` güvenilmez, bayatlık süreyle sınırlanır.
    { revalidate: 60, tags: ["settings", "contact_settings"] },
  );

export const getCachedShippingSettings: () => Promise<ShippingSettings> =
  unstable_cache(
    () => settingsService.getShippingSettings(),
    ["shipping_settings_cache"],
    { revalidate: 60, tags: ["settings", "shipping_settings"] },
  );

/** Navbar / sepet / checkout aynı kargo kaynağını kullanır. */
export const getCachedShippingConfig: () => Promise<ShippingConfig> =
  unstable_cache(
    () => settingsService.getShippingConfig(),
    ["shipping_config_cache"],
    { revalidate: 60, tags: ["settings", "shipping_settings"] },
  );

/** Kategori ve arama listelerinde hangi filtrelerin gösterileceği (panelden). */
export const getCachedListingFilterSettings: () => Promise<ListingFilterSettings> =
  unstable_cache(
    () => settingsService.getListingFilterSettings(),
    ["listing_filter_settings_cache"],
    { revalidate: 60, tags: ["settings", "listing_filter_settings"] },
  );

export interface ContactSettings {
  phone: string;
  whatsapp?: string | null;
  email: string;
  address: string;
  workingHours?: string | null;
  instagramUrl?: string | null;
  facebookUrl?: string | null;
}

export interface ShippingSettings {
  freeShippingThreshold: number;
  flatRate: number;
}

/** Ürün listelerindeki (kategori ve arama) filtrelerin görünürlüğü. */
export interface ListingFilterSettings {
  brand: boolean;
  price: boolean;
}

/**
 * Ödeme modu — yönetim panelinden (`/admin/odeme`) seçilir. Her iki mod da PayTR ile çalışır.
 * - PAYTR_TEST: PayTR test (sandbox) modu. Gerçek ödeme sayfası açılır, karttan para çekilmez.
 * - LIVE: gerçek PayTR tahsilatı.
 */
export const PAYMENT_MODES = ["PAYTR_TEST", "LIVE"] as const;
export type PaymentMode = (typeof PAYMENT_MODES)[number];

/**
 * Kayıt yokken (ya da eski/bozuk kayıtta) varsayılan: test modu. Canlıya geçiş yalnızca
 * yöneticinin panelden bilinçli seçimiyle olur; hiçbir durumda ödemesiz sipariş onaylanmaz.
 */
export const DEFAULT_PAYMENT_MODE: PaymentMode = "PAYTR_TEST";

export const PAYMENT_MODE_LABELS: Record<PaymentMode, string> = {
  PAYTR_TEST: "Test modu (PayTR sandbox)",
  LIVE: "Canlı (gerçek ödeme)",
};

export function isPaymentMode(value: unknown): value is PaymentMode {
  return (PAYMENT_MODES as readonly unknown[]).includes(value);
}

/** Kart ödemesini alacak sağlayıcı; PayTR anahtarı yoksa kart ödemesi kapalı (`unavailable`). */
export type ProviderKind = "paytr" | "unavailable";

export function providerKindFor(paytrConfigured: boolean): ProviderKind {
  return paytrConfigured ? "paytr" : "unavailable";
}

export const CARD_UNAVAILABLE_MESSAGE =
  "Kart ile ödeme şu anda kullanılamıyor. Lütfen daha sonra tekrar deneyin.";

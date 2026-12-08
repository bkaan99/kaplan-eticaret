import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Price } from "@/components/storefront/price";
import { TrackOnMount } from "@/shared/analytics/track-on-mount";
import { getCurrentUser } from "@/modules/auth/session";
import { getCartIdentity } from "@/modules/cart/cart.session";
import { getAddressService } from "@/modules/account/container";
import { getCachedLegalLinks } from "@/modules/content/cached";
import { getCheckoutService } from "@/modules/checkout/container";
import { getPaymentModeService } from "@/modules/settings/container";
import { isAppError } from "@/shared/errors";
import type { PaymentOption } from "@/modules/checkout/checkout.service";
import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = {
  title: "Ödeme",
  robots: { index: false },
};

async function CheckoutContent({
  searchParams,
}: Pick<PageProps<"/odeme">, "searchParams">) {
  const params = await searchParams;
  const coupon = typeof params["kupon"] === "string" ? params["kupon"] : "";

  const [user, identity, paymentMode] = await Promise.all([
    getCurrentUser(),
    getCartIdentity(),
    getPaymentModeService().get(),
  ]);

  const [savedAddresses, legalLinks] = await Promise.all([
    user ? getAddressService().list(user.id) : Promise.resolve([]),
    getCachedLegalLinks(),
  ]);

  let quote;
  let paymentOptions: PaymentOption[] = [];
  try {
    const checkout = await getCheckoutService();
    quote = await checkout.quote(
      identity,
      coupon ? coupon.trim().toUpperCase() : null,
      { userId: user?.id ?? null, email: user?.email ?? null },
    );
    paymentOptions = await checkout.paymentOptions(identity, quote.grandTotal);
  } catch (error) {
    if (isAppError(error) && error.message === "Sepetiniz boş")
      redirect("/sepet");
    if (isAppError(error)) {
      return (
        <div className="flex flex-col items-start gap-3">
          <p role="alert" className="text-red-600">
            {error.message}
          </p>
          <Link href="/sepet" className="underline">
            Sepete dön
          </Link>
        </div>
      );
    }
    throw error;
  }

  const cardAvailable = paymentOptions.some(
    (option) => option.method === "CARD" && option.available,
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Uyarı yalnızca kart ödemesi gerçekten açıkken gösterilir; PayTR anahtarı
          yoksa kart kapalıdır ve "test sayfası açılır" demek yanıltıcı olur. */}
      {paymentMode === "PAYTR_TEST" && cardAvailable ? (
        <p
          role="status"
          className="rounded-theme border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
        >
          <strong>Test modu:</strong> Bu sitede şu an gerçek ödeme alınmaz. Kart
          ile ödemede PayTR test sayfası açılır; kartınızdan para çekilmez.
        </p>
      ) : null}
      <div className="grid gap-10 pb-24 lg:grid-cols-[1fr_360px] lg:pb-0">
        <TrackOnMount
          name="begin_checkout"
          payload={{
            currency: quote.currency,
            value: Number(quote.grandTotal),
            items: quote.lines.map((line) => ({
              id: line.variantId,
              name: line.productName,
              price: Number(line.unitPrice),
              quantity: line.quantity,
              variant: line.variantName,
            })),
          }}
        />
        <CheckoutForm
          defaultEmail={user?.email ?? ""}
          defaultCoupon={coupon}
          paymentOptions={paymentOptions}
          savedAddresses={savedAddresses}
          legalLinks={legalLinks}
        />

        <aside className="flex h-fit flex-col gap-3 rounded-theme border border-border p-5">
          <h2 className="font-semibold">Sipariş özeti</h2>
          <ul className="flex flex-col gap-2 text-sm">
            {quote.lines.map((line, index) => (
              <li
                key={`${line.variantId}-${index}`}
                className="flex justify-between gap-3"
              >
                <span>
                  {line.productName}
                  {line.variantName ? ` (${line.variantName})` : ""} ×{" "}
                  {line.quantity}
                </span>
                <Price value={line.lineTotal} currency={quote.currency} />
              </li>
            ))}
          </ul>
          <hr className="border-border" />
          <dl className="flex flex-col gap-1 text-sm">
            <div className="flex justify-between">
              <dt>Ara toplam</dt>
              <dd>
                <Price value={quote.subtotal} currency={quote.currency} />
              </dd>
            </div>
            {quote.discounts.map((discount) => (
              <div
                key={discount.label}
                className="flex justify-between text-green-700"
              >
                <dt>{discount.label}</dt>
                <dd>
                  -<Price value={discount.amount} currency={quote.currency} />
                </dd>
              </div>
            ))}
            <div className="flex justify-between">
              <dt>Kargo</dt>
              <dd>
                {Number(quote.shippingTotal) === 0 ? (
                  "Ücretsiz"
                ) : (
                  <Price
                    value={quote.shippingTotal}
                    currency={quote.currency}
                  />
                )}
              </dd>
            </div>
            <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
              <dt>Toplam</dt>
              <dd>
                <Price value={quote.grandTotal} currency={quote.currency} />
              </dd>
            </div>
          </dl>
          <p className="text-xs text-muted-foreground">KDV dahildir.</p>
        </aside>
      </div>
    </div>
  );
}

export default function CheckoutPage({ searchParams }: PageProps<"/odeme">) {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Ödeme</h1>
      <Suspense
        fallback={<p className="text-muted-foreground">Yükleniyor...</p>}
      >
        <CheckoutContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

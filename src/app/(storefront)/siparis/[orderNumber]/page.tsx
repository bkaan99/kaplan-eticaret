import { trackingUrl } from "@/shared/shipping/carriers";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Price } from "@/components/storefront/price";
import { siteConfig } from "@/config/site.config";
import { getCurrentUser } from "@/modules/auth/session";
import {
  orderAccessPath,
  readOrderAccessToken,
} from "@/modules/orders/order-access";
import { getOrderService } from "@/modules/orders/container";
import {
  ORDER_STATUS_LABELS,
  isCancellable,
} from "@/modules/orders/order-labels";
import { getReturnService } from "@/modules/returns/container";
import { isAppError } from "@/shared/errors";
import { ReorderButton } from "./reorder-button";
import { ReturnForm } from "./return-form";
import {
  CancelOrderButton,
  OrderStatusPoller,
  PurchaseTracker,
} from "./order-client";

export const metadata: Metadata = {
  title: "Sipariş detayı",
  robots: { index: false },
};

async function OrderContent({
  params,
  searchParams,
}: Pick<PageProps<"/siparis/[orderNumber]">, "params" | "searchParams">) {
  const { orderNumber } = await params;
  const query = await searchParams;
  // Eski ?t= yer imleri → çerez + temiz URL
  if (typeof query["t"] === "string" && query["t"]) {
    const extra: Record<string, string> = {};
    if (typeof query["durum"] === "string") extra["durum"] = query["durum"];
    redirect(orderAccessPath(orderNumber, query["t"], extra));
  }

  const token = await readOrderAccessToken(orderNumber);
  const user = await getCurrentUser();

  let order;
  try {
    order = await getOrderService().getForAccess(orderNumber, {
      userId: user?.id ?? null,
      lookupToken: token,
    });
  } catch (error) {
    if (isAppError(error)) notFound();
    throw error;
  }

  const canConsiderReturn =
    order.status === "SHIPPED" || order.status === "DELIVERED";
  const returnEligibility = canConsiderReturn
    ? await getReturnService().getEligibility(order.orderNumber, {
        userId: user?.id ?? null,
        lookupToken: token,
      })
    : null;

  const awaitingPayment = order.status === "PENDING_PAYMENT";
  const failedReturn = query["durum"] === "basarisiz";

  return (
    <div className="flex flex-col gap-8">
      {order.paymentStatus === "PAID" ? (
        <PurchaseTracker
          orderNumber={order.orderNumber}
          currency={order.currency}
          value={Number(order.grandTotal)}
          items={order.items.map((item) => ({
            id: item.sku,
            name: item.productName,
            price: Number(item.unitPrice),
            quantity: item.quantity,
          }))}
        />
      ) : null}

      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Sipariş {order.orderNumber}</h1>
        <p className="text-muted-foreground">
          Durum: <strong>{ORDER_STATUS_LABELS[order.status]}</strong>
        </p>
        {order.status === "PAID" ? (
          <p className="text-green-700">
            Siparişiniz için teşekkürler. Onay e-postası {order.email} adresine
            gönderildi.
          </p>
        ) : null}
        {failedReturn && awaitingPayment ? (
          <p role="alert" className="text-red-600">
            Ödeme tamamlanamadı. Süre dolmadan tekrar deneyebilirsiniz.
          </p>
        ) : null}
        {order.status === "CANCELLED" && order.paymentStatus === "PAID" ? (
          <p role="alert" className="text-red-600">
            Ödemeniz sipariş iptal edildikten sonra ulaştı. Ücret iadesi için
            sizinle iletişime geçeceğiz.
          </p>
        ) : null}
        {order.status === "CANCELLED" && order.paymentStatus === "FAILED" ? (
          <p role="alert" className="text-red-600">
            Ödeme alınamadığı için sipariş iptal edildi.
          </p>
        ) : null}
      </header>

      {awaitingPayment && order.paymentMethod === "BANK_TRANSFER" ? (
        <section className="flex flex-col gap-3 rounded-theme border border-amber-300 bg-amber-50 p-5 text-sm">
          <h2 className="text-lg font-semibold">Havale / EFT ile ödeme</h2>
          <p>
            Lütfen <strong>{order.grandTotal} TL</strong> tutarı aşağıdaki
            hesaplardan birine gönderin ve açıklama alanına{" "}
            <strong>{order.orderNumber}</strong> yazın. Ödemeniz onaylandığında
            siparişiniz hazırlanır.
          </p>
          <ul className="flex flex-col gap-2">
            {siteConfig.b2b.bankAccounts.map((account) => (
              <li key={account.iban}>
                {account.bank} · {account.accountName}
                <br />
                <span className="font-mono">{account.iban}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {order.paymentMethod === "DEFERRED" &&
      order.paymentStatus === "PENDING" &&
      order.paymentDueAt ? (
        <p className="rounded-theme border border-border p-4 text-sm">
          Vadeli ödeme: son ödeme tarihi{" "}
          <strong>{order.paymentDueAt.toLocaleDateString("tr-TR")}</strong>.
        </p>
      ) : null}

      {awaitingPayment && !failedReturn && order.paymentMethod === "CARD" ? (
        <OrderStatusPoller />
      ) : null}

      {order.trackingNumber ? (
        <p>
          Kargo: {order.carrier ? `${order.carrier} · ` : ""}
          <strong>{order.trackingNumber}</strong>
          {trackingUrl(order.carrier, order.trackingNumber) ? (
            <>
              {" · "}
              <a
                href={trackingUrl(order.carrier, order.trackingNumber)!}
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
              >
                Kargo takibi
              </a>
            </>
          ) : null}
        </p>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Ürünler</h2>
        <ul className="flex flex-col divide-y divide-border">
          {order.items.map((item, index) => {
            const custom = item.customization as
              | {
                  kind?: string;
                  ingredients?: {
                    name: string;
                    unitExtra?: string;
                    share?: number;
                  }[];
                  brine?: string;
                  spice?: string;
                  note?: string | null;
                  title?: string | null;
                }
              | undefined;

            return (
              <li
                key={`${item.sku}-${index}`}
                className="flex flex-col gap-1 py-3 text-sm"
              >
                <div className="flex justify-between gap-4">
                  <span>
                    <span className="font-semibold">{item.productName}</span>
                    {item.variantName ? (
                      <span className="text-muted-foreground">
                        {" "}
                        · {item.variantName}
                      </span>
                    ) : null}{" "}
                    × {item.quantity}
                  </span>
                  <Price value={item.lineTotal} currency={order.currency} />
                </div>
                {custom?.kind === "custom-pickle" ? (
                  <div className="mt-1 rounded-xl bg-muted/60 p-2.5 text-xs text-muted-foreground">
                    <p className="font-medium text-foreground">
                      🥒 Özel Reçeteniz
                      {custom.title ? <> · “{custom.title}”</> : null}
                    </p>
                    <p className="mt-0.5">
                      <strong>Malzemeler:</strong>{" "}
                      {custom.ingredients
                        ?.map((i) =>
                          i.share === undefined
                            ? i.name
                            : `${i.name} %${i.share}`,
                        )
                        .join(", ") || "-"}
                    </p>
                    <p>
                      <strong>Salamura:</strong> {custom.brine || "-"} ·{" "}
                      <strong>Acılık:</strong> {custom.spice || "-"}
                    </p>
                    {custom.note ? (
                      <p className="italic">Not: {custom.note}</p>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
        <dl className="ml-auto flex w-full max-w-xs flex-col gap-1 text-sm">
          <div className="flex justify-between">
            <dt>Ara toplam</dt>
            <dd>
              <Price value={order.subtotal} currency={order.currency} />
            </dd>
          </div>
          {Number(order.discountTotal) > 0 ? (
            <div className="flex justify-between text-green-700">
              <dt>İndirim</dt>
              <dd>
                -<Price value={order.discountTotal} currency={order.currency} />
              </dd>
            </div>
          ) : null}
          <div className="flex justify-between">
            <dt>Kargo</dt>
            <dd>
              <Price value={order.shippingTotal} currency={order.currency} />
            </dd>
          </div>
          <div className="flex justify-between border-t border-border pt-2 font-semibold">
            <dt>Toplam</dt>
            <dd>
              <Price value={order.grandTotal} currency={order.currency} />
            </dd>
          </div>
        </dl>
      </section>

      {/* Adresler: Teslimat ve Fatura Adresi */}
      <div className="grid gap-6 sm:grid-cols-2">
        {/* Teslimat Adresi */}
        <section className="flex flex-col gap-1.5 rounded-2xl border border-border bg-white p-5 text-sm shadow-xs">
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <span>📦 Teslimat Adresi</span>
          </div>
          <p className="font-medium">
            {order.shippingAddress.firstName} {order.shippingAddress.lastName} ·{" "}
            {order.shippingAddress.phone}
          </p>
          <p className="text-muted-foreground leading-relaxed">
            {order.shippingAddress.addressLine}
            {order.shippingAddress.neighborhood
              ? `, ${order.shippingAddress.neighborhood}`
              : ""}
            <br />
            {order.shippingAddress.district} / {order.shippingAddress.city}
            {order.shippingAddress.postalCode
              ? ` (${order.shippingAddress.postalCode})`
              : ""}
          </p>
        </section>

        {/* Fatura Adresi */}
        <section className="flex flex-col gap-1.5 rounded-2xl border border-border bg-white p-5 text-sm shadow-xs">
          <div className="flex items-center justify-between gap-2 font-semibold text-foreground">
            <span>🧾 Fatura Adresi</span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-normal text-muted-foreground">
              {order.billingAddress.invoiceType === "CORPORATE"
                ? "Kurumsal Fatura"
                : "Bireysel Fatura"}
            </span>
          </div>
          <p className="font-medium">
            {order.billingAddress.firstName} {order.billingAddress.lastName} ·{" "}
            {order.billingAddress.phone}
          </p>
          <p className="text-muted-foreground leading-relaxed">
            {order.billingAddress.addressLine}
            {order.billingAddress.neighborhood
              ? `, ${order.billingAddress.neighborhood}`
              : ""}
            <br />
            {order.billingAddress.district} / {order.billingAddress.city}
            {order.billingAddress.postalCode
              ? ` (${order.billingAddress.postalCode})`
              : ""}
          </p>
          {order.billingAddress.companyName ? (
            <div className="mt-2 border-t border-border/60 pt-2 text-xs">
              <p className="font-medium text-foreground">
                {order.billingAddress.companyName}
              </p>
              <p className="text-muted-foreground">
                VKN: {order.billingAddress.taxNumber} · Vergi Dairesi:{" "}
                {order.billingAddress.taxOffice}
              </p>
            </div>
          ) : order.billingAddress.nationalId ? (
            <div className="mt-2 border-t border-border/60 pt-2 text-xs text-muted-foreground">
              <span>
                TCKN:{" "}
                <span className="font-mono">
                  {order.billingAddress.nationalId}
                </span>
              </span>
            </div>
          ) : null}
        </section>
      </div>

      {returnEligibility?.eligible ? (
        <ReturnForm
          orderNumber={order.orderNumber}
          lookupToken={token}
          items={returnEligibility.items}
          deadline={returnEligibility.deadline?.toISOString() ?? null}
        />
      ) : returnEligibility?.reason ? (
        <p className="text-sm text-muted-foreground">
          {returnEligibility.reason}
        </p>
      ) : null}

      {order.status === "DELIVERED" || order.status === "SHIPPED" ? (
        <ReorderButton orderNumber={order.orderNumber} lookupToken={token} />
      ) : null}

      {isCancellable(order.status) && !awaitingPayment ? (
        <CancelOrderButton
          orderNumber={order.orderNumber}
          lookupToken={token}
          paid={order.paymentStatus === "PAID"}
        />
      ) : null}
    </div>
  );
}

export default function OrderPage({
  params,
  searchParams,
}: PageProps<"/siparis/[orderNumber]">) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Yükleniyor...</p>}>
      <OrderContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

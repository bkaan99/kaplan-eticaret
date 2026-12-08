"use server";

import type { PaymentMethod } from "@/modules/orders/order.types";
import { toFieldErrors } from "@/shared/validation";
import { redirect } from "next/navigation";
import { getCartIdentity } from "@/modules/cart/cart.session";
import { checkoutSchema } from "@/modules/checkout/checkout.schema";
import { getCheckoutService } from "@/modules/checkout/container";
import { setOrderAccessCookie } from "@/modules/orders/order-access";
import { isAppError } from "@/shared/errors";
import { reportError } from "@/shared/error-reporter";
import {
  RATE_LIMIT_POLICIES,
  enforceRateLimit,
  getClientIp,
} from "@/shared/rate-limit";

export interface CheckoutFormState {
  message?: string;
  fieldErrors?: Record<string, string>;
}

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function readAddress(formData: FormData, prefix: string) {
  return {
    firstName: text(formData, `${prefix}.firstName`),
    lastName: text(formData, `${prefix}.lastName`),
    phone: text(formData, `${prefix}.phone`),
    city: text(formData, `${prefix}.city`),
    district: text(formData, `${prefix}.district`),
    neighborhood: text(formData, `${prefix}.neighborhood`),
    addressLine: text(formData, `${prefix}.addressLine`),
    postalCode: text(formData, `${prefix}.postalCode`),
    invoiceType: text(formData, `${prefix}.invoiceType`) || "INDIVIDUAL",
    nationalId: text(formData, `${prefix}.nationalId`),
    companyName: text(formData, `${prefix}.companyName`),
    taxNumber: text(formData, `${prefix}.taxNumber`),
    taxOffice: text(formData, `${prefix}.taxOffice`),
  };
}

const ADDRESS_KEY_ALIASES: Record<string, string> = {
  shippingAddress: "shipping",
  billingAddress: "billing",
};
const aliasPart = (part: PropertyKey) =>
  ADDRESS_KEY_ALIASES[String(part)] ?? String(part);

export async function placeOrderAction(
  _previous: CheckoutFormState,
  formData: FormData,
): Promise<CheckoutFormState> {
  const sameBilling = formData.get("sameBilling") === "on";

  const parsed = checkoutSchema.safeParse({
    email: text(formData, "email"),
    shippingAddress: readAddress(formData, "shipping"),
    billingAddress: sameBilling ? undefined : readAddress(formData, "billing"),
    couponCode: text(formData, "couponCode"),
    customerNote: text(formData, "customerNote"),
    paymentMethod: text(formData, "paymentMethod") || "CARD",
    acceptTerms: formData.get("acceptTerms") === "on",
  });

  if (!parsed.success) {
    return {
      message: "Lütfen işaretli alanları kontrol edin.",
      fieldErrors: toFieldErrors(parsed.error.issues, aliasPart),
    };
  }

  let orderNumber: string;
  let lookupToken: string;
  let method: PaymentMethod = "CARD";

  try {
    const ip = await getClientIp();
    await enforceRateLimit("checkout", ip, RATE_LIMIT_POLICIES.checkout);

    const identity = await getCartIdentity();
    const created = await (
      await getCheckoutService()
    ).placeOrder(identity, parsed.data);
    orderNumber = created.orderNumber;
    lookupToken = created.lookupToken;
    method = parsed.data.paymentMethod;
  } catch (error) {
    if (isAppError(error)) return { message: error.message };
    reportError(error, { action: "placeOrder" });
    return { message: "Siparişiniz oluşturulamadı, lütfen tekrar deneyin." };
  }

  // Kart ödemesi güvenli ödeme sayfasına, havale/vadeli sipariş detay sayfasına gider.
  // Erişim token'ı çereze burada yazılır: sunucu eylemi yönlendirmesi istemci tarafında
  // yürüdüğü için /erisim route handler'ına yönlendirmek 404 gösteriyordu.
  await setOrderAccessCookie(orderNumber, lookupToken);
  redirect(
    method === "CARD" ? `/odeme/ode/${orderNumber}` : `/siparis/${orderNumber}`,
  );
}

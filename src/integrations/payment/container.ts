import { getPaymentModeService } from "@/modules/settings/container";
import { getEnv } from "@/shared/env";
import { PaymentGateway } from "./payment-gateway";
import { providerKindFor, type ProviderKind } from "./payment-mode";
import { PaytrProvider } from "./paytr/paytr-provider";

let gateway: PaymentGateway | undefined;
const paytrProviders = new Map<boolean, PaytrProvider>();

/** PayTR sağlayıcısı; anahtarlar tanımlı değilse null. `sandbox`: PayTR test modu. */
function getPaytr(sandbox: boolean): PaytrProvider | null {
  const env = getEnv();
  if (
    !env.PAYTR_MERCHANT_ID ||
    !env.PAYTR_MERCHANT_KEY ||
    !env.PAYTR_MERCHANT_SALT
  ) {
    return null;
  }
  let provider = paytrProviders.get(sandbox);
  if (!provider) {
    provider = new PaytrProvider(
      {
        merchantId: env.PAYTR_MERCHANT_ID,
        merchantKey: env.PAYTR_MERCHANT_KEY,
        merchantSalt: env.PAYTR_MERCHANT_SALT,
      },
      { testMode: sandbox },
    );
    paytrProviders.set(sandbox, provider);
  }
  return provider;
}

/**
 * Tüm ödeme çağrılarının tek girişi. Hangi sağlayıcının kullanılacağı yönetim panelindeki
 * ödeme moduna (PayTR test / canlı) göre her çağrıda belirlenir (bkz. PaymentGateway).
 */
export function getPaymentProvider(): PaymentGateway {
  gateway ??= new PaymentGateway({
    getMode: () => getPaymentModeService().get(),
    providerOf: (merchantOid) =>
      getPaymentModeService().providerOf(merchantOid),
    paytr: getPaytr,
  });
  return gateway;
}

/** Şu anki mod için kart ödemesinin hangi sağlayıcıyla alınacağı (`unavailable`: kapalı). */
export async function getCardProviderKind(): Promise<ProviderKind> {
  return providerKindFor(getPaytr(false) !== null);
}

import { ForbiddenError, ValidationError } from "@/shared/errors";
import {
  CARD_UNAVAILABLE_MESSAGE,
  providerKindFor,
  type PaymentMode,
} from "./payment-mode";
import type {
  PaymentCallbackResult,
  PaymentInitRequest,
  PaymentInitResult,
  PaymentProvider,
  RefundRequest,
  RefundResult,
} from "./payment-provider";

/**
 * Kaldırılmış sahte ödeme sağlayıcısının kayıt adı. Eski siparişlerde hâlâ görülebilir:
 * bu ödemelerde hiç para çekilmediği için bildirimleri reddedilir, iadeleri sağlayıcıya gitmez.
 */
const LEGACY_DEV_PROVIDER = "dev";

export interface PaymentGatewayDeps {
  /** Panelde seçili ödeme modu */
  getMode(): Promise<PaymentMode>;
  /** Ödemenin kaydedildiği sağlayıcı ("paytr", eski kayıtlarda "dev"); kayıt yoksa null */
  providerOf(merchantOid: string): Promise<string | null>;
  /** PayTR sağlayıcısı; anahtar tanımlı değilse null. `sandbox` PayTR test modudur. */
  paytr(sandbox: boolean): PaymentProvider | null;
}

/**
 * Ödeme çağrılarını yönetim panelindeki moda göre PayTR'ye yönlendirir.
 *
 * - Yeni ödemeler (`initiate`) seçili moda göre PayTR test ya da canlı olarak açılır;
 *   anahtar yoksa kart ödemesi kapanır (fail-closed).
 * - Bildirim ve iade, ödemenin KAYITLI sağlayıcısına göre işlenir.
 */
export class PaymentGateway implements PaymentProvider {
  readonly name = "gateway";

  constructor(private readonly deps: PaymentGatewayDeps) {}

  async initiate(request: PaymentInitRequest): Promise<PaymentInitResult> {
    const mode = await this.deps.getMode();
    const paytr = this.deps.paytr(mode === "PAYTR_TEST");

    if (providerKindFor(paytr !== null) === "paytr" && paytr) {
      return paytr.initiate(request);
    }
    throw new ValidationError(CARD_UNAVAILABLE_MESSAGE);
  }

  async verifyCallback(
    payload: Record<string, string>,
  ): Promise<PaymentCallbackResult> {
    const merchantOid = payload["merchant_oid"] ?? "";
    const recorded = merchantOid
      ? await this.deps.providerOf(merchantOid)
      : null;

    if (recorded === LEGACY_DEV_PROVIDER) {
      throw new ForbiddenError("Test ödemesi artık desteklenmiyor");
    }

    const paytr = this.deps.paytr(false);
    if (!paytr) throw new ValidationError("PayTR yapılandırılmamış");
    return paytr.verifyCallback(payload);
  }

  async refund(request: RefundRequest): Promise<RefundResult> {
    const recorded = await this.deps.providerOf(request.merchantOid);

    // Eski sahte ödemelerde para çekilmedi; iade yalnızca kayıt olarak işlenir.
    if (recorded === LEGACY_DEV_PROVIDER) {
      return { providerRef: `dev-${request.merchantOid}` };
    }

    const paytr = this.deps.paytr(false);
    if (!paytr) {
      throw new ValidationError(
        "PayTR anahtarları tanımlı olmadığı için iade yapılamıyor",
      );
    }
    return paytr.refund(request);
  }
}

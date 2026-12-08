import { timingSafeEqual } from "node:crypto";
import { ConflictError, NotFoundError } from "@/shared/errors";
import type { EventBus } from "@/shared/events/event-bus";
import type { PaymentRefunder } from "@/integrations/payment/payment-provider";
import type { OrderRepository } from "./order.repository";
import { CANCELLABLE_STATUSES, type OrderView } from "./order.types";
import {
  PaymentRefundStrategyRegistry,
  createDefaultRefundRegistry,
} from "./payment-refund-strategy";

/** Siparişe erişen tarafı tanımlar: giriş yapmış sahibi ya da bağlantıdaki belirteç. */
export interface OrderAccess {
  userId?: string | null;
  lookupToken?: string | null;
}

function tokensMatch(
  expected: string,
  actual: string | null | undefined,
): boolean {
  if (!actual) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(actual);
  return a.length === b.length && timingSafeEqual(a, b);
}

export class OrderService {
  private readonly refundStrategies: PaymentRefundStrategyRegistry;

  constructor(
    private readonly orders: OrderRepository,
    refunderOrRegistry: PaymentRefunder | PaymentRefundStrategyRegistry,
    private readonly events: EventBus,
  ) {
    this.refundStrategies =
      "get" in refunderOrRegistry
        ? refunderOrRegistry
        : createDefaultRefundRegistry(refunderOrRegistry);
  }

  /** Erişim yetkisi yoksa siparişin varlığını sızdırmamak için NotFoundError verir. */
  async getForAccess(
    orderNumber: string,
    access: OrderAccess,
  ): Promise<OrderView> {
    const order = await this.orders.findByOrderNumber(orderNumber);
    if (!order || !this.canAccess(order, access)) {
      throw new NotFoundError("Sipariş");
    }
    return order;
  }

  /** Misafir sorgusu: sipariş numarası ve e-posta birlikte eşleşmelidir. */
  async lookupByEmail(orderNumber: string, email: string): Promise<OrderView> {
    const order = await this.orders.findByOrderNumber(
      orderNumber.trim().toUpperCase(),
    );
    if (!order || order.email.toLowerCase() !== email.trim().toLowerCase()) {
      throw new NotFoundError("Sipariş");
    }
    return order;
  }

  listForUser(userId: string): Promise<OrderView[]> {
    return this.orders.listByUser(userId);
  }

  /** Ödeme süresi dolan siparişleri iptal eder ve rezerv stokları serbest bırakır. */
  releaseExpired(now: Date = new Date()): Promise<number> {
    return this.orders.releaseExpired(now);
  }

  /** Kargolanmamış siparişi iptal eder; ödenmişse iadeyi başlatır. */
  async cancel(orderNumber: string, access: OrderAccess): Promise<OrderView> {
    const order = await this.getForAccess(orderNumber, access);
    await this.cancelOrder(order);
    return (await this.orders.findByOrderNumber(order.orderNumber))!;
  }

  /**
   * Personel iptali: sahiplik denetimi yapmaz (yetki çağıran katmanda
   * doğrulanır). Ödenmişse önce iade edilir.
   */
  async cancelByStaff(orderNumber: string): Promise<void> {
    const order = await this.orders.findByOrderNumber(orderNumber);
    if (!order) throw new NotFoundError("Sipariş");

    await this.cancelOrder(order);
  }

  /**
   * İptal edildikten sonra ödemesi gelen siparişin parasını iade eder. Stok bu
   * siparişten hiç düşülmediği için geri yüklenmez.
   */
  async refundCancelledPayment(orderNumber: string): Promise<void> {
    const order = await this.orders.findByOrderNumber(orderNumber);
    if (!order) throw new NotFoundError("Sipariş");
    if (order.status !== "CANCELLED" || order.paymentStatus !== "PAID") {
      throw new ConflictError("Bu siparişte iade bekleyen ödeme yok");
    }

    // Önce sahiplenilir: iki personel aynı anda bassa da para bir kez iade edilir.
    if (!(await this.orders.markCancelledRefunded(order.id))) {
      throw new ConflictError("Bu siparişin iadesi zaten yapılıyor");
    }
    try {
      await this.refundPayment(order);
    } catch (error) {
      await this.orders.revertCancelledRefunded(order.id);
      throw error;
    }
    await this.events.publish("order.cancelled", {
      orderId: order.id,
      refunded: true,
    });
  }

  private async refundPayment(order: OrderView): Promise<void> {
    const payment = await this.orders.getPaymentForOrder(order.id);
    if (!payment) throw new NotFoundError("Ödeme");

    const strategy = this.refundStrategies.get(payment.method);
    const refund = await strategy.refund({
      orderId: order.id,
      merchantOid: payment.merchantOid,
      amount: payment.amount,
      method: payment.method,
    });

    await this.orders.recordRefund(
      order.id,
      payment.amount,
      refund.reason,
      refund.providerRef,
    );
  }

  private async cancelOrder(order: OrderView): Promise<void> {
    if (!(CANCELLABLE_STATUSES as readonly string[]).includes(order.status)) {
      throw new ConflictError("Bu sipariş artık iptal edilemez");
    }

    // Önce iptal sahiplenilir: aynı anda gelen ikinci istek (çift tıklama, müşteri +
    // personel) burada durur; iade ve stok iadesi yalnızca bir kez yapılır.
    const previous = await this.orders.claimCancellation(order.id);
    if (!previous) {
      throw new ConflictError("Bu sipariş artık iptal edilemez");
    }

    const paid = order.paymentStatus === "PAID";
    let refunded = false;
    try {
      if (paid) {
        await this.refundPayment(order);
        refunded = true;
      }
      await this.orders.cancelOrder(order.id, paid, previous);
    } catch (error) {
      // İade yapılmadıysa sipariş eski durumuna döner, işlem tekrar denenebilir.
      // İade yapıldıysa sipariş iptal kalır; para tekrar iade edilmesin.
      if (!refunded) {
        await this.orders.releaseCancellation(order.id, previous);
      }
      throw error;
    }

    await this.events.publish("order.cancelled", {
      orderId: order.id,
      refunded: paid,
    });
  }

  private canAccess(order: OrderView, access: OrderAccess): boolean {
    if (access.userId && order.userId === access.userId) return true;
    return tokensMatch(order.lookupToken, access.lookupToken);
  }
}

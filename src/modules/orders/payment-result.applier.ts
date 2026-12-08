import Decimal from "decimal.js";
import { and, eq, inArray, sql } from "drizzle-orm";
import {
  cart as carts,
  coupon as coupons,
  order as orders,
  payment as payments,
  productVariant as variants,
  runBatch,
  stockReservation as reservations,
  type Db,
} from "@/db";
import { hasErrorText } from "./db-error";
import { judgePaymentResult } from "./payment-result.policy";
import type { PaymentResultInput } from "./order.repository";
import type { PaymentOutcome } from "./order.types";

interface StockTake {
  variantId: string;
  quantity: number;
}

/**
 * Sağlayıcı ödeme bildirimini siparişe uygular (idempotent, tek batch).
 * Karar kuralı `payment-result.policy.ts` içindedir; burada yalnızca yazma işlemleri vardır.
 */
export class PaymentResultApplier {
  constructor(private readonly db: () => Db) {}

  async apply(input: PaymentResultInput): Promise<PaymentOutcome> {
    const db = this.db();
    const found = await db.query.payment.findFirst({
      where: eq(payments.merchantOid, input.merchantOid),
      with: { order: true },
    });
    if (!found) return { kind: "not-found" } as const;

    // Tutar uyuşmuyor: ödeme kabul edilmez, inceleme için FAILED işaretlenir.
    const verdict = judgePaymentResult(
      input.success,
      new Decimal(input.amount).eq(found.amount),
    );
    const amountMismatch = verdict === "amount-mismatch";

    // Yalnızca PENDING ödeme işlenir (idempotent). Tek istisna: başarısız sayılmış
    // (ör. süresi dolmuş) ödemeye sonradan gelen başarılı bildirim; para çekilmiştir.
    const previous = found.status;
    const lateSuccess = previous === "FAILED" && verdict === "paid";
    if (previous !== "PENDING" && !lateSuccess) {
      return { kind: "already-processed", orderId: found.orderId } as const;
    }

    const claimed = await db
      .update(payments)
      .set({
        status: verdict === "paid" ? "PAID" : "FAILED",
        rawPayload: input.rawPayload,
        paidAt: verdict === "paid" ? new Date() : null,
      })
      .where(and(eq(payments.id, found.id), eq(payments.status, previous)))
      .run();
    if (claimed.meta.changes === 0) {
      await this.assertSettledElsewhere(found.id, verdict === "paid");
      return { kind: "already-processed", orderId: found.orderId } as const;
    }

    const orderId = found.orderId;
    if (amountMismatch) {
      return { kind: "amount-mismatch", orderId } as const;
    }

    try {
      if (verdict === "paid") {
        const [current] = await db
          .select({ status: orders.status })
          .from(orders)
          .where(eq(orders.id, orderId))
          .limit(1);
        if (previous === "FAILED" || current?.status === "CANCELLED") {
          // İptal henüz yazılmadıysa bildirim geri bırakılır, sağlayıcı tekrar dener.
          if (current?.status !== "CANCELLED") {
            throw new Error("Sipariş iptali tamamlanmadı, bildirim ertelendi");
          }
          // Sistem iptalinde ödeme FAILED olur; PENDING kalmışsa iptali bir kişi istemiştir.
          return await this.applyAfterCancel(
            orderId,
            found.order.couponCode,
            previous === "FAILED",
          );
        }
      }

      const active = await db
        .select()
        .from(reservations)
        .where(
          and(
            eq(reservations.orderId, orderId),
            eq(reservations.status, "ACTIVE"),
          ),
        );

      if (input.success) {
        await runBatch(db, [
          ...active.map((reservation) =>
            db
              .update(variants)
              .set({
                stockQuantity: sql`${variants.stockQuantity} - ${reservation.quantity}`,
                reservedQuantity: sql`${variants.reservedQuantity} - ${reservation.quantity}`,
              })
              .where(eq(variants.id, reservation.variantId)),
          ),
          db
            .update(reservations)
            .set({ status: "CONSUMED" })
            .where(
              and(
                eq(reservations.orderId, orderId),
                eq(reservations.status, "ACTIVE"),
              ),
            ),
          db
            .update(orders)
            .set({ status: "PAID", paymentStatus: "PAID" })
            .where(eq(orders.id, orderId)),
          // Kupon hakkı sipariş oluşurken ayrıldı; burada tekrar sayılmaz.
          ...(found.order.cartId
            ? [db.delete(carts).where(eq(carts.id, found.order.cartId))]
            : []),
        ]);
        return { kind: "paid", orderId } as const;
      }

      await runBatch(db, [
        ...active.map((reservation) =>
          db
            .update(variants)
            .set({
              reservedQuantity: sql`${variants.reservedQuantity} - ${reservation.quantity}`,
            })
            .where(eq(variants.id, reservation.variantId)),
        ),
        db
          .update(reservations)
          .set({ status: "RELEASED" })
          .where(
            and(
              eq(reservations.orderId, orderId),
              eq(reservations.status, "ACTIVE"),
            ),
          ),
        // Ödeme alınamadı: sipariş oluşurken ayrılan kupon hakkı geri verilir.
        ...(found.order.couponCode
          ? [
              db
                .update(coupons)
                .set({ usedCount: sql`max(${coupons.usedCount} - 1, 0)` })
                .where(eq(coupons.code, found.order.couponCode)),
            ]
          : []),
        db
          .update(orders)
          .set({
            status: "CANCELLED",
            paymentStatus: "FAILED",
            cancelledAt: new Date(),
          })
          .where(eq(orders.id, orderId)),
      ]);
      return { kind: "failed", orderId } as const;
    } catch (error) {
      // Telafi: sonuç uygulanamadıysa talebi geri bırak ki sağlayıcı bildirimi tekrar işlensin.
      await db
        .update(payments)
        .set({ status: previous, paidAt: null })
        .where(
          and(
            eq(payments.id, found.id),
            inArray(payments.status, ["PAID", "FAILED"]),
          ),
        )
        .catch(() => undefined);
      throw error;
    }
  }

  /**
   * Talep başka bir işlemce alınmışsa: ödeme sonuçlandıysa sorun yok; başarılı bir
   * bildirim hâlâ işlenebilir durumdaki ödemeyi kaçırdıysa sağlayıcı tekrar denemelidir.
   */
  private async assertSettledElsewhere(
    paymentId: string,
    success: boolean,
  ): Promise<void> {
    if (!success) return;
    const [row] = await this.db()
      .select({ status: payments.status })
      .from(payments)
      .where(eq(payments.id, paymentId))
      .limit(1);
    if (row?.status === "PENDING" || row?.status === "FAILED") {
      throw new Error("Ödeme durumu işlem sırasında değişti, tekrar denenmeli");
    }
  }

  /**
   * İptal edilmiş siparişin ödemesi geldi. `revivable` ise ve stok yetiyorsa sipariş
   * yeniden açılır; aksi halde iptal kalır ve iade edilebilsin diye ödenmiş işaretlenir.
   */
  private async applyAfterCancel(
    orderId: string,
    couponCode: string | null,
    revivable: boolean,
  ): Promise<PaymentOutcome> {
    const db = this.db();
    const taken = revivable ? await this.takeStock(orderId) : null;

    if (!taken) {
      await db
        .update(orders)
        .set({ paymentStatus: "PAID" })
        .where(eq(orders.id, orderId));
      return { kind: "paid-after-cancel", orderId };
    }

    const revive = [
      db
        .update(reservations)
        .set({ status: "CONSUMED" })
        .where(eq(reservations.orderId, orderId)),
      db
        .update(orders)
        .set({ status: "PAID", paymentStatus: "PAID", cancelledAt: null })
        .where(eq(orders.id, orderId)),
    ] as const;
    try {
      // İptalde geri verilen kupon hakkı yeniden alınır. Limit bu arada dolduysa
      // ödemesi alınmış sipariş yine açılır; yalnızca sayaç artırılmaz.
      if (couponCode) {
        try {
          await runBatch(db, [
            ...revive,
            db
              .update(coupons)
              .set({ usedCount: sql`${coupons.usedCount} + 1` })
              .where(eq(coupons.code, couponCode)),
          ]);
        } catch (error) {
          if (!hasErrorText(error, "KUPON_LIMIT")) throw error;
          await runBatch(db, [...revive]);
        }
      } else {
        await runBatch(db, [...revive]);
      }
    } catch (error) {
      await this.returnStock(taken);
      throw error;
    }
    return { kind: "paid", orderId, late: true };
  }

  /**
   * Siparişin stok takipli kalemlerini koşullu UPDATE ile stoktan düşer. Biri bile
   * karşılanamazsa (ya da ürün silinmişse) alınanları geri verip null döner.
   */
  private async takeStock(orderId: string): Promise<StockTake[] | null> {
    const db = this.db();
    const found = await db.query.order.findFirst({
      where: eq(orders.id, orderId),
      with: { items: true },
    });
    if (!found) return null;

    const variantIds = found.items.map((item) => item.variantId);
    if (variantIds.some((id) => id === null)) return null;
    const known = await db.query.productVariant.findMany({
      where: inArray(variants.id, variantIds as string[]),
      columns: { id: true },
      with: { product: { columns: { trackInventory: true } } },
    });
    const tracked = new Set(
      known.filter((v) => v.product.trackInventory).map((v) => v.id),
    );

    const taken: StockTake[] = [];
    for (const item of found.items) {
      const variantId = item.variantId!;
      if (!tracked.has(variantId)) continue;
      const result = await db
        .update(variants)
        .set({
          stockQuantity: sql`${variants.stockQuantity} - ${item.quantity}`,
        })
        .where(
          and(
            eq(variants.id, variantId),
            sql`(${variants.stockQuantity} - ${variants.reservedQuantity}) >= ${item.quantity}`,
          ),
        )
        .run();
      if (result.meta.changes === 0) {
        await this.returnStock(taken);
        return null;
      }
      taken.push({ variantId, quantity: item.quantity });
    }
    return taken;
  }

  private async returnStock(taken: StockTake[]): Promise<void> {
    for (const item of taken) {
      await this.db()
        .update(variants)
        .set({
          stockQuantity: sql`${variants.stockQuantity} + ${item.quantity}`,
        })
        .where(eq(variants.id, item.variantId));
    }
  }
}

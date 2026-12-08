import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { coupon, payment, productVariant, type Db } from "@/db";
import { createTestDb, type TestDb } from "../../../tests/support/test-db";
import {
  makeCategory,
  makeProduct,
  makeUser,
  variantById,
  d,
} from "../../../tests/support/factories";
import { D1OrderRepository } from "./order.repository";
import type { AddressSnapshot, NewOrder } from "./order.types";

const address: AddressSnapshot = {
  firstName: "Ali",
  lastName: "Veli",
  phone: "05550000000",
  city: "İstanbul",
  district: "Kadıköy",
  neighborhood: null,
  addressLine: "Örnek Sk. No:1",
  postalCode: null,
  invoiceType: "INDIVIDUAL",
  nationalId: null,
  companyName: null,
  taxNumber: null,
  taxOffice: null,
};

describe("D1OrderRepository", () => {
  const tag = randomUUID().slice(0, 8);
  let t: TestDb;
  let db: Db;
  let repo: D1OrderRepository;
  let variantId: string;
  let sku: string;

  beforeAll(async () => {
    t = await createTestDb();
    db = t.db;
    repo = new D1OrderRepository(() => db);

    const category = await makeCategory(db, {
      name: "Sipariş Test",
      slug: `order-test-${tag}`,
    });
    const product = await makeProduct(
      db,
      {
        name: `Sipariş Ürünü ${tag}`,
        slug: `siparis-urunu-${tag}`,
        status: "ACTIVE",
        categoryId: category.id,
      },
      [{ sku: `ORD-${tag}`, price: "100.00", stockQuantity: 3 }],
    );
    variantId = product.variants[0]!.id;
    sku = product.variants[0]!.sku;
  });

  beforeEach(async () => {
    await db
      .update(productVariant)
      .set({ stockQuantity: 3, reservedQuantity: 0 })
      .where(eq(productVariant.id, variantId));
  });

  afterAll(async () => {
    await t.close();
  });

  const newOrder = (
    quantity: number,
    overrides: Partial<NewOrder> = {},
  ): NewOrder => ({
    userId: null,
    email: `musteri-${tag}@example.com`,
    cartId: null,
    currency: "TRY",
    subtotal: (100 * quantity).toFixed(2),
    discountTotal: "0.00",
    shippingTotal: "0.00",
    taxTotal: "0.00",
    grandTotal: (100 * quantity).toFixed(2),
    couponCode: null,
    shippingAddress: address,
    billingAddress: address,
    customerNote: null,
    reservationMinutes: 15,
    paymentProvider: "paytr",
    paymentMethod: "CARD",
    items: [
      {
        variantId,
        productName: `Sipariş Ürünü ${tag}`,
        variantName: null,
        sku,
        unitPrice: "100.00",
        taxRate: "20.00",
        quantity,
        lineTotal: (100 * quantity).toFixed(2),
        trackInventory: true,
      },
    ],
    ...overrides,
  });

  const stock = async () => {
    const variant = await variantById(db, variantId);
    return {
      stock: variant.stockQuantity,
      reserved: variant.reservedQuantity,
    };
  };

  const success = (merchantOid: string, amount: string) => ({
    merchantOid,
    success: true,
    amount,
    failureReason: null,
    rawPayload: { merchant_oid: merchantOid, status: "success" },
  });

  it("sipariş oluştururken stoğu rezerve eder", async () => {
    const created = await repo.createPendingOrder(newOrder(2));

    expect(await stock()).toEqual({ stock: 3, reserved: 2 });
    const order = await repo.findByOrderNumber(created.orderNumber);
    expect(order).toMatchObject({
      status: "PENDING_PAYMENT",
      paymentStatus: "PENDING",
      grandTotal: "200.00",
    });
  });

  it("yetersiz stokta siparişi reddeder ve hiçbir şey yazmaz", async () => {
    await expect(repo.createPendingOrder(newOrder(4))).rejects.toThrow(
      "yeterli stok yok",
    );
    expect(await stock()).toEqual({ stock: 3, reserved: 0 });
  });

  it("eşzamanlı siparişlerde stoktan fazla satmaz", async () => {
    const results = await Promise.allSettled(
      Array.from({ length: 6 }, () => repo.createPendingOrder(newOrder(1))),
    );

    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(3);
    expect(await stock()).toEqual({ stock: 3, reserved: 3 });
  });

  it("başarılı ödemede stoğu düşer ve siparişi PAID yapar", async () => {
    const created = await repo.createPendingOrder(newOrder(2));

    const outcome = await repo.applyPaymentResult(
      success(created.merchantOid, "200.00"),
    );

    expect(outcome).toEqual({ kind: "paid", orderId: created.orderId });
    expect(await stock()).toEqual({ stock: 1, reserved: 0 });
    const order = await repo.findByOrderNumber(created.orderNumber);
    expect(order).toMatchObject({ status: "PAID", paymentStatus: "PAID" });
  });

  it("aynı bildirim tekrar gelirse stoğu ikinci kez düşmez (idempotent)", async () => {
    const created = await repo.createPendingOrder(newOrder(1));

    await repo.applyPaymentResult(success(created.merchantOid, "100.00"));
    const second = await repo.applyPaymentResult(
      success(created.merchantOid, "100.00"),
    );

    expect(second.kind).toBe("already-processed");
    expect(await stock()).toEqual({ stock: 2, reserved: 0 });
  });

  it("eşzamanlı çift bildirimde yalnızca biri işlenir", async () => {
    const created = await repo.createPendingOrder(newOrder(1));

    const outcomes = await Promise.all([
      repo.applyPaymentResult(success(created.merchantOid, "100.00")),
      repo.applyPaymentResult(success(created.merchantOid, "100.00")),
    ]);

    expect(outcomes.filter((o) => o.kind === "paid")).toHaveLength(1);
    expect(await stock()).toEqual({ stock: 2, reserved: 0 });
  });

  it("tutar uyuşmazsa ödemeyi kabul etmez", async () => {
    const created = await repo.createPendingOrder(newOrder(1));

    const outcome = await repo.applyPaymentResult(
      success(created.merchantOid, "1.00"),
    );

    expect(outcome.kind).toBe("amount-mismatch");
    const order = await repo.findByOrderNumber(created.orderNumber);
    expect(order?.status).not.toBe("PAID");
    // Kabul edilmeyen ödemeye ödeme tarihi yazılmaz (FAILED + paidAt çelişkisi olmasın).
    const [row] = await db
      .select({ status: payment.status, paidAt: payment.paidAt })
      .from(payment)
      .where(eq(payment.merchantOid, created.merchantOid));
    expect(row).toEqual({ status: "FAILED", paidAt: null });
  });

  it("başarısız ödemede rezervasyonu bırakır ve siparişi iptal eder", async () => {
    const created = await repo.createPendingOrder(newOrder(2));

    const outcome = await repo.applyPaymentResult({
      merchantOid: created.merchantOid,
      success: false,
      amount: "200.00",
      failureReason: "Yetersiz bakiye",
      rawPayload: { status: "failed" },
    });

    expect(outcome.kind).toBe("failed");
    expect(await stock()).toEqual({ stock: 3, reserved: 0 });
    const order = await repo.findByOrderNumber(created.orderNumber);
    expect(order).toMatchObject({
      status: "CANCELLED",
      paymentStatus: "FAILED",
    });
  });

  it("ödenmiş siparişi iptal edince stoğu geri yükler", async () => {
    const created = await repo.createPendingOrder(newOrder(2));
    await repo.applyPaymentResult(success(created.merchantOid, "200.00"));
    expect(await stock()).toEqual({ stock: 1, reserved: 0 });

    await repo.cancelOrder(created.orderId, true);

    expect(await stock()).toEqual({ stock: 3, reserved: 0 });
    const order = await repo.findByOrderNumber(created.orderNumber);
    expect(order?.status).toBe("REFUNDED");
  });

  it("süresi dolan ödeme bekleyen siparişleri iptal eder ve stoğu serbest bırakır", async () => {
    const created = await repo.createPendingOrder(
      newOrder(2, { reservationMinutes: -1 }),
    );
    expect(await stock()).toEqual({ stock: 3, reserved: 2 });

    const released = await repo.releaseExpired(new Date());

    expect(released).toBeGreaterThanOrEqual(1);
    expect(await stock()).toEqual({ stock: 3, reserved: 0 });
    const order = await repo.findByOrderNumber(created.orderNumber);
    expect(order?.status).toBe("CANCELLED");
  });

  const expiredOrder = async (quantity: number) => {
    const created = await repo.createPendingOrder(
      newOrder(quantity, { reservationMinutes: -1 }),
    );
    await repo.releaseExpired(new Date());
    return created;
  };

  it("süresi dolan siparişe geç gelen ödemede stok yetiyorsa siparişi yeniden açar", async () => {
    const created = await expiredOrder(2);

    const outcome = await repo.applyPaymentResult(
      success(created.merchantOid, "200.00"),
    );

    expect(outcome).toEqual({
      kind: "paid",
      orderId: created.orderId,
      late: true,
    });
    expect(await stock()).toEqual({ stock: 1, reserved: 0 });
    const order = await repo.findByOrderNumber(created.orderNumber);
    expect(order).toMatchObject({ status: "PAID", paymentStatus: "PAID" });

    const again = await repo.applyPaymentResult(
      success(created.merchantOid, "200.00"),
    );
    expect(again.kind).toBe("already-processed");
    expect(await stock()).toEqual({ stock: 1, reserved: 0 });
  });

  it("geç gelen ödemede stok kalmadıysa iptal bırakır ve iade için ödenmiş işaretler", async () => {
    const created = await expiredOrder(2);
    await repo.createPendingOrder(newOrder(2));

    const outcome = await repo.applyPaymentResult(
      success(created.merchantOid, "200.00"),
    );

    expect(outcome.kind).toBe("paid-after-cancel");
    expect(await stock()).toEqual({ stock: 3, reserved: 2 });
    const order = await repo.findByOrderNumber(created.orderNumber);
    expect(order).toMatchObject({ status: "CANCELLED", paymentStatus: "PAID" });

    await repo.recordRefund(created.orderId, "200.00", null, "ref");
    await repo.markCancelledRefunded(created.orderId);
    expect(await stock()).toEqual({ stock: 3, reserved: 2 });
    const refunded = await repo.findByOrderNumber(created.orderNumber);
    expect(refunded).toMatchObject({
      status: "REFUNDED",
      paymentStatus: "REFUNDED",
    });
  });

  it("elle iptal edilen siparişe gelen ödeme siparişi yeniden açmaz", async () => {
    const created = await repo.createPendingOrder(newOrder(1));
    await repo.cancelOrder(created.orderId, false);

    const outcome = await repo.applyPaymentResult(
      success(created.merchantOid, "100.00"),
    );

    expect(outcome.kind).toBe("paid-after-cancel");
    expect(await stock()).toEqual({ stock: 3, reserved: 0 });
    const order = await repo.findByOrderNumber(created.orderNumber);
    expect(order).toMatchObject({ status: "CANCELLED", paymentStatus: "PAID" });
  });

  it("süresi dolan siparişe geç gelen hatalı tutar kabul edilmez", async () => {
    const created = await expiredOrder(1);

    const outcome = await repo.applyPaymentResult(
      success(created.merchantOid, "1.00"),
    );

    expect(outcome.kind).toBe("already-processed");
    const order = await repo.findByOrderNumber(created.orderNumber);
    expect(order?.status).toBe("CANCELLED");
  });

  it("stok takibi olmayan satırda rezervasyon yapmaz", async () => {
    const order = newOrder(10);
    order.items[0]!.trackInventory = false;

    await repo.createPendingOrder(order);

    expect(await stock()).toEqual({ stock: 3, reserved: 0 });
  });

  it("bilinmeyen merchant_oid için not-found döner", async () => {
    const outcome = await repo.applyPaymentResult(success("YOK123", "1.00"));
    expect(outcome.kind).toBe("not-found");
  });

  it("kupon hakkı sipariş oluşurken ayrılır, iptalde bir kez geri verilir", async () => {
    const code = `IADE${tag}`;
    await db
      .insert(coupon)
      .values({ code, type: "FIXED", value: d("10.00"), usedCount: 5 });
    const used = async () =>
      (await db.select().from(coupon).where(eq(coupon.code, code)))[0]!
        .usedCount;

    const unpaid = await repo.createPendingOrder(
      newOrder(1, { couponCode: code }),
    );
    expect(await used()).toBe(6);
    await repo.cancelOrder(unpaid.orderId, false);
    expect(await used()).toBe(5);

    const paid = await repo.createPendingOrder(
      newOrder(1, { couponCode: code }),
    );
    await repo.applyPaymentResult(
      success(paid.merchantOid, newOrder(1).grandTotal),
    );
    expect(await used()).toBe(6);
    await repo.cancelOrder(paid.orderId, true);
    expect(await used()).toBe(5);
    // İkinci iptal sahiplenemez: sayaç ve stok ikinci kez değişmez.
    await expect(repo.cancelOrder(paid.orderId, true)).rejects.toThrow(
      /iptal edilemez/,
    );
    expect(await used()).toBe(5);
  });

  it("başarısız ödemede kupon hakkı geri verilir", async () => {
    const code = `RED${tag}`;
    await db
      .insert(coupon)
      .values({ code, type: "FIXED", value: d("10.00"), usedCount: 0 });
    const created = await repo.createPendingOrder(
      newOrder(1, { couponCode: code }),
    );
    await repo.applyPaymentResult({
      ...success(created.merchantOid, newOrder(1).grandTotal),
      success: false,
    });
    const [row] = await db.select().from(coupon).where(eq(coupon.code, code));
    expect(row!.usedCount).toBe(0);
  });

  it("kupon limiti doluysa sipariş oluşmaz ve stok rezerve edilmez", async () => {
    const code = `LIM${tag}`;
    await db.insert(coupon).values({
      code,
      type: "FIXED",
      value: d("10.00"),
      maxUses: 1,
      usedCount: 0,
    });

    await repo.createPendingOrder(newOrder(1, { couponCode: code }));
    const before = await stock();
    await expect(
      repo.createPendingOrder(newOrder(1, { couponCode: code })),
    ).rejects.toThrow(/limiti dolmuş/);
    expect(await stock()).toEqual(before);

    const [row] = await db.select().from(coupon).where(eq(coupon.code, code));
    expect(row!.usedCount).toBe(1);
  });

  it("eşzamanlı siparişler kupon limitini aşamaz", async () => {
    const code = `ESZ${tag}`;
    await db.insert(coupon).values({
      code,
      type: "FIXED",
      value: d("10.00"),
      maxUses: 2,
      usedCount: 0,
    });

    // Stok (3) yeterli; sınırlayan yalnızca kupon limiti (2) olmalı.
    const results = await Promise.allSettled(
      Array.from({ length: 3 }, () =>
        repo.createPendingOrder(newOrder(1, { couponCode: code })),
      ),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(2);
    const [row] = await db.select().from(coupon).where(eq(coupon.code, code));
    expect(row!.usedCount).toBe(2);
  });

  it("aynı sepetten ödemesi bekleyen siparişi kişi başı kullanımda saymaz", async () => {
    const email = `sepet-${tag}@example.com`;
    const code = `SEPET${tag}`;
    const cartId = randomUUID();
    const owner = { userId: null, email };

    const pending = await repo.createPendingOrder(
      newOrder(1, { email, couponCode: code, cartId }),
    );

    // Aynı sepetle yeniden deneme: bekleyen kendi siparişi sayılmaz.
    expect(
      await repo.countCouponUses(code, owner, { excludeCartId: cartId }),
    ).toBe(0);
    // Sepetsiz bekleyen sipariş her zaman sayılır.
    await repo.createPendingOrder(newOrder(1, { email, couponCode: code }));
    expect(
      await repo.countCouponUses(code, owner, { excludeCartId: cartId }),
    ).toBe(1);
    // Başka sepetten (ya da sepet bilinmeden) bakılınca hepsi sayılır.
    expect(
      await repo.countCouponUses(code, owner, { excludeCartId: randomUUID() }),
    ).toBe(2);
    expect(await repo.countCouponUses(code, owner)).toBe(2);

    // Ödendikten sonra aynı sepet için de kullanım sayılır.
    await repo.applyPaymentResult(
      success(pending.merchantOid, newOrder(1).grandTotal),
    );
    expect(
      await repo.countCouponUses(code, owner, { excludeCartId: cartId }),
    ).toBe(2);
  });

  it("kupon kullanımını e-posta ve üye bazında sayar", async () => {
    const email = `kupon-${tag}@example.com`;
    await repo.createPendingOrder(
      newOrder(1, { email, couponCode: `KUPON${tag}` }),
    );
    await repo.createPendingOrder(newOrder(1, { email }));

    expect(
      await repo.countCouponUses(`KUPON${tag}`, { userId: null, email }),
    ).toBe(1);
  });
});

describe("D1OrderRepository: vadeli sipariş", () => {
  const tag = randomUUID().slice(0, 8);
  let t: TestDb;
  let db: Db;
  let repo: D1OrderRepository;
  let variantId: string;
  let userId: string;

  beforeAll(async () => {
    t = await createTestDb();
    db = t.db;
    repo = new D1OrderRepository(() => db);

    const category = await makeCategory(db, {
      name: "Vadeli",
      slug: `deferred-${tag}`,
    });
    const product = await makeProduct(
      db,
      {
        name: `Vadeli Ürün ${tag}`,
        slug: `vadeli-urun-${tag}`,
        status: "ACTIVE",
        categoryId: category.id,
      },
      [{ sku: `DEF-${tag}`, price: "100.00", stockQuantity: 100 }],
    );
    variantId = product.variants[0]!.id;

    const user = await makeUser(
      db,
      { email: `bayi-${tag}@example.com`, firstName: "Bayi", lastName: "Test" },
      { b2bStatus: "APPROVED", creditLimit: d("1000.00") },
    );
    userId = user.id;
  });

  afterAll(async () => {
    await t.close();
  });

  const deferredOrder = (amount: number): NewOrder => ({
    userId,
    email: `bayi-${tag}@example.com`,
    cartId: null,
    currency: "TRY",
    subtotal: amount.toFixed(2),
    discountTotal: "0.00",
    shippingTotal: "0.00",
    taxTotal: "0.00",
    grandTotal: amount.toFixed(2),
    couponCode: null,
    shippingAddress: address,
    billingAddress: address,
    customerNote: null,
    reservationMinutes: 15,
    paymentProvider: "deferred",
    paymentMethod: "DEFERRED",
    items: [
      {
        variantId,
        productName: `Vadeli Ürün ${tag}`,
        variantName: null,
        sku: `DEF-${tag}`,
        unitPrice: "100.00",
        taxRate: "20.00",
        quantity: amount / 100,
        lineTotal: amount.toFixed(2),
        trackInventory: true,
      },
    ],
  });

  const terms = {
    creditLimit: "1000.00",
    dueAt: new Date(Date.now() + 30 * 86_400_000),
  };

  it("kredi limiti içinde siparişi onaylar ve stoğu doğrudan düşer", async () => {
    const before = await variantById(db, variantId);

    const created = await repo.createDeferredOrder(deferredOrder(300), terms);

    const order = await repo.findByOrderNumber(created.orderNumber);
    expect(order).toMatchObject({
      status: "PROCESSING",
      paymentStatus: "PENDING",
      paymentMethod: "DEFERRED",
    });
    expect(order?.paymentDueAt).not.toBeNull();

    const after = await variantById(db, variantId);
    expect(after.stockQuantity).toBe(before.stockQuantity - 3);
    expect(after.reservedQuantity).toBe(before.reservedQuantity);
  });

  it("kredi limitini aşan siparişi reddeder ve stoğa dokunmaz", async () => {
    // Önceki testten 300 TL kullanımda; 800 TL eklenince 1100 > 1000
    const before = await variantById(db, variantId);

    await expect(
      repo.createDeferredOrder(deferredOrder(800), terms),
    ).rejects.toThrow("Kredi limitiniz yetersiz");

    const after = await variantById(db, variantId);
    expect(after.stockQuantity).toBe(before.stockQuantity);
  });

  it("eşzamanlı siparişlerde koşullu stok UPDATE fazla satışı önler", async () => {
    const scarceCategory = await makeCategory(db, {
      name: "Kıt",
      slug: `kit-${tag}`,
    });
    const scarce = await makeProduct(
      db,
      {
        name: `Kıt Stok ${tag}`,
        slug: `kit-stok-${tag}`,
        status: "ACTIVE",
        categoryId: scarceCategory.id,
      },
      [{ sku: `KIT-${tag}`, price: "100.00", stockQuantity: 3 }],
    );
    const scarceVariantId = scarce.variants[0]!.id;
    const racer = await makeUser(
      db,
      {
        email: `yaris-${tag}@example.com`,
        firstName: "Yarış",
        lastName: "Bayi",
      },
      { b2bStatus: "APPROVED", creditLimit: d("5000.00") },
    );
    const make = (): NewOrder => ({
      ...deferredOrder(300),
      userId: racer.id,
      items: [
        {
          variantId: scarceVariantId,
          productName: `Kıt Stok ${tag}`,
          variantName: null,
          sku: `KIT-${tag}`,
          unitPrice: "100.00",
          taxRate: "20.00",
          quantity: 3,
          lineTotal: "300.00",
          trackInventory: true,
        },
      ],
    });

    const results = await Promise.allSettled([
      repo.createDeferredOrder(make(), { ...terms, creditLimit: "5000.00" }),
      repo.createDeferredOrder(make(), { ...terms, creditLimit: "5000.00" }),
      repo.createDeferredOrder(make(), { ...terms, creditLimit: "5000.00" }),
    ]);

    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const after = await variantById(db, scarceVariantId);
    expect(after.stockQuantity).toBe(0);
  });

  it("eşzamanlı siparişlerde kredi limiti hiçbir koşulda aşılmaz", async () => {
    const racer = await makeUser(
      db,
      {
        email: `kredi-yaris-${tag}@example.com`,
        firstName: "Kredi",
        lastName: "Yarışı",
      },
      { b2bStatus: "APPROVED", creditLimit: d("500.00") },
    );
    const make = (): NewOrder => ({
      ...deferredOrder(300),
      userId: racer.id,
    });
    const limited = { ...terms, creditLimit: "500.00" };

    // Her biri tek başına limite sığar (300 ≤ 500); ikisi birlikte sığmaz.
    const results = await Promise.allSettled([
      repo.createDeferredOrder(make(), limited),
      repo.createDeferredOrder(make(), limited),
    ]);

    expect(
      results.filter((r) => r.status === "fulfilled").length,
    ).toBeLessThanOrEqual(1);
  });

  it("tahsil edilince PAID olur; ikinci işaretleme etkisizdir", async () => {
    const created = await repo.createDeferredOrder(
      { ...deferredOrder(100) },
      { ...terms, creditLimit: "5000.00" },
    );

    expect(await repo.markDeferredPaid(created.orderId)).toBe(true);
    expect(await repo.markDeferredPaid(created.orderId)).toBe(false);

    const order = await repo.findByOrderNumber(created.orderNumber);
    expect(order?.paymentStatus).toBe("PAID");
  });

  it("iptal edilen vadeli sipariş stoğu geri yükler ve krediyi serbest bırakır", async () => {
    const created = await repo.createDeferredOrder(deferredOrder(100), {
      ...terms,
      creditLimit: "5000.00",
    });
    const mid = await variantById(db, variantId);

    await repo.cancelOrder(created.orderId, false);

    const after = await variantById(db, variantId);
    expect(after.stockQuantity).toBe(mid.stockQuantity + 1);
    const order = await repo.findByOrderNumber(created.orderNumber);
    expect(order?.status).toBe("CANCELLED");
  });
});

describe("D1OrderRepository: atomik stok rezervasyonu", () => {
  const tag = randomUUID().slice(0, 8);
  let t: TestDb;
  let db: Db;
  let repo: D1OrderRepository;
  let a: { id: string; sku: string };
  let b: { id: string; sku: string };

  beforeAll(async () => {
    t = await createTestDb();
    db = t.db;
    repo = new D1OrderRepository(() => db);

    const category = await makeCategory(db, {
      name: "Atomik",
      slug: `atomik-${tag}`,
    });
    const product = await makeProduct(
      db,
      {
        name: `Atomik ${tag}`,
        slug: `atomik-${tag}`,
        status: "ACTIVE",
        categoryId: category.id,
      },
      [
        { sku: `ATM-A-${tag}`, price: "10.00", stockQuantity: 5 },
        { sku: `ATM-B-${tag}`, price: "10.00", stockQuantity: 1 },
      ],
    );
    const [first, second] = [...product.variants].sort((x, y) =>
      x.sku.localeCompare(y.sku),
    );
    a = { id: first!.id, sku: first!.sku };
    b = { id: second!.id, sku: second!.sku };
  });

  afterAll(async () => {
    await t.close();
  });

  const line = (variant: { id: string; sku: string }, quantity: number) => ({
    variantId: variant.id,
    productName: `Ürün ${variant.sku}`,
    variantName: null,
    sku: variant.sku,
    unitPrice: "10.00",
    taxRate: "20.00",
    quantity,
    lineTotal: (10 * quantity).toFixed(2),
    trackInventory: true,
  });

  const order = (items: ReturnType<typeof line>[]): NewOrder => ({
    userId: null,
    email: `atomik-${tag}@example.com`,
    cartId: null,
    currency: "TRY",
    subtotal: "30.00",
    discountTotal: "0.00",
    shippingTotal: "0.00",
    taxTotal: "0.00",
    grandTotal: "30.00",
    couponCode: null,
    shippingAddress: address,
    billingAddress: address,
    customerNote: null,
    reservationMinutes: 15,
    paymentProvider: "paytr",
    paymentMethod: "CARD",
    items,
  });

  it("çok kalemli siparişte bir kalem yetmezse hiçbir kalem rezerve edilmez", async () => {
    // A yeterli (2/5) ama B yetersiz (3/1): A'nın rezervasyonu da geri alınmalı.
    await expect(
      repo.createPendingOrder(order([line(a, 2), line(b, 3)])),
    ).rejects.toThrow(`Ürün ${b.sku}`);

    expect((await variantById(db, a.id)).reservedQuantity).toBe(0);
    expect((await variantById(db, b.id)).reservedQuantity).toBe(0);
  });

  it("pasif varyantı rezerve etmez", async () => {
    await db
      .update(productVariant)
      .set({ isActive: false })
      .where(eq(productVariant.id, a.id));

    await expect(repo.createPendingOrder(order([line(a, 1)]))).rejects.toThrow(
      "yeterli stok yok",
    );
    expect((await variantById(db, a.id)).reservedQuantity).toBe(0);

    await db
      .update(productVariant)
      .set({ isActive: true })
      .where(eq(productVariant.id, a.id));
  });

  it("yönetici stoğu rezervasyonun altına indirebilir (trigger yalnızca rezervasyon artışını denetler)", async () => {
    await repo.createPendingOrder(order([line(a, 3)]));
    expect((await variantById(db, a.id)).reservedQuantity).toBe(3);

    await db
      .update(productVariant)
      .set({ stockQuantity: 1 })
      .where(eq(productVariant.id, a.id));
    expect((await variantById(db, a.id)).stockQuantity).toBe(1);
  });
});

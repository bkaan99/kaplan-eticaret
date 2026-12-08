import Decimal from "decimal.js";
import { describe, expect, it, vi } from "vitest";
import type { CartItemRecord, CartRepository } from "../cart/cart.repository";
import type { Db } from "@/db";
import { D1CheckoutRepository } from "./checkout.repository";

describe("D1CheckoutRepository", () => {
  it("loadCartLines çağrısını CartRepository.listItems metoduna delege eder", async () => {
    const mockItem: CartItemRecord = {
      variantId: "v-1",
      quantity: 2,
      customizationKey: "c-key",
      customization: { brine: "VINEGAR" },
      weightGram: 500,
      desi: 2,
      sku: "SKU-1",
      price: new Decimal("100.00"),
      currency: "TRY",
      isActive: true,
      stockQuantity: 10,
      reservedQuantity: 1,
      product: {
        id: "p-1",
        name: "Turşu Bidonu",
        slug: "tursu-bidonu",
        status: "ACTIVE",
        trackInventory: true,
        imageUrl: "/img.jpg",
        taxRate: new Decimal("0.01"),
        categoryId: "cat-1",
        desi: 2,
      },
      optionLabels: ["1 kg", "Sirke"],
    };

    const mockCartRepo: Pick<CartRepository, "listItems"> = {
      listItems: vi.fn(async () => [mockItem]),
    };

    const repo = new D1CheckoutRepository(
      () => ({}) as Db,
      mockCartRepo as CartRepository,
    );

    const lines = await repo.loadCartLines("cart-123");

    expect(mockCartRepo.listItems).toHaveBeenCalledTimes(1);
    expect(mockCartRepo.listItems).toHaveBeenCalledWith("cart-123");
    expect(lines).toHaveLength(1);
    expect(lines[0]!.variantId).toBe("v-1");
    expect(lines[0]!.product.name).toBe("Turşu Bidonu");
    expect(lines[0]!.product.taxRate.toString()).toBe("0.01");
    expect(lines[0]!.optionLabels).toEqual(["1 kg", "Sirke"]);
  });

  it("KDV oranı gelmezse fiyatı KDV sanmak yerine hata verir", async () => {
    const item = {
      variantId: "v-2",
      quantity: 1,
      sku: "S-2",
      price: new Decimal("150.00"),
      currency: "TRY",
      isActive: true,
      stockQuantity: 5,
      reservedQuantity: 0,
      product: {
        id: "p-2",
        name: "KDV'siz Ürün",
        slug: "kdvsiz",
        status: "ACTIVE" as const,
        trackInventory: true,
        imageUrl: null,
      },
      optionLabels: [],
    };
    const repo = new D1CheckoutRepository(() => ({}) as Db, {
      listItems: vi.fn(async () => [item]),
    } as unknown as CartRepository);

    await expect(repo.loadCartLines("cart-1")).rejects.toThrow(/KDV oranı/);
  });
});

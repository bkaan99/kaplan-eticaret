import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../../tests/support/test-db";
import { D1PriceListRepository } from "../modules/admin/pricing/price-list.repository";
import { D1StaffRepository } from "../modules/admin/staff/staff.repository";
import { D1TaxonomyRepository } from "../modules/admin/taxonomy/taxonomy.repository";
import {
  brand,
  category,
  customer,
  customerGroup,
  product,
  role,
  user,
  userRole,
} from ".";

describe("ilişkili satır sayıları", () => {
  let t: TestDb;
  const ids = { category: "", brand: "", group: "", role: "" };

  beforeAll(async () => {
    t = await createTestDb();
    const [c] = await t.db
      .insert(category)
      .values({ name: "Turşu", slug: "tursu" })
      .returning();
    const [b] = await t.db
      .insert(brand)
      .values({ name: "Kaplan", slug: "kaplan" })
      .returning();
    const [g] = await t.db
      .insert(customerGroup)
      .values({ name: "Bayi", slug: "bayi" })
      .returning();
    const [r] = await t.db.insert(role).values({ name: "Depo" }).returning();
    Object.assign(ids, {
      category: c!.id,
      brand: b!.id,
      group: g!.id,
      role: r!.id,
    });

    await t.db.insert(product).values(
      ["a", "b"].map((slug) => ({
        name: slug,
        slug,
        categoryId: c!.id,
        brandId: b!.id,
      })),
    );
    const [u] = await t.db
      .insert(user)
      .values({ email: "a@b.c", firstName: "A", lastName: "B" })
      .returning();
    await t.db.insert(customer).values({ userId: u!.id, groupId: g!.id });
    await t.db.insert(userRole).values({ userId: u!.id, roleId: r!.id });
  });

  afterAll(async () => {
    await t.close();
  });

  it("kategori ve marka ürün sayısını verir", async () => {
    const repository = new D1TaxonomyRepository(() => t.db);
    expect((await repository.listCategories())[0]?.productCount).toBe(2);
    expect((await repository.findCategory(ids.category))?.productCount).toBe(2);
    expect((await repository.listBrands())[0]?.productCount).toBe(2);
    expect((await repository.findBrand(ids.brand))?.productCount).toBe(2);
  });

  it("bayi grubunun müşteri sayısını verir", async () => {
    const repository = new D1PriceListRepository(() => t.db);
    expect((await repository.listGroups())[0]?.customerCount).toBe(1);
  });

  it("rolün kullanıcı sayısını verir", async () => {
    const repository = new D1StaffRepository(() => t.db);
    const roles = await repository.listRoles();
    expect(roles.find((r) => r.id === ids.role)?.userCount).toBe(1);
  });
});

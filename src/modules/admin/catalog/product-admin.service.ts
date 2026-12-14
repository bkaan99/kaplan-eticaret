import { withActor } from "@/shared/audit/audit-logger";
import { toFieldErrors } from "@/shared/validation";
import { ConflictError, NotFoundError, ValidationError } from "@/shared/errors";
import type { Actor, AuditLogger } from "@/shared/audit";
import type { EventBus } from "@/shared/events/event-bus";
import { slugify, uniqueSlug } from "@/shared/slug";
import type {
  EditableProduct,
  FormReferences,
  ProductAdminRepository,
  ProductListQuery,
  ProductListResult,
  ProductStatusCounts,
  SortableProduct,
} from "./product-admin.repository";
import { productInputSchema, type ProductInput } from "./product.schema";

export interface FieldErrors {
  [path: string]: string;
}

export class ProductValidationError extends ValidationError {
  constructor(public readonly fieldErrors: FieldErrors) {
    super("Lütfen işaretli alanları kontrol edin");
  }
}

export class ProductAdminService {
  constructor(
    private readonly products: ProductAdminRepository,
    private readonly events?: EventBus,
    private readonly audit: AuditLogger = {
      log: async () => {},
      purgeOlderThan: async () => 0,
    },
  ) {}

  list(query: ProductListQuery): Promise<ProductListResult> {
    return this.products.list(query);
  }

  listForSort(categoryId?: string): Promise<SortableProduct[]> {
    return this.products.listForSort(categoryId);
  }

  async saveOrder(
    categoryId: string | null,
    ids: unknown,
    actor: Actor,
  ): Promise<void> {
    if (
      !Array.isArray(ids) ||
      ids.length > 2000 ||
      ids.some((id) => typeof id !== "string" || id.length === 0)
    ) {
      throw new ValidationError("Sıralama listesi geçersiz");
    }
    await this.products.saveOrder(categoryId, ids);
    await this.audit.log(
      withActor(actor, {
        action: "product.reorder",
        entityType: "Product",
        entityId: categoryId ?? "all",
        after: { count: ids.length, categoryId },
      }),
    );
  }

  statusCounts(
    query: Pick<ProductListQuery, "search" | "categoryId">,
  ): Promise<ProductStatusCounts> {
    return this.products.countByStatus(query);
  }

  references(): Promise<FormReferences> {
    return this.products.references();
  }

  async get(id: string): Promise<EditableProduct> {
    const product = await this.products.findForEdit(id);
    if (!product) throw new NotFoundError("Ürün");
    return product;
  }

  /** SKU çakışmasını kayıttan önce alan hatası olarak bildirir (ham veritabanı hatası yerine). */
  private async assertSkusFree(
    productId: string | null,
    input: ProductInput,
  ): Promise<void> {
    const conflicts = await this.products.skuConflicts(
      productId,
      input.variants.map((variant) => ({ id: variant.id, sku: variant.sku })),
    );
    const entries = Object.entries(conflicts);
    if (entries.length === 0) return;
    throw new ProductValidationError(
      Object.fromEntries(
        entries.map(([index, message]) => [`variants.${index}.sku`, message]),
      ),
    );
  }

  async create(raw: unknown, actor: Actor): Promise<string> {
    const input = this.parse(raw);
    await this.assertSkusFree(null, input);
    const slug = await this.resolveSlug(input);

    const id = await this.products.create(input, slug);
    await this.audit.log(
      withActor(actor, {
        action: "product.create",
        entityType: "Product",
        entityId: id,
        after: { name: input.name, slug, status: input.status },
      }),
    );
    return id;
  }

  async update(id: string, raw: unknown, actor: Actor): Promise<void> {
    const input = this.parse(raw);
    const before = await this.get(id);
    await this.assertSkusFree(id, input);

    const requestedSlug = input.slug?.trim()
      ? slugify(input.slug)
      : before.slug;
    if (requestedSlug !== before.slug) {
      if (await this.products.slugTaken(requestedSlug, id)) {
        throw new ProductValidationError({
          slug: "Bu adres başka bir üründe kullanılıyor",
        });
      }
    }
    const slug = requestedSlug || before.slug;

    await this.products.update(id, input, slug);

    if (slug !== before.slug) {
      // Eski adres aramada ve dış bağlantılarda kırılmasın.
      await this.products.addRedirect(`/urun/${before.slug}`, `/urun/${slug}`);
    }

    await this.audit.log(
      withActor(actor, {
        action: "product.update",
        entityType: "Product",
        entityId: id,
        before: this.snapshot(before),
        after: this.inputSnapshot(input, slug),
      }),
    );
  }

  /** Kaydetmeden doğrular; hatalarda ProductValidationError fırlatır. */
  validate(raw: unknown): ProductInput {
    return this.parse(raw);
  }

  private parse(raw: unknown): ProductInput {
    const result = productInputSchema.safeParse(raw);
    if (!result.success) {
      throw new ProductValidationError(toFieldErrors(result.error.issues));
    }
    return result.data;
  }

  private async resolveSlug(input: ProductInput): Promise<string> {
    const wanted = input.slug?.trim() ? slugify(input.slug) : input.name;
    if (
      input.slug?.trim() &&
      (await this.products.slugTaken(slugify(wanted)))
    ) {
      throw new ConflictError("Bu adres başka bir üründe kullanılıyor");
    }
    return uniqueSlug(wanted, (candidate) =>
      this.products.slugTaken(candidate),
    );
  }

  private snapshot(product: EditableProduct) {
    return {
      name: product.name,
      slug: product.slug,
      status: product.status,
      variants: product.variants.map((v) => ({
        sku: v.sku,
        price: v.price,
        stock: v.stockQuantity,
        active: v.isActive,
      })),
    };
  }

  private inputSnapshot(input: ProductInput, slug: string) {
    return {
      name: input.name,
      slug,
      status: input.status,
      variants: input.variants.map((v) => ({
        sku: v.sku,
        price: v.price,
        stock: v.stockQuantity,
        active: v.isActive,
      })),
    };
  }
}

"use server";

import { getProductAdminService } from "@/modules/admin/container";
import { runAdminAction, type AdminActionResult } from "@/modules/admin/action";
import { PERMISSIONS } from "@/shared/permissions";

export async function saveProductOrderAction(
  categoryId: string | null,
  ids: string[],
): Promise<AdminActionResult> {
  return runAdminAction(
    PERMISSIONS.PRODUCT_WRITE,
    (actor) =>
      getProductAdminService().saveOrder(categoryId || null, ids, actor),
    ["/admin/urunler", "/admin/urunler/siralama", "/"],
  );
}

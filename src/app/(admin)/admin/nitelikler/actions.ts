"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { runAdminAction, type AdminActionResult } from "@/modules/admin/action";
import { getTaxonomyService } from "@/modules/admin/container";
import { settingsService } from "@/modules/settings/container";
import { PERMISSIONS } from "@/shared/permissions";

const PATHS = ["/admin/nitelikler", "/admin/urunler"];
const perm = PERMISSIONS.CATALOG_MANAGE;

export async function saveAttributeAction(
  id: string | null,
  payload: unknown,
): Promise<AdminActionResult> {
  return runAdminAction(
    perm,
    async (actor) => {
      await getTaxonomyService().saveAttribute(id, payload, actor);
    },
    PATHS,
  );
}

export async function deleteAttributeAction(
  id: string,
): Promise<AdminActionResult> {
  return runAdminAction(
    perm,
    (actor) => getTaxonomyService().deleteAttribute(id, actor),
    PATHS,
  );
}

export async function addAttributeValueAction(
  attributeId: string,
  value: string,
): Promise<AdminActionResult> {
  return runAdminAction(
    perm,
    (actor) =>
      getTaxonomyService().addAttributeValue(attributeId, { value }, actor),
    PATHS,
  );
}

export async function updateAttributeValueAction(
  valueId: string,
  value: string,
): Promise<AdminActionResult> {
  return runAdminAction(
    perm,
    (actor) =>
      getTaxonomyService().updateAttributeValue(valueId, { value }, actor),
    PATHS,
  );
}

export async function deleteAttributeValueAction(
  valueId: string,
): Promise<AdminActionResult> {
  return runAdminAction(
    perm,
    (actor) => getTaxonomyService().deleteAttributeValue(valueId, actor),
    PATHS,
  );
}

export async function saveBrandAction(
  id: string | null,
  name: string,
): Promise<AdminActionResult> {
  return runAdminAction(
    perm,
    async (actor) => {
      await getTaxonomyService().saveBrand(id, { name }, actor);
    },
    PATHS,
  );
}

/** @deprecated Yerine `saveBrandAction(null, name)` kullanın. */
export async function createBrandAction(
  name: string,
): Promise<AdminActionResult> {
  return saveBrandAction(null, name);
}

export async function deleteBrandAction(
  id: string,
): Promise<AdminActionResult> {
  return runAdminAction(
    perm,
    (actor) => getTaxonomyService().deleteBrand(id, actor),
    PATHS,
  );
}

/** Kategori ve arama listelerinde marka / fiyat filtresinin görünürlüğü. */
export async function saveListingFilterSettingsAction(
  payload: unknown,
): Promise<AdminActionResult> {
  const result = await runAdminAction(
    perm,
    (actor) => settingsService.saveListingFilterSettings(payload, actor),
    ["/admin/nitelikler", "/ara"],
  );
  if (result.ok) {
    try {
      revalidatePath("/kategori/[slug]", "page");
      revalidateTag("listing_filter_settings", "max");
    } catch {
      // Etiket önbelleği yoksa ayar en geç 60 sn içinde yenilenir.
    }
  }
  return result;
}

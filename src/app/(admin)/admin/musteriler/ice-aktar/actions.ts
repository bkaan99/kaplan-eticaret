"use server";

import { revalidatePath } from "next/cache";
import { getCustomerImportService } from "@/modules/admin/container";
import type { CustomerImportReport } from "@/modules/admin/import/customer-import.service";
import { hasPermission } from "@/modules/auth/authorization";
import { requireUser } from "@/modules/auth/session";
import { ForbiddenError, isAppError } from "@/shared/errors";
import { reportError } from "@/shared/error-reporter";
import { PERMISSIONS } from "@/shared/permissions";
import { getClientIp } from "@/shared/rate-limit";

const MAX_FILE_BYTES = 2 * 1024 * 1024;

export type CustomerImportState =
  | { kind: "idle" }
  | { kind: "error"; message: string }
  | { kind: "report"; report: CustomerImportReport };

/** Müşteri hesabı açmak hem "İçe aktar" hem "Müşteri düzenle" yetkisi ister. */
export async function runCustomerImportAction(
  _previous: CustomerImportState,
  formData: FormData,
): Promise<CustomerImportState> {
  try {
    const user = await requireUser();
    if (
      user.type !== "STAFF" ||
      !hasPermission(user.permissions, PERMISSIONS.IMPORT_RUN) ||
      !hasPermission(user.permissions, PERMISSIONS.CUSTOMER_UPDATE)
    ) {
      throw new ForbiddenError();
    }
    const actor = { userId: user.id, ip: await getClientIp() };
    const dryRun = formData.get("intent") !== "apply";
    const file = formData.get("file");

    if (!(file instanceof File) || file.size === 0) {
      return { kind: "error", message: "Bir dosya seçin" };
    }
    if (file.size > MAX_FILE_BYTES) {
      return { kind: "error", message: "Dosya 2 MB'tan büyük olamaz" };
    }

    const report = await getCustomerImportService().run(
      await file.text(),
      // Onay kutusu işaretli değilse form alanı hiç gönderilmez.
      { dryRun, skipSuspicious: formData.get("skipSuspicious") === "on" },
      actor,
    );
    if (!dryRun) revalidatePath("/admin/musteriler");
    return { kind: "report", report };
  } catch (error) {
    if (isAppError(error)) return { kind: "error", message: error.message };
    reportError(error, { action: "customerImport" });
    return {
      kind: "error",
      message: "İşlem tamamlanamadı, lütfen tekrar deneyin.",
    };
  }
}

import { connection } from "next/server";
import { hasPermission } from "@/modules/auth/authorization";
import { requireUser } from "@/modules/auth/session";
import { toCsv } from "@/shared/csv";
import { PERMISSIONS } from "@/shared/permissions";
import {
  IMPORT_TEMPLATES,
  type ImportTemplateType,
} from "@/modules/admin/import/templates";

export async function GET(
  _request: Request,
  context: { params: Promise<{ type: string }> },
) {
  await connection();
  const { type } = await context.params;
  const template = IMPORT_TEMPLATES[type as ImportTemplateType];
  if (!template) return new Response("Bulunamadı", { status: 404 });

  // Stok şablonu "Stok güncelle" yetkisiyle de indirilebilir; diğerleri "İçe aktar" ister.
  const user = await requireUser();
  const allowed =
    user.type === "STAFF" &&
    (hasPermission(user.permissions, PERMISSIONS.IMPORT_RUN) ||
      (type === "stok" &&
        hasPermission(user.permissions, PERMISSIONS.INVENTORY_UPDATE)));
  if (!allowed) return new Response("Yetkiniz yok", { status: 403 });

  return new Response(toCsv(template.headers, template.rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="sablon-${type}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

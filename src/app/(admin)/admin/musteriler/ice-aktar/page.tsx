import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AccessDenied } from "@/components/admin/access-denied";
import { AdminLoading } from "@/components/admin/admin-list";
import { PageHeader } from "@/components/admin/page-header";
import { adminPage } from "@/modules/admin/guard";
import { hasPermission } from "@/modules/auth/authorization";
import { PERMISSIONS } from "@/shared/permissions";
import { CustomerImportForm } from "./customer-import-form";

export const metadata: Metadata = { title: "Müşteri içe aktarma" };

async function ImportContent() {
  const user = await adminPage(PERMISSIONS.CUSTOMER_UPDATE);
  if (!user || !hasPermission(user.permissions, PERMISSIONS.IMPORT_RUN)) {
    return <AccessDenied />;
  }

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-2 text-sm text-muted-foreground">
        <p>
          Eski siteden indirilen müşteri listesini yükleyin. Sütunlar:{" "}
          <code>E-posta</code> (zorunlu), <code>Ad Soyad</code> (veya{" "}
          <code>Ad</code> + <code>Soyad</code>), isteğe bağlı{" "}
          <code>Telefon</code> ve <code>Kayıt tarihi</code> (gün/ay/yıl). Sekme,{" "}
          <code>;</code> veya <code>,</code> ile ayrılmış olabilir.
        </p>
        <ul className="list-inside list-disc">
          <li>
            Hesaplar <strong>parolasız</strong> açılır; eski parolalar
            taşınamaz. Müşteri “Şifremi unuttum” ile yeni parola belirler veya
            Google ile giriş yapar.
          </li>
          <li>
            Sistemde zaten kayıtlı e-postalar atlanır; dosyayı tekrar yüklemek
            güvenlidir.
          </li>
          <li>
            Hatalı satır varsa hiçbir hesap açılmaz. Önce “Önizle” ile kontrol
            edin.
          </li>
          <li>
            Bu işlem e-posta göndermez. Duyuru e-postasında yalnızca hesabın
            taşındığını bildirin; pazarlama izni olmayan müşteriye kampanya
            gönderilmemeli.
          </li>
        </ul>
      </div>
      <CustomerImportForm />
    </div>
  );
}

export default function CustomerImportPage() {
  return (
    <>
      <PageHeader
        title="Müşteri içe aktarma"
        actions={
          <Link
            href="/admin/musteriler"
            className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3 text-[13px] font-medium text-slate-600 shadow-2xs transition hover:bg-slate-50 hover:text-slate-900"
          >
            Müşterilere dön
          </Link>
        }
      />
      <Suspense fallback={<AdminLoading />}>
        <ImportContent />
      </Suspense>
    </>
  );
}

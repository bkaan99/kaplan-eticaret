import type { Metadata } from "next";
import { Suspense } from "react";
import { AccessDenied } from "@/components/admin/access-denied";
import { AdminLoading } from "@/components/admin/admin-list";
import { CsvDownloadLink } from "@/components/admin/csv-download-link";
import { PageHeader } from "@/components/admin/page-header";
import { adminPage } from "@/modules/admin/guard";
import { hasPermission } from "@/modules/auth/authorization";
import { PERMISSIONS } from "@/shared/permissions";
import { ImportForm } from "./import-form";

export const metadata: Metadata = { title: "Ürün içe aktarma" };

async function ImportContent() {
  const user = await adminPage();
  const canImport = hasPermission(user!.permissions, PERMISSIONS.IMPORT_RUN);
  const canStock = hasPermission(
    user!.permissions,
    PERMISSIONS.INVENTORY_UPDATE,
  );
  if (!canImport && !canStock) return <AccessDenied />;

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-2 text-sm text-muted-foreground">
        <p>
          Dosya <strong>CSV</strong> olmalı (Excel&apos;den “CSV UTF-8” olarak
          kaydedin). Ayraç olarak <code>;</code> veya <code>,</code>{" "}
          kullanılabilir.
        </p>
        <ul className="list-inside list-disc">
          {canImport ? (
            <li>
              <strong>Yeni ürün:</strong> her satır bir varyanttır; aynı{" "}
              <code>urun_adi</code> (veya <code>slug</code>) tek ürün olur.
              Kategori slug veya adıyla, marka adıyla eşleşir. Mevcut ürün ve
              SKU&apos;lar atlanır. Durum belirtilmezse <em>taslak</em> olur.
            </li>
          ) : null}
          <li>
            <strong>Toplu güncelleme:</strong> SKU ile eşleşir; boş hücre o
            alanı değiştirmez
            {canImport ? (
              <>
                , <code>indirimsiz_fiyat</code> için <code>-</code> değeri alanı
                temizler
              </>
            ) : (
              <>
                . Yetkiniz yalnızca <strong>stok</strong> sütununu güncellemeye
                izin verir
              </>
            )}
            . Hatalı satır varsa hiçbir güncelleme uygulanmaz.
          </li>
        </ul>
        <div className="flex flex-wrap items-center gap-2.5 pt-2">
          {canImport ? (
            <>
              <CsvDownloadLink
                href="/admin/urunler/ice-aktar/sablon/urunler"
                label="Ürün Şablonu"
              />
              <CsvDownloadLink
                href="/admin/urunler/ice-aktar/sablon/guncelle"
                label="Fiyat & Stok Şablonu"
              />
            </>
          ) : null}
          <CsvDownloadLink
            href="/admin/urunler/ice-aktar/sablon/stok"
            label="Stok Şablonu"
          />
        </div>
      </div>
      <ImportForm canImportProducts={canImport} />
    </div>
  );
}

export default function ImportPage() {
  return (
    <>
      <PageHeader title="Ürün içe aktarma" />
      <Suspense fallback={<AdminLoading />}>
        <ImportContent />
      </Suspense>
    </>
  );
}

"use client";

import { useState } from "react";
import { Notice } from "../icerik/content-ui";
import { useActionRunner } from "@/components/admin/use-action-runner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { saveListingFilterSettingsAction } from "./actions";

interface ListingFilterSettings {
  brand: boolean;
  price: boolean;
}

const OPTIONS: {
  key: keyof ListingFilterSettings;
  label: string;
  hint: string;
}[] = [
  {
    key: "brand",
    label: "Marka filtresi",
    hint: "Kategori ve arama listelerinde marka seçimi",
  },
  {
    key: "price",
    label: "Fiyat filtresi",
    hint: "En az / en çok fiyat aralığı",
  },
];

/**
 * Vitrin filtreleri: marka ve fiyat burada açılıp kapatılır; nitelik
 * filtreleri her niteliğin "Vitrin filtresi" ayarıyla yönetilir. Ayar hem
 * masaüstü filtre panelinde hem mobil filtre çekmecesinde geçerlidir.
 */
export function ListingFilterCard({
  initial,
  filterableAttributes,
}: {
  initial: ListingFilterSettings;
  filterableAttributes: string[];
}) {
  const [form, setForm] = useState(initial);
  const { pending, message, setMessage, run } = useActionRunner();
  const dirty = form.brand !== initial.brand || form.price !== initial.price;

  return (
    <Card className="mb-5 flex flex-col gap-4 rounded-2xl p-5">
      <div>
        <h2 className="text-sm font-semibold text-slate-900">
          Vitrin filtreleri
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Kategori ve arama sayfalarındaki filtre panelinde hangi filtrelerin
          görüneceğini seçin. Kapatılan filtre vitrinde görünmez ve adresten
          gelse bile uygulanmaz.
        </p>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        {OPTIONS.map((option) => (
          <label
            key={option.key}
            className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3 hover:bg-slate-50"
          >
            <input
              type="checkbox"
              checked={form[option.key]}
              onChange={(event) => {
                setMessage(null);
                setForm((current) => ({
                  ...current,
                  [option.key]: event.target.checked,
                }));
              }}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600"
            />
            <span className="flex flex-col">
              <span className="text-[13px] font-semibold text-slate-800">
                {option.label}
              </span>
              <span className="text-[11px] text-slate-500">{option.hint}</span>
            </span>
          </label>
        ))}
        <div className="rounded-xl border border-dashed border-slate-200 p-3">
          <p className="text-[13px] font-semibold text-slate-800">
            Nitelik filtreleri
          </p>
          <p className="text-[11px] text-slate-500">
            {filterableAttributes.length > 0
              ? `Açık: ${filterableAttributes.join(", ")}. Aşağıda her niteliğin "Düzenle" penceresinden açıp kapatın.`
              : 'Açık nitelik filtresi yok. Aşağıda niteliğin "Düzenle" penceresinden açabilirsiniz.'}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Notice message={message} onDismiss={() => setMessage(null)} />
        <Button
          type="button"
          disabled={pending || !dirty}
          onClick={() =>
            run(
              () => saveListingFilterSettingsAction(form),
              "Filtre ayarları kaydedildi. Vitrine en geç 1 dakikada yansır.",
            )
          }
          className="ml-auto rounded-xl bg-emerald-700 text-white hover:bg-emerald-800"
        >
          {pending ? "Kaydediliyor..." : "Kaydet"}
        </Button>
      </div>
    </Card>
  );
}

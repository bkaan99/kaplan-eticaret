"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import type { SortableProduct } from "@/modules/admin/catalog/product-admin.repository";
import { saveProductOrderAction } from "./actions";

const STATUS_LABEL: Record<SortableProduct["status"], string> = {
  ACTIVE: "Yayında",
  DRAFT: "Taslak",
  ARCHIVED: "Arşiv",
};

export function ProductSortEditor({
  categoryId,
  products,
  canWrite,
}: {
  categoryId: string | null;
  products: SortableProduct[];
  canWrite: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = useState(products);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const dirty = useMemo(
    () => items.some((item, index) => item.id !== products[index]?.id),
    [items, products],
  );

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    setItems((current) => {
      const next = [...current];
      const [row] = next.splice(index, 1);
      next.splice(target, 0, row!);
      return next;
    });
    setMessage(null);
  }

  function moveTo(index: number, target: number) {
    if (target === index || target < 0 || target >= items.length) return;
    setItems((current) => {
      const next = [...current];
      const [row] = next.splice(index, 1);
      next.splice(target, 0, row!);
      return next;
    });
    setMessage(null);
  }

  function save() {
    startTransition(async () => {
      const result = await saveProductOrderAction(
        categoryId,
        items.map((item) => item.id),
      );
      if (!result.ok) {
        setMessage(result.error ?? "Sıralama kaydedilemedi");
        return;
      }
      setMessage("Sıralama kaydedildi. Vitrinde Önerilen sırası bu düzendir.");
      router.refresh();
    });
  }

  if (items.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-10 text-center text-[13px] text-slate-500">
        Bu kapsamda sıralanacak ürün yok.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12px] text-slate-500">
          Üstteki ürün vitrinde önce görünür. {items.length} ürün.
        </p>
        {canWrite ? (
          <Button type="button" disabled={!dirty || pending} onClick={save}>
            {pending ? "Kaydediliyor…" : "Sıralamayı kaydet"}
          </Button>
        ) : null}
      </div>
      {message ? (
        <p role="status" className="text-[12px] text-slate-600">
          {message}
        </p>
      ) : null}
      <ol className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {items.map((item, index) => (
          <li
            key={item.id}
            className="flex items-center gap-3 px-3 py-2.5 sm:px-4"
          >
            <span className="w-7 shrink-0 text-right text-[12px] font-semibold text-slate-400 tabular-nums">
              {index + 1}
            </span>
            <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-slate-100">
              <Image
                src={item.imageUrl ?? "/placeholder.svg"}
                alt=""
                fill
                sizes="40px"
                className="object-cover"
              />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-medium text-slate-900">
                {item.name}
              </span>
              <span className="block truncate text-[11px] text-slate-400">
                {item.categoryName} · {STATUS_LABEL[item.status]}
              </span>
            </span>
            {canWrite ? (
              <span className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                  disabled={index === 0 || pending}
                  onClick={() => moveTo(index, 0)}
                  aria-label={`${item.name} ürününü en üste taşı`}
                  title="En üste taşı"
                >
                  ⤒
                </button>
                <button
                  type="button"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                  disabled={index === 0 || pending}
                  onClick={() => move(index, -1)}
                  aria-label={`${item.name} ürününü yukarı taşı`}
                  title="Yukarı taşı"
                >
                  ▲
                </button>
                <button
                  type="button"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                  disabled={index === items.length - 1 || pending}
                  onClick={() => move(index, 1)}
                  aria-label={`${item.name} ürününü aşağı taşı`}
                  title="Aşağı taşı"
                >
                  ▼
                </button>
                <button
                  type="button"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                  disabled={index === items.length - 1 || pending}
                  onClick={() => moveTo(index, items.length - 1)}
                  aria-label={`${item.name} ürününü en alta taşı`}
                  title="En alta taşı"
                >
                  ⤓
                </button>
              </span>
            ) : null}
          </li>
        ))}
      </ol>
    </div>
  );
}

"use client";

import { Reorder, useDragControls } from "motion/react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import type { SortableProduct } from "@/modules/admin/catalog/product-admin.repository";
import { saveProductOrderAction } from "./actions";

const STATUS_LABEL: Record<SortableProduct["status"], string> = {
  ACTIVE: "Yayında",
  DRAFT: "Taslak",
  ARCHIVED: "Satıştan kalktı",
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
          {canWrite
            ? " Satırı soldaki tutamaçtan sürükleyerek veya oklarla taşıyın."
            : ""}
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
      <Reorder.Group
        as="ol"
        axis="y"
        values={items}
        onReorder={(next: SortableProduct[]) => {
          if (!canWrite || pending) return;
          setItems(next);
          setMessage(null);
        }}
        className="overflow-hidden rounded-xl border border-slate-200 bg-white"
      >
        {items.map((item, index) => (
          <SortRow
            key={item.id}
            item={item}
            index={index}
            count={items.length}
            canWrite={canWrite}
            disabled={pending}
            onMove={(direction) => move(index, direction)}
            onMoveTo={(target) => moveTo(index, target)}
          />
        ))}
      </Reorder.Group>
    </div>
  );
}

/**
 * Sıralanabilir satır: soldaki tutamaçtan sürüklenir (fare ve dokunmatik).
 * Satırın geri kalanı sürüklemeyi başlatmaz; böylece mobilde sayfa kaydırılabilir
 * ve oklar tıklanabilir kalır.
 */
function SortRow({
  item,
  index,
  count,
  canWrite,
  disabled,
  onMove,
  onMoveTo,
}: {
  item: SortableProduct;
  index: number;
  count: number;
  canWrite: boolean;
  disabled: boolean;
  onMove: (direction: -1 | 1) => void;
  onMoveTo: (target: number) => void;
}) {
  const controls = useDragControls();
  const [dragging, setDragging] = useState(false);

  return (
    <Reorder.Item
      as="li"
      value={item}
      dragListener={false}
      dragControls={controls}
      onDragStart={() => setDragging(true)}
      onDragEnd={() => setDragging(false)}
      className={`relative flex items-center gap-3 border-b border-slate-100 bg-white px-3 py-2.5 last:border-b-0 sm:px-4 ${
        dragging ? "z-10 shadow-lg ring-1 ring-emerald-300" : ""
      }`}
    >
      {canWrite ? (
        <button
          type="button"
          disabled={disabled}
          onPointerDown={(event) => {
            if (disabled) return;
            event.preventDefault();
            controls.start(event);
          }}
          className="flex h-9 w-6 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600 active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-30"
          aria-label={`${item.name} ürününü sürükleyerek taşı`}
          title="Sürükleyerek taşı"
        >
          <svg
            width="12"
            height="18"
            viewBox="0 0 12 18"
            fill="currentColor"
            aria-hidden="true"
          >
            <circle cx="3" cy="3" r="1.5" />
            <circle cx="9" cy="3" r="1.5" />
            <circle cx="3" cy="9" r="1.5" />
            <circle cx="9" cy="9" r="1.5" />
            <circle cx="3" cy="15" r="1.5" />
            <circle cx="9" cy="15" r="1.5" />
          </svg>
        </button>
      ) : null}
      <span className="w-7 shrink-0 text-right text-[12px] font-semibold text-slate-400 tabular-nums">
        {index + 1}
      </span>
      <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-slate-100">
        <Image
          src={item.imageUrl ?? "/placeholder.svg"}
          alt=""
          fill
          sizes="40px"
          className="pointer-events-none object-cover"
          draggable={false}
        />
      </span>
      <span className="min-w-0 flex-1 select-none">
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
            disabled={index === 0 || disabled}
            onClick={() => onMoveTo(0)}
            aria-label={`${item.name} ürününü en üste taşı`}
            title="En üste taşı"
          >
            ⤒
          </button>
          <button
            type="button"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30"
            disabled={index === 0 || disabled}
            onClick={() => onMove(-1)}
            aria-label={`${item.name} ürününü yukarı taşı`}
            title="Yukarı taşı"
          >
            ▲
          </button>
          <button
            type="button"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30"
            disabled={index === count - 1 || disabled}
            onClick={() => onMove(1)}
            aria-label={`${item.name} ürününü aşağı taşı`}
            title="Aşağı taşı"
          >
            ▼
          </button>
          <button
            type="button"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30"
            disabled={index === count - 1 || disabled}
            onClick={() => onMoveTo(count - 1)}
            aria-label={`${item.name} ürününü en alta taşı`}
            title="En alta taşı"
          >
            ⤓
          </button>
        </span>
      ) : null}
    </Reorder.Item>
  );
}

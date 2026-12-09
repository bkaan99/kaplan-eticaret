"use client";

import { useEffect, useState } from "react";
import { TruckIcon } from "./icons";

type AnnouncementItem = {
  id: string;
  prefix: string;
  highlight: string;
  suffix?: string;
  showTruck?: boolean;
};

const HOLD_MS = 4200;

export function AnnouncementBar({
  freeShippingLabel,
}: {
  freeShippingLabel: string;
}) {
  const items: AnnouncementItem[] = [
    {
      id: "shipping",
      prefix: `${freeShippingLabel} ve üzeri siparişlerde `,
      highlight: "kargo ücretsiz",
      showTruck: true,
    },
    {
      id: "same-day",
      prefix: "Hafta içi 14:00'e kadar verilen siparişler ",
      highlight: "aynı gün kargoda",
    },
    {
      id: "custom",
      prefix: "Kendi Turşunu Yap ile ",
      highlight: "damak tadına özel karışım hazırla",
    },
    {
      id: "heritage",
      prefix: "1968'den beri ",
      highlight: "doğal fermantasyon ve katkısız lezzet",
    },
  ];

  const [slide, setSlide] = useState<{
    index: number;
    prevIndex: number | null;
  }>({ index: 0, prevIndex: null });
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setSlide((current) => ({
        index: (current.index + 1) % items.length,
        prevIndex: current.index,
      }));
    }, HOLD_MS);
    return () => clearInterval(timer);
  }, [paused, items.length]);

  const { index, prevIndex } = slide;

  return (
    <div
      className="bg-brand-dark text-white"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="relative mx-auto h-8 max-w-6xl overflow-hidden px-4 text-center text-xs font-medium">
        {items.map((item, i) => {
          const isCurrent = i === index;
          const isLeaving = i === prevIndex && i !== index;

          const stateClass = isCurrent
            ? "translate-x-0 opacity-100 transition-all duration-700 ease-in-out"
            : isLeaving
              ? "translate-x-full opacity-0 transition-all duration-700 ease-in-out"
              : "-translate-x-full opacity-0 transition-none";

          return (
            <div
              key={item.id}
              aria-hidden={!isCurrent}
              className={`absolute inset-0 flex items-center justify-center gap-2 px-4 ${stateClass} motion-reduce:transition-none`}
            >
              {item.showTruck ? (
                <TruckIcon
                  width={14}
                  height={14}
                  className="shrink-0 text-amber-300"
                />
              ) : null}
              <p className="truncate text-white/90">
                {item.prefix}
                <strong className="font-bold text-amber-300">
                  {item.highlight}
                </strong>
                {item.suffix ?? ""}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

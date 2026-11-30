"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "./icons";

const DEFAULT_ITEM = "w-[calc(50%-0.375rem)] shrink-0 snap-start sm:w-[calc((100%-2.5rem)/3)] lg:w-[calc((100%-3.75rem)/4)]";

/**
 * Carousel geser: scroll-snap native (sentuh dan trackpad bekerja tanpa JS), tombol panah hanya di layar lebar.
 * Item (server component) dikirim sebagai children; setiap child dibungkus <li>. Penanda carousel: bilah progres tipis di bawah
 * (posisi dan lebar mengikuti geseran) dan pudar di tepi kanan selama masih ada item di sebelahnya.
 */
export function ProductCarousel({ children, label, prev, next, itemClass = DEFAULT_ITEM }: { children: React.ReactNode[]; label: string; prev: string; next: string; itemClass?: string }) {
  const ref = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false, left: 0, width: 100 });

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const max = Math.max(el.scrollWidth - el.clientWidth, 1);
    const width = Math.min(100, (el.clientWidth / el.scrollWidth) * 100);
    setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8, width, left: (el.scrollLeft / max) * (100 - width) });
  }, []);
  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure]);

  const go = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: calm ? "auto" : "smooth" });
  };

  return (
    <div>
      <div className="relative">
        <ul ref={ref} onScroll={measure} aria-label={label} tabIndex={0} className="carousel flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain scroll-smooth pb-2 sm:gap-5">
          {children.map((c, i) => <li key={i} className={itemClass}>{c}</li>)}
        </ul>
        <span aria-hidden className={`pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[var(--bg)] to-transparent transition-opacity duration-300 sm:w-14 ${edge.end ? "opacity-0" : "opacity-100"}`} />
      </div>
      {edge.width < 99 && (
        <div className="mt-3 flex items-center gap-4">
          <div aria-hidden className="relative h-0.5 flex-1 rounded-full bg-[var(--line)]">
            <span className="absolute inset-y-0 rounded-full bg-[var(--color-brand-600)] transition-[left] duration-150 dark:bg-[var(--color-brand-500)]" style={{ left: `${edge.left}%`, width: `${edge.width}%` }} />
          </div>
          <div className="hidden gap-2 md:flex">
            <button type="button" onClick={() => go(-1)} disabled={edge.start} aria-label={prev} className="btn btn-ghost !h-11 !w-11 !p-0 disabled:opacity-40"><Icon name="chevron-left" size={20} /></button>
            <button type="button" onClick={() => go(1)} disabled={edge.end} aria-label={next} className="btn btn-ghost !h-11 !w-11 !p-0 disabled:opacity-40"><Icon name="chevron-right" size={20} /></button>
          </div>
        </div>
      )}
    </div>
  );
}

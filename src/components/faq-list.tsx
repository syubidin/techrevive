"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { Icon } from "./icons";

/**
 * Accordion FAQ dengan animasi buka-tutup halus (tinggi panel dianimasikan lewat grid-template-rows, lihat .acc-panel).
 * Semua jawaban tetap ada di HTML (bagus untuk SEO), yang tertutup disembunyikan dari keyboard dan pembaca layar (inert).
 */
export function FaqList({ items, locale, moreLabel }: { items: ReadonlyArray<{ q: string; a: string; href?: string }>; locale: string; moreLabel: string }) {
  const base = useId();
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
      {items.map((it, i) => {
        const on = open === i;
        return (
          <div key={it.q}>
            <h3>
              <button type="button" id={`${base}-b${i}`} aria-expanded={on} aria-controls={`${base}-p${i}`} onClick={() => setOpen(on ? null : i)}
                className="flex min-h-14 w-full items-center justify-between gap-4 py-4 text-left font-semibold">
                {it.q}
                <Icon name="chevron-down" size={18} className={`muted shrink-0 transition-transform duration-300 ${on ? "rotate-180" : ""}`} />
              </button>
            </h3>
            <div id={`${base}-p${i}`} role="region" aria-labelledby={`${base}-b${i}`} className="acc-panel" data-open={on} inert={!on}>
              <div className="overflow-hidden pb-5 pr-8">
                <p className="muted text-sm leading-relaxed">{it.a}</p>
                {it.href && <Link href={`/${locale}${it.href}`} className="mt-2 inline-block text-sm font-semibold text-[var(--color-brand-600)] underline-offset-4 hover:underline dark:text-[var(--color-brand-300)]">{moreLabel}</Link>}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { getAsset } from "@/lib/assets";
import { Visual } from "./visual";

/**
 * Alur "Cara pesan": garis progres yang terisi sampai tahap aktif, ketuk tahap untuk pindah. Berjalan sendiri tiap 5 detik
 * selama terlihat di layar, dan berhenti selamanya setelah pengunjung memilih tahap sendiri (atau bila "kurangi gerakan").
 */
export function OrderSteps({ steps, nextLabel, againLabel }: { steps: ReadonlyArray<{ t: string; d: string }>; nextLabel: string; againLabel: string }) {
  const [active, setActive] = useState(0);
  const [auto, setAuto] = useState(true);
  const [seen, setSeen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const last = steps.length - 1;

  useEffect(() => {
    const el = root.current;
    if (!el || !auto) return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, [auto]);

  useEffect(() => {
    if (!auto || !seen || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setActive((a) => (a >= last ? 0 : a + 1)), 5000);
    return () => window.clearInterval(id);
  }, [auto, seen, last]);

  const pick = (i: number) => { setAuto(false); setActive(i); };
  const next = () => pick(active >= last ? 0 : active + 1);
  const key = `process/step-${active + 1}`;
  const hasImg = !!getAsset(key);
  const step = steps[active];

  return (
    <div ref={root}>
      <ol className="relative grid" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
        {/* Garis: lebar 100% / n di tiap sisi dipotong agar mulai dan berakhir di titik tengah kolom pertama dan terakhir. */}
        <span aria-hidden className="absolute top-[1.1rem] h-0.5 rounded-full bg-[var(--line)]" style={{ left: `${50 / steps.length}%`, right: `${50 / steps.length}%` }} />
        <span aria-hidden className="steps-fill absolute top-[1.1rem] h-0.5 origin-left rounded-full bg-[var(--color-brand-600)] dark:bg-[var(--color-brand-500)]" style={{ left: `${50 / steps.length}%`, width: `${(100 - 100 / steps.length) * (active / last)}%` }} />
        {steps.map((s, i) => (
          <li key={s.t}>
            <button type="button" onClick={() => pick(i)} aria-current={i === active ? "step" : undefined} className="group relative flex w-full flex-col items-center gap-2 px-1">
              <span className={`grid h-9 w-9 place-items-center rounded-full border-2 text-sm font-extrabold transition-colors duration-300 ${i <= active ? "border-[var(--color-brand-600)] bg-[var(--color-brand-600)] text-white dark:border-[var(--color-brand-500)] dark:bg-[var(--color-brand-500)] dark:text-[var(--color-ink-950)]" : "border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] group-hover:border-[var(--color-brand-500)]"}`}>{i + 1}</span>
              <span className={`text-center text-xs font-semibold leading-tight transition-colors sm:text-sm ${i === active ? "text-[var(--fg)]" : "muted"}`}>{s.t}</span>
            </button>
          </li>
        ))}
      </ol>

      {/* Seluruh panel bisa diketuk untuk lanjut; tombol di bawah teks untuk keyboard dan pembaca layar. */}
      <div key={active} onClick={next} aria-live="polite" className="step-panel mt-7 flex cursor-pointer items-center gap-4 rounded-2xl sm:mt-9 sm:gap-8">
        {hasImg && <Visual k={key} sizes="(min-width: 640px) 320px, 144px" className="aspect-[4/3] w-36 shrink-0 rounded-xl object-cover sm:w-80" />}
        <div className="min-w-0">
          <p className="muted text-xs font-semibold sm:text-sm">{active + 1} / {steps.length}</p>
          <h3 className="mt-0.5 text-lg font-bold sm:text-xl">{step.t}</h3>
          <p className="muted mt-1.5 max-w-md text-sm leading-relaxed">{step.d}</p>
          <button type="button" onClick={(e) => { e.stopPropagation(); next(); }} className="mt-2 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[var(--color-brand-600)] hover:underline dark:text-[var(--color-brand-300)]">
            {active >= last ? againLabel : nextLabel}<span aria-hidden>→</span>
          </button>
        </div>
      </div>
    </div>
  );
}

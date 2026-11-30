"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Pembungkus tooltip: muncul di atas elemen saat hover/fokus, digambar di <body> dengan posisi fixed sehingga tidak
 * terpotong oleh kartu, carousel, atau container ber-overflow. Teks juga tersedia untuk pembaca layar (sr-only).
 */
export function Tip({ text, className = "", focusable = true, children }: { text: string; className?: string; focusable?: boolean; children: React.ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);

  const show = () => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    // 124px = setengah lebar maksimum tooltip + jarak aman, agar tidak keluar dari layar
    setPos({ x: Math.min(Math.max(r.left + r.width / 2, 124), window.innerWidth - 124), y: r.top });
  };
  const hide = () => setPos(null);

  useEffect(() => {
    if (!pos) return;
    window.addEventListener("scroll", hide, { passive: true, capture: true });
    return () => window.removeEventListener("scroll", hide, true);
  }, [pos]);

  return (
    <span ref={ref} tabIndex={focusable ? 0 : undefined} onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide} className={`cursor-help ${className}`}>
      {children}
      <span className="sr-only">{text}</span>
      {pos && createPortal(
        <span role="tooltip" aria-hidden className="tip-pop" style={{ left: pos.x, top: pos.y }}>{text}</span>,
        document.body,
      )}
    </span>
  );
}

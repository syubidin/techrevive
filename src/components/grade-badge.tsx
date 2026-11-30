import type { Messages } from "@/lib/i18n";

/**
 * Badge grade A/B/C: huruf dalam kotak berwarna + nama grade. Warna per grade ada di globals.css ([data-grade]).
 * Penjelasan singkat muncul sebagai tooltip (.tip) saat hover/fokus. `anchored`: dipakai di atas gambar kartu produk
 * (tooltip mengikuti lebar area gambar agar tidak terpotong).
 */
export function GradeBadge({ grade, t, className = "", focusable = true, anchored = false }: { grade: "A" | "B" | "C"; t: Messages; className?: string; focusable?: boolean; anchored?: boolean }) {
  return (
    <span data-grade={grade} tabIndex={focusable ? 0 : undefined} className={`grade-badge has-tip ${anchored ? "tip-static" : ""} ${className}`}>
      <b aria-hidden>{grade}</b>{t.grade[grade].split(" — ")[0]}
      <span role="tooltip" className="tip">{t.gradeTip[grade]}</span>
    </span>
  );
}

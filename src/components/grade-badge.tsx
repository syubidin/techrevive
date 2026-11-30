import type { Messages } from "@/lib/i18n";

/**
 * Badge grade A/B/C: huruf dalam kotak berwarna + nama grade. Warna per grade ada di globals.css ([data-grade]).
 * Penjelasan singkat grade muncul sebagai tooltip (hover/fokus) dan juga lewat title untuk layar sentuh/pembaca layar.
 */
export function GradeBadge({ grade, t, className = "", focusable = true }: { grade: "A" | "B" | "C"; t: Messages; className?: string; focusable?: boolean }) {
  const tip = t.gradeTip[grade];
  return (
    <span data-grade={grade} tabIndex={focusable ? 0 : undefined} title={tip} aria-label={`${t.grade[grade].split(" — ")[0]}. ${tip}`} className={`grade-badge group/tip ${className}`}>
      <b aria-hidden>{grade}</b>{t.grade[grade].split(" — ")[0]}
      <span role="tooltip" className="grade-tip">{tip}</span>
    </span>
  );
}

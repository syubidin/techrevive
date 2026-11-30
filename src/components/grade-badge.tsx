import type { Messages } from "@/lib/i18n";

/** Badge grade A/B/C: huruf dalam kotak berwarna + nama grade. Warna per grade ada di globals.css ([data-grade]). */
export function GradeBadge({ grade, t, className = "" }: { grade: "A" | "B" | "C"; t: Messages; className?: string }) {
  return <span data-grade={grade} className={`grade-badge ${className}`}><b aria-hidden>{grade}</b>{t.grade[grade].split(" — ")[0]}</span>;
}

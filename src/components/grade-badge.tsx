import type { Messages } from "@/lib/i18n";
import { Tip } from "./tip";

/** Badge grade A/B/C: huruf dalam kotak berwarna + nama grade. Warna per grade di globals.css ([data-grade]); tooltip di atas badge. */
export function GradeBadge({ grade, t, className = "", focusable = true }: { grade: "A" | "B" | "C"; t: Messages; className?: string; focusable?: boolean }) {
  return (
    <span data-grade={grade} className={`contents`}>
      <Tip text={t.gradeTip[grade]} focusable={focusable} className={`grade-badge ${className}`}>
        <b aria-hidden>{grade}</b>{t.grade[grade].split(" — ")[0]}
      </Tip>
    </span>
  );
}

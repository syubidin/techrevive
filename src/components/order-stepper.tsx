import { Icon } from "./icons";
import { stepStates, type TrackStatus } from "@/lib/track";

const LABELS = ["Masuk", "Penawaran", "Bayar", "Proses", "Dikirim", "Selesai"];

/** Checklist 6 tahap: hijau + centang untuk tahap yang sudah lewat, gelap untuk tahap yang sedang ditunggu. Dipakai admin dan pelanggan. */
export function OrderStepper({ status, labels = LABELS, ariaLabel = "Progres pesanan" }: { status: TrackStatus; labels?: readonly string[]; ariaLabel?: string }) {
  const states = stepStates(status);
  if (states.length === 0) return null;
  return (
    <ol className="grid grid-cols-6 gap-1" aria-label={ariaLabel}>
      {states.map((st, i) => (
        <li key={labels[i]} className="flex flex-col items-center gap-1.5 text-center" aria-current={st === "current" ? "step" : undefined}>
          <span className={`grid h-8 w-8 place-items-center rounded-full border text-xs font-bold ${st === "done" ? "border-green-600 bg-green-600 text-white" : st === "current" ? "border-[var(--color-ink-900)] bg-[var(--color-ink-900)] text-white dark:border-white dark:bg-white dark:text-[var(--color-ink-900)]" : "border-[var(--line)] muted"}`}>
            {st === "done" ? <Icon name="check" size={14} /> : i + 1}
            <span className="sr-only">{st === "done" ? " ✓" : ""}</span>
          </span>
          <span className={`text-[11px] leading-tight sm:text-xs ${st === "current" ? "font-bold" : st === "todo" ? "muted" : ""}`}>{labels[i]}</span>
        </li>
      ))}
    </ol>
  );
}

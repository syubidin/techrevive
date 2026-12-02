/** Bulan kalender menurut WIB (UTC+7, tanpa DST). Kunci bulan berformat "YYYY-MM". */
const WIB = 7 * 3600 * 1000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export const monthKey = (d: Date): string => {
  const w = new Date(d.getTime() + WIB);
  return `${w.getUTCFullYear()}-${String(w.getUTCMonth() + 1).padStart(2, "0")}`;
};

/** N bulan terakhir (terlama dulu) sampai bulan berjalan. */
export function lastMonths(n: number, now: Date): string[] {
  const w = new Date(now.getTime() + WIB);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(w.getUTCFullYear(), w.getUTCMonth() - (n - 1 - i), 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  });
}

/** Rentang [start, end) bulan itu sebagai waktu UTC; null bila format salah. */
export function monthRange(key: string): { start: Date; end: Date } | null {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(key);
  if (!m) return null;
  const y = Number(m[1]), mo = Number(m[2]) - 1;
  return { start: new Date(Date.UTC(y, mo, 1) - WIB), end: new Date(Date.UTC(y, mo + 1, 1) - WIB) };
}

export const monthLabel = (key: string, long = false): string => {
  const [y, m] = key.split("-");
  return `${MONTHS[Number(m) - 1] ?? m} ${long ? y : y.slice(2)}`;
};

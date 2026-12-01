/** Logika murni ulasan (tanpa DB/React) agar mudah diuji. */
export const REVIEW_BODY_MIN = 10;
export const REVIEW_BODY_MAX = 800;

export type ReviewStatusKey = "PENDING" | "APPROVED" | "REJECTED";
export const REVIEW_STATUSES: readonly ReviewStatusKey[] = ["PENDING", "APPROVED", "REJECTED"];
export const REVIEW_LABEL: Record<ReviewStatusKey, string> = { PENDING: "Menunggu", APPROVED: "Disetujui", REJECTED: "Ditolak" };
export const isReviewStatus = (v: unknown): v is ReviewStatusKey => typeof v === "string" && (REVIEW_STATUSES as readonly string[]).includes(v);

/** Bintang harus bilangan bulat 1..5; selain itu null. */
export function cleanRating(raw: unknown): number | null {
  const n = typeof raw === "number" ? raw : Number(String(raw ?? "").trim());
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
}

/** Rapikan teks ulasan: spasi, baris kosong berlebih, karakter kontrol. Null bila terlalu pendek/panjang. */
export function cleanReviewBody(raw: string): string | null {
  const t = raw.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  return t.length >= REVIEW_BODY_MIN && t.length <= REVIEW_BODY_MAX ? t : null;
}

/** Nama tampil publik: "Budi Santoso" -> "Budi S.", satu kata -> "Budi". Tidak pernah membocorkan nama lengkap. */
export function maskName(full: string): string {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Pembeli";
  const first = parts[0].slice(0, 20);
  return parts.length === 1 ? first : `${first} ${Array.from(parts[parts.length - 1])[0].toUpperCase()}.`;
}

/** Ringkasan rating dari hitungan per bintang. avg dibulatkan 1 desimal; null bila belum ada ulasan. */
export function summarize(counts: Partial<Record<number, number>>): { count: number; avg: number | null } {
  let count = 0, sum = 0;
  for (let r = 1; r <= 5; r++) { const c = counts[r] ?? 0; count += c; sum += c * r; }
  return { count, avg: count ? Math.round((sum / count) * 10) / 10 : null };
}

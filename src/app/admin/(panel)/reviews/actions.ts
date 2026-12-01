"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit, requirePermission } from "@/lib/admin";
import { cleanRating, cleanReviewBody } from "@/lib/review";

export interface ReviewActionState { ok?: boolean; error?: string }

const idSchema = z.string().min(1).max(64);

/** Halaman produk (ISR) dan Lacak ikut disegarkan agar perubahan langsung terlihat. */
async function refreshViews(productId: string) {
  const p = await db.product.findUnique({ where: { id: productId }, select: { slug: true } });
  if (p) for (const l of ["id", "en"]) revalidatePath(`/${l}/product/${p.slug}`);
  revalidatePath("/admin/reviews");
  revalidatePath("/admin");
}

/** Setujui atau tolak. Atomik terhadap status yang dibaca agar dua petugas tidak saling menimpa. */
export async function moderateReview(_prev: ReviewActionState, formData: FormData): Promise<ReviewActionState> {
  const me = await requirePermission("review.moderate");
  const id = idSchema.safeParse(formData.get("id"));
  const to = z.enum(["APPROVED", "REJECTED"]).safeParse(formData.get("to"));
  if (!id.success || !to.success) return { error: "Data tidak valid." };
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 300);
  if (to.data === "REJECTED" && !reason) return { error: "Alasan penolakan wajib diisi (terlihat oleh pembeli)." };
  const cur = await db.review.findUnique({ where: { id: id.data }, select: { status: true, productId: true } });
  if (!cur) return { error: "Ulasan tidak ditemukan." };
  const r = await db.review.updateMany({
    where: { id: id.data, status: cur.status },
    data: { status: to.data, rejectReason: to.data === "REJECTED" ? reason : null, moderatedById: me.id, moderatedAt: new Date() },
  });
  if (r.count === 0) return { error: "Status ulasan baru saja berubah. Muat ulang halaman." };
  await audit(me.id, `review.${to.data === "APPROVED" ? "approve" : "reject"}`, "Review", id.data, { from: cur.status, ...(reason && to.data === "REJECTED" ? { reason } : {}) });
  await refreshViews(cur.productId);
  return { ok: true };
}

/** Ubah bintang/teks (mis. membuang data pribadi). Status tidak berubah; ditandai "diedit admin". */
export async function editReview(_prev: ReviewActionState, formData: FormData): Promise<ReviewActionState> {
  const me = await requirePermission("review.moderate");
  const id = idSchema.safeParse(formData.get("id"));
  const rating = cleanRating(formData.get("rating"));
  const body = cleanReviewBody(String(formData.get("body") ?? ""));
  if (!id.success || !rating) return { error: "Bintang harus 1 sampai 5." };
  if (!body) return { error: "Teks ulasan harus 10 sampai 800 karakter." };
  const cur = await db.review.findUnique({ where: { id: id.data }, select: { productId: true, rating: true, body: true } });
  if (!cur) return { error: "Ulasan tidak ditemukan." };
  if (cur.rating === rating && cur.body === body) return { ok: true };
  await db.review.update({ where: { id: id.data }, data: { rating, body, editedByAdmin: true } });
  await audit(me.id, "review.edit", "Review", id.data, { rating: { from: cur.rating, to: rating } });
  await refreshViews(cur.productId);
  return { ok: true };
}

export async function deleteReview(formData: FormData): Promise<void> {
  const me = await requirePermission("review.moderate");
  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return;
  const cur = await db.review.findUnique({ where: { id: id.data }, select: { productId: true, status: true, rating: true } });
  if (!cur) return;
  await db.review.delete({ where: { id: id.data } });
  await audit(me.id, "review.delete", "Review", id.data, { status: cur.status, rating: cur.rating });
  await refreshViews(cur.productId);
}

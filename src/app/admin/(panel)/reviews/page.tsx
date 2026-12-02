import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { fmtDateTime, requirePermission } from "@/lib/admin";
import { isReviewStatus, REVIEW_LABEL, REVIEW_STATUSES, type ReviewStatusKey } from "@/lib/review";
import { AdminPageHeader } from "@/components/admin-page-header";
import { Icon } from "@/components/icons";
import { Stars } from "@/components/review-panel";
import { ReviewActions } from "./review-actions";

export const metadata = { title: "Ulasan" };
const PAGE = 20;
const TONE: Record<ReviewStatusKey, string> = { PENDING: "chip-tone-warn", APPROVED: "chip-tone-ok", REJECTED: "chip-tone-bad" };

export default async function ReviewsPage({ searchParams }: { searchParams: Promise<{ s?: string; q?: string; page?: string }> }) {
  await requirePermission("review.moderate");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 60);
  const page = Math.max(1, Math.min(500, Number(sp.page) || 1));
  const filter = isReviewStatus(sp.s) ? sp.s : null;
  const where: Prisma.ReviewWhereInput = {
    ...(filter ? { status: filter } : {}),
    ...(q ? { OR: [{ customerName: { contains: q, mode: "insensitive" } }, { body: { contains: q, mode: "insensitive" } }, { product: { nameId: { contains: q, mode: "insensitive" } } }, { inquiry: { code: { contains: q, mode: "insensitive" } } }] } : {}),
  };
  const [rows, total, counts] = await Promise.all([
    db.review.findMany({
      where, orderBy: [{ createdAt: "desc" }], skip: (page - 1) * PAGE, take: PAGE,
      select: { id: true, rating: true, body: true, status: true, rejectReason: true, editedByAdmin: true, customerName: true, createdAt: true, product: { select: { nameId: true } }, inquiry: { select: { id: true, code: true } } },
    }),
    db.review.count({ where }),
    db.review.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const countOf = (s: ReviewStatusKey) => counts.find((c) => c.status === s)?._count._all ?? 0;
  const qs = (patch: Record<string, string>) => new URLSearchParams({ ...(filter ? { s: filter } : {}), ...(q ? { q } : {}), ...patch }).toString();
  const tab = (on: boolean) => (on ? "tab tab-on" : "tab");
  // Antrean "Menunggu" dibuka lebih dulu kalau ada, supaya yang perlu tindakan langsung terlihat.
  return (
    <div className="space-y-5">
      <AdminPageHeader title="Ulasan pembeli" icon="star" />
      <form className="flex gap-2" role="search">
        {filter && <input type="hidden" name="s" value={filter} />}
        <div className="relative w-full max-w-sm">
          <Icon name="search" size={18} className="muted pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input name="q" defaultValue={q} className="input !pl-10" placeholder="Cari nama, produk, kode pesanan, isi…" maxLength={60} aria-label="Cari ulasan" />
        </div>
        <button className="btn btn-primary">Cari</button>
      </form>

      <nav className="tabs" aria-label="Status ulasan">
        <Link href={q ? `/admin/reviews?${new URLSearchParams({ q })}` : "/admin/reviews"} className={tab(!filter)}>Semua</Link>
        {REVIEW_STATUSES.map((st) => (
          <Link key={st} href={`/admin/reviews?${qs({ s: st, page: "1" })}`} className={tab(filter === st)}>{REVIEW_LABEL[st]}{countOf(st) > 0 && <span className="muted font-normal">{countOf(st)}</span>}</Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <div className="card grid place-items-center gap-2 p-10 text-center"><span className="muted"><Icon name="star" size={36} /></span><p className="muted">{filter === "PENDING" ? "Tidak ada ulasan yang menunggu. Semua sudah diperiksa." : "Belum ada ulasan."}</p></div>
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => (
            <li key={r.id} className="card space-y-3 p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Stars rating={r.rating} />
                <span className={`chip ${TONE[r.status]}`}>{REVIEW_LABEL[r.status]}</span>
                {r.editedByAdmin && <span className="chip chip-tone-mute">Diedit admin</span>}
                <span className="muted ml-auto text-xs">{fmtDateTime(r.createdAt)}</span>
              </div>
              <p className="whitespace-pre-line break-words text-sm">{r.body}</p>
              <p className="muted break-words text-xs">
                {r.customerName} · {r.product.nameId} · <Link href={`/admin/inquiries/${r.inquiry.id}`} className="font-mono underline-offset-2 hover:underline">{r.inquiry.code}</Link>
                {r.status === "REJECTED" && r.rejectReason ? ` · Alasan: ${r.rejectReason}` : ""}
              </p>
              <ReviewActions id={r.id} status={r.status} rating={r.rating} body={r.body} />
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-center gap-3 text-sm">
        {page > 1 && <Link className="btn btn-ghost" href={`/admin/reviews?${qs({ page: String(page - 1) })}`}><Icon name="chevron-left" size={16} />Sebelumnya</Link>}
        <span className="muted">Halaman {page} · {total} data</span>
        {page * PAGE < total && <Link className="btn btn-ghost" href={`/admin/reviews?${qs({ page: String(page + 1) })}`}>Berikutnya<Icon name="chevron-right" size={16} /></Link>}
      </div>
    </div>
  );
}

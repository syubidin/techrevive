import Link from "next/link";
import { db } from "@/lib/db";
import { can, fmtDateTime, idr, requireAdmin } from "@/lib/admin";
import { expireQuotes } from "@/lib/maintenance";
import { AdminPageHeader } from "@/components/admin-page-header";
import { DashboardCharts } from "@/components/dashboard-charts";
import { Icon, type IconName } from "@/components/icons";
import { lastMonths, monthLabel, monthRange } from "@/lib/months";

export const metadata = { title: "Dashboard" };

const DAY = 24 * 3600 * 1000;

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ denied?: string; m?: string }> }) {
  const me = await requireAdmin();
  const { denied, m } = await searchParams;
  const now = new Date();
  // Laporan bulanan: 12 bulan terakhir untuk grafik inquiry; kategori terjual untuk bulan yang dipilih (default bulan ini).
  const months = lastMonths(12, now);
  const selected = m && months.includes(m) ? m : months[months.length - 1];
  const sel = monthRange(selected)!;
  const firstMonth = monthRange(months[0])!.start;
  // Awal bulan menurut WIB (UTC+7), bukan UTC.
  const wib = new Date(now.getTime() + 7 * 3600 * 1000);
  const startMonth = new Date(Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), 1) - 7 * 3600 * 1000);
  const endToday = new Date(now.getTime() + DAY);

  // Cadangan bila jadwal otomatis belum aktif; jalur utama adalah /api/cron/maintenance.
  await expireQuotes(now);

  const [byStatus, dueFollowUps, recent, orders, daily, staleVerified, stockReview, openClaims, soldByCategory] = await Promise.all([
    db.inquiry.groupBy({ by: ["status"], _count: { _all: true } }),
    db.inquiry.findMany({
      where: { followUpAt: { lte: endToday }, status: { notIn: ["DELIVERED", "CANCELLED", "EXPIRED"] } },
      orderBy: { followUpAt: "asc" }, take: 5,
      select: { id: true, code: true, customerName: true, followUpAt: true, productSnapshot: true },
    }),
    db.inquiry.findMany({ where: { status: "NEW" }, orderBy: { createdAt: "desc" }, take: 5, select: { id: true, code: true, customerName: true, createdAt: true, productSnapshot: true } }),
    db.order.aggregate({ where: { paidAt: { gte: startMonth } }, _sum: { itemPrice: true } }),
    // Dihitung di database (bukan memuat semua baris): jumlah inquiry per bulan WIB.
    db.$queryRaw<Array<{ d: string; n: bigint }>>`SELECT to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM') AS d, count(*) AS n FROM "Inquiry" WHERE "createdAt" >= ${firstMonth} GROUP BY 1`,
    db.product.count({ where: { status: "PUBLISHED", deletedAt: null, availability: "VERIFIED", verifiedAt: { lt: new Date(now.getTime() - 48 * 3600 * 1000) } } }),
    can(me.role, "stock.review")
      ? db.order.findMany({
          where: { paidAt: { not: null }, stockAutoApplied: false, stockReviewedAt: null, inquiry: { status: { not: "CANCELLED" } } },
          orderBy: { paidAt: "desc" }, take: 8,
          select: { inquiryId: true, paidAt: true, inquiry: { select: { code: true, productSnapshot: true } } },
        })
      : Promise.resolve([]),
    db.warrantyClaim.count({ where: { status: { in: ["SUBMITTED", "REVIEWING", "APPROVED", "IN_SERVICE", "READY"] } } }),
    // Kategori produk yang terjual (sudah dibayar, bukan batal) pada bulan terpilih, dihitung di database.
    db.$queryRaw<Array<{ nameId: string; nameEn: string; n: bigint }>>`SELECT c."nameId" AS "nameId", c."nameEn" AS "nameEn", count(*) AS n FROM "Order" o JOIN "Inquiry" i ON i.id = o."inquiryId" JOIN "Product" p ON p.id = i."productId" JOIN "Category" c ON c.id = p."categoryId" WHERE o."paidAt" >= ${sel.start} AND o."paidAt" < ${sel.end} AND i.status <> 'CANCELLED' GROUP BY 1, 2 ORDER BY n DESC`,
  ]);

  const statusCount = Object.fromEntries(byStatus.map((s) => [s.status, s._count._all])) as Record<string, number>;

  const revenue = orders._sum.itemPrice ?? 0;

  const perMonth = new Map(daily.map((r) => [r.d, Number(r.n)]));
  const inquiryLine = months.map((k) => ({ label: monthLabel(k), value: perMonth.get(k) ?? 0 }));
  const categoryPie = soldByCategory.map((c) => ({ label: c.nameId, value: Number(c.n) }));

  const pendingReviews = can(me.role, "review.moderate") ? await db.review.count({ where: { status: "PENDING" } }) : 0;
  const n = (...keys: string[]) => keys.reduce((a, k) => a + (statusCount[k] ?? 0), 0);
  const kpis = [
    { label: "Perlu dibalas", value: n("NEW", "CONTACTED", "SUPPLIER_CHECKING"), href: "/admin/inquiries?g=reply", icon: "inbox" as IconName },
    { label: "Dalam proses", value: n("QUOTED", "AWAITING_PAYMENT", "PAID", "PROCURING", "RECEIVED_BY_US", "SHIPPED"), href: "/admin/inquiries?g=process", icon: "package" as IconName },
    { label: "Klaim garansi berjalan", value: openClaims, href: "/admin/claims", icon: "wrench" as IconName },
    can(me.role, "finance.view")
      ? { label: "Omzet bulan ini", value: idr(revenue), href: "/admin/reports", icon: "chart" as IconName }
      : { label: "Menunggu pembayaran", value: n("AWAITING_PAYMENT"), href: "/admin/inquiries?g=pay", icon: "wallet" as IconName },
  ];

  return (
    <div className="min-w-0 space-y-6 sm:space-y-8">
      <AdminPageHeader title="Dashboard" icon="dashboard" />
      {pendingReviews > 0 && (
        <Link href="/admin/reviews?s=PENDING" className="card flex items-center gap-3 p-4 text-sm transition hover:bg-[var(--color-ink-100)] dark:hover:bg-[var(--color-ink-800)]">
          <Icon name="star" size={18} className="shrink-0 text-amber-500" /><span><b>{pendingReviews}</b> ulasan menunggu persetujuan</span><Icon name="chevron-right" size={16} className="muted ml-auto" />
        </Link>
      )}
      {denied && <p className="card flex gap-2 p-4 text-sm text-[var(--color-danger-600)]"><Icon name="lock" size={18} className="shrink-0" />Anda tidak punya akses ke halaman tersebut.</p>}
      {staleVerified > 0 && <p className="card flex gap-2 p-4 text-sm"><Icon name="alert" size={18} className="mt-0.5 shrink-0 text-amber-600" /><span>{staleVerified} produk berstatus “Tersedia” sudah lebih dari 48 jam dan otomatis tampil sebagai “Check QC”. Pastikan unit masih siap, lalu konfirmasi ulang.</span></p>}

      {stockReview.length > 0 && (
        <section className="card min-w-0 border-[var(--color-brand-500)] p-4 sm:p-5">
          <h2 className="font-bold">Perlu tinjau stok ({stockReview.length})</h2>
          <p className="muted text-xs">Barang sudah terjual tetapi jumlah unit tidak tercatat. Tentukan Habis atau masih ada.</p>
          <ul className="mt-3 divide-y divide-[var(--line)] text-sm">
            {stockReview.map((o) => (
              <li key={o.inquiryId} className="break-words py-3">
                <Link href={`/admin/inquiries/${o.inquiryId}`} className="font-semibold underline-offset-4 hover:underline">{o.inquiry.code}</Link> · {(o.inquiry.productSnapshot as { name?: string }).name}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {kpis.map((k) => (
          <Link key={k.label} href={k.href} className="card hover-lift flex min-w-0 items-start justify-between gap-3 p-4 sm:p-5">
            <div className="min-w-0">
              <p className="muted text-xs font-semibold sm:text-sm">{k.label}</p>
              <p className="mt-2 break-words text-xl font-extrabold leading-tight sm:text-2xl lg:text-3xl">{k.value}</p>
            </div>
            <span className="icon-tile !h-9 !w-9 shrink-0 !rounded-xl sm:!h-10 sm:!w-10"><Icon name={k.icon} size={20} /></span>
          </Link>
        ))}
      </div>

      <DashboardCharts inquiries={inquiryLine} categories={categoryPie} months={months.map((k) => ({ key: k, label: monthLabel(k, true) })).reverse()} selected={selected} labels={{ inquiries: "Inquiry per bulan (12 bulan terakhir)", categories: `Kategori terjual, ${monthLabel(selected, true)}`, empty: "Belum ada penjualan di bulan ini.", unit: "unit" }} />

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        <section className="card min-w-0 p-4 sm:p-5">
          <h2 className="font-bold">Follow-up hari ini / terlewat</h2>
          <ul className="mt-3 divide-y divide-[var(--line)] text-sm">
            {dueFollowUps.length === 0 && <li className="muted py-3">Tidak ada.</li>}
            {dueFollowUps.map((i) => (
              <li key={i.id} className="break-words py-3">
                <Link href={`/admin/inquiries/${i.id}`} className="font-semibold underline-offset-4 hover:underline">{i.code}</Link> · {i.customerName}
                <p className="muted text-xs">{(i.productSnapshot as { name?: string }).name} · {i.followUpAt ? fmtDateTime(i.followUpAt) : ""}</p>
              </li>
            ))}
          </ul>
        </section>
        <section className="card min-w-0 p-4 sm:p-5">
          <h2 className="font-bold">Inquiry baru</h2>
          <ul className="mt-3 divide-y divide-[var(--line)] text-sm">
            {recent.length === 0 && <li className="muted py-3">Belum ada.</li>}
            {recent.map((i) => (
              <li key={i.id} className="break-words py-3">
                <Link href={`/admin/inquiries/${i.id}`} className="font-semibold underline-offset-4 hover:underline">{i.code}</Link> · {i.customerName}
                <p className="muted text-xs">{(i.productSnapshot as { name?: string }).name} · {fmtDateTime(i.createdAt)}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

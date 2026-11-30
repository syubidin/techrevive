import type { Report } from "@/lib/reports";
import { compactSeries } from "@/lib/reports";
import { idr } from "@/lib/admin";

const METHOD: Record<string, string> = { BANK_TRANSFER: "Transfer bank", VIRTUAL_ACCOUNT: "Virtual account", QRIS: "QRIS", UNKNOWN: "Tidak dicatat" };
const pct = (bps: number) => `${(bps / 100).toFixed(1)}%`;
const TOP = 5;

/**
 * Lembar cetak laporan: satu halaman A4, hanya ringkasan penting (ringkasan angka, grafik omzet, 5 produk teratas,
 * kategori, metode bayar). Tersembunyi di layar, tampil saat dicetak. Tanpa header/footer situs dan nomor halaman.
 */
export function ReportSheet({ report, from, to, printedAt }: { report: Report; from: string; to: string; printedAt: string }) {
  const t = report.totals;
  const bars = compactSeries(report.byDay, 31);
  const max = Math.max(1, ...bars.map((b) => b.revenue));
  const products = report.byProduct.slice(0, TOP);
  const kpis = [["Omzet barang", idr(t.revenue)], ["Laba kotor", idr(t.profit)], ["Order lunas", String(t.orders)], ["Margin", pct(t.marginBps)]];
  const minor = [["Modal", idr(t.cost)], ["Biaya pembayaran", idr(t.paymentFees)], ["Rata-rata order", idr(t.avgOrder)], ["Ongkir + asuransi", idr(t.shippingCollected)]];
  const th = "py-1 text-left text-[9px] font-semibold uppercase tracking-wide text-slate-500";
  const td = "border-t border-slate-200 py-1";

  return (
    <article className="paper print-sheet hidden text-[11px] leading-snug print:block" aria-label="Laporan penjualan">
      <header className="flex items-center justify-between border-b-2 border-[#07273E] pb-3">
        {/* Logo utama (biru) tetap, tidak mengikuti tema, agar selalu terlihat di kertas putih */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-blue.png" alt="TechRevive" height={40} className="h-10 w-auto" />
        <div className="text-right">
          <p className="text-lg font-extrabold text-[#07273E]">Laporan Penjualan</p>
          <p className="text-slate-600">Periode {from} s.d. {to} (WIB)</p>
        </div>
      </header>

      <section className="mt-4 grid grid-cols-4 gap-3">
        {kpis.map(([k, v]) => (
          <div key={k} className="rounded-lg border border-slate-300 p-2.5">
            <p className="text-[9px] font-semibold uppercase tracking-wide text-slate-500">{k}</p>
            <p className="mt-1 text-base font-extrabold text-[#07273E]">{v}</p>
          </div>
        ))}
      </section>
      <p className="mt-2 grid grid-cols-4 gap-3 text-slate-600">{minor.map(([k, v]) => <span key={k}>{k}: <b className="text-slate-900">{v}</b></span>)}</p>

      <section className="mt-4">
        <h2 className="text-xs font-bold text-[#07273E]">Omzet harian</h2>
        {bars.length === 0 ? <p className="mt-2 text-slate-500">Belum ada penjualan pada periode ini.</p> : (
          <>
            <div className="mt-2 flex h-28 items-end gap-[3px] border-b border-slate-400" role="img" aria-label="Grafik omzet harian">
              {bars.map((b) => <div key={b.label} className="flex-1 rounded-t-sm bg-[#07273E]" style={{ height: `${Math.max(2, (b.revenue / max) * 100)}%` }} />)}
            </div>
            <p className="mt-1 flex justify-between text-[9px] text-slate-500"><span>{bars[0].label}</span><span>Tertinggi {idr(max)}</span><span>{bars[bars.length - 1].label}</span></p>
          </>
        )}
      </section>

      <section className="mt-4">
        <h2 className="text-xs font-bold text-[#07273E]">Produk terlaris{report.byProduct.length > TOP ? ` (${TOP} teratas dari ${report.byProduct.length})` : ""}</h2>
        <table className="mt-1 w-full">
          <thead><tr><th className={th}>Produk</th><th className={th}>Unit</th><th className={`${th} text-right`}>Omzet</th><th className={`${th} text-right`}>Laba</th></tr></thead>
          <tbody>{products.map((p) => <tr key={p.sku}><td className={`${td} pr-2`}>{p.name} <span className="text-slate-500">({p.sku})</span></td><td className={td}>{p.orders}</td><td className={`${td} text-right`}>{idr(p.revenue)}</td><td className={`${td} text-right`}>{idr(p.profit)}</td></tr>)}</tbody>
        </table>
      </section>

      <div className="mt-4 grid grid-cols-2 gap-6">
        <section>
          <h2 className="text-xs font-bold text-[#07273E]">Per kategori</h2>
          <table className="mt-1 w-full">
            <thead><tr><th className={th}>Kategori</th><th className={th}>Unit</th><th className={`${th} text-right`}>Omzet</th></tr></thead>
            <tbody>{report.byCategory.slice(0, 6).map((c) => <tr key={c.name}><td className={td}>{c.name}</td><td className={td}>{c.orders}</td><td className={`${td} text-right`}>{idr(c.revenue)}</td></tr>)}</tbody>
          </table>
        </section>
        <section>
          <h2 className="text-xs font-bold text-[#07273E]">Metode pembayaran</h2>
          <table className="mt-1 w-full">
            <thead><tr><th className={th}>Metode</th><th className={th}>Order</th><th className={`${th} text-right`}>Omzet</th></tr></thead>
            <tbody>{report.byPayment.slice(0, 4).map((m) => <tr key={m.method}><td className={td}>{METHOD[m.method] ?? m.method}</td><td className={td}>{m.orders}</td><td className={`${td} text-right`}>{idr(m.revenue)}</td></tr>)}</tbody>
          </table>
        </section>
      </div>

      <p className="mt-5 border-t border-slate-200 pt-2 text-[9px] text-slate-500">Berdasarkan tanggal pembayaran lunas; order batal tidak dihitung. Dicetak {printedAt} WIB.</p>
    </article>
  );
}

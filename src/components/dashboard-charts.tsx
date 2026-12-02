"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import type { Chart as ChartType } from "chart.js";

type Line = { label: string; value: number };
type Props = { inquiries: Line[]; categories: Line[]; months: Array<{ key: string; label: string }>; selected: string; labels: { inquiries: string; categories: string; empty: string; unit: string } };

const PALETTE = ["#06b6d4", "#1b4670", "#16a34a", "#d97706", "#8b5cf6", "#ec4899", "#64748b"];

/** Line chart inquiry per bulan + pie kategori terjual pada bulan terpilih (Chart.js dimuat malas, hanya di dashboard). Warna mengikuti mode terang/gelap. */
export function DashboardCharts({ inquiries, categories, months, selected, labels }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const total = categories.reduce((a, c) => a + c.value, 0);
  const lineEl = useRef<HTMLCanvasElement>(null);
  const pieEl = useRef<HTMLCanvasElement>(null);
  const hasPie = categories.some((c) => c.value > 0);

  useEffect(() => {
    let line: ChartType | undefined;
    let pie: ChartType | undefined;
    let dead = false;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");

    const build = async () => {
      const { Chart } = await import("chart.js/auto");
      if (dead || !lineEl.current) return;
      line?.destroy();
      pie?.destroy();
      const dark = mq.matches;
      const cardBg = getComputedStyle(document.documentElement).getPropertyValue("--card").trim() || (dark ? "#08233c" : "#ffffff");
      const text = dark ? "#a9b8c9" : "#4a6785";
      const grid = dark ? "rgba(169,184,201,.14)" : "rgba(8,35,60,.08)";
      Chart.defaults.font.family = "inherit";
      Chart.defaults.color = text;

      line = new Chart(lineEl.current, {
        type: "line",
        data: { labels: inquiries.map((d) => d.label), datasets: [{ label: labels.inquiries, data: inquiries.map((d) => d.value), borderColor: "#06b6d4", backgroundColor: "rgba(6,182,212,.14)", fill: true, tension: 0.35, borderWidth: 2.5, pointRadius: 3, pointHoverRadius: 6, pointHoverBackgroundColor: "#06b6d4" }] },
        options: {
          responsive: true, maintainAspectRatio: false, interaction: { mode: "index", intersect: false },
          plugins: { legend: { display: false } },
          scales: { x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true } }, y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: grid }, border: { display: false } } },
        },
      });

      if (pieEl.current && hasPie) {
        pie = new Chart(pieEl.current, {
          type: "pie",
          data: { labels: categories.map((c) => c.label), datasets: [{ data: categories.map((c) => c.value), backgroundColor: categories.map((_, i) => PALETTE[i % PALETTE.length]), borderColor: cardBg, borderWidth: 2, hoverOffset: 10 }] },
          options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { position: "bottom", labels: { boxWidth: 10, boxHeight: 10, padding: 12, usePointStyle: true, generateLabels: (chart) => chart.data.labels!.map((l, i) => ({ text: `${l} (${categories[i]?.value ?? 0})`, fillStyle: PALETTE[i % PALETTE.length], strokeStyle: PALETTE[i % PALETTE.length], pointStyle: "circle", hidden: !chart.getDataVisibility(i), index: i })) }, onClick: (_e, item, legend) => { legend.chart.toggleDataVisibility(item.index!); legend.chart.update(); } },
              tooltip: { callbacks: { label: (c) => ` ${c.label}: ${c.parsed} ${labels.unit} (${total ? Math.round((Number(c.parsed) / total) * 100) : 0}%)` } } },
          },
        });
      }
    };

    void build();
    mq.addEventListener("change", build);
    return () => { dead = true; mq.removeEventListener("change", build); line?.destroy(); pie?.destroy(); };
  }, [inquiries, categories, labels, hasPie]);

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <section className="card min-w-0 p-4 sm:p-5">
        <h2 className="font-bold">{labels.inquiries}</h2>
        <div className="relative mt-4 h-56 w-full min-w-0 sm:h-64"><canvas ref={lineEl} role="img" aria-label={labels.inquiries} /></div>
        <table className="sr-only"><caption>{labels.inquiries}</caption><tbody>{inquiries.map((d) => <tr key={d.label}><th scope="row">{d.label}</th><td>{d.value}</td></tr>)}</tbody></table>
      </section>
      <section className="card min-w-0 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold">{labels.categories}</h2>
          <select
            aria-label="Pilih bulan laporan" value={selected} disabled={pending}
            onChange={(e) => start(() => router.push(`/admin?m=${e.target.value}`, { scroll: false }))}
            className="input !min-h-9 !w-auto !py-1 !text-sm"
          >
            {months.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
          </select>
        </div>
        {hasPie && <p className="muted mt-1 text-xs">Total {total} {labels.unit} terjual</p>}
        {hasPie ? (
          <div className="relative mt-4 h-72 w-full min-w-0"><canvas ref={pieEl} role="img" aria-label={labels.categories} /></div>
        ) : (
          <p className="muted mt-4 grid h-56 place-items-center text-center text-sm">{labels.empty}</p>
        )}
        {hasPie && <table className="sr-only"><caption>{labels.categories}</caption><tbody>{categories.map((c) => <tr key={c.label}><th scope="row">{c.label}</th><td>{c.value}</td></tr>)}</tbody></table>}
      </section>
    </div>
  );
}

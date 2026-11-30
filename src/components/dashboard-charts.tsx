"use client";

import { useEffect, useRef } from "react";
import type { Chart as ChartType } from "chart.js";

type Line = { label: string; value: number };
type Props = { inquiries: Line[]; categories: Line[]; labels: { inquiries: string; categories: string; empty: string; unit: string } };

const PALETTE = ["#06b6d4", "#1b4670", "#16a34a", "#d97706", "#8b5cf6", "#ec4899", "#64748b"];

/** Line chart inquiry harian + pie kategori terjual (Chart.js dimuat malas, hanya di dashboard). Warna mengikuti mode terang/gelap. */
export function DashboardCharts({ inquiries, categories, labels }: Props) {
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
      const text = dark ? "#a9b8c9" : "#4a6785";
      const grid = dark ? "rgba(169,184,201,.14)" : "rgba(8,35,60,.08)";
      Chart.defaults.font.family = "inherit";
      Chart.defaults.color = text;

      line = new Chart(lineEl.current, {
        type: "line",
        data: { labels: inquiries.map((d) => d.label), datasets: [{ label: labels.inquiries, data: inquiries.map((d) => d.value), borderColor: "#06b6d4", backgroundColor: "rgba(6,182,212,.14)", fill: true, tension: 0.35, borderWidth: 2.5, pointRadius: 0, pointHoverRadius: 5, pointHoverBackgroundColor: "#06b6d4" }] },
        options: {
          responsive: true, maintainAspectRatio: false, interaction: { mode: "index", intersect: false },
          plugins: { legend: { display: false } },
          scales: { x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 7 } }, y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: grid }, border: { display: false } } },
        },
      });

      if (pieEl.current && hasPie) {
        pie = new Chart(pieEl.current, {
          type: "pie",
          data: { labels: categories.map((c) => c.label), datasets: [{ data: categories.map((c) => c.value), backgroundColor: categories.map((_, i) => PALETTE[i % PALETTE.length]), borderColor: dark ? "#08233c" : "#ffffff", borderWidth: 2 }] },
          options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { position: "bottom", labels: { boxWidth: 10, boxHeight: 10, padding: 12, usePointStyle: true } }, tooltip: { callbacks: { label: (c) => ` ${c.label}: ${c.parsed} ${labels.unit}` } } },
          },
        });
      }
    };

    void build();
    mq.addEventListener("change", build);
    return () => { dead = true; mq.removeEventListener("change", build); line?.destroy(); pie?.destroy(); };
  }, [inquiries, categories, labels, hasPie]);

  return (
    <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
      <section className="card p-5">
        <h2 className="font-bold">{labels.inquiries}</h2>
        <div className="mt-4 h-56 sm:h-64"><canvas ref={lineEl} role="img" aria-label={labels.inquiries} /></div>
        <table className="sr-only"><caption>{labels.inquiries}</caption><tbody>{inquiries.map((d) => <tr key={d.label}><th scope="row">{d.label}</th><td>{d.value}</td></tr>)}</tbody></table>
      </section>
      <section className="card p-5">
        <h2 className="font-bold">{labels.categories}</h2>
        {hasPie ? (
          <div className="mt-4 h-56 sm:h-64"><canvas ref={pieEl} role="img" aria-label={labels.categories} /></div>
        ) : (
          <p className="muted mt-4 grid h-56 place-items-center text-center text-sm sm:h-64">{labels.empty}</p>
        )}
        {hasPie && <table className="sr-only"><caption>{labels.categories}</caption><tbody>{categories.map((c) => <tr key={c.label}><th scope="row">{c.label}</th><td>{c.value}</td></tr>)}</tbody></table>}
      </section>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { enter } from "@/lib/anim";
import { confirmReceivedAction, trackAction, type TrackData } from "@/app/[locale]/track/actions";
import type { Locale } from "@/config/site";
import { formatDate, formatIdr, type Messages } from "@/lib/i18n";
import { trackStep, type TrackStatus } from "@/lib/track";
import { ClaimPanel } from "./claim-panel";
import { CopyButton } from "./copy-button";
import { Icon } from "./icons";
import { OrderStepper } from "./order-stepper";
import { ReviewPanel } from "./review-panel";

type Creds = { code: string; phone: string };
type LookupError = "notFound" | "rateLimited" | "generic";
const KEY = "tr-creds"; // sessionStorage: hanya di tab ini, hilang saat tab ditutup
const STALE_MS = 60_000;
const isFinal = (s: TrackStatus) => s === "DELIVERED" || s === "CANCELLED" || s === "EXPIRED";

export function TrackForm({ locale, t, contactHref, initialCode = "" }: { locale: Locale; t: Messages; contactHref: string; initialCode?: string }) {
  const tr = t.track;
  const [d, setD] = useState<TrackData | null>(null);
  const [error, setError] = useState<LookupError | null>(null);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [pending, startLookup] = useTransition();
  const result = useRef<HTMLDivElement>(null);
  const creds = useRef<Creds>({ code: "", phone: "" });
  const [confirming, startConfirm] = useTransition();
  const [confirmError, setConfirmError] = useState<LookupError | null>(null);
  const [thanks, setThanks] = useState(false);
  const [origin, setOrigin] = useState("");

  /** Cari/ perbarui. `silent` = pembaruan latar belakang: data lama tetap tampil bila gagal. */
  const lookup = (c: Creds, silent = false) => {
    const fd = new FormData();
    fd.set("code", c.code); fd.set("phone", c.phone);
    startLookup(async () => {
      const r = await trackAction(null, fd);
      if (r?.ok) {
        creds.current = c; setD(r.data); setError(null); setRefreshFailed(false); setUpdatedAt(Date.now());
        try { sessionStorage.setItem(KEY, JSON.stringify(c)); } catch { /* mode privat: tetap jalan tanpa penyimpanan */ }
      } else if (silent) {
        setRefreshFailed(true);
      } else {
        setError(r && !r.ok ? r.error : "generic"); setD(null);
        try { sessionStorage.removeItem(KEY); } catch { /* abaikan */ }
      }
    });
  };
  const refresh = () => { if (creds.current.code) lookup(creds.current, true); };

  // Pulihkan pencarian terakhir di tab ini (kecuali tautan membawa kode lain), jadi kembali ke halaman tidak perlu isi ulang.
  useEffect(() => {
    setOrigin(window.location.origin);
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Creds | null;
      if (saved?.code && saved.phone && (!initialCode || saved.code === initialCode.toUpperCase())) { creds.current = saved; lookup(saved, false); }
    } catch { /* abaikan */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (d) void enter(result.current, "bottom"); }, [d === null]); // eslint-disable-line react-hooks/exhaustive-deps

  // Saat tab kembali terlihat dan data sudah > 1 menit, perbarui diam-diam (tidak ada polling terus-menerus; batas percobaan tetap aman).
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "visible" && d && !isFinal(d.status) && updatedAt && Date.now() - updatedAt > STALE_MS) refresh();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  });

  const status: TrackStatus | null = d ? (thanks ? "DELIVERED" : d.status) : null;
  const done = status === "DELIVERED";
  const cancelled = !!status && trackStep(status) < 0;
  const info = status ? tr.status[status] : null;
  const code = creds.current.code;
  const link = origin ? `${origin}/${locale}/track?code=${encodeURIComponent(code)}` : "";
  const clock = updatedAt ? new Intl.DateTimeFormat(locale === "id" ? "id-ID" : "en-GB", { timeStyle: "short", timeZone: "Asia/Jakarta" }).format(updatedAt) : "";

  return (
    <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
      {d ? (
        <div className="card space-y-4 p-5 lg:sticky lg:top-24 lg:self-start">
          <div>
            <p className="muted text-xs font-semibold uppercase tracking-wide">{tr.codeLabel}</p>
            <p className="mt-1 break-all font-mono text-lg font-bold">{code}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <CopyButton text={code} label={tr.copyCode} copiedLabel={tr.copied} />
            <CopyButton text={link} label={tr.copyLink} copiedLabel={tr.copied} />
          </div>
          <button type="button" onClick={refresh} disabled={pending} className="btn btn-primary w-full">
            <Icon name="refresh" size={18} className={pending ? "animate-spin" : ""} />{pending ? tr.refreshing : tr.refresh}
          </button>
          {updatedAt && <p className="muted text-center text-xs" aria-live="polite">{tr.updatedAt.replace("{time}", clock)}</p>}
          {refreshFailed && <p role="alert" className="text-xs text-red-700 dark:text-red-300">{tr.refreshFailed}</p>}
          <button type="button" className="btn btn-ghost btn-sm w-full" onClick={() => { setD(null); setThanks(false); setError(null); creds.current = { code: "", phone: "" }; try { sessionStorage.removeItem(KEY); } catch { /* abaikan */ } }}>
            {tr.newSearch}
          </button>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            setThanks(false); setConfirmError(null);
            lookup({ code: String(fd.get("code") ?? ""), phone: String(fd.get("phone") ?? "") });
          }}
          className="card space-y-4 p-5 lg:sticky lg:top-24 lg:self-start"
        >
          <div>
            <label htmlFor="code" className="label">{tr.code}</label>
            <input id="code" name="code" defaultValue={initialCode} className="input uppercase" placeholder={tr.codeHint} required maxLength={20} autoComplete="off" />
          </div>
          <div>
            <label htmlFor="phone" className="label">{tr.phone}</label>
            <input id="phone" name="phone" type="tel" inputMode="tel" className="input" placeholder="08xxxxxxxxxx" required maxLength={20} autoComplete="tel" autoFocus={!!initialCode} />
            {initialCode && <p className="muted mt-1 text-xs">{tr.prefillHint}</p>}
          </div>
          <button type="submit" disabled={pending} className="btn btn-primary w-full">
            <Icon name={pending ? "refresh" : "search"} size={18} className={pending ? "animate-spin" : ""} />
            {pending ? tr.checking : tr.submit}
          </button>
          <p className="muted text-xs">{tr.forgotCode} <Link href={contactHref} className="font-semibold underline underline-offset-2">{tr.forgotLink}</Link></p>
          {error && (
            <p role="alert" className="flex gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-300">
              <Icon name="alert" size={18} className="mt-0.5 shrink-0" />{tr[error]}
            </p>
          )}
        </form>
      )}

      <div aria-live="polite">
        {d && info && status ? (
          <div ref={result} className="card space-y-6 p-5 sm:p-6">
            <div>
              <p className="muted text-xs font-semibold uppercase tracking-wide">{tr.product}</p>
              <p className="mt-1 text-lg font-bold">{d.productName}</p>
              <p className="muted mt-1 text-sm">{tr.created}: {formatDate(d.createdAt, locale)}</p>
            </div>

            <OrderStepper status={status} labels={tr.steps} ariaLabel="Progress" />

            <div className={`flex gap-3 rounded-xl border p-4 ${cancelled ? "border-red-500/40 bg-red-500/10" : "border-[var(--line)] bg-[var(--color-ink-100)] dark:bg-[var(--color-ink-800)]"}`}>
              <Icon name={cancelled ? "alert" : done ? "circle-check" : "info"} className={`mt-0.5 shrink-0 ${done ? "text-green-600" : ""}`} />
              <div><p className="font-bold">{done ? tr.status.DELIVERED.t : info.t}</p><p className="muted mt-1 text-sm">{done ? tr.status.DELIVERED.d : info.d}</p></div>
            </div>

            {done && (
              <div className="flex gap-3 rounded-xl border border-green-600/40 bg-green-600/10 p-4" role="status">
                <Icon name="heart" className="mt-0.5 shrink-0 text-green-600" />
                <div><p className="font-bold">{tr.thanksTitle}</p><p className="mt-1 text-sm">{tr.thanksBody}</p></div>
              </div>
            )}

            {status === "SHIPPED" && (
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={confirming}
                  className="btn btn-primary w-full sm:w-auto"
                  onClick={() => {
                    const fd = new FormData();
                    fd.set("code", creds.current.code); fd.set("phone", creds.current.phone);
                    startConfirm(async () => {
                      const r = await confirmReceivedAction(fd);
                      if (r?.ok) { setThanks(true); setConfirmError(null); lookup(creds.current, true); } else setConfirmError(r && !r.ok ? r.error : "generic");
                    });
                  }}
                >
                  <Icon name={confirming ? "refresh" : "circle-check"} size={18} className={confirming ? "animate-spin" : ""} />
                  {confirming ? tr.checking : tr.confirmReceived}
                </button>
                <p className="muted text-xs">{tr.confirmHint}</p>
                {confirmError && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{tr[confirmError]}</p>}
              </div>
            )}

            {d.history.length > 1 && (
              <ol className="space-y-2 border-l-2 border-[var(--line)] pl-4 text-sm" aria-label={tr.timeline}>
                {[...d.history].reverse().map((h, i) => (
                  <li key={`${h.status}-${h.at}`} className="relative">
                    <span className={`absolute -left-[1.7rem] top-0.5 grid h-4 w-4 place-items-center rounded-full bg-green-600 text-white ${i === 0 ? "ring-4 ring-green-600/20" : ""}`} aria-hidden><Icon name="check" size={10} strokeWidth={3} /></span>
                    <p className={i === 0 ? "font-bold" : ""}>{tr.status[h.status].t}</p>
                    <p className="muted text-xs">{new Intl.DateTimeFormat(locale === "id" ? "id-ID" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(new Date(h.at))}</p>
                  </li>
                ))}
              </ol>
            )}

            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              {d.quotedPrice != null && (
                <div><dt className="muted">{tr.quotedPrice}</dt><dd className="font-bold">{formatIdr(d.quotedPrice)}</dd></div>
              )}
              {d.quoteExpiresAt && d.status === "QUOTED" && (
                <div><dt className="muted">{tr.validUntil}</dt><dd className="font-bold">{new Intl.DateTimeFormat(locale === "id" ? "id-ID" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(new Date(d.quoteExpiresAt))} WIB</dd></div>
              )}
              {d.delivery && (
                <div className="sm:col-span-2">
                  <dt className="muted">{tr.delivery}</dt>
                  <dd className="font-bold">
                    {d.delivery.method === "OWN_TEAM"
                      ? `${tr.ownTeam}${d.delivery.deliveredBy ? ` (${tr.by}: ${d.delivery.deliveredBy})` : ""}`
                      : `${tr.courier}: ${d.delivery.courier ?? "-"}${d.delivery.trackingNumber ? ` · ${tr.tracking} ${d.delivery.trackingNumber}` : ""}`}
                  </dd>
                </div>
              )}
            </dl>

            {d.status === "DELIVERED" && <ReviewPanel t={t} review={d.review} creds={creds.current} onChanged={refresh} />}

            {d.warranty && <ClaimPanel locale={locale} t={t} warranty={d.warranty} creds={creds.current} onChanged={refresh} />}
            {pending && <span className="sr-only" role="status">{tr.checking}</span>}

            <div className="flex flex-wrap gap-2">
              {d.invoiceToken && <Link href={`/${locale}/invoice/${d.invoiceToken}`} className="btn btn-ghost"><Icon name="receipt" size={18} />{tr.invoice}</Link>}
              <Link href={contactHref} className="btn btn-primary"><Icon name="mail" size={18} />{tr.helpWa}</Link>
            </div>
          </div>
        ) : (
          <div className="card grid place-items-center gap-3 p-10 text-center">
            <span className="muted"><Icon name="package" size={40} /></span>
            <p className="muted max-w-sm text-sm">{tr.intro}</p>
          </div>
        )}
      </div>
    </div>
  );
}

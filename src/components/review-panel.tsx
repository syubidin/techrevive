"use client";

import { useState, useTransition } from "react";
import { submitReviewAction, type TrackData } from "@/app/[locale]/track/actions";
import type { Messages } from "@/lib/i18n";
import { REVIEW_BODY_MAX, REVIEW_BODY_MIN } from "@/lib/review";
import { Icon } from "./icons";

export function Stars({ rating, size = 16 }: { rating: number; size?: number }) {
  return (
    <span className="inline-flex gap-0.5 text-amber-500" role="img" aria-label={`${rating}/5`}>
      {[1, 2, 3, 4, 5].map((n) => <Icon key={n} name="star" size={size} fill={n <= rating ? "currentColor" : "none"} className={n <= rating ? "" : "opacity-35"} />)}
    </span>
  );
}

/** Ulasan di halaman Lacak: formulir (jika belum menulis) atau status ulasan yang sudah dikirim. */
export function ReviewPanel({ t, review, creds, onChanged }: { t: Messages; review: TrackData["review"]; creds: { code: string; phone: string }; onChanged: () => void }) {
  const tr = t.track.review;
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [body, setBody] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (review) {
    const k = review.status === "APPROVED" ? "approved" : review.status === "REJECTED" ? "rejected" : "pending";
    const tone = k === "approved" ? "border-green-600/40 bg-green-600/10" : k === "rejected" ? "border-red-500/40 bg-red-500/10" : "border-[var(--line)]";
    return (
      <section className={`space-y-2 rounded-xl border p-4 sm:p-5 ${tone}`} aria-labelledby="review-h">
        <h3 id="review-h" className="flex items-center gap-2 font-bold"><Icon name="star" size={20} />{tr[`${k}T`]}</h3>
        <Stars rating={review.rating} />
        <p className="whitespace-pre-line text-sm">{review.body}</p>
        <p className="muted text-xs">{tr[`${k}D`]}{k === "rejected" && review.rejectReason ? ` ${tr.reason}: ${review.rejectReason}` : ""}</p>
      </section>
    );
  }

  const shown = hover || rating;
  const submit = () => {
    if (rating < 1) return setErr("invalidRating");
    if (body.trim().length < REVIEW_BODY_MIN) return setErr("invalidBody");
    setErr(null);
    const fd = new FormData();
    fd.set("code", creds.code); fd.set("phone", creds.phone); fd.set("rating", String(rating)); fd.set("body", body);
    start(async () => {
      const r = await submitReviewAction(fd);
      if (r?.ok || (r && !r.ok && r.error === "duplicate")) onChanged();
      else setErr(r && !r.ok ? r.error : "generic");
    });
  };

  return (
    <section className="space-y-4 rounded-xl border border-[var(--line)] p-4 sm:p-5" aria-labelledby="review-h">
      <div>
        <h3 id="review-h" className="flex items-center gap-2 font-bold"><Icon name="star" size={20} />{tr.title}</h3>
        <p className="muted mt-1 text-sm">{tr.intro}</p>
      </div>
      <fieldset onMouseLeave={() => setHover(0)}>
        <legend className="label">{tr.rating}</legend>
        <div className="flex items-center gap-1 text-amber-500">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="relative cursor-pointer rounded-md p-1 focus-within:outline focus-within:outline-2 focus-within:outline-[var(--color-brand-500)]" onMouseEnter={() => setHover(n)}>
              <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" aria-label={tr.ratingOf.replace("{n}", String(n))} />
              <Icon name="star" size={32} fill={n <= shown ? "currentColor" : "none"} className={n <= shown ? "" : "opacity-40"} />
            </label>
          ))}
          {rating > 0 && <span className="muted ml-2 text-sm">{tr.ratingOf.replace("{n}", String(rating))}</span>}
        </div>
      </fieldset>
      <div>
        <label htmlFor="review-body" className="label">{tr.body}</label>
        <textarea id="review-body" value={body} onChange={(e) => setBody(e.target.value)} maxLength={REVIEW_BODY_MAX} rows={4} className="input" placeholder={tr.bodyHint} />
        <p className="muted mt-1 text-right text-xs">{tr.counter.replace("{n}", String(body.length)).replace("{max}", String(REVIEW_BODY_MAX))}</p>
      </div>
      {err && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{(tr.errors as Record<string, string>)[err] ?? tr.errors.generic}</p>}
      <button type="button" onClick={submit} disabled={pending} className="btn btn-primary w-full sm:w-auto">
        <Icon name={pending ? "refresh" : "send"} size={18} className={pending ? "animate-spin" : ""} />{pending ? tr.sending : tr.submit}
      </button>
    </section>
  );
}

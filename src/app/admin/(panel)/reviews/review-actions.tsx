"use client";

import { useActionState, useState } from "react";
import { Icon } from "@/components/icons";
import { ConfirmButton } from "../../confirm-button";
import type { ReviewStatusKey } from "@/lib/review";
import { REVIEW_BODY_MAX } from "@/lib/review";
import { deleteReview, editReview, moderateReview, type ReviewActionState } from "./actions";

/** Tombol Setujui / Tolak / Edit / Hapus untuk satu ulasan. */
export function ReviewActions({ id, status, rating, body }: { id: string; status: ReviewStatusKey; rating: number; body: string }) {
  const [mode, setMode] = useState<"none" | "reject" | "edit">("none");
  const [mState, mAction, mPending] = useActionState<ReviewActionState, FormData>(async (p, fd) => { const r = await moderateReview(p, fd); if (r.ok) setMode("none"); return r; }, {});
  const [eState, eAction, ePending] = useActionState<ReviewActionState, FormData>(async (p, fd) => { const r = await editReview(p, fd); if (r.ok) setMode("none"); return r; }, {});
  const [stars, setStars] = useState(rating);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {status !== "APPROVED" && (
          <form action={mAction} data-confirm="Setujui ulasan ini? Ulasan akan tampil publik di halaman produk.">
            <input type="hidden" name="id" value={id} /><input type="hidden" name="to" value="APPROVED" />
            <button className="btn btn-primary btn-sm" disabled={mPending}><Icon name="circle-check" size={16} />Setujui</button>
          </form>
        )}
        {status !== "REJECTED" && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMode(mode === "reject" ? "none" : "reject")}><Icon name="x" size={16} />Tolak</button>}
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMode(mode === "edit" ? "none" : "edit")}><Icon name="pencil" size={16} />Edit</button>
        <form action={deleteReview}>
          <input type="hidden" name="id" value={id} />
          <ConfirmButton message="Hapus ulasan ini secara permanen? Tindakan ini tidak bisa dibatalkan.">
            <Icon name="trash" size={16} />Hapus
          </ConfirmButton>
        </form>
      </div>
      {mState.error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{mState.error}</p>}

      {mode === "reject" && (
        <form action={mAction} className="space-y-2 rounded-xl border border-[var(--line)] p-3" data-confirm="Tolak ulasan ini? Alasan terlihat oleh pembeli.">
          <input type="hidden" name="id" value={id} /><input type="hidden" name="to" value="REJECTED" />
          <label htmlFor={`rj-${id}`} className="label">Alasan penolakan (terlihat oleh pembeli)</label>
          <input id={`rj-${id}`} name="reason" required maxLength={300} className="input" placeholder="Contoh: Mengandung data pribadi atau bahasa kasar." />
          <button className="btn btn-primary btn-sm" disabled={mPending}>Tolak ulasan</button>
        </form>
      )}

      {mode === "edit" && (
        <form action={eAction} data-no-confirm className="space-y-3 rounded-xl border border-[var(--line)] p-3">
          <input type="hidden" name="id" value={id} /><input type="hidden" name="rating" value={stars} />
          <div>
            <p className="label">Bintang</p>
            <div className="flex gap-1 text-amber-500" role="radiogroup" aria-label="Bintang">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={`${n} bintang`} onClick={() => setStars(n)} className="rounded p-0.5">
                  <Icon name="star" size={26} fill={n <= stars ? "currentColor" : "none"} className={n <= stars ? "" : "opacity-40"} />
                </button>
              ))}
            </div>
          </div>
          <div>
            <label htmlFor={`bd-${id}`} className="label">Teks ulasan</label>
            <textarea id={`bd-${id}`} name="body" defaultValue={body} rows={4} maxLength={REVIEW_BODY_MAX} required className="input" />
          </div>
          {eState.error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{eState.error}</p>}
          <button className="btn btn-primary btn-sm" disabled={ePending}><Icon name={ePending ? "refresh" : "check"} size={16} className={ePending ? "animate-spin" : ""} />Simpan perubahan</button>
        </form>
      )}
    </div>
  );
}

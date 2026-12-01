"use client";

import { useActionState } from "react";
import { Icon } from "@/components/icons";
import { NOTE_MAX, UNASSIGNED_LABEL } from "@/lib/assignment";
import { addNoteAction, assignAction, type AssignState } from "./assign-actions";

type Entity = "inquiry" | "claim";

/**
 * Penanggung jawab, alurnya satu langkah:
 * - belum ada yang menangani: satu tombol besar "Ambil tugas ini" (Owner/Developer juga bisa menugaskan ke orang lain lewat lipatan)
 * - ditangani Anda: tombol "Lepas tugas"
 * - ditangani orang lain / sudah selesai: hanya informasi (Owner/Developer bisa mengalihkan)
 * Tombol yang tampil ditentukan `ui` (lib/assignment.ts, dihitung di server); server tetap memeriksa ulang semuanya.
 */
export function AssigneePanel({ entity, id, assignee, meId, ui, closed, users }: {
  entity: Entity; id: string; assignee: { id: string; name: string } | null; meId: string;
  ui: { canTake: boolean; canRelease: boolean; canAssign: boolean }; closed: boolean; users: Array<{ id: string; name: string }> | null;
}) {
  const [state, action, pending] = useActionState<AssignState, FormData>(assignAction, {});
  const options = (users ?? []).filter((u) => u.id !== assignee?.id);
  const mine = assignee?.id === meId;
  const field = (mode: "take" | "release" | "assign") => (
    <><input type="hidden" name="entity" value={entity} /><input type="hidden" name="id" value={id} /><input type="hidden" name="mode" value={mode} /></>
  );
  const canAssignOthers = ui.canAssign && options.length > 0;
  return (
    <section className="card space-y-4 p-5 text-sm" aria-labelledby={`assignee-${entity}`}>
      <h2 id={`assignee-${entity}`} className="font-bold">Penanggung jawab</h2>

      <div className="flex items-center gap-3">
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${assignee ? "bg-[var(--color-ink-100)] dark:bg-[var(--color-ink-800)]" : "border border-dashed border-[var(--line)]"}`}>
          <Icon name={assignee ? "user-check" : "user"} size={18} className="muted" />
        </span>
        <div className="min-w-0">
          {assignee
            ? <><p className="break-words font-semibold">{assignee.name}{mine && <span className="muted font-normal"> (Anda)</span>}</p><p className="muted text-xs">{closed ? "Sudah selesai" : "Sedang menangani"}</p></>
            : <><p className="font-semibold">{UNASSIGNED_LABEL}</p><p className="muted text-xs">{closed ? "Sudah selesai" : "Belum ada yang menangani"}</p></>}
        </div>
      </div>

      {ui.canTake && (
        <form action={action}>
          {field("take")}
          <button type="submit" disabled={pending} className="btn btn-primary w-full">
            <Icon name={pending ? "refresh" : "user-check"} size={18} className={pending ? "animate-spin" : ""} />{pending ? "Memproses…" : "Ambil tugas ini"}
          </button>
        </form>
      )}
      {ui.canRelease && (
        <form action={action}>
          {field("release")}
          <button type="submit" disabled={pending} className="btn btn-ghost btn-sm w-full"><Icon name="user-minus" size={16} />Lepas tugas</button>
        </form>
      )}

      {canAssignOthers && (
        <details className="group border-t border-[var(--line)] pt-3">
          <summary className="muted flex min-h-9 cursor-pointer list-none items-center justify-between font-semibold">
            {assignee ? "Alihkan ke petugas lain" : "Tugaskan ke petugas lain"}
            <Icon name="chevron-down" size={16} className="transition-transform group-open:rotate-180" />
          </summary>
          <form action={action} className="mt-2 flex gap-2">
            {field("assign")}
            <label htmlFor={`assign-${entity}`} className="sr-only">Pilih petugas</label>
            <select id={`assign-${entity}`} name="targetId" className="input min-w-0 flex-1" defaultValue="" required>
              <option value="" disabled>Pilih petugas</option>
              {options.map((u) => <option key={u.id} value={u.id}>{u.name}{u.id === meId ? " (Anda)" : ""}</option>)}
            </select>
            <button type="submit" disabled={pending} className="btn btn-ghost btn-sm shrink-0">Simpan</button>
          </form>
        </details>
      )}

      {closed && <p className="muted flex gap-2 text-xs"><Icon name="info" size={14} className="mt-0.5 shrink-0" />Penugasan dikunci karena sudah selesai.</p>}
      {state.error && <p role="alert" className="rounded-lg bg-red-50 p-2.5 text-xs text-red-800 dark:bg-red-950/40 dark:text-red-200">{state.error}</p>}
    </section>
  );
}

export interface NoteItem { id: string; text: string; author: string; at: string }

/** Catatan tim berupa riwayat (terbaru di atas). Hanya terlihat oleh admin. */
export function NoteThread({ entity, id, notes, legacy }: { entity: Entity; id: string; notes: NoteItem[]; legacy?: string | null }) {
  const [state, action, pending] = useActionState<AssignState, FormData>(async (prev, fd) => {
    const r = await addNoteAction(prev, fd);
    if (r.ok) (document.getElementById(`note-${entity}`) as HTMLTextAreaElement | null)?.form?.reset();
    return r;
  }, {});
  return (
    <section className="card space-y-4 p-5">
      <h2 className="flex items-center gap-2 font-bold"><Icon name="message-square" size={18} />Catatan tim</h2>
      <form action={action} className="space-y-2">
        <input type="hidden" name="entity" value={entity} /><input type="hidden" name="id" value={id} />
        <label htmlFor={`note-${entity}`} className="sr-only">Tambah catatan</label>
        <textarea id={`note-${entity}`} name="text" className="input min-h-20" maxLength={NOTE_MAX} required placeholder="Tulis catatan untuk rekan tim (tidak terlihat pelanggan)" />
        <div className="flex items-center gap-3">
          <button disabled={pending} className="btn btn-primary btn-sm"><Icon name={pending ? "refresh" : "send"} size={16} className={pending ? "animate-spin" : ""} />Tambah catatan</button>
          {state.error && <span role="alert" className="text-xs text-red-700 dark:text-red-300">{state.error}</span>}
        </div>
      </form>
      {notes.length === 0 && !legacy ? <p className="muted text-sm">Belum ada catatan.</p> : (
        <ul className="space-y-3">
          {notes.map((n) => (
            <li key={n.id} className="rounded-lg border border-[var(--line)] p-3 text-sm">
              <p className="whitespace-pre-line break-words">{n.text}</p>
              <p className="muted mt-1 text-xs">{n.author} · {n.at}</p>
            </li>
          ))}
          {legacy && (
            <li className="rounded-lg border border-dashed border-[var(--line)] p-3 text-sm">
              <p className="whitespace-pre-line break-words">{legacy}</p>
              <p className="muted mt-1 text-xs">Catatan sebelumnya</p>
            </li>
          )}
        </ul>
      )}
    </section>
  );
}

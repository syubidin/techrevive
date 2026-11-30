"use client";

import Link from "next/link";
import { useActionState } from "react";
import { BrandLogo } from "@/components/brand-logo";
import { Icon } from "@/components/icons";
import { PasswordInput } from "@/components/password-input";
import { login, type LoginState } from "./actions";

const POINTS = ["Akses dibatasi sesuai peran Anda", "Sesi berakhir otomatis saat tidak aktif", "Setiap perubahan tercatat di log audit"];

/** Layar masuk admin: panel merek di kiri (hanya layar lebar), formulir di kanan. */
export function LoginForm({ expired = false }: { expired?: boolean }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-[var(--color-ink-900)] p-12 text-white lg:flex lg:flex-col lg:justify-between" aria-hidden="true">
        <div className="hero-glow absolute inset-0 opacity-70" />
        <div className="absolute inset-0 opacity-[.14] [background-image:radial-gradient(circle_at_1px_1px,#fff_1px,transparent_0)] [background-size:24px_24px] [mask-image:linear-gradient(to_bottom_right,black,transparent_75%)]" />
        {/* Panel selalu biru tua di semua mode, jadi memakai logo putih tetap */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-white.png" alt="" width={200} height={200} draggable={false} className="relative h-14 w-auto self-start" />
        <div className="relative max-w-md">
          <h2 className="text-balance text-4xl font-extrabold leading-tight tracking-tight">Panel admin TechRevive</h2>
          <p className="mt-4 text-white/70">Kelola produk, inquiry, klaim garansi, dan laporan penjualan di satu tempat.</p>
          <ul className="mt-8 space-y-3 text-sm text-white/85">
            {POINTS.map((p) => <li key={p} className="flex items-center gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[var(--color-brand-500)]/20 text-[var(--color-brand-300)]"><Icon name="check" size={14} /></span>{p}</li>)}
          </ul>
        </div>
        <p className="relative text-xs text-white/50">&copy; {new Date().getFullYear()} TechRevive</p>
      </aside>

      <main className="flex items-center justify-center px-5 py-10 sm:px-8">
        <form action={action} className="w-full max-w-sm space-y-5">
          <BrandLogo variant="mark" size={44} className="mb-6 h-11 w-11 object-contain lg:hidden" />
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Masuk</h1>
            <p className="muted mt-1.5 text-sm">Gunakan akun admin yang diberikan kepada Anda.</p>
          </div>
          <div>
            <label className="label" htmlFor="email">Email</label>
            <div className="relative">
              <Icon name="mail" size={18} className="muted pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input id="email" name="email" type="email" className="input !pl-10" required autoComplete="username" placeholder="nama@techrevive.id" />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="password">Kata sandi</label>
            <PasswordInput id="password" autoComplete="current-password" />
          </div>
          {expired && !state.error && <p role="status" className="flex gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200"><Icon name="clock" size={18} className="mt-0.5 shrink-0" />Sesi berakhir karena tidak ada aktivitas. Silakan masuk kembali.</p>}
          {state.error && <p role="alert" className="flex gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-300"><Icon name="alert" size={18} className="mt-0.5 shrink-0" />{state.error}</p>}
          <button className="btn btn-primary btn-lg w-full" disabled={pending}><Icon name={pending ? "refresh" : "lock"} size={18} className={pending ? "animate-spin" : ""} />{pending ? "Memproses…" : "Masuk"}</button>
          <p className="muted pt-2 text-center text-xs"><Link href="/" className="inline-flex min-h-11 items-center underline underline-offset-4">Kembali ke situs</Link></p>
        </form>
      </main>
    </div>
  );
}

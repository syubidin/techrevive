"use client";

import Script from "next/script";
import { useState } from "react";
import type { Messages } from "@/lib/i18n";
import { Icon } from "./icons";

type State = "idle" | "sending" | "sent";
const ERROR_KEY: Record<string, "errRate" | "errUnavailable" | "errGeneric"> = { RATE_LIMITED: "errRate", EMAIL_UNAVAILABLE: "errUnavailable" };
const DEV = process.env.NODE_ENV === "development";

/** Form email: dikirim ke /api/contact (Resend). Validasi di sini hanya untuk kenyamanan; server memvalidasi ulang. */
export function ContactForm({ t, locale, defaultMessage = "", turnstileSiteKey }: { t: Messages["contactPage"]; locale: "id" | "en"; defaultMessage?: string; turnstileSiteKey?: string }) {
  const [state, setState] = useState<State>("idle");
  const [error, setError] = useState("");
  const [len, setLen] = useState(defaultMessage.length);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state === "sending") return;
    const fd = new FormData(e.currentTarget);
    const v = (k: string) => String(fd.get(k) ?? "").trim();
    if (v("name").length < 2) return setError(t.errName);
    if (!/^\S+@\S+\.\S+$/.test(v("email"))) return setError(t.errEmail);
    if (v("message").length < 10) return setError(t.errMessage);
    setError("");
    setState("sending");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: v("name"), email: v("email"), phone: v("phone") || undefined, message: v("message"), locale, website: v("website") || undefined, turnstileToken: v("cf-turnstile-response") || undefined }),
      });
      if (res.ok) return setState("sent");
      const body = (await res.json().catch(() => ({}))) as { error?: string; detail?: string };
      const code = body.error ?? "";
      // Saat development tampilkan kode/penyebab asli agar mudah ditelusuri; pengunjung production hanya melihat pesan ramah.
      setError(t[ERROR_KEY[code] ?? "errGeneric"] + (DEV ? ` [${code || res.status}${body.detail ? `: ${body.detail}` : ""}]` : ""));
    } catch {
      setError(t.errGeneric);
    }
    setState("idle");
    (window as unknown as { turnstile?: { reset: () => void } }).turnstile?.reset();
  }

  if (state === "sent") {
    return (
      <div className="py-6" role="status">
        <span className="icon-tile !h-12 !w-12"><Icon name="check" size={24} /></span>
        <h2 className="mt-4 text-xl font-bold">{t.sentTitle}</h2>
        <p className="muted mt-1 max-w-sm text-sm">{t.sentDesc}</p>
        <button type="button" className="btn btn-ghost mt-5" onClick={() => { setState("idle"); setLen(0); }}>{t.sendAnother}</button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div>
        <h2 className="text-xl font-bold">{t.formTitle}</h2>
        <p className="muted mt-1 text-sm">{t.formDesc}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="c-name">{t.name}</label><input id="c-name" name="name" className="input" maxLength={60} autoComplete="name" required /></div>
        <div><label className="label" htmlFor="c-email">{t.email}</label><input id="c-email" name="email" type="email" className="input" maxLength={120} autoComplete="email" inputMode="email" required /></div>
      </div>
      <div><label className="label" htmlFor="c-phone">{t.phone}</label><input id="c-phone" name="phone" type="tel" className="input" maxLength={25} autoComplete="tel" inputMode="tel" /></div>
      <div>
        <label className="label" htmlFor="c-msg">{t.message}</label>
        <textarea id="c-msg" name="message" className="input" rows={5} maxLength={1000} placeholder={t.placeholder} defaultValue={defaultMessage} onChange={(e) => setLen(e.target.value.length)} aria-invalid={!!error} aria-describedby={error ? "c-err" : undefined} required />
        <p className="muted mt-1 text-right text-xs">{t.count.replace("{n}", String(len))}</p>
      </div>
      {/* Honeypot: tersembunyi dari orang, diisi bot */}
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      {turnstileSiteKey && <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" strategy="afterInteractive" />}
      {turnstileSiteKey && <div className="cf-turnstile" data-sitekey={turnstileSiteKey} data-theme="auto" data-appearance="interaction-only" data-size="flexible" />}
      {error && <p id="c-err" role="alert" className="flex gap-2 text-sm font-medium text-[var(--color-danger-600)]"><Icon name="alert" size={18} className="shrink-0" />{error}</p>}
      <button type="submit" className="btn btn-primary btn-lg w-full sm:w-auto" disabled={state === "sending"}><Icon name="mail" />{state === "sending" ? t.sending : t.send}</button>
    </form>
  );
}

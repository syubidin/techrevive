/** Kirim email lewat Resend (REST, tanpa SDK). Tidak melempar; hasilnya {ok, reason}. `reason` (pesan dari Resend) hanya untuk log/dev, bukan untuk pengunjung. */
export type Mail = { to: string; subject: string; text: string; html: string; replyTo?: string };

export const mailerConfigured = () => !!(process.env.RESEND_API_KEY?.trim() && process.env.CONTACT_EMAIL_TO?.trim());

export type MailResult = { ok: true } | { ok: false; status?: number; reason: string };

export async function sendMail(m: Mail): Promise<MailResult> {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) return { ok: false, reason: "RESEND_API_KEY kosong" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        from: process.env.CONTACT_EMAIL_FROM?.trim() || "TechRevive <onboarding@resend.dev>",
        to: [m.to], subject: m.subject, text: m.text, html: m.html, reply_to: m.replyTo,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) return { ok: true };
    // Resend membalas {name, message}, mis. "The gmail.com domain is not verified". Aman dicatat (tanpa kunci).
    const body = (await res.json().catch(() => ({}))) as { message?: string };
    const reason = (body.message ?? res.statusText).slice(0, 300);
    console.error(JSON.stringify({ evt: "mail.failed", status: res.status, reason }));
    return { ok: false, status: res.status, reason };
  } catch (e) {
    const reason = e instanceof Error ? e.message : "network";
    console.error(JSON.stringify({ evt: "mail.error", reason }));
    return { ok: false, reason };
  }
}

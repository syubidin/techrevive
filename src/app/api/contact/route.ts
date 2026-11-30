import { NextResponse, type NextRequest } from "next/server";
import { site } from "@/config/site";
import { buildContactEmail } from "@/lib/contact-mail";
import { getClientIp, hashIp } from "@/lib/client-ip";
import { getEnv } from "@/lib/env";
import { mailerConfigured, sendMail } from "@/lib/mailer";
import { rateLimit } from "@/lib/rate-limit";
import { verifyTurnstile } from "@/lib/turnstile";
import { contactSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 4096;
const fail = (status: number, error: string, headers?: HeadersInit, detail?: string) =>
  NextResponse.json({ error, ...(detail ? { detail } : {}) }, { status, headers: { "Cache-Control": "no-store", ...headers } });

/** Form Kontak: validasi, batasi laju, lalu kirim email ke kotak masuk TechRevive. Tidak ada data disimpan di database. */
export async function POST(req: NextRequest) {
  const env = getEnv();
  if (req.headers.get("origin") !== new URL(env.NEXT_PUBLIC_SITE_URL).origin) return fail(403, "BAD_ORIGIN");
  if (!req.headers.get("content-type")?.startsWith("application/json")) return fail(415, "UNSUPPORTED_MEDIA_TYPE");
  const raw = await req.text();
  if (Buffer.byteLength(raw) > MAX_BODY_BYTES) return fail(413, "PAYLOAD_TOO_LARGE");

  const ip = getClientIp(req.headers);
  const limit = await rateLimit(`contact:ip:${hashIp(ip, env.IP_HASH_SECRET)}`, 4, 3600, { durable: true });
  if (!limit.allowed) return fail(429, "RATE_LIMITED", { "Retry-After": String(limit.retryAfterSec) });

  let json: unknown;
  try { json = JSON.parse(raw); } catch { return fail(400, "INVALID_JSON"); }
  const parsed = contactSchema.safeParse(json);
  if (!parsed.success) return fail(422, "VALIDATION_ERROR");
  const input = parsed.data;

  if (input.website) return NextResponse.json({ ok: true }, { status: 202 }); // honeypot: pura-pura sukses
  if (!(await verifyTurnstile(input.turnstileToken, ip))) return fail(403, "CAPTCHA_FAILED");
  if (!mailerConfigured()) return fail(503, "EMAIL_UNAVAILABLE");

  const mail = buildContactEmail(input, site.name);
  const sent = await sendMail({ to: process.env.CONTACT_EMAIL_TO!.trim(), replyTo: input.email, ...mail });
  if (sent.ok) return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  // Alasan dari Resend hanya dikirim saat development agar mudah di-debug; di production cukup ada di log server.
  return fail(502, "EMAIL_FAILED", undefined, env.NODE_ENV === "development" ? sent.reason : undefined);
}

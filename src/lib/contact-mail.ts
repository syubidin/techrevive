/** Isi email form Kontak (murni, diuji). Semua masukan pengguna di-escape; subjek dibersihkan dari baris baru. */
export interface ContactInput { name: string; email: string; phone?: string; message: string }

export const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const oneLine = (s: string) => s.replace(/[\r\n\t]+/g, " ").trim();

export function buildContactEmail(i: ContactInput, siteName: string) {
  const name = oneLine(i.name);
  const subject = `[${siteName}] Pesan dari ${name}`.slice(0, 150);
  const text = `Nama: ${name}\nEmail: ${i.email}\n${i.phone ? `Telepon: ${oneLine(i.phone)}\n` : ""}\n${i.message}`;
  const row = (k: string, v: string) => `<tr><td style="padding:4px 12px 4px 0;color:#64748b">${k}</td><td style="padding:4px 0"><b>${escapeHtml(v)}</b></td></tr>`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#0f172a"><table>${row("Nama", name)}${row("Email", i.email)}${i.phone ? row("Telepon", oneLine(i.phone)) : ""}</table><hr style="border:none;border-top:1px solid #e2e8f0;margin:14px 0"><p style="white-space:pre-wrap;line-height:1.55">${escapeHtml(i.message)}</p></div>`;
  return { subject, text, html };
}

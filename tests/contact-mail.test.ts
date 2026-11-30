import { test } from "node:test";
import assert from "node:assert/strict";
import { buildContactEmail, escapeHtml } from "../src/lib/contact-mail.ts";

test("escapeHtml menetralkan tag dan kutip", () => {
  assert.equal(escapeHtml(`<img src=x onerror="a">&'`), "&lt;img src=x onerror=&quot;a&quot;&gt;&amp;&#39;");
});
test("subjek tidak bisa disisipi baris baru (header injection)", () => {
  const m = buildContactEmail({ name: "Budi\r\nBcc: x@y.z", email: "b@x.id", message: "halo halo halo" }, "TechRevive");
  assert.ok(!/[\r\n]/.test(m.subject));
});
test("isi html di-escape", () => {
  const m = buildContactEmail({ name: "A<b>", email: "a@x.id", message: "<script>alert(1)</script>" }, "TechRevive");
  assert.ok(!m.html.includes("<script>") && m.html.includes("A&lt;b&gt;"));
  assert.ok(m.text.includes("Email: a@x.id"));
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { lastMonths, monthKey, monthLabel, monthRange } from "../src/lib/months.ts";

test("bulan mengikuti WIB, bukan UTC", () => {
  assert.equal(monthKey(new Date("2026-11-30T17:30:00Z")), "2026-12"); // 00:30 WIB 1 Des
  assert.equal(monthKey(new Date("2026-11-30T16:59:00Z")), "2026-11");
});

test("rentang bulan dan daftar bulan terakhir", () => {
  const r = monthRange("2026-12")!;
  assert.equal(r.start.toISOString(), "2026-11-30T17:00:00.000Z");
  assert.equal(r.end.toISOString(), "2026-12-31T17:00:00.000Z");
  assert.equal(monthRange("2026-13"), null);
  assert.equal(monthRange("abc"), null);
  assert.deepEqual(lastMonths(3, new Date("2026-01-15T00:00:00Z")), ["2025-11", "2025-12", "2026-01"]);
  assert.equal(monthLabel("2026-12"), "Des 26");
  assert.equal(monthLabel("2026-05", true), "Mei 2026");
});

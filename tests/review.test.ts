import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanRating, cleanReviewBody, maskName, summarize } from "../src/lib/review.ts";

test("rating hanya bilangan bulat 1..5", () => {
  assert.equal(cleanRating("5"), 5);
  assert.equal(cleanRating(3), 3);
  for (const bad of ["0", "6", "2.5", "", "abc", null, undefined]) assert.equal(cleanRating(bad), null);
});

test("teks ulasan dibatasi panjangnya dan dirapikan", () => {
  assert.equal(cleanReviewBody("pendek"), null);
  assert.equal(cleanReviewBody("x".repeat(801)), null);
  assert.equal(cleanReviewBody("  Barang sesuai deskripsi.\n\n\n\nMantap  "), "Barang sesuai deskripsi.\n\nMantap");
});

test("nama disamarkan", () => {
  assert.equal(maskName("Budi Santoso"), "Budi S.");
  assert.equal(maskName("budi"), "budi");
  assert.equal(maskName("  "), "Pembeli");
});

test("ringkasan rating", () => {
  assert.deepEqual(summarize({}), { count: 0, avg: null });
  assert.deepEqual(summarize({ 5: 2, 4: 1 }), { count: 3, avg: 4.7 });
});

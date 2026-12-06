import test from "node:test";
import assert from "node:assert/strict";
import {
  addCalendarMonth,
  calculateInvoiceMGA,
  calculateStorageFeeUsdMicros,
  parseOfficialUsdMgaRate,
  STORAGE_FREE_BYTES
} from "../functions/_shared/seller-storage-billing.js";

test("first 100 decimal MB are free and exactly 100 MB is not billed", () => {
  assert.equal(calculateStorageFeeUsdMicros(0), 0);
  assert.equal(calculateStorageFeeUsdMicros(STORAGE_FREE_BYTES), 0);
  assert.equal(calculateStorageFeeUsdMicros(STORAGE_FREE_BYTES + 1), 10001);
});

test("storage fees are prorated by decimal GB without rounding up to a whole GB", () => {
  assert.equal(calculateStorageFeeUsdMicros(500_000_000), 50_000);
  assert.equal(calculateStorageFeeUsdMicros(1_000_000_000), 100_000);
  assert.equal(calculateStorageFeeUsdMicros(1_500_000_000), 150_000);
  assert.equal(calculateStorageFeeUsdMicros(2_500_000_000), 250_000);
});

test("USD invoice is converted using the snapshotted BFM MGA rate", () => {
  const result = calculateInvoiceMGA(150_000, 4_570.17);
  assert.equal(result.amountMGA, 686);
  assert.equal(result.rateMGA, 4_570.17);
  assert.equal(result.rateMGAMicros, 4_570_170_000);
});

test("calendar month addition clamps month-end dates without overflowing", () => {
  assert.equal(addCalendarMonth("2026-01-31T12:00:00.000Z"), "2026-02-28T12:00:00.000Z");
  assert.equal(addCalendarMonth("2026-03-31T00:00:00.000Z"), "2026-04-30T00:00:00.000Z");
});

test("official Malagasy Customs publication parser reads BFM weekly USD/MGA table", () => {
  const html = `<a>07/12/2026</a><h2>COURS DE CHANGE</h2><p>05/12/2026</p><table><tr><td>USD</td><td>4 570,17</td></tr></table>`;
  assert.deepEqual(parseOfficialUsdMgaRate(html), {
    rateMGA: 4570.17,
    publishedAt: "2026-12-05T00:00:00.000Z"
  });
});

test("rejects stale or malformed source content", () => {
  assert.throws(() => parseOfficialUsdMgaRate("<html>USD not-a-rate</html>"));
});

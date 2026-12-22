import assert from "node:assert/strict";
import test from "node:test";
import {
  buildReport,
  comparisonPeriods,
  defaultReport,
  reportBoundaries,
  reportInput,
  type SaleLine,
} from "../src/lib/mi-report";
import { sheetCsv } from "../src/lib/report-export";

const first: SaleLine = {
  orderId: "one",
  variantId: "a",
  brand: "MAC",
  category: "T-Shirts",
  product: "Tee",
  size: "M",
  color: "Orange",
  status: "refunded",
  method: "upi",
  price: 301,
  quantity: 1,
  total: 753,
  discount: 49,
  placedAt: "2026-12-16T18:29:59.000Z",
  paidAt: "2026-12-16T18:30:00.000Z",
  refundedAt: "2026-12-18T05:00:00.000Z",
  refundAmount: 753,
};
const second: SaleLine = {
  ...first,
  variantId: "b",
  brand: "Technosport",
  product: "Shorts",
  price: 401,
};

test("IST date cutoffs, invalid dates, and a shorter previous month", () => {
  assert.deepEqual(reportBoundaries({ from: "2026-12-17", to: "2026-12-17" }), {
    start: "2026-12-16T18:30:00.000Z",
    end: "2026-12-17T18:30:00.000Z",
  });
  assert.deepEqual(comparisonPeriods("2026-03-31").previous, {
    from: "2026-02-01",
    to: "2026-02-28",
  });
  assert.equal(
    reportInput.safeParse({
      ...defaultReport("2026-12-18"),
      from: "2026-02-30",
    }).success,
    false,
  );
});

test("report counts each paid order once and allocates coupons and refunds to selected lines", () => {
  const report = buildReport(
    { ...defaultReport("2026-12-18"), from: "2026-12-17" },
    [first, second],
    [],
    [],
  );
  assert.equal(report.summary.gross, 702);
  assert.equal(report.summary.discounts, 49);
  assert.equal(report.summary.refunds, 653);
  assert.equal(report.summary.net, 0);
  assert.equal(report.summary.orders, 0);
  assert.equal(report.summary.paidOrders, 1);
  assert.deepEqual(
    report.trend.map(({ net }) => net),
    [653, -653],
  );
  const filtered = buildReport(
    { ...report.input, to: "2026-12-17", filters: { brand: "MAC" } },
    [first, second],
    [],
    [],
  );
  assert.equal(filtered.summary.gross, 301);
  assert.equal(filtered.summary.discounts, 21);
  assert.equal(filtered.summary.net, 280);
  const refundOnly = buildReport(
    { ...report.input, from: "2026-12-18", filters: { brand: "MAC" } },
    [first, second],
    [],
    [],
  );
  assert.equal(refundOnly.summary.net, -280);
});

test("CSV uses numeric amounts and protects formula-like catalogue text", () => {
  assert.equal(
    sheetCsv([["=HYPERLINK(1)", -12, 'Tee, "Sports"']]),
    '\uFEFF"\'=HYPERLINK(1)",-12,"Tee, ""Sports"""',
  );
});

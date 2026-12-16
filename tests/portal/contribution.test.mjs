import { test } from "node:test";
import assert from "node:assert/strict";
import { contribution, financeTotals } from "../../lib/portal/contribution.ts";

test("one-time cash and contracted monthly fees stay separate", () => {
  const rows = [
    { id:"a", tax:20000, accounting:59900, monthlyTax:20000, monthlyAccounting:59900, contractor:35000, costs:900, outstanding:0 },
    { id:"b", tax:50000, accounting:0, monthlyTax:19900, monthlyAccounting:0, contractor:0, costs:100, outstanding:19900 },
  ];
  const totals = financeTotals(rows);
  assert.equal(totals.monthlyTax + totals.monthlyAccounting,99800);
  assert.equal(contribution(totals).collected,129900);
  assert.equal(contribution(totals).margin,93900);
  assert.equal(totals.outstanding,19900);
});
test("a client with cost and no receipts shows a loss with no margin percentage", () => {
  assert.deepEqual(contribution({ tax:0, accounting:0, contractor:2000, costs:500 }), { collected:0, margin:-2500, percent:null });
});

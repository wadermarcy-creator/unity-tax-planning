import { test } from "node:test";
import assert from "node:assert/strict";
import { parseTransactionCsv, transactionCsvHeader, parseCents } from "../../lib/portal/transactions.ts";

test("reads quoted CSV, signed cents and masked numbers with leading zeroes", () => {
  const [row] = parseTransactionCsv(
    "\uFEFF" +
      transactionCsvHeader +
      '2026-02-28,"Sample, Inc.",-10.01,0007,Supplies,"Which ""project""?",2026-03-05,A42\r\n',
  );
  assert.equal(row.merchant, "Sample, Inc.");
  assert.equal(row.amount_cents, -1001);
  assert.equal(row.account_last4, "0007");
  assert.equal(row.question, 'Which "project"?');
});
test("rejects invalid dates, full account numbers, ambiguous CSV and unbounded imports", () => {
  const row = "2026-02-28,Sample,1.10,1234,,Question?,,x";
  for (const invalid of [
    row.replace("02-28", "02-31"),
    row.replace("1234", "12345678"),
    row.replace("1.10", "1.105"),
    row + ",extra",
    row.replace("Sample", '"Sample'),
  ]) {
    assert.throws(() => parseTransactionCsv(transactionCsvHeader + invalid));
  }
  assert.throws(() => parseTransactionCsv(transactionCsvHeader + Array(251).fill(row).join("\n")));
});
test("requires unique recognized headers and strict currency units", () => {
  assert.throws(() => parseTransactionCsv(transactionCsvHeader.replace("merchant", "amount")));
  assert.equal(parseCents("-0.01"), -1);
  assert.equal(parseCents("1000"), 100000);
  for (const value of ["12e4", "1.234", "0x22", "", "NaN"]) assert.throws(() => parseCents(value));
});

export type ImportedTransaction = {
  transaction_date: string;
  merchant: string;
  amount_cents: number;
  account_last4: string;
  proposed_category: string;
  question: string;
  due_date: string | null;
  reference: string;
};

const required = [
  "transaction_date",
  "merchant",
  "amount",
  "account_last4",
  "proposed_category",
  "question",
];
const optional = ["due_date", "reference"];
const maxRows = 250;

export function parseCents(input: string) {
  const value = input.trim();
  if (!/^-?\d{1,10}(\.\d{1,2})?$/.test(value))
    throw new Error("Enter an amount with at most two decimal places.");
  const [whole, fraction = ""] = value.replace("-", "").split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (cents > 999999999999)
    throw new Error("Amount exceeds the supported range.");
  return value.startsWith("-") ? -cents : cents;
}

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T12:00:00Z");
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

export function transactionFromFields(
  fields: Record<string, string>,
): ImportedTransaction {
  const read = (name: string) => (fields[name] ?? "").trim();
  const date = read("transaction_date");
  const merchant = read("merchant");
  const last4 = read("account_last4");
  const category = read("proposed_category");
  const question = read("question");
  const reference = read("reference");
  const due = read("due_date");
  if (!validDate(date) || (due && !validDate(due)))
    throw new Error("Dates must be valid and use YYYY-MM-DD.");
  if (!merchant || merchant.length > 180)
    throw new Error("Enter a merchant of up to 180 characters.");
  if (!/^\d{4}$/.test(last4))
    throw new Error("Use only the last four account digits.");
  if (!question || question.length > 4000)
    throw new Error("Enter a question of up to 4,000 characters.");
  if (category.length > 120 || reference.length > 100)
    throw new Error("Category or transaction reference is too long.");
  return {
    transaction_date: date,
    merchant,
    amount_cents: parseCents(read("amount")),
    account_last4: last4,
    proposed_category: category,
    question,
    due_date: due || null,
    reference,
  };
}

function readCsv(input: string) {
  if (input.length > 1000000) throw new Error("Choose a CSV under 1 MB.");
  const text = input.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;
  let closed = false;
  function finishCell() {
    row.push(value);
    value = "";
    closed = false;
  }
  function finishRow() {
    finishCell();
    if (row.some((cell) => cell.trim())) rows.push(row);
    if (rows.length > maxRows + 1)
      throw new Error("Import up to 250 transactions at a time.");
    row = [];
  }
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') value += ch;
      else if (text[i + 1] === '"') {
        value += '"';
        i++;
      } else {
        quoted = false;
        closed = true;
      }
    } else if (ch === ",") finishCell();
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      finishRow();
    } else if (ch === '"' && !closed && !value) quoted = true;
    else if (closed || ch === '"') throw new Error("Invalid CSV quoting.");
    else value += ch;
  }
  if (quoted) throw new Error("Unterminated quoted field.");
  finishRow();
  return rows;
}

export function parseTransactionCsv(text: string) {
  const [first, ...rows] = readCsv(text);
  const headers = first?.map((value) => value.toLowerCase().trim()) || [];
  if (
    !required.every((h) => headers.includes(h)) ||
    new Set(headers).size !== headers.length ||
    headers.some((h) => ![...required, ...optional].includes(h))
  ) {
    throw new Error("Use the column names from the CSV template.");
  }
  if (!rows.length) throw new Error("The CSV has no transactions.");
  return rows.map((values, index) => {
    try {
      if (values.length !== headers.length)
        throw new Error("Incorrect number of columns.");
      return transactionFromFields(
        Object.fromEntries(headers.map((h, i) => [h, values[i]])),
      );
    } catch (err) {
      throw new Error(
        `Row ${index + 2}: ${err instanceof Error ? err.message : "Invalid record."}`,
      );
    }
  });
}

export const transactionCsvHeader =
  [...required, ...optional].join(",") + "\r\n";

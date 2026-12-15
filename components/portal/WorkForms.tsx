"use client";

import { useState } from "react";
import {
  kindLabels,
  workflowRpc,
  type Kind,
  type PortalRole,
} from "@/lib/portal/workspace";
import {
  parseCents,
  parseTransactionCsv,
  transactionCsvHeader,
  transactionFromFields,
  type ImportedTransaction,
} from "@/lib/portal/transactions";
import s from "./workspace.module.css";

type FormProps = { entityId: string; onSaved: () => void };
const staffKinds = (Object.keys(kindLabels) as Kind[]).filter(
  (k) => k !== "transaction",
);

export function WorkComposer({
  entityId,
  role,
  initial,
  onSaved,
}: FormProps & { role: PortalRole; initial: Kind }) {
  const [kind, setKind] = useState<Kind>(
    role === "client" ? "thread" : initial,
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    try {
      await workflowRpc("portal_work_create", {
        p_entity: entityId,
        p_id: crypto.randomUUID(),
        p_kind: kind,
        p_title: String(data.get("title")).trim(),
        p_body: String(data.get("body") || "").trim(),
        p_due: data.get("date") || null,
        p_cents:
          kind === "estimated_payment"
            ? parseCents(String(data.get("amount")))
            : null,
      });
      form.reset();
      setMessage("Saved to this business.");
      onSaved();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Unable to save.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className={s.sheet}>
      <summary className={s.summary}>
        {role === "client" || initial === "thread"
          ? "Start a conversation"
          : "Add a work item"}
      </summary>
      <form className={s.form} onSubmit={submit}>
        {role !== "client" && (
          <label className={s.field}>
            Type
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as Kind)}
            >
              {staffKinds.map((key) => (
                <option key={key} value={key}>
                  {kindLabels[key]}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className={s.field}>
          {kind === "thread" ? "Subject" : "Title"}
          <input
            name="title"
            maxLength={kind === "document_request" ? 140 : 180}
            required
          />
        </label>
        <label className={s.field}>
          {kind === "thread" ? "Message" : "Instructions or details"}
          <textarea
            name="body"
            required={["thread", "question", "document_request"].includes(kind)}
            maxLength={4000}
          />
        </label>
        {kind !== "thread" && (
          <div className={s.pair}>
            <label className={s.field}>
              {kind === "appointment" ? "Appointment date" : "Due date"}
              <input
                type="date"
                name="date"
                required={[
                  "appointment",
                  "estimated_payment",
                  "deadline",
                ].includes(kind)}
              />
            </label>
            {kind === "estimated_payment" && (
              <label className={s.field}>
                Estimated payment (USD)
                <input inputMode="decimal" name="amount" required />
              </label>
            )}
          </div>
        )}
        <div>
          <button className={s.button} disabled={busy}>
            {busy ? "Saving…" : "Save"}
          </button>
        </div>
        {message && (
          <p role="status" className={s.notice}>
            {message}
          </p>
        )}
      </form>
    </details>
  );
}

export function TransactionTools({ entityId, onSaved }: FormProps) {
  const [rows, setRows] = useState<ImportedTransaction[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState("single");
  async function save(values: ImportedTransaction[]) {
    const count = await workflowRpc<number>("portal_transactions_import", {
      p_entity: entityId,
      p_rows: values,
    });
    setRows([]);
    setMessage(
      `${count} added. ${values.length - count} duplicate${values.length - count === 1 ? "" : "s"} skipped.`,
    );
    onSaved();
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    setBusy(true);
    try {
      const data = new FormData(form);
      const values =
        mode === "single"
          ? [
              transactionFromFields(
                Object.fromEntries([...data].map(([k, v]) => [k, String(v)])),
              ),
            ]
          : rows;
      await save(values);
      form.reset();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Unable to import.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className={s.sheet}>
      <summary className={s.summary}>Request transaction details</summary>
      <div className={s.tabs}>
        {["single", "csv"].map((m) => (
          <button
            type="button"
            disabled={busy}
            key={m}
            aria-current={m === mode ? "page" : undefined}
            onClick={() => {
              setMode(m);
              setRows([]);
              setMessage("");
            }}
          >
            {m === "single" ? "One transaction" : "Import CSV"}
          </button>
        ))}
      </div>
      <form key={mode} className={s.form} onSubmit={submit}>
        {mode === "single" ? (
          <>
            <div className={s.pair}>
              <label className={s.field}>
                Merchant
                <input name="merchant" required maxLength={180} />
              </label>
              <label className={s.field}>
                Transaction date
                <input name="transaction_date" type="date" required />
              </label>
            </div>
            <div className={s.pair}>
              <label className={s.field}>
                Amount (USD)
                <input name="amount" inputMode="decimal" required />
              </label>
              <label className={s.field}>
                Account last four
                <input
                  name="account_last4"
                  inputMode="numeric"
                  pattern="[0-9]{4}"
                  maxLength={4}
                  required
                />
              </label>
            </div>
            <div className={s.pair}>
              <label className={s.field}>
                Proposed category
                <input name="proposed_category" maxLength={120} />
              </label>
              <label className={s.field}>
                Due date
                <input name="due_date" type="date" />
              </label>
            </div>
            <label className={s.field}>
              Transaction reference (optional)
              <input name="reference" maxLength={100} />
            </label>
            <label className={s.field}>
              Question
              <textarea name="question" required maxLength={4000} />
            </label>
          </>
        ) : (
          <>
            <p className={s.muted}>
              Include only the final four account digits. A unique bank
              transaction reference distinguishes otherwise identical entries.
            </p>
            <a
              className={s.link}
              download="transactions-template.csv"
              href={
                "data:text/csv;charset=utf-8," +
                encodeURIComponent(transactionCsvHeader)
              }
            >
              Download CSV template
            </a>
            <label className={s.field}>
              CSV file (up to 250 rows)
              <input
                type="file"
                accept=".csv,text/csv"
                disabled={busy}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  setRows([]);
                  setMessage("");
                  if (!file) return;
                  if (file.size > 1000000) {
                    setMessage("Choose a CSV under 1 MB.");
                    return;
                  }
                  setBusy(true);
                  try {
                    setRows(parseTransactionCsv(await file.text()));
                  } catch (err) {
                    setMessage(
                      err instanceof Error
                        ? err.message
                        : "Unable to read CSV.",
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
              />
            </label>
            {rows.length > 0 && (
              <div>
                <strong>
                  {rows.length} valid transaction{rows.length === 1 ? "" : "s"}
                </strong>
                <p className={s.muted}>
                  First entry: {rows[0].transaction_date} · {rows[0].merchant} ·
                  account ending {rows[0].account_last4}
                </p>
              </div>
            )}
          </>
        )}
        <div>
          <button
            className={s.button}
            disabled={busy || (mode === "csv" && !rows.length)}
          >
            {busy
              ? "Working…"
              : mode === "single"
                ? "Add transaction"
                : "Import transactions"}
          </button>
        </div>
        {message && (
          <p role="status" className={s.notice}>
            {message}
          </p>
        )}
      </form>
    </details>
  );
}

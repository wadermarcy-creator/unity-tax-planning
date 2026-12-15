"use client";

import { useState, type FormEvent } from "react";
import { parseCents } from "@/lib/portal/transactions";
import {
  dateLabel,
  money,
  workflowRpc,
  type RealizedSavings,
  type VaultChoice,
} from "@/lib/portal/workspace";
import s from "./workspace.module.css";

type Props = {
  entityId: string;
  entries: RealizedSavings[];
  documents: VaultChoice[];
  staff: boolean;
  onSaved: () => void;
  onDownload: (id: string) => void;
};

export default function TaxSavings({
  entityId,
  entries,
  documents,
  staff,
  onSaved,
  onDownload,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const reports = documents.filter(
    (doc) => doc.category === "tax_planning_report" && doc.published,
  );
  async function approve(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    try {
      await workflowRpc("portal_realized_savings_approve", {
        p_entity: entityId,
        p_document: fields.get("report"),
        p_period_end: fields.get("through"),
        p_amount_cents: parseCents(String(fields.get("amount"))),
        p_source_note: String(fields.get("basis")).trim(),
      });
      form.reset();
      setFeedback("Verified savings published for this tax year.");
      onSaved();
    } catch {
      setFeedback(
        "Check the published report, amount and reporting date. A newer entry may already be on file.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={s.card}>
      <h3 className={s.subheading}>Verified tax savings</h3>
      {entries.length === 0 && (
        <p className={s.muted}>
          Your tax professional has not published a realized savings figure yet.
        </p>
      )}
      {entries.map((entry) => (
        <article className={s.row} key={entry.tax_year}>
          <div>
            <strong>{money(entry.amount_cents)} realized</strong>
            <p>
              Tax year {entry.tax_year} · Through {dateLabel(entry.period_end)}
            </p>
            <p className={s.meta}>{entry.source_note}</p>
            <p className={s.meta}>Verified {dateLabel(entry.approved_at)}</p>
            <button
              className={s.link}
              onClick={() => onDownload(entry.document_id)}
            >
              {entry.report_name}
            </button>
          </div>
        </article>
      ))}
      {staff && (
        <details className={s.sheet}>
          <summary className={s.summary}>Publish realized tax savings</summary>
          {!reports.length ? (
            <p className={s.muted}>
              Publish the supporting tax planning report in the document vault
              first.
            </p>
          ) : (
            <form className={s.form} onSubmit={approve}>
              <label className={s.field}>
                Published tax planning report
                <select name="report" defaultValue="" required>
                  <option value="" disabled>
                    Choose the source report
                  </option>
                  {reports.map((d) => (
                    <option value={d.id} key={d.id}>
                      {d.display_name} · {d.tax_year}
                    </option>
                  ))}
                </select>
              </label>
              <div className={s.pair}>
                <label className={s.field}>
                  Reporting period through
                  <input name="through" type="date" required />
                </label>
                <label className={s.field}>
                  Realized savings (USD)
                  <input name="amount" inputMode="decimal" required />
                </label>
              </div>
              <label className={s.field}>
                Supporting page or explanation
                <input name="basis" maxLength={300} required />
              </label>
              <p className={s.muted}>
                The latest verified amount replaces the displayed figure for the
                report’s tax year.
              </p>
              <label className={s.checkbox}>
                <input type="checkbox" required />I verified the amount already
                realized for this period against the published report.
              </label>
              <div>
                <button className={s.button} disabled={busy}>
                  {busy ? "Publishing…" : "Publish verified savings"}
                </button>
              </div>
            </form>
          )}
        </details>
      )}
      {feedback && (
        <p role="status" className={s.notice}>
          {feedback}
        </p>
      )}
    </section>
  );
}

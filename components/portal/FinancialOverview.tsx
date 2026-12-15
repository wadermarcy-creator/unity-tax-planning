"use client";

import { useState } from "react";
import {
  availableDocuments,
  dateLabel,
  money,
  monthLabel,
  workflowRpc,
  type PortalRole,
  type VaultChoice,
  type WorkReport,
} from "@/lib/portal/workspace";
import { parseCents } from "@/lib/portal/transactions";
import { downloadDocument } from "@/lib/portal/vault-client";
import s from "./workspace.module.css";

type Props = {
  entityId: string;
  reports: WorkReport[];
  docs: VaultChoice[];
  published: VaultChoice[];
  role: PortalRole;
  onSaved: () => void;
};
export function PerformanceSnapshot({ reports }: { reports: WorkReport[] }) {
  const latest = reports[0];
  if (!latest)
    return (
      <section className={s.card}>
        <h3 className={s.subheading}>Financial performance</h3>
        <p className={s.muted}>
          Your financial snapshot will appear when your accounting professional
          approves a monthly report.
        </p>
      </section>
    );
  const year = latest.period.slice(0, 4);
  const months = reports.filter((r) => r.period.startsWith(year + "-"));
  const yearComplete = months.length === Number(latest.period.slice(5, 7));
  return (
    <section className={s.card}>
      <div className={s.cardHead}>
        <h3 className={s.subheading}>Financial performance</h3>
        <span className={s.eyebrow}>{monthLabel(latest.period)}</span>
      </div>
      <div className={s.grid}>
        {[
          ["Revenue", latest.revenue_cents],
          ["Expenses", latest.expenses_cents],
          ["Net profit", latest.net_cents],
        ].map(([label, value]) => (
          <div key={label}>
            <p className={s.muted}>{label}</p>
            <p className={s.metric}>{money(Number(value))}</p>
          </div>
        ))}
      </div>
      <p className={s.meta}>
        {yearComplete
          ? `Calendar year to date · Net profit ${money(months.reduce((sum, r) => sum + r.net_cents, 0))}`
          : "Year-to-date totals await a verified report for every month since January."}{" "}
        · Approved {dateLabel(latest.approved_at)}
      </p>
    </section>
  );
}
export default function FinancialOverview({
  entityId,
  reports,
  docs,
  published,
  role,
  onSaved,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [documents, setDocuments] = useState<VaultChoice[] | null>(null);
  const available = documents ?? docs;
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    try {
      await workflowRpc("portal_financial_approve", {
        p_entity: entityId,
        p_period: String(fields.get("month")) + "-01",
        p_document: fields.get("document"),
        p_revenue: parseCents(String(fields.get("revenue"))),
        p_expenses: parseCents(String(fields.get("expenses"))),
        p_net: parseCents(String(fields.get("net"))),
      });
      form.reset();
      setMessage("Verified figures published.");
      onSaved();
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : "Unable to publish report.",
      );
    } finally {
      setBusy(false);
    }
  }
  function download(id: string) {
    void downloadDocument(entityId, id).catch(() =>
      setMessage("Document unavailable."),
    );
  }
  return (
    <div className={s.stack}>
      <PerformanceSnapshot reports={reports} />
      <section className={s.card}>
        <h3 className={s.subheading}>Monthly comparisons</h3>
        {reports.length === 0 ? (
          <p className={s.muted}>No verified monthly reports yet.</p>
        ) : (
          reports.map((r) => (
            <div className={s.row} key={r.id}>
              <strong>{monthLabel(r.period)}</strong>
              <div className={s.meta}>
                Revenue {money(r.revenue_cents)} · Expenses{" "}
                {money(r.expenses_cents)} · Net {money(r.net_cents)}
              </div>
              <button
                className={s.link}
                onClick={() => download(r.document_id)}
              >
                Source report
              </button>
            </div>
          ))
        )}
        <h3 className={s.subheading}>Approved financial documents</h3>
        {!published.length && (
          <p className={s.muted}>No approved statements yet.</p>
        )}
        {published.map((d) => (
          <button
            type="button"
            key={d.id}
            className={s.row}
            onClick={() => download(d.id)}
          >
            <strong>{d.display_name}</strong>
            <span className={s.meta}>{d.tax_year} · Download</span>
          </button>
        ))}
        <a href="#portal-vault" className={s.link}>
          Open document vault
        </a>
      </section>
      {role !== "client" && (
        <details className={s.card}>
          <summary className={s.summary}>
            Approve a statement for the reports library
          </summary>
          <form
            className={s.form}
            onSubmit={async (event) => {
              event.preventDefault();
              if (busy) return;
              const form = event.currentTarget;
              const source = new FormData(form).get("document");
              setBusy(true);
              try {
                await workflowRpc("portal_report_publish", {
                  p_entity: entityId,
                  p_document: source,
                });
                onSaved();
                setMessage("Statement approved.");
                form.reset();
              } catch {
                setMessage("The statement could not be approved.");
              } finally {
                setBusy(false);
              }
            }}
          >
            <label className={s.field}>
              Reviewed statement
              <select name="document" required defaultValue="">
                <option value="" disabled>
                  Choose a statement
                </option>
                {available
                  .filter((d) =>
                    ["profit_and_loss", "cash_flow", "balance_sheet"].includes(
                      d.category,
                    ),
                  )
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.display_name}
                    </option>
                  ))}
              </select>
            </label>
            <div>
              <button className={s.button} disabled={busy}>
                Approve document
              </button>
            </div>
          </form>
        </details>
      )}
      {role !== "client" && (
        <details className={s.card}>
          <summary className={s.summary}>Approve monthly figures</summary>
          <form className={s.form} onSubmit={submit}>
            <p className={s.muted}>
              Select a scanned profit and loss statement and enter its reported
              figures. Approving again updates the selected month.
            </p>
            <label className={s.field}>
              Reporting month
              <input required type="month" name="month" />
            </label>
            <label className={s.field}>
              Source statement
              <select name="document" required defaultValue="">
                <option value="" disabled>
                  Choose a profit and loss statement
                </option>
                {available
                  .filter((d) => d.category === "profit_and_loss")
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.display_name}
                    </option>
                  ))}
              </select>
            </label>
            <button
              className={s.link}
              type="button"
              onClick={() =>
                availableDocuments(entityId)
                  .then(setDocuments)
                  .catch(() => setMessage("Could not refresh documents."))
              }
            >
              Refresh available statements
            </button>
            <div className={s.pair}>
              {[
                ["revenue", "Monthly revenue"],
                ["expenses", "Monthly expenses"],
                ["net", "Monthly net profit"],
              ].map(([name, label]) => (
                <label className={s.field} key={name}>
                  {label} (USD)
                  <input name={name} inputMode="decimal" required />
                </label>
              ))}
            </div>
            <label className={s.checkbox}>
              <input type="checkbox" required />I reviewed these figures against
              the source statement.
            </label>
            <div>
              <button className={s.button} disabled={busy}>
                {busy ? "Saving…" : "Approve and publish figures"}
              </button>
            </div>
          </form>
        </details>
      )}
      {message && (
        <p role="status" className={s.notice}>
          {message}
        </p>
      )}
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { getPortalClient } from "@/lib/portal/client";
import { billingPlans, type BillingSummary } from "@/lib/portal/billing";
import type { PortalProps } from "@/lib/portal/types";
import { money, dateLabel } from "@/lib/portal/workspace";
import { parseCents } from "@/lib/portal/transactions";
import s from "./workspace.module.css";

async function billing<T>(
  entity: string,
  action: string,
  values: Record<string, unknown> = {},
): Promise<T> {
  const session = await getPortalClient().auth.getSession();
  if (!session.data.session) throw Error("Sign in to view payments.");
  const res = await fetch("/api/portal/billing/" + encodeURIComponent(entity), {
    method: "POST",
    cache: "no-store",
    headers: {
      Authorization: "Bearer " + session.data.session.access_token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ action, values }),
  });
  if (!res.ok)
    throw Error(
      "Billing is unavailable. Confirm the signed terms and sandbox configuration, then refresh.",
    );
  return (await res.json()) as T;
}
const statusLabel = (status: string) => status.replaceAll("_", " ");
export default function Billing(props: PortalProps) {
  return props.role === "professional" ? null : (
    <EntityBilling key={props.entityId + "-" + props.userId} {...props} />
  );
}
function EntityBilling({ entityId, role }: PortalProps) {
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let current = true;
    billing<BillingSummary>(entityId, "read")
      .then((value) => {
        if (current) {
          setSummary(value);
          setNotice("");
        }
      })
      .catch(() => {
        if (current) {
          setSummary(null);
          setNotice("Billing records are unavailable.");
        }
      });
    return () => {
      current = false;
    };
  }, [entityId, revision]);
  async function open(action: string, id?: string) {
    if (busy) return;
    setBusy(true);
    try {
      const { href } = await billing<{ href: string }>(
        entityId,
        action,
        id ? { id } : {},
      );
      if (!/^https:\/\/(checkout|billing|invoice)\.stripe\.com\//.test(href))
        throw Error("Billing link unavailable.");
      if (action === "copy_checkout") {
        await navigator.clipboard.writeText(href);
        setNotice("Test checkout link copied.");
      } else window.location.assign(href);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Billing unavailable.");
    } finally {
      setBusy(false);
    }
  }
  async function sign(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    try {
      const values: Record<string, unknown> = Object.fromEntries(fields);
      for (const key of ["initial", "monthly", "tax_initial", "tax_monthly"])
        values[key + "_cents"] = parseCents(String(fields.get(key)));
      await billing(entityId, "sign", { ...values, id: crypto.randomUUID() });
      form.reset();
      setRevision((v) => v + 1);
    } catch (err) {
      setNotice(
        err instanceof Error ? err.message : "Unable to record signed terms.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={s.sheet} aria-label="Membership and billing">
      <div className={s.cardHead}>
        <div>
          <p className={s.eyebrow}>Test mode</p>
          <h2 className={s.subheading}>Membership & billing</h2>
        </div>
        <button
          disabled={busy}
          className={s.secondary}
          onClick={() => setRevision((v) => v + 1)}
        >
          Refresh billing
        </button>
      </div>
      {notice && (
        <p role="status" className={s.notice}>
          {notice}
        </p>
      )}
      {summary && (
        <div className={s.stack}>
          <div>
            {summary.terms.length ? (
              summary.terms.map((t) => (
                <div key={t.id} className={s.row}>
                  <div>
                    <strong>{t.plan}</strong>
                    <p className={s.meta}>
                      {money(t.initial_cents)} one-time
                      {t.monthly_cents > 0
                        ? " · " + money(t.monthly_cents) + " monthly"
                        : ""}{" "}
                      · Earliest start {dateLabel(t.starts_on)} ·{" "}
                      {t.status === "ended" && t.plan === "Standalone"
                        ? "completed"
                        : statusLabel(t.status)}
                    </p>
                  </div>
                  {t.status === "signed" && (
                    <div className={s.actions}>
                      <button
                        className={s.button}
                        disabled={
                          busy ||
                          t.starts_on > new Date().toISOString().slice(0, 10)
                        }
                        onClick={() => open("checkout", t.id)}
                      >
                        Open test checkout
                      </button>
                      {role === "admin" && (
                        <button
                          type="button"
                          className={s.secondary}
                          disabled={
                            busy ||
                            t.starts_on > new Date().toISOString().slice(0, 10)
                          }
                          onClick={() => open("copy_checkout", t.id)}
                        >
                          Copy test checkout link
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))
            ) : (
              <p className={s.muted}>
                No signed billing terms recorded for this business.
              </p>
            )}
          </div>
          {summary.hasCustomer && (
            <div>
              <button
                className={s.secondary}
                disabled={busy}
                onClick={() => open("portal")}
              >
                Manage billing in Stripe
              </button>
            </div>
          )}
          <div>
            <h3 className={s.subheading}>Invoices and payment history</h3>
            {!summary.invoices.length && (
              <p className={s.muted}>No recorded invoices yet.</p>
            )}
            {summary.invoices.map((i) => (
              <div key={i.stripe_id} className={s.row}>
                <div>
                  <strong>
                    {dateLabel(i.created_at)} · {statusLabel(i.status)}
                  </strong>
                  <p className={s.meta}>
                    Invoiced {money(i.amount_due_cents)} · Paid{" "}
                    {money(i.amount_paid_cents)} · Outstanding{" "}
                    {money(i.amount_remaining_cents)}
                    {i.refunded_cents > 0
                      ? " · Refunded " + money(i.refunded_cents)
                      : ""}
                  </p>
                </div>
                {i.status !== "draft" && (
                  <button
                    disabled={busy}
                    className={s.link}
                    onClick={() => open("invoice", i.stripe_id)}
                  >
                    View invoice
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
      {role === "admin" && (
        <details className={s.sheet}>
          <summary className={s.summary}>Record signed test engagement</summary>
          <form className={s.form} onSubmit={sign}>
            <div className={s.pair}>
              <label className={s.field}>
                Plan
                <select name="plan">
                  {billingPlans.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              </label>
              <label className={s.field}>
                Signed agreement reference
                <input required maxLength={160} name="reference" />
              </label>
            </div>
            <div className={s.pair}>
              <label className={s.field}>
                Signed on
                <input required type="date" name="signed_on" />
              </label>
              <label className={s.field}>
                Earliest start
                <input required type="date" name="starts_on" />
              </label>
            </div>
            <div className={s.pair}>
              {[
                ["initial", "Agreed one-time fee"],
                ["monthly", "Agreed monthly fee"],
                ["tax_initial", "Tax portion of one-time fee"],
                ["tax_monthly", "Tax portion of monthly fee"],
              ].map(([key, label]) => (
                <label className={s.field} key={key}>
                  {label} (USD)
                  <input
                    required
                    name={key}
                    inputMode="decimal"
                    placeholder="0.00"
                  />
                </label>
              ))}
            </div>
            <p className={s.muted}>
              The remainder is allocated to accounting. On activation, checkout
              collects the one-time fee and first monthly installment. Future
              installments renew monthly from activation.
            </p>
            <label className={s.checkbox}>
              <input type="checkbox" required />
              These amounts, allocations and billing dates match the synthetic
              signed agreement.
            </label>
            <div>
              <button disabled={busy} className={s.button}>
                Save signed terms
              </button>
            </div>
          </form>
        </details>
      )}
    </section>
  );
}

export function MembershipCard({ entityId }: { entityId: string }) {
  const [membership, setMembership] = useState<{
    plan?: string;
    status?: string;
  } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let current = true;
    billing<{ plan?: string; status?: string }>(entityId, "membership")
      .then((value) => {
        if (current) setMembership(value);
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [entityId]);
  return (
    <section className={s.card}>
      <h3 className={s.subheading}>Your membership</h3>
      <p className={s.muted}>
        {failed
          ? "Membership details are unavailable."
          : !membership
            ? "Loading membership…"
            : membership.plan
              ? membership.plan +
                " · " +
                membership.status?.replaceAll("_", " ")
              : "No membership on file."}
      </p>
    </section>
  );
}

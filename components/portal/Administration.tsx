"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { parseCents } from "@/lib/portal/transactions";
import {
  contribution,
  financeTotals,
  type EntityFinance,
} from "@/lib/portal/contribution";
import { money, workflowRpc } from "@/lib/portal/workspace";

import type { PortalProps as Props } from "@/lib/portal/types";
type Claim = {
  id: string;
  reference: string;
  name: string;
  service: string;
  cents: number;
  state: string;
  division: string;
};
type Snapshot = {
  staff: { id: string; name: string; rate: number | null }[];
  claims: Claim[];
  settings: {
    onboarding: string;
    channel: string;
    campaign: string;
    engagement: string | null;
  } | null;
  costs:
    | {
        id: string;
        date: string;
        reference: string;
        cents: number;
        division: string;
      }[]
    | null;
};
const stages = [
  "Invited",
  "Collecting records",
  "Ready for service",
  "Active",
  "Offboarding",
];
const channels = [
  "Unspecified",
  "Direct",
  "Search",
  "Social",
  "Client referral",
  "Professional referral",
  "Campaign",
  "Other",
];
const input =
  "block w-full rounded border border-[#c8c2b5] bg-white px-3 py-2 text-[#10243b]";
const button =
  "rounded-md bg-[#10243b] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";
const panel = "space-y-4 border border-[#ddd7ca] bg-white p-5 sm:p-7";
const monthNow = () => new Date().toISOString().slice(0, 7);

export default function Administration(props: Props) {
  const [month, setMonth] = useState(monthNow);
  if (props.role === "client") return null;

  return (
    <section
      className="space-y-5 text-[#10243b]"
      aria-label="Accounting operations"
    >
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-serif text-3xl">
            {props.role === "admin" ? "Accounting operations" : "Compensation"}
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            {props.role === "admin"
              ? "Review service costs, client onboarding and collections."
              : "Record completed services for Unity’s review."}
          </p>
        </div>
        <label className="text-sm font-semibold">
          Service month
          <input
            type="month"
            required
            value={month}
            onChange={(event) => {
              if (event.target.value) setMonth(event.target.value);
            }}
            className={input}
          />
        </label>
      </header>
      <Operations
        key={[props.entityId, props.role, props.userId, month].join("/")}
        {...props}
        month={month}
      />
    </section>
  );
}

function Operations({
  entityId,
  role,
  userId,
  month,
}: Props & { month: string }) {
  const isAdmin = role === "admin";
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [finances, setFinances] = useState<EntityFinance[] | null>(null);
  const [financeUnavailable, setFinanceUnavailable] = useState(false);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const locked = useRef(false);

  useEffect(() => {
    let current = true;
    const args = { p_entity: entityId, p_period: month + "-01" };
    void workflowRpc<Snapshot>("portal_account_ops_snapshot", args)
      .then((result) => {
        if (current) setSnapshot(result);
      })
      .catch(() => {
        if (current) {
          setSnapshot(null);
          setMessage("Accounting records could not be loaded.");
        }
      });
    if (isAdmin) {
      void workflowRpc<EntityFinance[]>("portal_account_ops_finance", args)
        .then((result) => {
          if (current) {
            setFinances(result);
            setFinanceUnavailable(false);
          }
        })
        .catch(() => {
          if (current) {
            setFinances(null);
            setFinanceUnavailable(true);
          }
        });
    }
    return () => {
      current = false;
    };
  }, [entityId, isAdmin, month, revision]);

  async function save(
    action: string,
    data: Record<string, unknown>,
    form?: HTMLFormElement,
  ) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setMessage("");
    try {
      await workflowRpc("portal_account_ops_write", {
        p_entity: entityId,
        p_action: action,
        p_data: data,
      });
      form?.reset();
      setRevision((value) => value + 1);
      setMessage("Saved.");
    } catch {
      setMessage(
        "Unable to save. Check your access, the reference and its current status.",
      );
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>, action: string) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form)) as Record<
      string,
      string
    >;
    try {
      const data: Record<string, unknown> = { ...values };
      if (values.amount !== undefined) {
        const cents = parseCents(values.amount);
        if (cents < 0 || (action !== "rate" && cents === 0)) throw new Error();
        delete data.amount;
        data.cents = cents;
      }
      if (action === "cost" || action === "submit")
        data.id = crypto.randomUUID();
      if (action === "submit") data.period = month + "-01";
      void save(
        action,
        data,
        action === "cost" || action === "submit" ? form : undefined,
      );
    } catch {
      setMessage("Enter a valid dollar amount with up to two decimal places.");
    }
  }

  if (!snapshot)
    return (
      <div role="status" className={panel}>
        {message || "Loading accounting records…"}{" "}
        {message && (
          <button className={button} onClick={() => setRevision((v) => v + 1)}>
            Retry
          </button>
        )}
      </div>
    );
  const ownRate = snapshot.staff.find((person) => person.id === userId)?.rate;
  return (
    <div className="space-y-5">
      <p aria-live="polite" className="text-sm">
        {message}
      </p>
      {isAdmin && (
        <>
          {finances && <FinanceReport rows={finances} month={month} />}
          {financeUnavailable && (
            <p role="status" className={panel}>
              Collections and profitability are unavailable. Check billing setup
              and retry.
            </p>
          )}
          <section className={panel}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-serif text-2xl">Client onboarding</h3>
              <a href="#portal-access" className="underline">
                Manage access and assignments
              </a>
            </div>
            <form
              onSubmit={(event) => submit(event, "settings")}
              className="grid gap-4 sm:grid-cols-3"
            >
              <label>
                Onboarding stage
                <select
                  name="onboarding"
                  defaultValue={snapshot.settings?.onboarding || "Invited"}
                  className={input}
                >
                  {stages.map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </label>
              <label>
                Acquisition channel
                <select
                  name="channel"
                  defaultValue={snapshot.settings?.channel || "Unspecified"}
                  className={input}
                >
                  {channels.map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </label>
              <label>
                Campaign reference
                <input
                  name="campaign"
                  maxLength={100}
                  defaultValue={snapshot.settings?.campaign || ""}
                  className={input}
                />
              </label>
              <label className="sm:col-span-2">
                Signed Mission Control engagement reference (optional)
                <input
                  name="engagement"
                  pattern="[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}"
                  defaultValue={snapshot.settings?.engagement || ""}
                  className={input}
                />
              </label>
              <div className="self-end">
                <button disabled={busy} className={button}>
                  Save onboarding
                </button>
              </div>
            </form>
            <a
              className="text-sm underline"
              href={
                "/mission-control/revenue/engagements" +
                (snapshot.settings?.engagement
                  ? "#engagement-" + snapshot.settings.engagement
                  : "")
              }
            >
              View signed engagement register
            </a>
          </section>
          <section className={panel}>
            <h3 className="font-serif text-2xl">
              Contractor terms for this business
            </h3>
            {!snapshot.staff.length && (
              <p>
                Assign an accounting professional to configure compensation.
              </p>
            )}
            {snapshot.staff.map((person) => (
              <form
                key={person.id}
                onSubmit={(event) => submit(event, "rate")}
                className="flex flex-wrap items-end gap-4"
              >
                <input type="hidden" name="professional" value={person.id} />
                <label className="min-w-48 flex-1">
                  {person.name} · agreed monthly fee
                  <input
                    name="amount"
                    type="number"
                    placeholder="Enter agreed fee"
                    min="0"
                    step=".01"
                    required
                    defaultValue={person.rate === null ? "" : person.rate / 100}
                    className={input}
                  />
                </label>
                <button disabled={busy} className={button}>
                  Save fee
                </button>
              </form>
            ))}
          </section>
        </>
      )}
      {!isAdmin && (
        <section className={panel}>
          <h3 className="font-serif text-2xl">Submit a compensation record</h3>
          <p>
            {ownRate == null
              ? "Monthly fee pending confirmation."
              : `Agreed monthly fee for this business: ${money(ownRate)}.`}
          </p>
          <form
            onSubmit={(event) => submit(event, "submit")}
            className="grid gap-4 sm:grid-cols-2"
          >
            <label>
              Invoice or service reference
              <input
                className={input}
                name="reference"
                required
                maxLength={100}
              />
            </label>
            <label>
              Amount in USD
              <input
                className={input}
                name="amount"
                type="number"
                required
                min=".01"
                step=".01"
                defaultValue={ownRate ? ownRate / 100 : ""}
              />
            </label>
            <DivisionSelect />
            <label>
              Completed service
              <input
                className={input}
                name="service"
                required
                maxLength={240}
              />
            </label>
            <div>
              <button disabled={busy} className={button}>
                Submit for review
              </button>
            </div>
          </form>
        </section>
      )}
      <section className={panel}>
        <h3 className="font-serif text-2xl">
          {isAdmin ? "Contractor review" : "My submissions"}
        </h3>
        {!snapshot.claims.length && (
          <p>No submissions for this service month.</p>
        )}
        {snapshot.claims.map((claim) => (
          <article key={claim.id} className="border-t border-[#ddd7ca] pt-3">
            <p className="font-semibold">
              {claim.reference} · {money(claim.cents)} · {claim.state}
            </p>
            <p className="text-sm">
              {claim.name} · {claim.division} · {claim.service}
            </p>
            {isAdmin && (
              <div className="mt-2 flex flex-wrap gap-2">
                {(claim.state === "Submitted"
                  ? ["Approved", "Declined"]
                  : claim.state === "Approved"
                    ? ["Paid"]
                    : []
                ).map((state) => (
                  <button
                    key={state}
                    disabled={busy}
                    className={button}
                    onClick={() => void save("review", { id: claim.id, state })}
                  >
                    {state === "Paid"
                      ? "Record external payment"
                      : state === "Approved"
                        ? "Approve expense"
                        : "Decline expense"}
                  </button>
                ))}
              </div>
            )}
          </article>
        ))}
      </section>
      {isAdmin && (
        <section className={panel}>
          <h3 className="font-serif text-2xl">
            Other direct fulfillment costs
          </h3>
          <p className="text-sm">
            Record direct expenses for this business. Approved contractor claims
            are included separately.
          </p>
          <form
            onSubmit={(event) => submit(event, "cost")}
            className="grid gap-4 sm:grid-cols-2"
          >
            <label>
              Expense reference
              <input
                required
                name="reference"
                maxLength={100}
                className={input}
              />
            </label>
            <label>
              Date incurred
              <input
                required
                type="date"
                name="date"
                min={month + "-01"}
                max={new Date(
                  Date.UTC(
                    Number(month.slice(0, 4)),
                    Number(month.slice(5)),
                    0,
                  ),
                )
                  .toISOString()
                  .slice(0, 10)}
                className={input}
              />
            </label>
            <DivisionSelect />
            <label>
              Amount in USD
              <input
                required
                type="number"
                step=".01"
                min=".01"
                name="amount"
                className={input}
              />
            </label>
            <div>
              <button disabled={busy} className={button}>
                Record expense
              </button>
            </div>
          </form>
          {snapshot.costs?.map((cost) => (
            <p key={cost.id} className="border-t border-[#ddd7ca] pt-2 text-sm">
              {cost.date} · {cost.reference} · {cost.division} ·{" "}
              {money(cost.cents)}
            </p>
          ))}
        </section>
      )}
    </div>
  );
}

function DivisionSelect() {
  return (
    <label>
      Service division
      <select name="division" className={input}>
        <option value="accounting">Accounting</option>
        <option value="tax">Tax planning</option>
      </select>
    </label>
  );
}

function FinanceReport({
  rows,
  month,
}: {
  rows: EntityFinance[];
  month: string;
}) {
  const [channel, setChannel] = useState("");
  const [campaign, setCampaign] = useState("");
  const filtered = rows.filter(
    (row) =>
      (!channel || row.channel === channel) &&
      (!campaign ||
        row.campaign.toLowerCase().includes(campaign.toLowerCase())),
  );
  const total = financeTotals(filtered);
  const result = contribution(total);
  return (
    <section className={panel}>
      <h3 className="font-serif text-2xl">
        Division revenue &amp; client margins
      </h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <label>
          Acquisition channel
          <select
            className={input}
            value={channel}
            onChange={(event) => setChannel(event.target.value)}
          >
            <option value="">All channels</option>
            {channels.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <label>
          Filter by campaign
          <input
            className={input}
            type="search"
            value={campaign}
            onChange={(event) => setCampaign(event.target.value)}
          />
        </label>
      </div>
      <p className="text-sm text-slate-600">
        Test billing. Collections reflect invoices paid in {month}, less refunds
        recorded against those invoices. Contribution subtracts approved
        contractor claims and recorded direct expenses for the service month.
        Contracted monthly fees and open balances are current.
      </p>
      <dl className="grid gap-3 sm:grid-cols-3">
        {[
          ["Tax planning collected", total.tax],
          ["Accounting collected", total.accounting],
          ["Contractor expense", total.contractor],
          ["Other direct costs", total.costs],
          ["Contribution", result.margin],
          ["Outstanding invoices", total.outstanding],
          ["Tax planning monthly fees", total.monthlyTax],
          ["Accounting monthly fees", total.monthlyAccounting],
        ].map(([label, cents]) => (
          <div key={label} className="border border-[#ded7ca] p-3">
            <dt className="text-xs text-slate-600">{label}</dt>
            <dd className="font-semibold tabular-nums">
              {money(Number(cents))}
            </dd>
          </div>
        ))}
      </dl>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[580px] text-left text-sm">
          <caption className="pb-2 text-left font-semibold">
            Contribution by client business
          </caption>
          <thead>
            <tr>
              {[
                "Business",
                "Channel",
                "Collected",
                "Direct costs",
                "Contribution",
                "Margin",
              ].map((heading) => (
                <th
                  scope="col"
                  key={heading}
                  className="border-b border-[#ddd7ca] px-2 py-2"
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((row) => {
              const value = contribution(row);
              return (
                <tr key={row.id} className="border-b border-[#ddd7ca]">
                  <th scope="row" className="px-2 py-2">
                    {row.name}
                  </th>
                  <td>
                    {row.channel}
                    {row.campaign ? ` · ${row.campaign}` : ""}
                  </td>
                  <td>{money(value.collected)}</td>
                  <td>{money(row.contractor + row.costs)}</td>
                  <td>{money(value.margin)}</td>
                  <td>
                    {value.percent === null
                      ? "—"
                      : (value.percent * 100).toFixed(1) + "%"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!filtered.length && (
          <p className="py-3">No businesses match this selection.</p>
        )}
      </div>
    </section>
  );
}

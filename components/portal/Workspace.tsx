"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  availableDocuments,
  dateLabel,
  kindLabels,
  money,
  panels,
  statusLabels,
  workflowRpc,
  type Panel,
  type PortalRole,
  type VaultChoice,
  type WorkItem,
  type Workload,
  type WorkspaceData,
} from "@/lib/portal/workspace";
import { downloadDocument } from "@/lib/portal/vault-client";
import TaxSavings from "./TaxSavings";
import { MembershipCard } from "./Billing";
import FinancialOverview, { PerformanceSnapshot } from "./FinancialOverview";
import WorkConversation from "./WorkConversation";
import { TransactionTools, WorkComposer } from "./WorkForms";
import s from "./workspace.module.css";

type Props = {
  entityId: string;
  role: PortalRole;
  displayName: string;
  userId: string;
};
export default function Workspace(props: Props) {
  return (
    <EntityWorkspace
      key={props.entityId + "-" + props.userId + "-" + props.role}
      {...props}
    />
  );
}
function EntityWorkspace({ entityId, role, userId }: Props) {
  const [panel, setPanel] = useState<Panel>("Overview");
  const [page, setPage] = useState(0);
  const [active, setActive] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((i) => i + 1), []);
  const [data, setData] = useState<WorkspaceData | null>(null);
  const [docs, setDocs] = useState<VaultChoice[]>([]);
  const [workload, setWorkload] = useState<Workload[]>([]);
  const [error, setError] = useState("");
  const [bulk, setBulk] = useState(false);
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const lastLoad = useRef(0);
  const isStaff = role !== "client";

  useEffect(() => {
    let current = true;
    async function load() {
      const version = ++lastLoad.current;
      try {
        const [snapshot, documents, work] = await Promise.all([
          workflowRpc<WorkspaceData>("portal_work_snapshot", {
            p_entity: entityId,
            p_page: page,
            p_kinds: panels[panel],
          }),
          availableDocuments(entityId),
          isStaff && panel === "Overview"
            ? workflowRpc<Workload[]>("portal_staff_workload")
            : Promise.resolve([]),
        ]);
        if (current && lastLoad.current === version) {
          setData(snapshot);
          setDocs(documents);
          setWorkload(work);
          setError("");
          setRefreshing(false);
        }
      } catch {
        if (current && lastLoad.current === version) {
          setData(null);
          setDocs([]);
          setWorkload([]);
          setActive(null);
          setError(
            "This workspace could not be loaded. Check your session, then refresh.",
          );
          setRefreshing(false);
        }
      }
    }
    void load();
    const tick = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 60000);
    return () => {
      current = false;
      window.clearInterval(tick);
    };
  }, [entityId, isStaff, panel, page, revision]);

  function switchPanel(next: Panel) {
    setActive(null);
    setData(null);
    setError("");
    setPage(0);
    setPanel(next);
    setResponses({});
    setBulk(false);
    refresh();
  }
  function openItem(id: string) {
    setActive(id);
    setError("");
  }
  function download(id: string) {
    void downloadDocument(entityId, id).catch(() =>
      setError("Document unavailable."),
    );
  }
  async function sendBulk() {
    const entries = Object.entries(responses).filter(([, v]) => v.trim());
    if (!entries.length || busy) return;
    setBusy(true);
    try {
      await workflowRpc("portal_work_reply", {
        p_entity: entityId,
        p_replies: entries.map(([item_id, body]) => ({
          id: crypto.randomUUID(),
          item_id,
          body: body.trim(),
        })),
      });
      setResponses({});
      setBulk(false);
      refresh();
    } catch {
      setError("Answers could not be saved. Refresh the list and try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={s.workspace} aria-label="Client service workspace">
      <div className={s.header}>
        <h2 className={s.heading}>{panel}</h2>
        <button
          type="button"
          className={s.secondary}
          disabled={refreshing}
          onClick={() => {
            setRefreshing(true);
            refresh();
          }}
        >
          {refreshing ? "Refreshing…" : "Refresh"}
        </button>
      </div>
      <nav className={s.tabs} aria-label="Workspace sections">
        {(Object.keys(panels) as Panel[]).map((name) => (
          <button
            key={name}
            type="button"
            aria-current={panel === name ? "page" : undefined}
            onClick={() => switchPanel(name)}
          >
            {name}
          </button>
        ))}
      </nav>
      {error && (
        <p className={s.notice} role="alert">
          {error}
        </p>
      )}
      {!data && !error && (
        <p className={s.muted} role="status">
          Loading workspace…
        </p>
      )}
      {data && active && (
        <WorkConversation
          key={active}
          lastActivity={data.items.find((item) => item.id === active)?.updated_at}
          entityId={entityId}
          itemId={active}
          role={role}
          userId={userId}
          docs={docs}
          onBack={() => {
            setActive(null);
            refresh();
          }}
          onSaved={refresh}
        />
      )}
      {data && !active && (
        <>
          {panel === "Overview" && (
            <div className={s.stack}>
              <div className={s.grid}>
                {[
                  ["Unread updates", data.unread],
                  ["Overdue items", data.due],
                  ["Awaiting an answer", data.questions],
                ].map(([label, number]) => (
                  <div key={label} className={s.card}>
                    <p className={s.muted}>{label}</p>
                    <p className={s.metric}>{number}</p>
                  </div>
                ))}
              </div>
              <div className={s.grid}>
                <section className={s.card}>
                  <h3 className={s.subheading}>Next actions</h3>
                  <div className={s.list}>
                    {data.next_actions.length === 0 ? (
                      <p className={s.muted}>No outstanding actions.</p>
                    ) : (
                      data.next_actions.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className={s.row}
                          onClick={() => openItem(item.id)}
                        >
                          <strong>{item.title}</strong>
                          <span className={s.meta}>
                            {item.due_date
                              ? dateLabel(item.due_date)
                              : statusLabels[item.status]}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </section>
                <section className={s.card}>
                  <h3 className={s.subheading}>Service progress</h3>
                  {["bookkeeping", "tax_prep"].map((kind) => {
                    const item = data.progress.find((w) => w.kind === kind);
                    return (
                      <div key={kind} className={s.row}>
                        <span>
                          {kind === "bookkeeping"
                            ? "Bookkeeping"
                            : "Tax preparation"}
                        </span>
                        <span>
                          {item
                            ? item.title + " · " + statusLabels[item.status]
                            : "No update yet"}
                        </span>
                      </div>
                    );
                  })}
                  <h3 className={s.subheading}>Upcoming appointments</h3>
                  {data.appointments.length ? (
                    data.appointments.map((a, i) => (
                      <div className={s.row} key={i}>
                        <strong>{a.title}</strong>
                        {a.due_date && dateLabel(a.due_date)}
                      </div>
                    ))
                  ) : (
                    <p className={s.muted}>
                      No appointments scheduled in this workspace.
                    </p>
                  )}
                </section>
              </div>
              {role === "client" && <MembershipCard entityId={entityId} />}
              <PerformanceSnapshot reports={data.reports} />
              <section className={s.card}>
                <h3 className={s.subheading}>Recent documents</h3>
                {docs.slice(0, 4).map((d) => (
                  <button
                    className={s.row}
                    type="button"
                    key={d.id}
                    onClick={() => download(d.id)}
                  >
                    <strong>{d.display_name}</strong>
                    <span className={s.meta}>{d.tax_year} · Download</span>
                  </button>
                ))}
                {!docs.length && (
                  <p className={s.muted}>No available documents yet.</p>
                )}
                <a className={s.link} href="#portal-vault">
                  Document vault
                </a>
              </section>
              {isStaff && (
                <section className={s.card}>
                  <h3 className={s.subheading}>Assigned workload</h3>
                  {workload.map((w) => (
                    <div key={w.entity_id} className={s.row}>
                      <div>
                        <strong>{w.entity_name}</strong>
                        <p className={s.meta}>
                          {w.next_due
                            ? "Next deadline " + dateLabel(w.next_due)
                            : "No pending deadlines"}
                        </p>
                      </div>
                      <div className={s.meta}>
                        {w.overdue} overdue · {w.unanswered} unanswered ·{" "}
                        {w.month_due} due this month · {w.month_completed}{" "}
                        completed this month
                      </div>
                    </div>
                  ))}
                </section>
              )}
            </div>
          )}
          {panel === "Reports" ? (
            <FinancialOverview
              entityId={entityId}
              reports={data.reports}
              published={data.report_documents}
              docs={docs}
              role={role}
              onSaved={refresh}
            />
          ) : (
            <>
              {panel === "Tax center" && (
                <TaxSavings entityId={entityId} entries={data.realized_savings ?? []} documents={docs}
                  staff={isStaff} onSaved={refresh} onDownload={download} />
              )}
              {panel === "Tax center" && (
                <section className={s.card}>
                  <h3 className={s.subheading}>Returns and planning reports</h3>
                  {docs
                    .filter((d) =>
                      ["tax_planning_report", "tax_return"].includes(
                        d.category,
                      ),
                    )
                    .map((d) => (
                      <button
                        className={s.row}
                        type="button"
                        key={d.id}
                        onClick={() => download(d.id)}
                      >
                        <strong>{d.display_name}</strong>
                        <span>{d.tax_year}</span>
                      </button>
                    ))}
                  <a className={s.link} href="#portal-vault">
                    Browse tax documents
                  </a>
                </section>
              )}
              {((isStaff && panel !== "Unread") || panel === "Messages") && (
                <WorkComposer
                  key={panel}
                  entityId={entityId}
                  role={role}
                  initial={
                    panel === "Messages"
                      ? "thread"
                      : panel === "Accounting"
                        ? "question"
                        : panel === "Tax center"
                          ? "tax_prep"
                          : "task"
                  }
                  onSaved={refresh}
                />
              )}
              {isStaff && panel === "Accounting" && (
                <TransactionTools entityId={entityId} onSaved={refresh} />
              )}
              <section className={s.sheet}>
                <div className={s.cardHead}>
                  <h3 className={s.subheading}>
                    {panel === "Overview"
                      ? "Latest activity"
                      : panel === "Accounting"
                        ? "Accounting work"
                        : panel === "Tax center"
                          ? "Tax roadmap"
                          : panel === "Messages"
                            ? "Conversations"
                            : panel === "Unread"
                              ? "Unread updates"
                              : "Tasks & services"}
                  </h3>
                  {role === "client" &&
                    panel === "Accounting" &&
                    data.items.some(
                      (item) =>
                        item.kind === "transaction" &&
                        item.status !== "resolved",
                    ) && (
                      <button
                        className={s.secondary}
                        onClick={() => setBulk(!bulk)}
                      >
                        {bulk
                          ? "Close bulk answers"
                          : "Answer multiple transactions"}
                      </button>
                    )}
                </div>
                <div className={s.list}>
                  {data.items.length === 0 ? (
                    <p className={s.muted}>No items in this section.</p>
                  ) : (
                    data.items.map((item) => (
                      <div key={item.id}>
                        <WorkRow item={item} open={() => openItem(item.id)} />
                        {bulk &&
                          item.kind === "transaction" &&
                          item.status !== "resolved" && (
                            <label className={s.field}>
                              {item.description || "Response"}
                              <textarea
                                value={responses[item.id] || ""}
                                maxLength={4000}
                                onChange={(e) =>
                                  setResponses({
                                    ...responses,
                                    [item.id]: e.target.value,
                                  })
                                }
                              />
                            </label>
                          )}
                      </div>
                    ))
                  )}
                </div>
                {bulk && (
                  <button
                    className={s.button}
                    disabled={
                      busy || !Object.values(responses).some((v) => v.trim())
                    }
                    onClick={sendBulk}
                  >
                    {busy ? "Saving…" : "Submit answers"}
                  </button>
                )}
                {(data.total > 50 || page > 0) && (
                  <div className={s.actions}>
                    <button
                      className={s.secondary}
                      disabled={page === 0 || bulk}
                      onClick={() => {
                        setData(null);
                        setPage(page - 1);
                      }}
                    >
                      Previous
                    </button>
                    <span>Page {page + 1}</span>
                    <button
                      className={s.secondary}
                      disabled={(page + 1) * 50 >= data.total || bulk}
                      onClick={() => {
                        setData(null);
                        setPage(page + 1);
                      }}
                    >
                      Next
                    </button>
                  </div>
                )}
              </section>
            </>
          )}
        </>
      )}
    </section>
  );
}
function WorkRow({ item, open }: { item: WorkItem; open: () => void }) {
  return (
    <button type="button" className={s.row} onClick={open}>
      <div>
        <strong>{item.title}</strong>
        {item.unread && <span className={s.unread}>Unread</span>}
        <p className={s.meta}>
          {kindLabels[item.kind]}{" "}
          {item.due_date && " · Due " + dateLabel(item.due_date)}{" "}
          {item.transaction_date && " · " + dateLabel(item.transaction_date)}{" "}
          {item.amount_cents !== null && " · " + money(item.amount_cents)}{" "}
          {item.account_last4 && " · Ending " + item.account_last4}
        </p>
      </div>
      <span className={s.pill} data-status={item.status}>
        {statusLabels[item.status]}
      </span>
    </button>
  );
}

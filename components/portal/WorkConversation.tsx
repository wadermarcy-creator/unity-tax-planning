"use client";

import { useEffect, useState } from "react";
import {
  dateLabel,
  kindLabels,
  money,
  statusLabels,
  workflowRpc,
  type PortalRole,
  type Status,
  type VaultChoice,
  type WorkEntry,
  type WorkItem,
} from "@/lib/portal/workspace";
import { downloadDocument } from "@/lib/portal/vault-client";
import s from "./workspace.module.css";

type History = { item: WorkItem; entries: WorkEntry[] };
type Props = {
  entityId: string;
  itemId: string;
  lastActivity?: string;
  role: PortalRole;
  userId: string;
  docs: VaultChoice[];
  onBack: () => void;
  onSaved: () => void;
};

export default function WorkConversation({
  entityId,
  itemId,
  lastActivity,
  role,
  userId,
  docs,
  onBack,
  onSaved,
}: Props) {
  const [history, setHistory] = useState<(History & { more: boolean }) | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [revision, setRevision] = useState(0);
  const [status, setStatus] = useState<Status | null>(null);
  useEffect(() => {
    let current = true;
    workflowRpc<History>("portal_work_history", {
      p_entity: entityId,
      p_item: itemId,
    })
      .then((data) => {
        if (current) {
          setHistory((previous) => {
            const last = data.entries.at(-1);
            if (data.entries.length === 50 && previous && last) {
              const boundary = previous.entries.findIndex((entry) => entry.id === last.id);
              if (boundary >= 0) {
                return {
                  ...data,
                  entries: [...data.entries, ...previous.entries.slice(boundary + 1)],
                  more: previous.more,
                };
              }
            }
            return { ...data, more: data.entries.length === 50 };
          });
        }
      })
      .catch(() => {
        if (current) {
          setHistory(null);
          setMessage(
            "Conversation unavailable. Return to the workspace and refresh.",
          );
        }
      });
    return () => {
      current = false;
    };
  }, [entityId, itemId, lastActivity, revision]);
  async function earlier() {
    if (!history || busy) return;
    const last = history.entries.at(-1);
    if (!last) return;
    setBusy(true);
    try {
      const next = await workflowRpc<History>("portal_work_history", {
        p_entity: entityId,
        p_item: itemId,
        p_before: last.created_at,
        p_before_id: last.id,
      });
      setHistory((previous) => {
        if (!previous || previous.entries.at(-1)?.id !== last.id) return previous;
        return {
          ...previous,
          entries: [...previous.entries, ...next.entries],
          more: next.entries.length === 50,
        };
      });
    } catch {
      setMessage("Earlier messages could not be loaded.");
    } finally {
      setBusy(false);
    }
  }
  async function reply(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!history || busy) return;
    const form = e.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setMessage("");
    try {
      await workflowRpc("portal_work_reply", {
        p_entity: entityId,
        p_replies: [
          {
            id: crypto.randomUUID(),
            item_id: itemId,
            body: String(data.get("body") || "").trim(),
            document_id: data.get("document") || null,
            status: role === "client" ? null : status || history.item.status,
          },
        ],
      });
      form.reset();
      setStatus(null);
      setRevision((x) => x + 1);
      onSaved();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Unable to save reply.");
    } finally {
      setBusy(false);
    }
  }
  const item = history?.item;
  return (
    <section className={s.sheet}>
      <button type="button" className={s.link} onClick={onBack}>
        ← Workspace
      </button>
      {item && (
        <>
          <div className={s.cardHead}>
            <div>
              <p className={s.eyebrow}>{kindLabels[item.kind]}</p>
              <h3 className={s.subheading}>{item.title}</h3>
            </div>
            <span className={s.pill} data-status={item.status}>
              {statusLabels[item.status]}
            </span>
          </div>
          <div className={s.meta}>
            {item.due_date && "Due " + dateLabel(item.due_date)}{" "}
            {item.transaction_date && " · " + dateLabel(item.transaction_date)}{" "}
            {item.account_last4 && " · Account ending " + item.account_last4}{" "}
            {item.amount_cents !== null && " · " + money(item.amount_cents)}{" "}
            {item.proposed_category && " · " + item.proposed_category}
          </div>
          {item.description && <p className={s.message}>{item.description}</p>}
          {history?.more && (
            <button className={s.link} disabled={busy} onClick={earlier}>
              Load earlier messages
            </button>
          )}
          <div className={s.list}>
            {[...(history?.entries || [])].reverse().map((entry) => (
              <article key={entry.id} className={s.message}>
                <p className={s.meta}>
                  {entry.author_id === userId
                    ? "You"
                    : entry.author_role === "client"
                      ? "Client"
                      : "Accounting team"}{" "}
                  · {new Date(entry.created_at).toLocaleString()}
                  {entry.status_after &&
                    " · " + statusLabels[entry.status_after]}
                </p>
                {entry.body}
                {entry.document_id && (
                  <div>
                    <button
                      className={s.link}
                      onClick={() =>
                        downloadDocument(entityId, entry.document_id!).catch(
                          () => setMessage("Document unavailable."),
                        )
                      }
                    >
                      Download attachment
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
          {item.status !== "resolved" && (
            <form onSubmit={reply} className={s.form}>
              <label className={s.field}>
                Reply or update
                <textarea name="body" required maxLength={4000} />
              </label>
              <div className={s.pair}>
                <label className={s.field}>
                  Vault attachment
                  <select name="document">
                    <option value="">Choose a document (optional)</option>
                    {docs
                      .filter((d) => !d.requires_publication || d.published)
                      .map((d) => (
                        <option value={d.id} key={d.id}>
                          {d.display_name} · {d.tax_year}
                        </option>
                      ))}
                  </select>
                </label>
                {role !== "client" && (
                  <label className={s.field}>
                    Status
                    <select
                      value={status || item.status}
                      onChange={(e) => setStatus(e.target.value as Status)}
                    >
                      {Object.entries(statusLabels).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
              <p className={s.muted}>
                For a new attachment, upload it in the{" "}
                <a href="#portal-vault" className="underline">
                  document vault
                </a>
                , then refresh this workspace after scanning.
              </p>
              <div>
                <button className={s.button} disabled={busy}>
                  {busy ? "Saving…" : "Post update"}
                </button>
              </div>
            </form>
          )}
        </>
      )}
      {!item && !message && <p role="status">Loading conversation…</p>}
      {message && (
        <p role="status" className={s.notice}>
          {message}
        </p>
      )}
    </section>
  );
}

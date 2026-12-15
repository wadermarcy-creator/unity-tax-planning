"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  downloadDocument,
  listVaultItems,
  uploadDocument,
  vaultAction,
} from "@/lib/portal/vault-client";
import { MAX_VAULT_BYTES, vaultCategories } from "@/lib/portal/vault-types";
import { workflowRpc } from "@/lib/portal/workspace";
import type {
  VaultCategory,
  VaultDocument,
  VaultRequest,
} from "@/lib/portal/vault-types";

type Props = {
  entityId: string;
  role: "admin" | "professional" | "client";
  userId: string;
  displayName: string;
};
const field =
  "mt-1 block w-full rounded border border-[#cec9bd] bg-white px-3 py-2 text-[#10243b]";
const button =
  "rounded bg-[#10243b] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";
const panel = "rounded-lg border border-[#ded7ca] bg-white p-5";
const categoryOptions = Object.entries(vaultCategories).map(([id, name]) => (
  <option value={id} key={id}>
    {name}
  </option>
));
const yearNow = new Date().getFullYear();

export default function Vault({ entityId, role }: Props) {
  return <EntityVault key={entityId} entityId={entityId} role={role} />;
}

function EntityVault({ entityId, role }: Pick<Props, "entityId" | "role">) {
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [requests, setRequests] = useState<VaultRequest[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [ready, setReady] = useState(false);
  const [requestId, setRequestId] = useState("");
  const [category, setCategory] = useState<VaultCategory>("other");
  const [year, setYear] = useState(yearNow);
  const [filterYear, setFilterYear] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [retention, setRetention] = useState<VaultDocument | null>(null);
  const load = useCallback(async () => {
    const [docs, reqs] = await Promise.all([
      listVaultItems(entityId, "documents"),
      listVaultItems(entityId, "requests"),
    ]);
    return { docs, reqs };
  }, [entityId]);

  const display = useCallback(
    ({ docs, reqs }: { docs: VaultDocument[]; reqs: VaultRequest[] }) => {
      setDocuments(docs);
      setRequests(reqs);
      setReady(true);
    },
    [],
  );
  useEffect(() => {
    let active = true;
    void load()
      .then((result) => {
        if (active) display(result);
      })
      .catch(() => {
        if (active) setNotice("The document vault is unavailable.");
      });
    return () => {
      active = false;
    };
  }, [load, display]);

  async function perform(action: () => Promise<string>) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      const result = await action();
      display(await load());
      setNotice(result);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Action unavailable.");
    } finally {
      setProgress(null);
      setBusy(false);
    }
  }

  const complete = new Set(
    documents
      .filter(
        (d) =>
          d.status === "available" && (!d.requires_publication || d.published),
      )
      .map((d) => d.request_id),
  );
  const pending = requests.filter(
    (r) => !complete.has(r.id) && r.status !== "resolved",
  );
  function chooseRequest(id: string) {
    setRequestId(id);
    const selected = pending.find((r) => r.id === id);
    if (selected) {
      setCategory(selected.category);
      setYear(selected.tax_year);
    }
  }
  function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = new FormData(form).get("file");
    if (!(file instanceof File) || !file.size || file.size > MAX_VAULT_BYTES) {
      setNotice("Choose a file up to 3 MB.");
      return;
    }
    void perform(async () => {
      setProgress(0);
      const status = await uploadDocument(
        entityId,
        file,
        category,
        year,
        requestId,
        setProgress,
      );
      form.reset();
      setRequestId("");
      return status === "available"
        ? "Document scanned and available."
        : status === "rejected"
          ? "File blocked by malware scanning."
          : "File quarantined. Retry scanning when the scanner is available.";
    });
  }
  const shown = documents.filter(
    (d) =>
      (!filterYear || String(d.tax_year) === filterYear) &&
      (!filterCategory || d.category === filterCategory),
  );
  return (
    <section id="portal-vault" className="space-y-5 text-[#10243b]">
      <div>
        <h2 className="font-serif text-3xl">Document vault</h2>
        <p className="mt-1 text-sm text-slate-600">
          Files and requests for the selected business.
        </p>
      </div>
      {notice && (
        <p
          role="status"
          className="rounded border border-[#d6bc87] bg-[#faf7ef] p-3 text-sm"
        >
          {notice}
        </p>
      )}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className={panel}>
          <h3 className="font-serif text-xl">Document requests</h3>
          {ready && !pending.length && (
            <p className="mt-3 text-sm">No outstanding requests.</p>
          )}
          <ul className="divide-y divide-[#eee8db]">
            {pending.map((r) => (
              <li key={r.id} className="py-3">
                <button
                  className="text-left underline"
                  onClick={() => chooseRequest(r.id)}
                >
                  {r.title}
                </button>
                <p className="text-sm text-slate-600">
                  {vaultCategories[r.category]} · {r.tax_year}
                  {r.due_on && " · Due " + r.due_on}
                </p>
              </li>
            ))}
          </ul>
          {role !== "client" && (
            <details className="mt-3">
              <summary className="cursor-pointer font-semibold">
                Request a document
              </summary>
              <form
                className="mt-3 space-y-3 text-sm"
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = event.currentTarget;
                  const data = Object.fromEntries(new FormData(form));
                  void perform(async () => {
                    await vaultAction(entityId, "request", data);
                    form.reset();
                    return "Document requested.";
                  });
                }}
              >
                <label className="block">
                  Request description
                  <input
                    className={field}
                    name="title"
                    required
                    maxLength={140}
                  />
                </label>
                <label className="block">
                  Category
                  <select className={field} name="category">
                    {categoryOptions}
                  </select>
                </label>
                <label className="block">
                  Tax year
                  <input
                    className={field}
                    name="year"
                    type="number"
                    min="1900"
                    max="2200"
                    defaultValue={yearNow}
                    required
                  />
                </label>
                <label className="block">
                  Due date
                  <input className={field} name="due" type="date" />
                </label>
                <button className={button} disabled={busy || !ready}>
                  Save request
                </button>
              </form>
            </details>
          )}
        </div>
        <form className={panel + " space-y-3 text-sm"} onSubmit={handleUpload}>
          <h3 className="font-serif text-xl">Upload a document</h3>
          <p>
            Development access accepts approved synthetic test files. PDF, PNG
            or JPEG, up to 3 MB.
          </p>
          {role !== "client" && (
            <p>
              Publish staff-uploaded financial statements, tax returns and tax
              planning reports after review to share them with clients.
            </p>
          )}
          <label className="block">
            Related request
            <select
              className={field}
              value={requestId}
              onChange={(e) => chooseRequest(e.target.value)}
            >
              <option value="">General upload</option>
              {pending.map((r) => (
                <option value={r.id} key={r.id}>
                  {r.title}
                </option>
              ))}
            </select>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              Category
              <select
                className={field}
                disabled={Boolean(requestId)}
                value={category}
                onChange={(e) => setCategory(e.target.value as VaultCategory)}
              >
                {categoryOptions}
              </select>
            </label>
            <label>
              Tax year
              <input
                type="number"
                required
                min="1900"
                max="2200"
                className={field}
                disabled={Boolean(requestId)}
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
              />
            </label>
          </div>
          <label className="block">
            File
            <input
              type="file"
              name="file"
              accept=".pdf,.jpg,.jpeg,.png"
              required
              className={field}
            />
          </label>
          <button className={button} disabled={busy || !ready}>
            Upload for scanning
          </button>
          {progress !== null && (
            <div aria-live="polite">
              <progress
                max={100}
                value={progress}
                aria-label="Upload progress"
              />{" "}
              {progress === 100 ? "Scanning…" : progress + "%"}
            </div>
          )}
        </form>
      </div>
      <div className={panel}>
        <div className="flex flex-wrap items-end gap-3">
          <h3 className="mr-auto font-serif text-xl">Files</h3>
          <label className="text-xs">
            Year
            <select
              className={field}
              value={filterYear}
              onChange={(e) => setFilterYear(e.target.value)}
            >
              <option value="">All years</option>
              {Array.from(new Set(documents.map((d) => d.tax_year)))
                .sort((a, b) => b - a)
                .map((y) => (
                  <option key={y}>{y}</option>
                ))}
            </select>
          </label>
          <label className="text-xs">
            Category
            <select
              className={field}
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
            >
              <option value="">All categories</option>
              {categoryOptions}
            </select>
          </label>
        </div>
        {ready && !shown.length && (
          <p className="mt-4 text-sm">No matching documents.</p>
        )}
        {!ready && !notice && (
          <p role="status" className="mt-4 text-sm">
            Loading files…
          </p>
        )}
        <ul className="mt-3 divide-y divide-[#eee8db]">
          {shown.map((d) => (
            <li
              key={d.id}
              className="flex flex-wrap items-center justify-between gap-2 py-3"
            >
              <div className="min-w-0">
                <p className="break-words font-semibold">{d.display_name}</p>
                <p className="text-xs text-slate-600">
                  {vaultCategories[d.category]} · {d.tax_year} ·{" "}
                  {d.requires_publication && d.status === "available"
                    ? d.published
                      ? "Published"
                      : "Awaiting publication"
                    : d.status}
                </p>
              </div>
              <div className="flex flex-wrap gap-3 text-sm">
                {d.status === "available" && (
                  <button
                    className="underline"
                    disabled={busy}
                    onClick={() =>
                      void perform(async () => {
                        await downloadDocument(entityId, d.id);
                        return "Download ready.";
                      })
                    }
                  >
                    Download
                  </button>
                )}
                {role !== "client" &&
                  d.status === "available" &&
                  d.requires_publication &&
                  !d.published && (
                    <button
                      className="underline"
                      disabled={busy}
                      onClick={() =>
                        void perform(async () => {
                          await workflowRpc("portal_report_publish", {
                            p_entity: entityId,
                            p_document: d.id,
                          });
                          return "Document published to clients.";
                        })
                      }
                    >
                      Publish to clients
                    </button>
                  )}
                {d.status === "quarantined" && (
                  <button
                    className="underline"
                    disabled={busy}
                    onClick={() =>
                      void perform(async () => {
                        const r = await vaultAction(entityId, "rescan", {
                          id: d.id,
                        });
                        return "Scan status: " + r.status;
                      })
                    }
                  >
                    Retry scan
                  </button>
                )}
                {role === "admin" && (
                  <button className="underline" onClick={() => setRetention(d)}>
                    Retention
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
        {retention && (
          <form
            key={retention.id}
            className="mt-5 space-y-3 rounded border border-[#ded7ca] p-4 text-sm"
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              void perform(async () => {
                await vaultAction(entityId, "retention", {
                  id: retention.id,
                  retainUntil: data.get("until"),
                  hold: data.has("hold"),
                });
                setRetention(null);
                return "Retention updated.";
              });
            }}
          >
            <h4 className="font-semibold">
              Retention for {retention.display_name}
            </h4>
            <label className="block">
              Retain through
              <input
                className={field}
                name="until"
                type="date"
                defaultValue={retention.retain_until || ""}
              />
            </label>
            <label className="flex gap-2">
              <input
                type="checkbox"
                name="hold"
                defaultChecked={retention.legal_hold}
              />
              Legal hold
            </label>
            <div className="flex flex-wrap gap-3">
              <button className={button} disabled={busy}>
                Save retention
              </button>
              <button type="button" onClick={() => setRetention(null)}>
                Close
              </button>
              {retention.retain_until &&
                !retention.legal_hold &&
                retention.retain_until <
                  new Date().toISOString().slice(0, 10) && (
                  <button
                    type="button"
                    disabled={busy}
                    className="text-red-800 underline"
                    onClick={() => {
                      if (
                        window.confirm(
                          "Permanently delete this file under its retention schedule?",
                        )
                      )
                        void perform(async () => {
                          await vaultAction(entityId, "dispose", {
                            id: retention.id,
                          });
                          setRetention(null);
                          return "File deleted.";
                        });
                    }}
                  >
                    Delete expired file
                  </button>
                )}
            </div>
          </form>
        )}
      </div>
    </section>
  );
}

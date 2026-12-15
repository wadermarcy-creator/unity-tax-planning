"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { getPortalClient } from "@/lib/portal/client";
import type { PortalProps } from "@/lib/portal/types";

type List = {
  members: { id: string; name: string; role: string }[];
  pending: { email: string; role: string; expires: string }[];
  audit: { id: number; action: string; created_at: string }[];
};
export default function Access({ entityId }: PortalProps) {
  const [list, setList] = useState<List | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const { data, error } = await getPortalClient().rpc("portal_access_list", {
      p_entity: entityId,
    });
    if (error) {
      setList(null);
      setMessage("Access list unavailable.");
    } else setList(data);
  }, [entityId]);
  useEffect(() => {
    const initial = setTimeout(() => void load(), 0);
    return () => clearTimeout(initial);
  }, [load]);
  async function invite(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    try {
      const { data } = await getPortalClient().auth.getSession();
      const res = await fetch("/api/portal/invite", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + data.session?.access_token,
        },
        body: JSON.stringify({
          entityId,
          displayName: fields.get("name"),
          email: fields.get("email"),
          role: fields.get("role"),
        }),
      });
      const result = await res.json();
      setMessage(
        res.ok
          ? "Invitation or assignment recorded."
          : result.error || "Invitation unavailable.",
      );
      if (res.ok) form.reset();
      await load();
    } catch {
      setMessage("Invitation unavailable.");
    } finally {
      setBusy(false);
    }
  }
  async function revoke(user: string | null, email: string | null) {
    if (!window.confirm("Remove this person's access to this entity?")) return;
    setBusy(true);
    try {
      const { error } = await getPortalClient().rpc("portal_revoke", {
        p_entity: entityId,
        p_user: user,
        p_email: email,
      });
      setMessage(error ? "Access change unavailable." : "Access revoked.");
      await load();
    } finally {
      setBusy(false);
    }
  }
  return (
    <section id="portal-access" className="portal-panel">
      <h2>Access management</h2>
      <form onSubmit={invite}>
        <label>
          Display name
          <input name="name" maxLength={120} required />
        </label>
        <label>
          Synthetic email address
          <input
            name="email"
            type="email"
            placeholder="client@unity.test"
            required
          />
        </label>
        <label>
          Access
          <select name="role">
            <option value="client">Client</option>
            <option value="professional">Assigned professional</option>
          </select>
        </label>
        <button disabled={busy}>Invite or assign</button>
      </form>
      <p role="status">{message}</p>
      <h3>Assigned people</h3>
      {list?.members.map((m) => (
        <div className="portal-row" key={m.id}>
          <span>
            {m.name} · {m.role}
          </span>
          {m.role !== "admin" && (
            <button disabled={busy} onClick={() => revoke(m.id, null)}>
              Remove access
            </button>
          )}
        </div>
      ))}
      <h3>Pending invitations</h3>
      {list?.pending.length === 0 && <p>No pending invitations.</p>}
      {list?.pending.map((i) => (
        <div className="portal-row" key={i.email}>
          <span>
            {i.email} · {i.role}
          </span>
          <button disabled={busy} onClick={() => revoke(null, i.email)}>
            Revoke
          </button>
        </div>
      ))}
      <h3>Recent audit events</h3>
      {list?.audit.map((a) => (
        <div className="portal-row" key={a.id}>
          <span>{a.action}</span>
          <time>{new Date(a.created_at).toLocaleString()}</time>
        </div>
      ))}
    </section>
  );
}

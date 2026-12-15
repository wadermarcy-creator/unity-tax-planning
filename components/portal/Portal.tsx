"use client";
import Image from "next/image";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { getPortalClient } from "@/lib/portal/client";
import type { PortalContext, PortalProps } from "@/lib/portal/types";
import Workspace from "./Workspace";
import Vault from "./Vault";
import Access from "./Access";
import Administration from "./Administration";
import Billing from "./Billing";

type Screen = "loading" | "login" | "password" | "factor" | "home" | "denied";
type Area = "Workspace" | "Documents" | "Billing" | "Operations" | "Access";
export default function Portal() {
  const [screen, setScreen] = useState<Screen>("loading");
  const [context, setContext] = useState<PortalContext | null>(null);
  const [entity, setEntity] = useState("");
  const [area, setArea] = useState<Area>("Workspace");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [factor, setFactor] = useState("");
  const [qr, setQr] = useState("");
  const [recovery, setRecovery] = useState(false);
  const callback = useRef<Promise<void> | null>(null);
  const passwordAfterFactor = useRef(false);
  const refresh = useCallback(async () => {
    const client = getPortalClient();
    const {
      data: { session },
    } = await client.auth.getSession();
    if (!session) {
      setContext(null);
      setScreen("login");
      return;
    }
    const { data: assurance, error } =
      await client.auth.mfa.getAuthenticatorAssuranceLevel();
    if (error) throw Error("Unable to verify session.");
    if (assurance.currentLevel !== "aal2") {
      const factors = await client.auth.mfa.listFactors();
      if (factors.error) throw Error("Unable to verify factors.");
      setFactor(factors.data.totp[0]?.id || "");
      setQr("");
      setScreen("factor");
      return;
    }
    if (passwordAfterFactor.current) {
      setScreen("password");
      return;
    }
    const accepted = await client.rpc("portal_accept_invites");
    if (accepted.error) {
      setContext(null);
      setScreen("denied");
      return;
    }
    const result = await client.rpc("portal_context");
    if (result.error || !result.data) {
      setContext(null);
      setScreen("denied");
      return;
    }
    const next = result.data as PortalContext;
    setContext(next);
    setEntity((id) =>
      next.entities.some((e) => e.id === id) ? id : next.entities[0]?.id || "",
    );
    setScreen("home");
  }, []);
  useEffect(() => {
    const client = getPortalClient();
    if (!callback.current)
      callback.current = (async () => {
        const hash = new URLSearchParams(window.location.hash.slice(1));
        const type = hash.get("type"),
          token_hash = hash.get("token_hash");
        if ((type === "invite" || type === "recovery") && token_hash) {
          history.replaceState(null, "", window.location.pathname);
          const r = await client.auth.verifyOtp({ type, token_hash });
          if (r.error) throw Error("This link is invalid or has expired.");
          const factors = await client.auth.mfa.listFactors();
          if (factors.error) throw factors.error;
          passwordAfterFactor.current = true;
          if (factors.data.totp.length) {
            await refresh();
          } else {
            setScreen("password");
          }
        } else await refresh();
      })();
    void callback.current.catch(() => {
      setScreen("login");
      setMessage("Sign in again or request a new link.");
    });
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        setContext(null);
        setScreen("login");
        setFactor("");
        setQr("");
      }
    });
    return () => subscription.unsubscribe();
  }, [refresh]);
  useEffect(() => {
    if (screen !== "home") return;
    const check = async () => {
      const r = await getPortalClient().rpc("portal_context");
      if (r.error || !r.data) {
        setContext(null);
        setScreen("denied");
        return;
      }
      const c = r.data as PortalContext;
      setContext(c);
      setEntity((id) =>
        c.entities.some((e) => e.id === id) ? id : c.entities[0]?.id || "",
      );
    };
    const tick = setInterval(() => void check(), 60000);
    window.addEventListener("focus", check);
    return () => {
      clearInterval(tick);
      window.removeEventListener("focus", check);
    };
  }, [screen]);
  useEffect(() => {
    function followHash() {
      if (location.hash === "#portal-vault") setArea("Documents");
      if (location.hash === "#portal-access" && context?.kind === "admin")
        setArea("Access");
    }
    followHash();
    window.addEventListener("hashchange", followHash);
    return () => window.removeEventListener("hashchange", followHash);
  }, [context?.kind]);
  async function perform(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      await action();
    } catch {
      setMessage("Request unavailable. Check your information and try again.");
    } finally {
      setBusy(false);
    }
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = new FormData(e.currentTarget);
    void perform(async () => {
      const c = getPortalClient(),
        email = String(values.get("email") || "").trim(),
        password = String(values.get("password") || "");
      if (screen === "login" && recovery) {
        const r = await c.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin + "/portal",
        });
        if (r.error) throw r.error;
        setMessage(
          "If the address is eligible, a recovery link will arrive shortly.",
        );
        return;
      }
      if (screen === "login") {
        const r = await c.auth.signInWithPassword({ email, password });
        if (r.error) throw r.error;
      }
      if (screen === "password") {
        const r = await c.auth.updateUser({ password });
        if (r.error) throw r.error;
        passwordAfterFactor.current = false;
      }
      if (screen === "factor") {
        const r = await c.auth.mfa.challengeAndVerify({
          factorId: factor,
          code: String(values.get("code")),
        });
        if (r.error) throw r.error;
      }
      await refresh();
    });
  }
  const signOut = () =>
    perform(async () => {
      const c = getPortalClient();
      const result = await c.auth.signOut({ scope: "global" });
      if (result.error) throw result.error;
      setContext(null);
      setScreen("login");
      setMessage("Signed out.");
    });
  if (screen === "loading")
    return (
      <p className="portal-login" role="status">
        Opening your portal…
      </p>
    );
  if (screen === "home" && context) {
    const selected = context.entities.find((e) => e.id === entity);
    const props: PortalProps | null = selected
      ? {
          entityId: selected.id,
          role: selected.role,
          userId: context.userId,
          displayName: context.displayName,
        }
      : null;
    const areas: Area[] = [
      "Workspace",
      "Documents",
      ...(props?.role === "professional" ? [] : ["Billing" as Area]),
      ...(props?.role !== "client" ? ["Operations" as Area] : []),
      ...(context.kind === "admin" ? ["Access" as Area] : []),
    ];
    return (
      <div className="portal-home">
        <header className="portal-head">
          <div>
            <p className="portal-eyebrow">
              {context.kind === "professional"
                ? "Professional workspace"
                : context.kind === "admin"
                  ? "Firm administration"
                  : "Your planning workspace"}
            </p>
            <h1>Welcome, {context.displayName}</h1>
          </div>
          <button onClick={signOut} disabled={busy}>
            Sign out
          </button>
        </header>
        {context.entities.length > 0 && (
          <label className="entity-chooser">
            Business or household
            <select
              value={entity}
              onChange={(e) => {
                setEntity(e.target.value);
                setArea("Workspace");
              }}
            >
              {context.entities.map((e) => (
                <option value={e.id} key={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {props && (
          <>
            <nav className="portal-nav" aria-label="Portal sections">
              {areas.map((a) => (
                <button
                  aria-current={a === area ? "page" : undefined}
                  onClick={() => {
                    history.replaceState(null, "", location.pathname);
                    setArea(a);
                  }}
                  key={a}
                >
                  {a}
                </button>
              ))}
            </nav>
            <div key={entity + "-" + area}>
              {area === "Workspace" ? (
                <Workspace {...props} />
              ) : area === "Documents" ? (
                <Vault {...props} />
              ) : area === "Access" && props.role === "admin" ? (
                <Access {...props} />
              ) : area === "Billing" && props.role !== "professional" ? (
                <Billing {...props} />
              ) : area === "Operations" && props.role !== "client" ? (
                <Administration {...props} />
              ) : null}
            </div>
          </>
        )}
        {!props && (
          <p>
            No business or household is assigned. Contact your Unity advisor.
          </p>
        )}
        {context.kind === "admin" && (!props || area === "Access") && (
          <form
            className="portal-panel"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const name = new FormData(form).get("name");
              void perform(async () => {
                const r = await getPortalClient().rpc("portal_create_entity", {
                  p_name: name,
                });
                if (r.error) throw r.error;
                await refresh();
                setEntity(r.data);
                setArea("Access");
                form.reset();
              });
            }}
          >
            <h2>Add a business or household</h2>
            <label>
              Display name
              <input name="name" required maxLength={120} />
            </label>
            <button disabled={busy}>Create entity</button>
          </form>
        )}
        {message && <p role="status">{message}</p>}
      </div>
    );
  }
  return (
    <section className="portal-login">
      <p className="portal-eyebrow">Private client services</p>
      <h1>
        {screen === "denied"
          ? "Access unavailable"
          : screen === "factor"
            ? "Verify your identity"
            : screen === "password"
              ? "Set your password"
              : recovery
                ? "Recover access"
                : "Client sign in"}
      </h1>
      {screen === "denied" ? (
        <p>
          Your account needs an active invitation and assignment. Contact your
          Unity advisor.
        </p>
      ) : (
        <form onSubmit={submit}>
          {screen === "login" && (
            <label>
              Email address
              <input name="email" type="email" autoComplete="email" required />
            </label>
          )}
          {(screen === "password" || (screen === "login" && !recovery)) && (
            <label>
              Password
              <input
                name="password"
                type="password"
                autoComplete={
                  screen === "password" ? "new-password" : "current-password"
                }
                minLength={screen === "password" ? 12 : 1}
                required
              />
            </label>
          )}
          {screen === "factor" && !factor && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                perform(async () => {
                  const result = await getPortalClient().auth.mfa.enroll({
                    factorType: "totp",
                    friendlyName: "Unity " + new Date().toISOString(),
                  });
                  if (result.error) throw result.error;
                  setFactor(result.data.id);
                  setQr(result.data.totp.qr_code);
                })
              }
            >
              Set up authenticator app
            </button>
          )}
          {qr && (
            <>
              <p>Scan this code in your authenticator app.</p>
              {/* Supabase supplies an inline TOTP QR image. */}
              <Image
                unoptimized
                width={180}
                height={180}
                src={qr}
                alt="Authenticator enrollment QR code"
              />
            </>
          )}
          {screen === "factor" && factor && (
            <label>
              Six-digit authenticator code
              <input
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                required
              />
            </label>
          )}
          {(screen !== "factor" || factor) && (
            <button disabled={busy}>
              {screen === "factor"
                ? "Verify code"
                : screen === "password"
                  ? "Save password"
                  : recovery
                    ? "Send recovery link"
                    : "Sign in"}
            </button>
          )}
        </form>
      )}
      {screen === "login" ? (
        <button
          className="quiet"
          onClick={() => {
            setRecovery(!recovery);
            setMessage("");
          }}
        >
          {recovery ? "Return to sign in" : "Forgot password?"}
        </button>
      ) : (
        <button className="quiet" disabled={busy} onClick={signOut}>
          Sign out
        </button>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}

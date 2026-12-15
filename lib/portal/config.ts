// Phase 2 may only be exercised in a separately configured, synthetic environment.
export function portalPublicConfig() {
  const raw = process.env.NEXT_PUBLIC_PORTAL_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_PORTAL_SUPABASE_KEY;
  if (!raw || !key || process.env.NEXT_PUBLIC_PORTAL_MODE !== "synthetic")
    return null;
  try {
    const url = new URL(raw);
    const local = ["localhost", "127.0.0.1"].includes(url.hostname);
    if (
      url.pathname !== "/" ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    )
      return null;
    if (
      local
        ? !["http:", "https:"].includes(url.protocol)
        : url.protocol !== "https:"
    )
      return null;
    if (url.hostname === "anvontizonelkpbruosi.supabase.co") return null;
    const legacy = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (legacy && new URL(legacy).origin === url.origin) return null;
    return { url: url.origin, key };
  } catch {
    return null;
  }
}

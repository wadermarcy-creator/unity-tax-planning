import "server-only";
import { createClient } from "@supabase/supabase-js";
import { portalPublicConfig } from "./config";

export type PortalRole = "admin" | "professional" | "client";
class PortalFailure extends Error {
  constructor(readonly status: number) {
    super("Portal request unavailable.");
  }
}
function serverConfig() {
  const config = portalPublicConfig();
  if (
    !config ||
    config.url !== process.env.PORTAL_SYNTHETIC_ORIGIN ||
    process.env.VERCEL_ENV === "production"
  )
    throw new PortalFailure(503);
  return config;
}
export function portalServiceClient() {
  const { url } = serverConfig();
  const key = process.env.PORTAL_SUPABASE_SERVICE_KEY;
  if (!key) throw new PortalFailure(503);
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
export async function authorizePortal(request: Request, entityId: string) {
  const { url, key } = serverConfig();
  const token = request.headers
    .get("authorization")
    ?.match(/^Bearer (\S{1,8192})$/i)?.[1];
  if (!token) throw new PortalFailure(401);
  if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(entityId))
    throw new PortalFailure(400);
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: "Bearer " + token } },
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) throw new PortalFailure(401);
  const access = await client.rpc("portal_entity_access", {
    p_entity: entityId,
  });
  if (
    access.error ||
    !["admin", "client", "professional"].includes(access.data)
  )
    throw new PortalFailure(403);
  return { client, userId: data.user.id, role: access.data as PortalRole };
}
export function portalError(error: unknown) {
  const status = error instanceof PortalFailure ? error.status : 400;
  return Response.json(
    { error: status === 401 ? "Sign in again." : "Request unavailable." },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );
}

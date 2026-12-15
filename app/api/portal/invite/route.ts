import {
  authorizePortal,
  portalError,
  portalServiceClient,
} from "@/lib/portal/server";

import { readLimited } from "@/lib/portal/vault-validation";

export async function POST(request: Request) {
  try {
    if (!request.headers.has("authorization"))
      return Response.json({ error: "Sign in again." }, { status: 401 });
    const bytes = await readLimited(request, 4096);
    if (!bytes) return portalError(null);
    const { entityId, email, displayName, role } = JSON.parse(bytes.toString());
    const { client, role: caller } = await authorizePortal(request, entityId);
    if (caller !== "admin")
      return Response.json({ error: "Access unavailable." }, { status: 403 });
    const address = typeof email === "string" ? email.trim().toLowerCase() : "";
    if (
      !/^[a-z0-9._+-]+@[a-z0-9.-]+\.test$/.test(address) ||
      !["client", "professional"].includes(role) ||
      typeof displayName !== "string" ||
      !displayName.trim() ||
      displayName.length > 120
    )
      return portalError(null);
    const site = process.env.PORTAL_SITE_ORIGIN;
    if (!site || new URL(site).origin !== new URL(request.url).origin)
      return portalError(null);
    const result = await client.rpc("portal_prepare_invite", {
      p_entity: entityId,
      p_email: address,
      p_name: displayName.trim(),
      p_role: role,
    });
    if (result.error) return portalError(null);
    const delivery = await portalServiceClient().auth.admin.inviteUserByEmail(
      address,
      { redirectTo: site + "/portal" },
    );
    if (
      delivery.error &&
      !["email_exists", "user_already_exists"].includes(
        delivery.error.code ?? "",
      )
    ) {
      return Response.json(
        {
          error:
            "Assignment saved. Invitation delivery needs review. Retry or revoke it in Access.",
        },
        { status: 502 },
      );
    }
    return Response.json({ ok: true });
  } catch (error) {
    return portalError(error);
  }
}

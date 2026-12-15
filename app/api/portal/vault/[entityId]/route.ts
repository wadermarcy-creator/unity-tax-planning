import {
  authorizePortal,
  portalError,
  portalServiceClient,
} from "@/lib/portal/server";
import { MAX_VAULT_BYTES, vaultCategories } from "@/lib/portal/vault-types";
import {
  approvedDigest,
  permittedFixture,
  readLimited,
  validateFile,
} from "@/lib/portal/vault-validation";
import { scanFixture, scannerEndpoint } from "@/lib/portal/vault-scanner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const bucket = "unity-portal-vault";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const privacy = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};
const fail = (error: string, status: number) =>
  Response.json({ error }, { status, headers: privacy });
const ok = (result: object) => Response.json(result, { headers: privacy });
type Context = { params: Promise<{ entityId: string }> };
type AuthorizedClient = Awaited<ReturnType<typeof authorizePortal>>["client"];
type Payload = { id?: string; name?: string; mime?: string; ticket?: string };

async function command(
  client: AuthorizedClient,
  entity: string,
  action: string,
  id: string | null,
  data: object = {},
) {
  const result = await client.rpc("portal_vault_action", {
    p_entity: entity,
    p_action: action,
    p_id: id,
    p_data: data,
  });
  if (result.error || !result.data) return null;
  return result.data as Payload;
}

async function markScan(entity: string, id: string, bytes: Buffer) {
  const verdict = await scanFixture(bytes, scannerEndpoint(process.env));
  if (verdict === "unavailable") return ok({ id, status: "quarantined" });
  const status = verdict === "clean" ? "available" : "rejected";
  const service = await portalServiceClient();
  const change = await service
    .from("portal_documents")
    .update({ status, scanned_at: new Date().toISOString() })
    .eq("entity_id", entity)
    .eq("id", id)
    .eq("status", "quarantined")
    .select("id")
    .maybeSingle();
  return change.error || !change.data
    ? fail("Document state changed. Refresh the vault.", 409)
    : ok({ id, status });
}

async function upload(
  request: Request,
  entity: string,
  client: AuthorizedClient,
) {
  if (
    process.env.PORTAL_VAULT_SYNTHETIC_UPLOADS !== "true" ||
    !process.env.PORTAL_VAULT_FIXTURE_SHA256
  ) {
    return fail("Synthetic uploads have not been enabled.", 403);
  }
  let name: string;
  try {
    name = decodeURIComponent(request.headers.get("x-vault-name") ?? "");
  } catch {
    return fail("Invalid filename.", 400);
  }
  const category = request.headers.get("x-vault-category") ?? "";
  const year = Number(request.headers.get("x-vault-year"));
  const requestId = request.headers.get("x-vault-request");
  const mime = request.headers.get("content-type") ?? "";
  if (
    !Object.hasOwn(vaultCategories, category) ||
    !Number.isInteger(year) ||
    year < 1900 ||
    year > 2200 ||
    (requestId && !uuid.test(requestId))
  )
    return fail("Invalid upload details.", 400);
  const bytes = await readLimited(request, MAX_VAULT_BYTES);
  if (!bytes || !validateFile(bytes, name, mime))
    return fail("Use a valid PDF, PNG or JPEG up to 3 MB.", 400);
  if (!permittedFixture(bytes, process.env.PORTAL_VAULT_FIXTURE_SHA256)) {
    return fail("Only designated synthetic fixtures are accepted.", 403);
  }
  // Validate the isolated service credential before reserving a row.
  const service = await portalServiceClient();
  const entry = await command(client, entity, "reserve", null, {
    name,
    category,
    year,
    requestId,
    mime,
    size: bytes.length,
  });
  if (!entry?.id || !uuid.test(entry.id))
    return fail("Unable to reserve document.", 403);
  const key = entity + "/" + entry.id;
  const put = await service.storage
    .from(bucket)
    .upload(key, bytes, {
      upsert: false,
      contentType: mime,
      cacheControl: "0",
    });
  if (put.error) {
    await service
      .from("portal_documents")
      .update({ status: "rejected" })
      .eq("entity_id", entity)
      .eq("id", entry.id)
      .eq("status", "quarantined");
    return fail("Storage is unavailable. Please retry the upload.", 503);
  }
  return markScan(entity, entry.id, bytes);
}

export async function POST(request: Request, context: Context) {
  try {
    const { entityId } = await context.params;
    if (!uuid.test(entityId)) return fail("Invalid entity.", 400);
    const { client } = await authorizePortal(request, entityId);
    const action = request.headers.get("x-vault-action");
    if (action === "upload") return await upload(request, entityId, client);
    const body = await readLimited(request, 2048);
    if (!body) return fail("Invalid request.", 400);
    let data: Record<string, unknown>;
    try {
      data = JSON.parse(body.toString());
      if (typeof data !== "object" || data === null || Array.isArray(data))
        throw Error();
    } catch {
      return fail("Invalid request.", 400);
    }
    if (action === "preflight") {
      if (
        process.env.PORTAL_VAULT_SYNTHETIC_UPLOADS !== "true" ||
        typeof data.sha256 !== "string" ||
        !approvedDigest(data.sha256, process.env.PORTAL_VAULT_FIXTURE_SHA256)
      ) {
        return fail(
          "Choose a designated synthetic fixture. This file was not uploaded.",
          403,
        );
      }
      return ok({ approved: true });
    }
    const id = data.id;
    if (action === "request") {
      const result = await command(client, entityId, action, null, data);
      return result ? ok(result) : fail("Request could not be saved.", 403);
    }
    if (typeof id !== "string" || !uuid.test(id))
      return fail("Invalid document.", 400);
    if (action === "ticket" || action === "retention") {
      const result = await command(client, entityId, action, id, data);
      if (!result) return fail("Action unavailable.", 403);
      if (action === "ticket" && result.ticket)
        return ok({
          href: "/api/portal/vault/" + entityId + "#" + result.ticket,
          expiresIn: 60,
        });
      return ok(result);
    }
    if (action !== "rescan" && action !== "dispose")
      return fail("Unknown action.", 400);
    const service = await portalServiceClient();
    const candidate = await command(client, entityId, action, id);
    if (!candidate?.id) return fail("Action unavailable.", 403);
    const key = entityId + "/" + id;
    if (action === "dispose") {
      const removed = await service.storage.from(bucket).remove([key]);
      if (removed.error)
        return fail("Deletion is pending. Retry to complete it.", 503);
      const { error } = await service
        .from("portal_documents")
        .update({ status: "deleted", display_name: "Deleted document" })
        .eq("entity_id", entityId)
        .eq("id", id)
        .eq("status", "deleting");
      return error
        ? fail("Deletion is pending. Retry to complete it.", 503)
        : ok({ id, status: "deleted" });
    }
    const get = await service.storage.from(bucket).download(key);
    if (get.error || !get.data || get.data.size > MAX_VAULT_BYTES)
      return fail("Quarantined file is unavailable.", 503);
    const bytes = Buffer.from(await get.data.arrayBuffer());
    if (!permittedFixture(bytes, process.env.PORTAL_VAULT_FIXTURE_SHA256))
      return fail("Unapproved fixture.", 403);
    return await markScan(entityId, id, bytes);
  } catch (error) {
    return portalError(error);
  }
}

export async function GET(request: Request, context: Context) {
  try {
    const { entityId } = await context.params;
    const ticket = request.headers.get("x-vault-download-ticket");
    if (!uuid.test(entityId) || !ticket || !uuid.test(ticket))
      return fail("Invalid download.", 400);
    const { client } = await authorizePortal(request, entityId);
    const service = await portalServiceClient();
    const grant = await command(client, entityId, "redeem", ticket);
    if (!grant?.id || !uuid.test(grant.id) || !grant.name)
      return fail("Download expired or unavailable.", 403);
    const file = await service.storage
      .from(bucket)
      .download(entityId + "/" + grant.id);
    if (file.error || !file.data) return fail("File unavailable.", 503);
    return new Response(file.data, {
      headers: {
        ...privacy,
        "Content-Type": "application/octet-stream",
        "Content-Disposition":
          "attachment; filename*=UTF-8''" + encodeURIComponent(grant.name),
      },
    });
  } catch (error) {
    return portalError(error);
  }
}

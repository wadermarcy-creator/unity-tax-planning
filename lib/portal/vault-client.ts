import { getPortalClient } from "./client";
import type { VaultCategory, VaultDocument, VaultRequest } from "./vault-types";

async function authorization() {
  const { data } = await getPortalClient().auth.getSession();
  if (!data.session) throw Error("Sign in again to access the vault.");
  return "Bearer " + data.session.access_token;
}
const endpoint = (entityId: string) =>
  "/api/portal/vault/" + encodeURIComponent(entityId);

export function listVaultItems(
  entityId: string,
  kind: "requests",
): Promise<VaultRequest[]>;
export function listVaultItems(
  entityId: string,
  kind: "documents" | "available",
): Promise<VaultDocument[]>;
export async function listVaultItems(
  entityId: string,
  kind: "requests" | "documents" | "available",
) {
  const result: (VaultRequest | VaultDocument)[] = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await getPortalClient().rpc("portal_vault_list", {
      p_entity: entityId,
      p_kind: kind,
      p_offset: offset,
    });
    if (error || !Array.isArray(data))
      throw Error("The document vault is unavailable.");
    result.push(...data);
    if (data.length < 100) return result;
  }
}

export async function vaultAction(
  entityId: string,
  action: string,
  payload: object,
) {
  const response = await fetch(endpoint(entityId), {
    method: "POST",
    cache: "no-store",
    headers: {
      Authorization: await authorization(),
      "Content-Type": "application/json",
      "X-Vault-Action": action,
    },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "Action unavailable.");
  return data;
}

export async function downloadDocument(entityId: string, documentId: string) {
  const { href } = await vaultAction(entityId, "ticket", { id: documentId });
  const linkUrl = new URL(href, window.location.origin);
  if (
    linkUrl.origin !== window.location.origin ||
    linkUrl.pathname !== endpoint(entityId) ||
    !linkUrl.hash
  )
    throw Error("Invalid download link.");
  // The ticket is never in the HTTP URL (including access logs or referrers).
  const response = await fetch(linkUrl.pathname, {
    headers: {
      Authorization: await authorization(),
      "X-Vault-Download-Ticket": linkUrl.hash.slice(1),
    },
    cache: "no-store",
    referrerPolicy: "no-referrer",
  });
  if (!response.ok) throw Error("Download expired or unavailable.");
  const disposition = response.headers.get("content-disposition");
  const filename = disposition?.match(/filename\*=UTF-8''(.+)$/i)?.[1];
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = filename ? decodeURIComponent(filename) : "document";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function uploadDocument(
  entityId: string,
  file: File,
  category: VaultCategory,
  year: number,
  requestId: string,
  progress: (percent: number) => void,
): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    await file.arrayBuffer(),
  );
  const hash = Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  // Verify the fixture before the browser transmits its name or contents.
  await vaultAction(entityId, "preflight", { sha256: hash });
  const auth = await authorization();
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", endpoint(entityId));
    xhr.timeout = 60000;
    xhr.setRequestHeader("Authorization", auth);
    xhr.setRequestHeader("X-Vault-Action", "upload");
    xhr.setRequestHeader("X-Vault-Name", encodeURIComponent(file.name));
    xhr.setRequestHeader("X-Vault-Category", category);
    xhr.setRequestHeader("X-Vault-Year", String(year));
    xhr.setRequestHeader(
      "Content-Type",
      file.type || "application/octet-stream",
    );
    if (requestId) xhr.setRequestHeader("X-Vault-Request", requestId);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable)
        progress(Math.round((event.loaded * 100) / event.total));
    };
    xhr.onerror = xhr.ontimeout = () =>
      reject(Error("Upload interrupted. Refresh the vault before retrying."));
    xhr.onload = () => {
      try {
        const payload = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300)
          resolve(String(payload.status));
        else reject(Error(payload.error || "Upload unavailable."));
      } catch {
        reject(Error("Upload unavailable."));
      }
    };
    xhr.send(file);
  });
}

// Run explicitly against a disposable localhost Supabase project and portal, via docs/phase2/vault-operations.md.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";

function localhost(origin) {
  const url = new URL(origin);
  assert.ok(
    url.protocol === "http:" &&
      ["127.0.0.1", "localhost"].includes(url.hostname) &&
      url.origin === origin,
    "Run only against a disposable HTTP loopback environment.",
  );
  return origin;
}
const directory = resolve(process.env.PORTAL_TEST_WORKDIR || ".");
const config = await readFile(join(directory, "supabase/config.toml"), "utf8");
const project = config.match(/^project_id\s*=\s*"([a-z0-9-]+)"/m)?.[1];
assert.ok(
  ["unity-phase2-synthetic", "unity-phase2-vault-check"].includes(project),
  "Unexpected synthetic project",
);
const site = localhost(
  process.env.PORTAL_TEST_SITE_ORIGIN || "http://localhost:3102",
);
const local = JSON.parse(
  execFileSync(
    process.env.PORTAL_TEST_SUPABASE_BIN || "supabase",
    ["status", "--workdir", directory, "--output", "json"],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
  ),
);
const api = localhost(local.API_URL),
  mail = localhost(local.MAILPIT_URL);
const db = "supabase_db_" + project;
assert.match(
  execFileSync(
    "docker",
    ["context", "inspect", "--format", "{{.Endpoints.docker.Host}}"],
    { encoding: "utf8" },
  ),
  /^unix:\/\//,
);
assert.equal(
  execFileSync(
    "docker",
    [
      "inspect",
      "--format",
      '{{ index .Config.Labels "com.supabase.cli.project" }}',
      db,
    ],
    { encoding: "utf8" },
  ).trim(),
  project,
);
function sql(input) {
  return execFileSync(
    "docker",
    [
      "exec",
      "-i",
      db,
      "psql",
      "-U",
      "postgres",
      "-d",
      "postgres",
      "-v",
      "ON_ERROR_STOP=1",
      "-qAtX",
    ],
    { input, encoding: "utf8" },
  ).trim();
}
function requireSuccess(reply, action) {
  if (reply.error)
    throw Error(
      action +
        " failed (" +
        (reply.error.code || reply.error.status || "provider error") +
        ")",
    );
  return reply.data;
}
const fresh = (key) =>
  createClient(api, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
const service = fresh(local.SERVICE_ROLE_KEY),
  owner = fresh(local.ANON_KEY),
  client = fresh(local.ANON_KEY);
const rpc = async (who, name, args = {}) =>
  requireSuccess(await who.rpc(name, args), name);
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const jwt = async (who) =>
  (await who.auth.getSession()).data.session.access_token;
const uuid = (value) => {
  assert.match(value, /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/);
  return value;
};
const run = randomUUID(),
  email = "client-" + run + "@unity.test",
  ownerEmail = "owner-" + run + "@unity.test";
const password = "Synthetic!" + randomUUID(),
  newPassword = "Recovered!" + randomUUID();
const tmp = await mkdtemp(join(tmpdir(), "unity-local-recovery-"));
const pdf = await readFile(
  new URL("./fixtures/portal-document.pdf", import.meta.url),
);
function totp(secret, step) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bits = Array.from(secret.replace(/=+$/, ""), (ch) =>
    alphabet.indexOf(ch).toString(2).padStart(5, "0"),
  ).join("");
  const key = Buffer.from(
    bits.match(/.{8}/g).map((group) => parseInt(group, 2)),
  );
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const signature = createHmac("sha1", key).update(counter).digest();
  return String(
    (signature.readUInt32BE(signature[19] & 15) & 0x7fffffff) % 1_000_000,
  ).padStart(6, "0");
}
async function verifyFactor(who, factor) {
  let step = Math.floor(Date.now() / 30000);
  if (step === factor.lastStep) {
    await delay((step + 1) * 30000 - Date.now() + 100);
    step = Math.floor(Date.now() / 30000);
  }
  requireSuccess(
    await who.auth.mfa.challengeAndVerify({
      factorId: factor.id,
      code: totp(factor.secret, step),
    }),
    "Verify TOTP",
  );
  factor.lastStep = step;
}
async function enroll(who) {
  const enrolled = requireSuccess(
    await who.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "Synthetic authenticator",
    }),
    "Enroll TOTP",
  );
  const factor = { id: enrolled.id, secret: enrolled.totp.secret };
  await verifyFactor(who, factor);
  return factor;
}
async function mailToken(type) {
  for (let i = 0; i < 50; i++) {
    const list = await (await fetch(mail + "/api/v1/messages")).json();
    const message = list.messages.find(
      (m) =>
        m.To.some((to) => to.Address === email) &&
        m.Subject ===
          (type === "invite"
            ? "Your Unity portal invitation"
            : "Recover your Unity portal access"),
    );
    if (message) {
      const body = await (
        await fetch(mail + "/api/v1/message/" + message.ID)
      ).json();
      const link = new URL(
        body.HTML.replaceAll("&amp;", "&").match(/href="([^"]+)"/)[1],
      );
      assert.equal(link.origin, site);
      assert.equal(link.pathname, "/portal");
      const fragment = new URLSearchParams(link.hash.slice(1));
      assert.equal(fragment.get("type"), type);
      return fragment.get("token_hash");
    }
    await delay(200);
  }
  throw Error("Local " + type + " email missing");
}
async function post(who, path, body, action, headers = {}) {
  return fetch(site + path, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + (await jwt(who)),
      "Content-Type": "application/json",
      ...(action ? { "x-vault-action": action } : {}),
      ...headers,
    },
    body: Buffer.isBuffer(body) ? body : JSON.stringify(body),
  });
}
try {
  const settings = await (
    await fetch(api + "/auth/v1/settings", {
      headers: { apikey: local.ANON_KEY },
    })
  ).json();
  assert.equal(settings.external.email, true);
  assert.equal(settings.disable_signup, true);
  assert.ok(
    (
      await fresh(local.ANON_KEY).auth.signUp({
        email: "public-" + run + "@unity.test",
        password,
      })
    ).error,
  );
  const admin = requireSuccess(
    await service.auth.admin.createUser({
      email: ownerEmail,
      password,
      email_confirm: true,
    }),
    "Create synthetic owner",
  );
  sql(
    "insert into public.portal_profiles values('" +
      uuid(admin.user.id) +
      "','Synthetic owner','admin',true)",
  );
  requireSuccess(
    await owner.auth.signInWithPassword({ email: ownerEmail, password }),
    "Owner sign-in",
  );
  await enroll(owner);
  const entity = uuid(
    await rpc(owner, "portal_create_entity", {
      p_name: "Synthetic Orchard " + run,
    }),
  );
  const other = uuid(
    await rpc(owner, "portal_create_entity", {
      p_name: "Synthetic River " + run,
    }),
  );
  assert.equal(
    (
      await post(owner, "/api/portal/invite", {
        entityId: entity,
        email,
        displayName: "Synthetic client",
        role: "client",
      })
    ).status,
    200,
  );
  const inviteToken = await mailToken("invite");
  const invited = requireSuccess(
    await client.auth.verifyOtp({ type: "invite", token_hash: inviteToken }),
    "Redeem email invite",
  );
  const userId = uuid(invited.user.id);
  requireSuccess(
    await client.auth.updateUser({ password }),
    "Set initial password",
  );
  assert.ok((await client.rpc("portal_accept_invites")).error);
  const factor = await enroll(client);
  await rpc(client, "portal_accept_invites");
  const context = await rpc(client, "portal_context");
  assert.equal(context.kind, "client");
  assert.deepEqual(
    context.entities.map((e) => e.id),
    [entity],
  );
  const path = "/api/portal/vault/" + entity;
  const req = await post(
    owner,
    path,
    { title: "Synthetic receipt", category: "receipt", year: 2026 },
    "request",
  );
  assert.equal(req.status, 200);
  const request = (await req.json()).id;
  assert.equal(
    (await post(client, path, { sha256: digest(pdf) }, "preflight")).status,
    200,
  );
  const upload = await post(client, path, pdf, "upload", {
    "Content-Type": "application/pdf",
    "x-vault-name": "synthetic.pdf",
    "x-vault-category": "receipt",
    "x-vault-year": "2026",
    "x-vault-request": request,
  });
  assert.equal(upload.status, 200);
  const doc = await upload.json();
  uuid(doc.id);
  assert.equal(doc.status, "available");
  const list = await rpc(client, "portal_vault_list", {
    p_entity: entity,
    p_kind: "documents",
    p_offset: 0,
  });
  assert.ok(list.some((d) => d.id === doc.id));
  async function issue(who) {
    const r = await post(who, path, { id: doc.id }, "ticket");
    assert.equal(r.status, 200);
    return uuid((await r.json()).href.split("#")[1]);
  }
  const redeem = async (who, ticket) =>
    fetch(site + path, {
      headers: {
        Authorization: "Bearer " + (await jwt(who)),
        "x-vault-download-ticket": ticket,
      },
    });
  const first = await issue(client);
  const fetched = await redeem(client, first);
  assert.equal(fetched.status, 200);
  assert.match(fetched.headers.get("cache-control"), /no-store/);
  assert.deepEqual(Buffer.from(await fetched.arrayBuffer()), pdf);
  assert.equal((await redeem(client, first)).status, 403);
  const expired = await issue(client);
  sql(
    "update portal_private.vault_tickets set expires_at=now()-interval '1 second' where ticket='" +
      expired +
      "'",
  );
  assert.equal((await redeem(client, expired)).status, 403);
  assert.equal(
    (await post(client, "/api/portal/vault/" + other, { id: doc.id }, "ticket"))
      .status,
    403,
  );
  const key = entity + "/" + doc.id;
  assert.ok(
    (await client.storage.from("unity-portal-vault").download(key)).error,
  );

  // Restore the actual document row and actual private Storage bytes to independent destinations.
  const csv = sql(
    "copy (select * from public.portal_documents where id='" +
      doc.id +
      "') to stdout with csv header",
  );
  await writeFile(join(tmp, "record.csv"), csv + "\n");
  const archived = requireSuccess(
    await service.storage.from("unity-portal-vault").download(key),
    "Archive bytes",
  );
  await writeFile(
    join(tmp, "object.bin"),
    Buffer.from(await archived.arrayBuffer()),
  );
  const restored = sql(
    "create temp table restored_doc (like public.portal_documents including constraints);\ncopy restored_doc from stdin with csv header;\n" +
      (await readFile(join(tmp, "record.csv"), "utf8")) +
      "\\.\nselect id||'|'||entity_id||'|'||size_bytes||'|'||status from restored_doc;",
  );
  assert.equal(restored, [doc.id, entity, pdf.length, "available"].join("|"));
  const bucket = "synthetic-restore-" + run;
  requireSuccess(
    await service.storage.createBucket(bucket, { public: false }),
    "Create recovery bucket",
  );
  const restoredFiles = service.storage.from(bucket);
  requireSuccess(
    await restoredFiles.upload(key, await readFile(join(tmp, "object.bin")), {
      contentType: "application/pdf",
    }),
    "Restore file",
  );
  const restoredObject = requireSuccess(
    await restoredFiles.download(key),
    "Read restored file",
  );
  assert.equal(
    digest(Buffer.from(await restoredObject.arrayBuffer())),
    digest(pdf),
  );
  requireSuccess(await restoredFiles.remove([key]), "Remove recovery fixture");
  requireSuccess(
    await service.storage.deleteBucket(bucket),
    "Remove empty recovery bucket",
  );

  // The existing TOTP survives password recovery. An unverified recovery session has no access to tenant data.
  const reset = fresh(local.ANON_KEY);
  requireSuccess(
    await reset.auth.resetPasswordForEmail(email, {
      redirectTo: site + "/portal",
    }),
    "Request recovery email",
  );
  const token = await mailToken("recovery");
  requireSuccess(
    await reset.auth.verifyOtp({ type: "recovery", token_hash: token }),
    "Redeem recovery email",
  );
  assert.ok(
    (
      await fresh(local.ANON_KEY).auth.verifyOtp({
        type: "recovery",
        token_hash: token,
      })
    ).error,
  );
  assert.ok((await reset.rpc("portal_context")).error);
  assert.ok(
    (await reset.auth.mfa.listFactors()).data.totp.some(
      (f) => f.id === factor.id,
    ),
  );
  await verifyFactor(reset, factor);
  requireSuccess(
    await reset.auth.updateUser({ password: newPassword }),
    "Set recovered password",
  );
  const recovered = fresh(local.ANON_KEY);
  assert.ok(
    (await recovered.auth.signInWithPassword({ email, password })).error,
  );
  requireSuccess(
    await recovered.auth.signInWithPassword({ email, password: newPassword }),
    "Recovered password sign-in",
  );
  assert.ok((await recovered.rpc("portal_context")).error);
  await verifyFactor(recovered, factor);
  assert.equal((await rpc(recovered, "portal_context")).entities[0].id, entity);
  const before = await issue(recovered);
  await rpc(owner, "portal_revoke", {
    p_entity: entity,
    p_user: userId,
    p_email: null,
  });
  assert.equal((await redeem(recovered, before)).status, 403);
  assert.equal((await rpc(recovered, "portal_context")).entities.length, 0);
  const aged = requireSuccess(
    await service.auth.admin.generateLink({
      type: "recovery",
      email,
      options: { redirectTo: site + "/portal" },
    }),
    "Issue expiration fixture",
  );
  sql(
    "update auth.users set recovery_sent_at=now()-interval '48 hours' where id='" +
      userId +
      "';" +
      "update auth.one_time_tokens set created_at=now()-interval '48 hours',updated_at=now()-interval '48 hours',expires_at=now()-interval '47 hours' " +
      "where user_id='" +
      userId +
      "' and token_type='recovery_token';",
  );
  const stale = await fresh(local.ANON_KEY).auth.verifyOtp({
    type: "recovery",
    token_hash: aged.properties.hashed_token,
  });
  assert.equal(stale.error?.code, "otp_expired");
  console.log(
    "Passed local invitation, registration gate, MFA, password recovery, private document request, scanning, download, metadata and byte restoration, ticket expiry and revocation.",
  );
} finally {
  await rm(tmp, { recursive: true, force: true });
}

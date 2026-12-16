import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { parseClamdReply, scanFixture, scannerEndpoint } from "../../lib/portal/vault-scanner.ts";
import { validateFile, permittedFixture, readLimited } from "../../lib/portal/vault-validation.ts";

const fixture = await readFile(new URL("./fixtures/portal-document.pdf", import.meta.url));
const digest = createHash("sha256").update(fixture).digest("hex");

test("accepts the approved synthetic PDF and rejects size, type and path mismatches", () => {
  assert.equal(validateFile(fixture, "Annual report.pdf", "application/pdf"), true);
  for (const [bytes, name, mime] of [
    [fixture, "../report.pdf", "application/pdf"], [fixture, "report.jpg", "image/jpeg"],
    [Buffer.from("%PDF-1.4"), "truncated.pdf", "application/pdf"], [Buffer.alloc(0), "empty.pdf", "application/pdf"],
    [Buffer.alloc(3145729), "big.pdf", "application/pdf"], [fixture, "report.pdf", "text/html"],
  ]) assert.equal(validateFile(bytes, name, mime), false);
  assert.equal(permittedFixture(fixture, digest), true);
  assert.equal(permittedFixture(fixture, undefined), false);
  assert.equal(permittedFixture(Buffer.concat([fixture, Buffer.from(" ")]), digest), false);
});

test("rejects oversized bodies even when the sender omits a length", async () => {
  const request = new Request("https://synthetic.invalid", { method: "POST", body: Buffer.alloc(32) });
  assert.equal(await readLimited(request, 24), null);
  const small = new Request("https://synthetic.invalid", { method: "POST", body: "synthetic" });
  assert.equal((await readLimited(small, 24)).toString(), "synthetic");
});

test("only a complete clean scanner reply can release a document", async () => {
  assert.equal(parseClamdReply(Buffer.from("stream: OK\0")), "clean");
  assert.equal(parseClamdReply(Buffer.from("stream: Synthetic.Test.Signature FOUND\0")), "infected");
  for (const message of ["", "stream: OK", "stream: scan incomplete ERROR\0", "stream: OK\0extra",
                          "prefix stream: OK\0", "stream: Heuristics.Limits.Exceeded.MaxFileSize FOUND\0"]) {
    assert.notEqual(parseClamdReply(Buffer.from(message)), "clean");
  }
  assert.equal(await scanFixture(fixture, undefined), "unavailable");
  assert.equal(await scanFixture(fixture, {socketPath: "/path/which/does/not/exist"}), "unavailable");
});

test("remote scanning requires mutually authenticated TLS configuration", () => {
  assert.equal(scannerEndpoint({}), undefined);
  assert.equal(scannerEndpoint({PORTAL_CLAMD_TLS_HOST: "scanner.test"}), undefined);
  assert.deepEqual(scannerEndpoint({
    PORTAL_CLAMD_TLS_HOST: "scanner.test", PORTAL_CLAMD_TLS_CA: "sample",
    PORTAL_CLAMD_TLS_CERT: "sample", PORTAL_CLAMD_TLS_KEY: "sample",
  }), {host:"scanner.test", port:3311, ca:"sample", cert:"sample", key:"sample"});
});

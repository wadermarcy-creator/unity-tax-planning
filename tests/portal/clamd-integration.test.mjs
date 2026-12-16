import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { scanFixture } from "../../lib/portal/vault-scanner.ts";

test("ClamAV returns clean and detected verdicts for two harmless synthetic inputs", {
  skip: !process.env.PORTAL_TEST_CLAMD_BIN,
  timeout: 35_000,
}, async () => {
  const root = await mkdtemp(join(tmpdir(), "unity-clamd-"));
  const signatures = join(root, "signatures"), config = join(root, "clamd.conf"), socketPath = join(root, "clamd.sock");
  const sample = Buffer.from("Unity synthetic signature for the private scanner test. This content is harmless.\n");
  const pdf = await readFile(new URL("./fixtures/portal-document.pdf", import.meta.url));
  let daemon;
  try {
    await mkdir(signatures);
    const md5 = createHash("md5").update(sample).digest("hex");
    await writeFile(join(signatures, "synthetic.hdb"), md5 + ":" + sample.length + ":UnitySyntheticMatch\n");
    const settings = [
      "DatabaseDirectory " + signatures, "LocalSocket " + socketPath, "LocalSocketMode 0600",
      "Foreground yes", "TemporaryDirectory " + root, "PidFile " + join(root,"pid"),
      "ScanPDF yes", "AlertEncrypted yes", "AlertExceedsMax yes", "StreamMaxLength 4M",
    ];
    if (process.env.PORTAL_TEST_CLAMD_CERTS) settings.push("CVDCertsDirectory " + process.env.PORTAL_TEST_CLAMD_CERTS);
    await writeFile(config, settings.join("\n") + "\n");
    daemon = spawn(process.env.PORTAL_TEST_CLAMD_BIN, ["--config-file",config], {stdio:"ignore"});
    await once(daemon, "spawn");
    let ready = false;
    for (let attempt = 0; attempt < 50; attempt++) {
      if ((await stat(socketPath).catch(() => null))?.isSocket()) { ready = true; break; }
      if (daemon.exitCode !== null) break;
      await new Promise(resolve => setTimeout(resolve, 150));
    }
    assert.ok(ready, "Local scanner did not open its private test socket.");
    assert.equal(await scanFixture(pdf,{socketPath}), "clean");
    assert.equal(await scanFixture(sample,{socketPath}), "infected");
  } finally {
    if (daemon?.pid && daemon.exitCode === null && daemon.signalCode === null) {
      const stopped = once(daemon,"close");
      daemon.kill("SIGTERM");
      await stopped;
    }
    await rm(root,{recursive:true,force:true});
  }
});

import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { closeSync, existsSync, openSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { withoutElectronRuntimeFlags } from "./electron-spawn-env";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "custom-provider-proxy-e2e");
const RUN_TIMEOUT_MS = 60_000;
const electronPath = process.env.ELECTRON_OVERRIDE_DIST_PATH
  ? join(process.env.ELECTRON_OVERRIDE_DIST_PATH, "electron")
  : join(
      ROOT,
      "node_modules",
      "electron",
      "dist",
      readFileSync(join(ROOT, "node_modules", "electron", "path.txt"), "utf8").trim(),
    );

await mkdir(OUT, { recursive: true });
const root = await mkdtemp(join(tmpdir(), "openbot-custom-provider-proxy-"));
const bundle = join(root, "custom-provider-proxy-electron.mjs");
const resultFile = join(root, "result.json");
let passed = false;
let error: string | undefined;
let result: unknown;

try {
  const build = spawnSync(process.execPath, [
    "build",
    join(ROOT, "scripts", "custom-provider-proxy-electron.ts"),
    "--target=node",
    "--format=esm",
    "--external=electron",
    `--outfile=${bundle}`,
  ]);
  assert.equal(build.status, 0, `bun build failed: ${build.stderr.toString()}`);

  const electronArguments = [
    bundle,
    "--no-sandbox",
    `--user-data=${join(root, "user-data")}`,
    `--result=${resultFile}`,
  ];
  const virtualDisplay =
    process.platform === "linux" && !process.env.DISPLAY && spawnSync("sh", ["-c", "command -v xvfb-run"]).status === 0;
  const log = openSync(join(OUT, "electron.log"), "w");
  const child = virtualDisplay
    ? spawn("xvfb-run", ["-a", electronPath, ...electronArguments], {
        env: withoutElectronRuntimeFlags(process.env),
        stdio: ["ignore", log, log],
      })
    : spawn(electronPath, electronArguments, {
        env: withoutElectronRuntimeFlags(process.env),
        stdio: ["ignore", log, log],
      });
  closeSync(log);
  const exited = new Promise<void>((done, fail) => {
    child.once("error", fail);
    child.once("exit", () => done());
  });
  const timeout = new AbortController();
  const timedOut = sleep(RUN_TIMEOUT_MS, "timeout", { signal: timeout.signal }).catch(() => "aborted");
  try {
    if ((await Promise.race([exited, timedOut])) === "timeout") {
      child.kill("SIGKILL");
      throw new Error("Electron did not stop");
    }
  } finally {
    timeout.abort();
  }
  assert.ok(existsSync(resultFile), "Electron stopped with no result file");
  result = JSON.parse(readFileSync(resultFile, "utf8"));
  assert.ok(isDynamicRecord(result), "the result file is not valid");
  const report = result;

  assert.deepEqual(
    report.proxiedWithSessionFetch,
    { ok: true, value: [{ id: "proxied-model" }] },
    "Find models reads the model list through the session proxy",
  );
  assert.ok(
    Array.isArray(report.proxied) && report.proxied.includes(`http://models.proxy-e2e.test/v1/models`),
    "the model list request went through the proxy",
  );
  assert.deepEqual(
    report.redirectWithSessionFetch,
    { ok: false, error: report.redirectMessage },
    "a redirect shows the redirect message, not a connection failure",
  );
  assert.equal(
    isDynamicRecord(report.loopbackWithSessionFetch) && report.loopbackWithSessionFetch.ok,
    true,
    "a local model server still answers",
  );
  assert.ok(
    Array.isArray(report.direct) && report.direct.includes("/v1/models"),
    "a local model server is reached directly",
  );
  assert.ok(
    Array.isArray(report.proxied) && report.proxied.every((url) => !String(url).includes("127.0.0.1")),
    "the proxy gets no request for a local model server",
  );
  assert.deepEqual(
    report.reasoningThroughProxy,
    ["proxied-model"],
    "the reasoning check reads the model details through the proxy",
  );
  assert.equal(report.reasoningAfterRedirect, null, "a redirect in the reasoning check is a refusal, not a retry");
  passed = true;
} catch (caught) {
  error = caught instanceof Error ? caught.message : String(caught);
} finally {
  await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, error, result }, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(passed ? `PASS: report in ${join(OUT, "report.json")}\n` : `FAIL: ${error}\n`);
process.exit(passed ? 0 : 1);

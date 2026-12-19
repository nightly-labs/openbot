import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { type DynamicRecord, isDynamicRecord, isValueArray } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { CuaDriverDaemonClient } from "../src/main/cua-driver-daemon-client";
import { CuaDriverRuntime } from "../src/main/cua-driver-runtime";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build/computer-use-chrome");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const TITLE = "OpenBot profile fixture";
const MEMBER = "Signed in as Test Member";
const SESSION = "profile-check";

function runtime(directory: string) {
  return new CuaDriverRuntime({
    executable: join(ROOT, "build/cua-driver", process.platform, process.arch, "cua-driver"),
    endpoint: { kind: "unix-socket", directory: join(directory, "socket") },
    stateDirectory: join(directory, "driver"),
    platform: process.platform,
    hostBundleId: "run.openbot.computer-use-chrome-e2e",
    supported: true,
  });
}

async function call(client: CuaDriverDaemonClient, tool: string, args: DynamicRecord) {
  const answer = await Effect.runPromise(client.call(tool, { ...args, session: SESSION }));
  assert(answer.ok && isDynamicRecord(answer.result));
  return answer.result.structuredContent;
}

async function fixtureWindow(client: CuaDriverDaemonClient, pid: number) {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    const result = await call(client, "list_windows", { pid });
    const rows = isDynamicRecord(result) ? result.windows : result;
    assert(isValueArray(rows));
    const window = rows
      .filter(isDynamicRecord)
      .find((row) => row.pid === pid && typeof row.title === "string" && row.title.includes(TITLE));
    if (typeof window?.window_id === "number") return { pid, window_id: window.window_id };
    await delay(100);
  }
  throw new Error("Chrome did not show the test page.");
}

async function checkDenied(client: CuaDriverDaemonClient, args: DynamicRecord) {
  const result = await call(client, "browser_prepare", args);
  assert(isDynamicRecord(result) && isDynamicRecord(result.refusal));
  assert.equal(result.refusal.code, "browser_consent_required");
  assert(isDynamicRecord(result.refusal.detail));
  assert.equal(result.refusal.detail.reason, "launch_grant_required");
}

async function checkProfile(directory: string, pid: number) {
  let driver = runtime(directory);
  const client = new CuaDriverDaemonClient(() => driver.computerUseAddress(SESSION), SESSION, {
    timeoutMs: 150000,
    maxResponseBytes: 4194304,
  });
  try {
    const initial = await Effect.runPromise(driver.state());
    assert.equal(initial.status, "ready");
    assert.equal(initial.browserProfileAccess, true);
    const window = await fixtureWindow(client, pid);
    const args = { ...window, strategy: { kind: "existing_profile" } };
    const attached = await call(client, "browser_prepare", args);
    assert(isDynamicRecord(attached) && attached.action === "attached_existing_profile");
    assert.equal(attached.prepared_pid, pid);
    assert(isDynamicRecord(attached.side_effects) && attached.side_effects.copied_profile_data === false);
    const bound = await call(client, "get_browser_state", window);
    assert(isDynamicRecord(bound) && isValueArray(bound.tabs));
    const tab = bound.tabs.filter(isDynamicRecord).find((row) => row.title === TITLE);
    assert(tab && typeof tab.tab_id === "string" && typeof bound.target_id === "string");
    const target = { target_id: bound.target_id, tab_id: tab.tab_id, snapshot_format: "semantic_v2" };
    const page = await call(client, "get_browser_state", target);
    assert(JSON.stringify(page).includes(MEMBER));
    assert.equal((await Effect.runPromise(driver.setBrowserProfileAccess(false))).browserProfileAccess, false);
    const stale = await call(client, "get_browser_state", target);
    assert(isDynamicRecord(stale) && stale.status === "refused");
    await checkDenied(client, args);
    await Effect.runPromise(driver.stop());
    driver = runtime(directory);
    assert.equal((await Effect.runPromise(driver.state())).browserProfileAccess, false);
    await checkDenied(client, args);
    driver.agentTurnStarted(SESSION, "stopped-turn");
    await Effect.runPromise(driver.stopAgentComputerUse(SESSION));
    const enabled = await Effect.runPromise(driver.setBrowserProfileAccess(true));
    assert.equal(enabled.browserProfileAccess, true);
    const stopped = await Effect.runPromise(client.call("list_windows", { pid }));
    assert.deepEqual(stopped, { ok: false, error: sourceText("error.computerUse.stoppedByUser") });
    driver.agentTurnEnded(SESSION, "stopped-turn");
    assert.deepEqual(await fixtureWindow(client, pid), window);
    await Effect.runPromise(client.close());
    await Effect.runPromise(driver.stop());
    driver = runtime(directory);
    assert.equal((await Effect.runPromise(driver.state())).browserProfileAccess, true);
    return {
      enabledByDefault: initial.browserProfileAccess,
      signedIn: true,
      copiedProfile: false,
      debuggingEnabledByDriver: attached.side_effects.enabled_remote_debugging,
      stopSurvivedRestart: true,
      saved: true,
      revoked: true,
    };
  } finally {
    await Effect.runPromise(client.close());
    await Effect.runPromise(driver.stop());
  }
}

if (process.platform !== "darwin") throw new Error("This check uses Chrome on macOS.");
const directory = await mkdtemp(join(tmpdir(), "ob-cu-"));
const server = createServer((request, response) => {
  if (request.url === "/login") {
    response.writeHead(302, { Location: "/", "Set-Cookie": "fixture=1; HttpOnly; SameSite=Strict; Path=/" });
    response.end();
    return;
  }
  response.writeHead(200, { "Content-Type": "text/html" });
  response.end(`<title>${TITLE}</title><h1>${request.headers.cookie === "fixture=1" ? MEMBER : "Guest"}</h1>`);
});
try {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address !== "string");
  const chrome = spawn(
    CHROME,
    [
      `--user-data-dir=${join(directory, "chrome")}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-background-networking",
      ...(process.argv.includes("--allow-mutations") ? [] : ["--remote-debugging-port=0"]),
      `http://127.0.0.1:${address.port}/login`,
    ],
    { stdio: "ignore" },
  );
  await once(chrome, "spawn");
  try {
    assert(chrome.pid);
    const report = await checkProfile(directory, chrome.pid);
    await mkdir(OUT, { recursive: true });
    await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
    process.stdout.write(`PASS ${join(OUT, "report.json")}\n`);
  } finally {
    if (chrome.exitCode === null && chrome.signalCode === null) {
      const exited = once(chrome, "exit");
      chrome.kill();
      await exited;
    }
  }
} finally {
  server.close();
  await rm(directory, { recursive: true, force: true });
}

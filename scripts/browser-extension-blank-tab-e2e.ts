import assert from "node:assert/strict";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import type { ClientBrowserCommand } from "@openbot/contracts/team-protocol/client-browser-v1";
import { chromium, type Worker } from "playwright-core";

const NAME = "browser-extension-blank-tab-e2e";
const OUT = resolve(import.meta.dirname, `../.openbot-build/${NAME}`);
const EXTENSION = resolve(OUT, "extension");
const EXECUTOR = resolve(import.meta.dirname, "../apps/browser-extension/src/client-browser-executor.ts");
const SLOW_MS = 20_000;
const LATE_EMPTY_MS = 18_000;
const AFTER_LOAD_WAIT_MS = 3_000;
rmSync(OUT, { recursive: true, force: true });
mkdirSync(EXTENSION, { recursive: true });

const entry = resolve(OUT, "entry.ts");
writeFileSync(
  entry,
  `import { installExecutor, runCommand } from ${JSON.stringify(EXECUTOR)};
installExecutor();
Object.assign(globalThis, {
  run: (command, agentId) =>
    runCommand(command, {
      agentId,
      groupId: null,
      allow: async () => undefined,
      addToGroup: async () => undefined,
      watchDownloads: async (_url, _allowed, action) => ({ value: await action(), downloads: [] }),
      labels: { working: "Blank tab test", takeOver: "Take over", userControl: "You control this page", done: "Done" },
    }).then(
      (answer) => ({ ok: true, text: answer.text, tabId: answer.tab?.id ?? null, url: answer.tab?.url ?? null }),
      (error) => ({ ok: false, text: String(error?.message ?? error) }),
    ),
});
`,
);
const built = await Bun.build({ entrypoints: [entry], outdir: EXTENSION, naming: "background.js", target: "browser" });
assert.ok(built.success, built.logs.map(String).join("\n"));
writeFileSync(
  resolve(EXTENSION, "manifest.json"),
  JSON.stringify({
    manifest_version: 3,
    name: "OpenBot blank tab test",
    version: "1.0.0",
    permissions: ["debugger", "tabs", "tabGroups", "storage"],
    background: { service_worker: "background.js", type: "module" },
  }),
);

const server = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  idleTimeout: 0,
  fetch: async (request) => {
    const path = new URL(request.url).pathname;
    if (path === "/empty") return new Response(null, { status: 204 });
    if (path === "/slow") {
      await Bun.sleep(SLOW_MS);
      return new Response("<!doctype html><title>Slow page</title><h1>Slow page</h1>", {
        headers: { "content-type": "text/html" },
      });
    }
    if (path === "/late-empty") {
      await Bun.sleep(LATE_EMPTY_MS);
      return new Response(null, { status: 204 });
    }
    return new Response("<!doctype html><title>Normal page</title><h1>Normal page</h1>", {
      headers: { "content-type": "text/html" },
    });
  },
});
const base = `http://127.0.0.1:${server.port}`;
const profile = resolve(tmpdir(), `${NAME}-${crypto.randomUUID().slice(0, 6)}`);
const context = await chromium.launchPersistentContext(profile, {
  channel: "chromium",
  headless: true,
  args: [`--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`],
});

interface Answer {
  ok: boolean;
  text: string;
  tabId: string | null;
  url: string | null;
}
interface Report {
  base: string;
  passed: boolean;
  empty?: Answer;
  slow?: Answer;
  loadingSnapshot?: Answer;
  timedWait?: Answer;
  closeWhileLoading?: Answer;
  lateSnapshot?: Answer;
  otherAgentClose?: Answer;
  openerClose?: Answer;
  movedClose?: Answer;
}
const report: Report = { base, passed: false };
try {
  const worker: Worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
  const run = async (command: ClientBrowserCommand, agentId = "agent-1"): Promise<Answer> => {
    const answer = await worker.evaluate<unknown>(
      `globalThis.run(${JSON.stringify(command)}, ${JSON.stringify(agentId)})`,
    );
    assert.ok(isDynamicRecord(answer) && typeof answer.ok === "boolean" && isString(answer.text));
    return {
      ok: answer.ok,
      text: answer.text,
      tabId: isString(answer.tabId) ? answer.tabId : null,
      url: isString(answer.url) ? answer.url : null,
    };
  };
  const before = await worker.evaluate<number[]>("chrome.tabs.query({}).then((tabs) => tabs.map((tab) => tab.id))");
  const newTabs = async () =>
    (await worker.evaluate<number[]>("chrome.tabs.query({}).then((tabs) => tabs.map((tab) => tab.id))")).filter(
      (id) => !before.includes(id),
    );
  const openedRecords = () =>
    worker.evaluate<number>("chrome.storage.session.get(null).then((items) => Object.keys(items).length)");

  const normal = await run({ kind: "open", url: `${base}/normal` });
  assert.ok(normal.ok && normal.tabId, "A normal page opens.");
  assert.match(normal.text, /^Opened /u);
  assert.ok((await run({ kind: "close_tab", tabId: normal.tabId })).ok, "The agent closes a normal tab.");

  const empty = await run({ kind: "open", url: `${base}/empty` });
  report.empty = empty;
  assert.equal(empty.ok, false, "An address with no page fails.");
  assert.match(empty.text, /closed the empty tab/u);
  assert.deepEqual(await newTabs(), [], "OpenBot closes the empty tab.");

  const slow = await run({ kind: "open", url: `${base}/slow` });
  report.slow = slow;
  assert.ok(slow.ok && slow.tabId, "A slow page opens.");
  assert.match(slow.text, /is still loading/u);
  assert.equal(slow.url, `${base}/slow`, "The agent gets the address that is loading.");
  const loadingSnapshot = await run({ kind: "snapshot", tabId: slow.tabId });
  report.loadingSnapshot = loadingSnapshot;
  assert.equal(loadingSnapshot.ok, false);
  assert.match(loadingSnapshot.text, /still loading/u);
  const timedWait = await run({ kind: "wait_for", tabId: slow.tabId, ms: AFTER_LOAD_WAIT_MS });
  report.timedWait = timedWait;
  assert.ok(timedWait.ok, "The agent can wait on a tab that is loading.");
  const slowTab = Number(slow.tabId);
  for (let tries = 0; tries < 100; tries++) {
    const tab = await worker.evaluate<{ url?: string }>(`chrome.tabs.get(${slowTab})`);
    if (tab.url?.startsWith("http")) break;
    await Bun.sleep(200);
  }
  const loadedSnapshot = await run({ kind: "snapshot", tabId: slow.tabId });
  assert.ok(loadedSnapshot.ok, "The agent uses the tab after the page loads.");
  assert.match(loadedSnapshot.text, /Slow page/u);
  assert.equal(await openedRecords(), 0, "The record goes when the page loads.");
  assert.ok((await run({ kind: "close_tab", tabId: slow.tabId })).ok);

  const loading = await run({ kind: "open", url: `${base}/slow` });
  assert.ok(loading.ok && loading.tabId);
  const closeWhileLoading = await run({ kind: "close_tab", tabId: loading.tabId }, "agent-2");
  report.closeWhileLoading = closeWhileLoading;
  assert.ok(closeWhileLoading.ok, "An agent can close a tab that is loading a web page.");

  const tabUrl = (tabId: string) => worker.evaluate<{ url?: string; pendingUrl?: string }>(`chrome.tabs.get(${tabId})`);
  const openLateEmpty = async (): Promise<string> => {
    const answer = await run({ kind: "open", url: `${base}/late-empty` });
    assert.ok(answer.ok && answer.tabId);
    assert.match(answer.text, /is still loading/u);
    for (let tries = 0; tries < 100; tries++) {
      const tab = await tabUrl(answer.tabId);
      if (!tab.pendingUrl && !tab.url) break;
      await Bun.sleep(200);
    }
    return answer.tabId;
  };
  const late = { tabId: await openLateEmpty() };
  const lateSnapshot = await run({ kind: "snapshot", tabId: late.tabId });
  report.lateSnapshot = lateSnapshot;
  assert.equal(lateSnapshot.ok, false);
  assert.match(lateSnapshot.text, /did not load/u);
  const otherAgentClose = await run({ kind: "close_tab", tabId: late.tabId }, "agent-2");
  report.otherAgentClose = otherAgentClose;
  assert.equal(otherAgentClose.ok, false, "Only the agent that opened an empty tab can close it.");
  const openerClose = await run({ kind: "close_tab", tabId: late.tabId });
  report.openerClose = openerClose;
  assert.ok(openerClose.ok, "The agent that opened the empty tab can close it.");

  const moved = await openLateEmpty();
  await worker.evaluate(`chrome.tabs.update(${moved}, { url: "chrome://version" })`);
  for (let tries = 0; tries < 100 && !(await tabUrl(moved)).url?.startsWith("chrome:"); tries++) await Bun.sleep(200);
  const movedClose = await run({ kind: "close_tab", tabId: moved });
  report.movedClose = movedClose;
  assert.equal(movedClose.ok, false, "The agent cannot close its tab after the person moves it to a non-web page.");
  await worker.evaluate(`chrome.tabs.remove(${moved})`);

  assert.deepEqual(await newTabs(), [], "No test tab stays open.");
  assert.equal(await openedRecords(), 0, "No opened-tab record stays.");
  report.passed = true;
} finally {
  writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await context.close();
  server.stop(true);
  rmSync(profile, { recursive: true, force: true });
}
process.stdout.write(`${NAME}: passed. Report: ${resolve(OUT, "report.json")}\n`);

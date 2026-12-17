import assert from "node:assert/strict";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import type { ClientBrowserCommand } from "@openbot/contracts/team-protocol/client-browser-v1";
import { chromium, type Page, type Worker } from "playwright-core";

const NAME = "browser-extension-take-control-e2e";
const OUT = resolve(import.meta.dirname, `../.openbot-build/${NAME}`);
const EXTENSION = resolve(OUT, "extension");
const EXECUTOR = resolve(import.meta.dirname, "../apps/browser-extension/src/client-browser-executor.ts");
const LABELS = {
  working: "Chief is using this tab",
  takeOver: "Take over",
  userControl: "You control this page",
  done: "I’m done",
};
const COMMAND_MS = 100_000;
const SHORT_HOLD_MS = 1_500;
const EXECUTABLE_FLAG = "--browser-executable=";
const executable = process.argv.find((arg) => arg.startsWith(EXECUTABLE_FLAG))?.slice(EXECUTABLE_FLAG.length);
const run = crypto.randomUUID().slice(0, 6);
rmSync(OUT, { recursive: true, force: true });
mkdirSync(EXTENSION, { recursive: true });

const entry = resolve(OUT, "entry.ts");
writeFileSync(
  entry,
  `import { installExecutor, runCommand, runOutsideHolds } from ${JSON.stringify(EXECUTOR)};
installExecutor();
const started = new Map();
Object.assign(globalThis, {
  start: (key, command, holdMs) => {
    const context = {
      agentId: "e2e-agent",
      groupId: null,
      allow: async () => undefined,
      addToGroup: async () => undefined,
      watchDownloads: async (_url, _allowed, action) => ({ value: await action(), downloads: [] }),
      labels: ${JSON.stringify(LABELS)},
    };
    started.set(key, runOutsideHolds(command, Date.now() + holdMs, () => runCommand(command, context)).then(
      (result) => ({ ok: true, text: result.text }),
      (error) => ({ ok: false, code: error.code ?? "failed", text: String(error.message ?? error) }),
    ));
  },
  settled: (key) => Promise.race([started.get(key).then(() => true), Promise.resolve(false)]),
  answer: (key) => started.get(key),
});
`,
);
const built = await Bun.build({ entrypoints: [entry], outdir: EXTENSION, naming: "background.js", target: "browser" });
assert.ok(built.success, built.logs.map(String).join("\n"));
writeFileSync(
  resolve(EXTENSION, "manifest.json"),
  JSON.stringify({
    manifest_version: 3,
    name: "OpenBot take control test",
    version: "1.0.0",
    permissions: ["debugger", "tabs", "tabGroups"],
    background: { service_worker: "background.js", type: "module" },
  }),
);

const html = (body: string) =>
  new Response(`<!doctype html><meta charset="utf-8">${body}`, { headers: { "content-type": "text/html" } });
const server = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  fetch: (request) =>
    new URL(request.url).pathname === "/next"
      ? html(`<title>Next ${run}</title><h1>Next page ${run}</h1>`)
      : html(`<title>Request a demo ${run}</title>
<style>body{font:16px system-ui;margin:40px;height:1400px}label{display:block;margin:12px 0}input{font:inherit;padding:6px}</style>
<h1>Request a demo ${run}</h1>
<label>Company <input id="company" name="company"></label>
<label>Work email <input id="email" name="email"></label>
<button type="button" id="send">Send request</button>
<button type="button" id="accept" style="position:fixed;bottom:20px;left:50%;transform:translateX(-50%)">Accept cookies</button>
<script>document.querySelector("#send").addEventListener("click", () => { document.body.dataset.sent = String(Number(document.body.dataset.sent ?? 0) + 1); });
document.querySelector("#accept").addEventListener("click", () => { document.body.dataset.accepted = "yes"; });</script>`),
});
const pageUrl = `http://127.0.0.1:${server.port}/`;

const profile = resolve(tmpdir(), `${NAME}-${run}`);
const context = await chromium.launchPersistentContext(profile, {
  ...(executable ? { executablePath: executable } : { channel: "chromium" }),
  headless: true,
  viewport: { width: 1000, height: 700 },
  args: [`--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`],
});
interface Step {
  ok: boolean;
  text: string;
}
interface Report {
  run: string;
  agentIsland?: string;
  userIsland?: string;
  heldWhileUserTyped?: boolean;
  heldClick?: Step;
  staleType?: Step;
  clickUnderBar?: Step;
  acceptedUnderBar?: string;
  snapshotAfterDone?: Step;
  agentClick?: Step;
  islandAfterAgentClick?: string;
  islandAfterScriptClick?: string;
  takeOverIsland?: string;
  islandAfterNavigation?: string;
  heldTooLong?: Step;
  sentCount?: string;
  screenshots: string[];
  passed: boolean;
}
const report: Report = { run, screenshots: [], passed: false };

async function island(page: Page): Promise<string> {
  const handle = page.locator("openbot-agent-overlay");
  const label = await handle.locator("#label").textContent();
  const button = await handle.locator("#handoff").textContent();
  return `${label} | ${button}`;
}

async function waitForIsland(page: Page, expected: string): Promise<string> {
  await page.waitForFunction(
    (wanted) => {
      const root = document.querySelector("openbot-agent-overlay")?.shadowRoot;
      return (
        `${root?.getElementById("label")?.textContent} | ${root?.getElementById("handoff")?.textContent}` === wanted
      );
    },
    expected,
    { timeout: 10_000 },
  );
  return island(page);
}

async function shoot(page: Page, name: string): Promise<void> {
  await page.waitForFunction(() =>
    (document.querySelector("openbot-agent-overlay")?.getAnimations() ?? []).every(
      (animation) => animation.id === "life" || animation.playState !== "running",
    ),
  );
  await page.mouse.move(0, 0);
  const path = resolve(OUT, `${name}.png`);
  await page.screenshot({ path });
  report.screenshots.push(path);
}

const AGENT = `${LABELS.working} | ${LABELS.takeOver}`;
const USER = `${LABELS.userControl} | ${LABELS.done}`;

try {
  const worker: Worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
  const page = await context.newPage();
  await page.goto(pageUrl);
  const tabId = await worker.evaluate<unknown>(
    `chrome.tabs.query({ url: ${JSON.stringify(pageUrl)} }).then(([tab]) => String(tab?.id))`,
  );
  assert.ok(isString(tabId));
  let key = 0;
  const start = async (command: ClientBrowserCommand, holdMs = COMMAND_MS): Promise<string> => {
    key += 1;
    await worker.evaluate(`globalThis.start(${key}, ${JSON.stringify(command)}, ${holdMs})`);
    return String(key);
  };
  const answer = async (id: string): Promise<Step> => {
    const value = await worker.evaluate<unknown>(`globalThis.answer(${id})`);
    assert.ok(isDynamicRecord(value) && isString(value.text));
    return { ok: value.ok === true, text: value.text };
  };
  const command = async (value: ClientBrowserCommand, holdMs = COMMAND_MS) => answer(await start(value, holdMs));
  const settled = async (id: string) => (await worker.evaluate<unknown>(`globalThis.settled(${id})`)) === true;
  const sent = () => page.evaluate(() => document.body.dataset.sent ?? "0");

  const snapshot = await command({ kind: "snapshot", tabId });
  assert.ok(snapshot.ok, snapshot.text);
  report.agentIsland = await waitForIsland(page, AGENT);
  await shoot(page, "1-agent");

  await page.locator("#company").click();
  report.userIsland = await waitForIsland(page, USER);
  await shoot(page, "2-user");

  const sendRef = /\[(e\d+)\] button "Send request"/u.exec(snapshot.text)?.[1];
  assert.ok(sendRef, "The snapshot has the Send button.");
  const held = await start({ kind: "click", tabId, target: { ref: sendRef } });
  await page.keyboard.type("Acme Ops");
  report.heldWhileUserTyped = !(await settled(held));
  assert.ok(report.heldWhileUserTyped, "The agent click waits while the person controls the tab.");
  assert.equal(await sent(), "0", "The held click did not reach the page.");

  await page.locator("openbot-agent-overlay").locator("#handoff").click();
  report.heldClick = await answer(held);
  assert.ok(!report.heldClick.ok, "The held click answers as a failure, so a script stops.");
  assert.match(report.heldClick.text, /gave it back/u, "The held click says that the person gave the tab back.");
  assert.match(report.heldClick.text, /did not run/u);
  assert.equal(await sent(), "0", "The held click did not run after Done.");
  await waitForIsland(page, AGENT);
  await shoot(page, "3-resumed");

  const companyRef = /\[(e\d+)\] input text "Company"/u.exec(snapshot.text)?.[1];
  assert.ok(companyRef, "The snapshot has the Company field.");
  report.staleType = await command({
    kind: "type",
    tabId,
    target: { ref: companyRef },
    text: "Northwind Labs",
    submit: false,
  });
  assert.ok(!report.staleType.ok, "A stale action answers as a failure.");
  assert.match(report.staleType.text, /did not run/u, "An action before a new snapshot does not run after Done.");
  assert.equal(
    await page.locator("#company").inputValue(),
    "Acme Ops",
    "An action that the agent planned before Done keeps the change of the person.",
  );

  report.snapshotAfterDone = await command({ kind: "snapshot", tabId });
  assert.match(report.snapshotAfterDone.text, /value="Acme Ops"/u, "The agent reads the change of the person.");

  const acceptRef = /\[(e\d+)\] button "Accept cookies"/u.exec(report.snapshotAfterDone.text)?.[1];
  assert.ok(acceptRef, "The snapshot has the button under the bar.");
  report.clickUnderBar = await command({ kind: "click", tabId, target: { ref: acceptRef } });
  assert.match(report.clickUnderBar.text, /^Clicked/u, report.clickUnderBar.text);
  report.acceptedUnderBar = await page.evaluate(() => document.body.dataset.accepted ?? "no");
  assert.equal(report.acceptedUnderBar, "yes", "An agent click under the bar reaches the page.");
  assert.equal(await island(page), AGENT, "An agent click under the bar does not take control from the agent.");

  const freshRef = /\[(e\d+)\] button "Send request"/u.exec(report.snapshotAfterDone.text)?.[1];
  assert.ok(freshRef);
  report.agentClick = await command({ kind: "click", tabId, target: { ref: freshRef } });
  assert.ok(report.agentClick.ok, report.agentClick.text);
  assert.match(report.agentClick.text, /^Clicked/u, report.agentClick.text);
  report.sentCount = await sent();
  assert.equal(report.sentCount, "1", "The agent click reached the page.");
  report.islandAfterAgentClick = await island(page);
  assert.equal(report.islandAfterAgentClick, AGENT, "The click of the agent does not take control from it.");

  await page.evaluate(() =>
    document.querySelector("openbot-agent-overlay")?.shadowRoot?.getElementById("handoff")?.click(),
  );
  await command({ kind: "snapshot", tabId });
  report.islandAfterScriptClick = await island(page);
  assert.equal(report.islandAfterScriptClick, AGENT, "A page script cannot press Take over.");

  await page.locator("openbot-agent-overlay").locator("#handoff").click();
  report.takeOverIsland = await waitForIsland(page, USER);

  await page.goto(`${pageUrl}next`);
  report.islandAfterNavigation = await waitForIsland(page, USER);
  await shoot(page, "4-user-after-navigation");

  report.heldTooLong = await command({ kind: "snapshot", tabId }, SHORT_HOLD_MS);
  assert.ok(!report.heldTooLong.ok, "A command that waits too long answers as a failure.");
  assert.match(report.heldTooLong.text, /still controls/u, "A command that waits too long says so.");

  await page.locator("openbot-agent-overlay").locator("#handoff").click();
  await waitForIsland(page, AGENT);
  const last = await command({ kind: "snapshot", tabId });
  assert.match(last.text, new RegExp(`Next page ${run}`, "u"), "The agent reads the page that the person opened.");
  report.passed = true;
} finally {
  writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await context.close();
  server.stop(true);
  rmSync(profile, { recursive: true, force: true });
}
process.stdout.write(`${NAME}: passed. Report: ${resolve(OUT, "report.json")}\n`);

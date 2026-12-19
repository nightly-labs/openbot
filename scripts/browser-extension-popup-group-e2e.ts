import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import type { ClientBrowserCommand } from "@openbot/contracts/team-protocol/client-browser-v1";
import { chromium, type Page } from "playwright-core";

const NAME = "browser-extension-popup-group-e2e";
const ROOT = resolve(import.meta.dirname, "..");
const OUT = resolve(ROOT, `.openbot-build/${NAME}`);
const EXTENSION = resolve(OUT, "extension");
const EXECUTABLE_FLAG = "--browser-executable=";
const executable = process.argv.find((arg) => arg.startsWith(EXECUTABLE_FLAG))?.slice(EXECUTABLE_FLAG.length);
const headed = process.argv.includes("--headed");
const GROUP_NONE = -1;
const run = crypto.randomUUID().slice(0, 6);
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const built = spawnSync("bun", ["run", "build"], {
  cwd: resolve(ROOT, "apps/browser-extension"),
  env: { ...process.env, VITE_OPENBOT_API_URL: "http://127.0.0.1:9" },
  stdio: "inherit",
});
assert.equal(built.status, 0, "The extension build failed.");
cpSync(resolve(ROOT, "apps/browser-extension/dist"), EXTENSION, { recursive: true });

const html = (body: string) =>
  new Response(`<!doctype html><meta charset="utf-8">${body}`, { headers: { "content-type": "text/html" } });
const server = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  fetch: (request) =>
    new URL(request.url).pathname === "/authorize"
      ? html(`<title>Sign in ${run}</title><h1>Sign in ${run}</h1><button type="button" id="next">Next</button>
<script>document.querySelector("#next").addEventListener("click", () => { document.body.dataset.next = "yes"; });</script>`)
      : html(`<title>Flow editor ${run}</title><button type="button" id="signin">Sign in</button>
<script>document.querySelector("#signin").addEventListener("click", () => {
  window.open("/authorize?client_id=e2e&response_type=code", "signin", "width=480,height=640");
});</script>`),
});
const origin = `http://127.0.0.1:${server.port}`;

const profile = mkdtempSync(resolve(tmpdir(), `${NAME}-`));
const context = await chromium.launchPersistentContext(profile, {
  ...(executable ? { executablePath: executable } : { channel: "chromium" }),
  headless: !headed,
  viewport: null,
  args: [`--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`, "--no-first-run"],
});
let browserClosed = false;
context.on("close", () => {
  browserClosed = true;
});

interface TabState {
  id: number;
  windowId: number;
  windowType: string;
  groupId: number;
  groupTitle: string | null;
  url: string;
}
interface Answer {
  ok: boolean;
  code?: string;
  error?: string;
  result?: { text: string };
}
const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
const check = (name: string, passed: boolean, detail?: unknown) =>
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });

try {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
  const extensionId = new URL(worker.url()).host;
  await worker.evaluate(
    `chrome.storage.local.set(${JSON.stringify({
      "openbot.client-browser.sharing-enabled.v1": true,
      "openbot.client-browser.sites.v1": { [origin]: "always" },
    })})`,
  );

  const page = context.pages()[0] ?? (await context.newPage());
  await page.goto(`${origin}/`);
  const sender: Page = await context.newPage();
  await sender.goto(`chrome-extension://${extensionId}/microphone.html`);
  await page.bringToFront();

  const tabs = () =>
    sender.evaluate<TabState[]>(`chrome.tabs.query({}).then((all) => Promise.all(all.map(async (tab) => {
      const window = await chrome.windows.get(tab.windowId);
      const group = tab.groupId === ${GROUP_NONE} ? null : await chrome.tabGroups.get(tab.groupId);
      return { id: tab.id ?? -1, windowId: tab.windowId, windowType: window.type ?? "", groupId: tab.groupId, groupTitle: group?.title ?? null, url: tab.url ?? "" };
    })))`);
  const send = (command: ClientBrowserCommand) =>
    sender.evaluate<Answer>(
      `chrome.runtime.sendMessage(${JSON.stringify({
        kind: "openbot-browser-run",
        event: { type: "client-browser-command", id: crypto.randomUUID(), agentId: "e2e", agentName: "E2E", command },
        labels: {
          title: "Allow",
          body: "Allow",
          working: "E2E",
          takeOver: "Take over",
          userControl: "You",
          done: "Done",
        },
      })})`,
    );
  const tabAt = async (path: string) => {
    const found = (await tabs()).find((tab) => new URL(tab.url).pathname === path);
    assert.ok(found, `No tab at ${path}.`);
    return found;
  };

  const editor = await tabAt("/");
  const popupOpened = context.waitForEvent("page", (opened) => opened.url().includes("/authorize"));
  const click = await send({ kind: "click", tabId: String(editor.id), target: { css: "#signin" } });
  check("The agent clicks Sign in on the editor tab", click.ok, click);
  const popupPage = await popupOpened;
  await popupPage.waitForLoadState("domcontentloaded");
  const popup = await tabAt("/authorize");
  check("The sign-in page opens in a popup window", popup.windowType === "popup", popup);

  const read = await send({ kind: "snapshot", tabId: String(popup.id) });
  check("The agent reads the popup tab", read.ok && (read.result?.text ?? "").includes(`Sign in ${run}`), read);
  const clicking = send({ kind: "click", tabId: String(popup.id), target: { css: "#next" } });
  const asked = await sender.evaluate<string>(`(async () => {
    for (;;) {
      const saved = (await chrome.storage.local.get("openbot.client-browser.asks.v1"))["openbot.client-browser.asks.v1"];
      const [ask] = Array.isArray(saved) ? saved : [];
      if (ask) {
        await chrome.runtime.sendMessage({ kind: "openbot-browser-answer", id: ask.id, choice: "once" });
        return ask.kind;
      }
      await new Promise((done) => setTimeout(done, 100));
    }
  })()`);
  const next = await clicking;
  check("The sign-in page asks the person before the agent clicks", asked === "sign-in", asked);
  check(
    "The agent clicks in the popup tab",
    next.ok && (await popupPage.getAttribute("body", "data-next")) === "yes",
    next,
  );
  const popupAfter = await tabAt("/authorize");
  check("The popup tab is in no tab group", popupAfter.groupId === GROUP_NONE, popupAfter);
  check(
    "The popup window has no tab group",
    (await sender.evaluate<unknown[]>(`chrome.tabGroups.query({ windowId: ${popup.windowId} })`)).length === 0,
  );

  const editorRead = await send({ kind: "snapshot", tabId: String(editor.id) });
  const editorAfter = await tabAt("/");
  check("The editor tab joins the OpenBot group", editorRead.ok && editorAfter.groupTitle === "OpenBot", editorAfter);

  const opened = await send({ kind: "open", url: `${origin}/opened` });
  const openedTab = await tabAt("/opened");
  check(
    "A tab that the agent opens goes to the OpenBot group of the normal window",
    opened.ok && openedTab.windowId === editor.windowId && openedTab.groupId === editorAfter.groupId,
    { opened, openedTab },
  );

  const closed = await send({ kind: "close_tab", tabId: String(popup.id) });
  check("The agent closes the popup tab", closed.ok && !(await tabs()).some((tab) => tab.id === popup.id), closed);
  check("The browser stays open", !browserClosed);
} catch (error) {
  check("The run finished", false, String(error));
} finally {
  if (!browserClosed) await context.close();
  server.stop(true);
  rmSync(profile, { recursive: true, force: true });
}

const passed = checks.length > 0 && checks.every((item) => item.passed);
const report = { run, browser: executable ?? "chromium", passed, checks };
writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
for (const item of checks) process.stdout.write(`${item.passed ? "PASS" : "FAIL"} ${item.name}\n`);
process.stdout.write(`${NAME}: ${passed ? "passed" : "failed"}. Report: ${resolve(OUT, "report.json")}\n`);
if (!passed) process.exit(1);

import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { redactText } from "@openbot/logging";
import { app, BrowserWindow, type WebContents, webContents } from "electron";
import { BrowserHost } from "../src/backend/browser-host";
import { runCauseEffect } from "../src/backend/effect-boundary";

const argument = (name: string) => {
  const value = process.argv.find((item) => item.startsWith(`--${name}=`))?.slice(name.length + 3);
  if (!value) throw new Error(`Missing ${name}.`);
  return value;
};
const fixtureRoot = argument("fixture-root");
const reportPath = argument("report-path");
const runId = argument("run-id");

const cases: string[] = [];

const PAGE = `<!doctype html><meta charset="utf-8"><title>loading</title><script>
const cookies = document.cookie.split("; ");
const cookie = (cookies.includes("site=1") ? 1 : 0) + (cookies.includes("parent=1") ? 1 : 0);
const stored = localStorage.getItem("site") === "1" ? 1 : 0;
const open = indexedDB.open("site-db", 1);
open.onupgradeneeded = () => open.result.createObjectStore("items");
open.onsuccess = () => {
  window.held = open.result;
  const read = open.result.transaction("items").objectStore("items").get("site");
  read.onsuccess = () => { document.title = "state-" + cookie + stored + (read.result === 1 ? 1 : 0); };
};
</script>`;

const SEED = `new Promise((resolve) => {
  document.cookie = "site=1; path=/; max-age=3600";
  document.cookie = "parent=1; domain=" + location.hostname.split(".").slice(-2).join(".") + "; path=/; max-age=3600";
  localStorage.setItem("site", "1");
  const write = window.held.transaction("items", "readwrite");
  write.objectStore("items").put(1, "site");
  write.oncomplete = () => resolve(true);
})`;

const BLOCKED_DELETE = `new Promise((resolve) => {
  const open = indexedDB.open("probe-db", 1);
  open.onsuccess = () => {
    window.probe = open.result;
    const removal = indexedDB.deleteDatabase("probe-db");
    removal.onblocked = () => resolve("blocked");
    removal.onsuccess = () => resolve("deleted");
  };
})`;

const server = createServer((_request, response) => {
  response.setHeader("Content-Type", "text/html; charset=utf-8");
  response.end(PAGE);
});

let browser: BrowserHost | undefined;
let window: BrowserWindow | undefined;
let currentPhase = "entry";

void main().catch((error) => {
  process.stderr.write(`${redactText(String(error))}\n`);
  app.exit(1);
});

async function main(): Promise<void> {
  app.setPath("userData", join(fixtureRoot, "profile"));
  app.setPath("sessionData", join(fixtureRoot, "session"));
  if (process.platform === "darwin") app.setActivationPolicy("accessory");
  phase("entry-start");
  try {
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });
    const address = server.address();
    assert(address && typeof address === "object", "Fixture server address missing.");
    const origin = `http://web.site.test:${address.port}`;
    const otherOrigin = `http://other.test:${address.port}`;
    const parentOrigin = `http://site.test:${address.port}`;
    app.commandLine.appendSwitch("host-resolver-rules", "MAP *.test 127.0.0.1");
    await app.whenReady();
    window = new BrowserWindow({
      show: false,
      width: 1024,
      height: 768,
      focusable: false,
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
    });
    browser = new BrowserHost(window, join(fixtureRoot, "downloads"), join(fixtureRoot, "tabs.json"), {
      browserProfile: () => ({ kind: "shared" }),
    });
    const host = browser;

    phase("seed");
    const site = await openTab(host, `${origin}/app?tab=one`);
    const sameSite = await openTab(host, `${origin}/app?tab=two`);
    const otherSite = await openTab(host, `${otherOrigin}/app?tab=three`);
    const parentSite = await openTab(host, `${parentOrigin}/app?tab=four`);
    for (const tab of [site, sameSite, otherSite, parentSite]) await title(tab.contents, "state-000");
    await site.contents.executeJavaScript(SEED);
    await otherSite.contents.executeJavaScript(SEED);
    await parentSite.contents.executeJavaScript(SEED);
    for (const tab of [site, sameSite, otherSite, parentSite]) {
      const shown = title(tab.contents, "state-211");
      await runCauseEffect(host.reload(tab.id));
      await shown;
    }
    recordCases("site-data-seeded-in-three-sites");

    phase("in-page-delete");
    assert.equal(await site.contents.executeJavaScript(BLOCKED_DELETE), "blocked");
    recordCases("in-page-delete-of-an-open-database-is-blocked");

    phase("moved-site");
    const refused = await runCauseEffect(host.clearSiteData(site.id, otherOrigin)).then(
      () => null,
      (error: unknown) => String(error),
    );
    assert.ok(refused?.includes("another site"), `Unexpected result: ${refused}`);
    const reloading = title(site.contents, "loading");
    await runCauseEffect(host.reload(site.id));
    await reloading;
    await title(site.contents, "state-211");
    recordCases("a-tab-that-moved-to-another-site-is-refused-and-keeps-its-data");

    phase("clear");
    const siteCleared = title(site.contents, "state-000");
    const sameSiteCleared = title(sameSite.contents, "state-000");
    await runCauseEffect(host.clearSiteData(site.id, origin));
    await siteCleared;
    recordCases("host-and-parent-domain-cookies-local-storage-and-open-indexeddb-cleared");
    await sameSiteCleared;
    recordCases("other-tab-of-the-site-reloaded-without-data");
    const otherKept = title(otherSite.contents, "state-211");
    await runCauseEffect(host.reload(otherSite.id));
    await otherKept;
    recordCases("other-site-keeps-its-data");
    const parentKept = title(parentSite.contents, "state-111");
    await runCauseEffect(host.reload(parentSite.id));
    await parentKept;
    recordCases("parent-domain-site-keeps-its-host-only-cookie-and-storage");

    const report = {
      status: "passed",
      runId,
      sourceSha: argument("source-sha"),
      harnessRuntime: argument("harness-runtime"),
      bunVersion: argument("bun-version"),
      electron: process.versions.electron,
      cases,
      scope:
        "Owned hidden native process, temporary profile, shared browser profile, and loopback pages on two host names. BrowserHost.clearSiteData only. No Team API transport, no remote host, no real site.",
    };
    await mkdir(dirname(reportPath), { recursive: true });
    await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  } catch (error) {
    await mkdir(dirname(reportPath), { recursive: true });
    await writeFile(
      reportPath,
      `${JSON.stringify({ status: "failed", runId, sourceSha: argument("source-sha"), phase: currentPhase, cases, reason: redactText(String(error)) }, null, 2)}\n`,
    );
    process.exitCode = 1;
  } finally {
    phase("native-cleanup");
    if (browser) await runCauseEffect(browser.destroy());
    if (window && !window.isDestroyed()) window.destroy();
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    app.exit(Number(process.exitCode ?? 0));
  }
}

async function openTab(host: BrowserHost, url: string): Promise<{ id: string; contents: WebContents }> {
  const tab = await runCauseEffect(host.open(url, "fixture-thread", "fixture-agent"));
  const contents = webContents.getAllWebContents().find((item) => item.getURL() === url);
  assert(contents, `Missing the contents of ${url}.`);
  return { id: tab.id, contents };
}

function title(contents: WebContents, expected: string): Promise<void> {
  return new Promise((resolve) => {
    if (contents.getTitle() === expected) {
      resolve();
      return;
    }
    const listener = (_event: Electron.Event, value: string) => {
      if (value !== expected) return;
      contents.off("page-title-updated", listener);
      resolve();
    };
    contents.on("page-title-updated", listener);
  });
}

function phase(name: string): void {
  currentPhase = name;
  process.stdout.write(`${JSON.stringify({ runId, phase: name, status: "running" })}\n`);
}

function recordCases(...names: string[]): void {
  for (const name of names) {
    cases.push(name);
    process.stdout.write(`${JSON.stringify({ runId, case: name, status: "passed" })}\n`);
  }
}

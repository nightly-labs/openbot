import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { translateFor } from "@openbot/i18n";
import { chromium, type Page } from "playwright-core";

interface SwitchProbe {
  latencyMs: number;
  remoteId: string;
  clickedAt: number | null;
  dataAt: number | null;
  readyAt: number | null;
  loadingScreenSeen: boolean;
}

declare global {
  interface Window {
    switchProbe?: SwitchProbe;
  }
}

const OUT = resolve(import.meta.dirname, "../.openbot-build/server-switch-speed-e2e");
const t = translateFor("en");
const argument = (name: string) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(`--${name}=`.length);
const storybook = argument("storybook");
assert.ok(storybook, "Pass --storybook=<url> with the URL that `bun run storybook` reports.");
const latencyMs = Number(argument("latency") ?? "800");
assert.ok(Number.isFinite(latencyMs) && latencyMs >= 0, "--latency must be a number of milliseconds.");
const reducedMotion = process.argv.includes("--reduced-motion");

const REMOTE_ID = "team";
const REMOTE_NAME = "OpenBot team";
const LOCAL_NAME = "Local";
const REMOTE_ONLY_AGENT = "Oh My Pi helper";
const SHARED_AGENT = "Chief";
const READY_LIMIT_MS = 20_000;
const FIRST_LOAD_LIMIT_MS = 180_000;

interface SwitchResult {
  to: string;
  savedWorkspace: boolean;
  readyMs: number;
  dataMs: number | null;
  waitAfterDataMs: number | null;
  loadingScreenSeen: boolean;
}

interface Report {
  latencyMs: number;
  reducedMotion: boolean;
  switches: SwitchResult[];
  passed: boolean;
}

const report: Report = { latencyMs, reducedMotion, switches: [], passed: false };

async function installSlowRemote(page: Page): Promise<void> {
  await page.evaluate(
    ({ latency, remoteId }) => {
      const probe: SwitchProbe = {
        latencyMs: latency,
        remoteId,
        clickedAt: null,
        dataAt: null,
        readyAt: null,
        loadingScreenSeen: false,
      };
      window.switchProbe = probe;
      const agent = window.openbot.agent;
      const slow =
        <A extends unknown[], R>(call: (...args: A) => Promise<R>) =>
        async (...args: A): Promise<R> => {
          const serverId = args.find((value) => typeof value === "string" && value === remoteId);
          if (serverId === undefined) return call(...args);
          await new Promise((done) => setTimeout(done, latency));
          const result = await call(...args);
          probe.dataAt = Math.max(probe.dataAt ?? 0, performance.now());
          return result;
        };
      agent.getStatus = slow(agent.getStatus.bind(agent));
      agent.listModels = slow(agent.listModels.bind(agent));
      agent.listAgents = slow(agent.listAgents.bind(agent));
      agent.listConversationReads = slow(agent.listConversationReads.bind(agent));
    },
    { latency: latencyMs, remoteId: REMOTE_ID },
  );
}

async function armProbe(page: Page, expected: { shown: string; hidden: string | null }): Promise<void> {
  await page.evaluate(({ shown, hidden }) => {
    const probe = window.switchProbe;
    if (!probe) throw new Error("The switch probe is missing.");
    probe.clickedAt = null;
    probe.dataAt = null;
    probe.readyAt = null;
    probe.loadingScreenSeen = false;
    const loadingScreenShown = () =>
      [...document.querySelectorAll<HTMLElement>("[role='status'][aria-busy='true']")].some(
        (element) => element.getBoundingClientRect().width > 0,
      );
    const named = (name: string) =>
      [...document.querySelectorAll<HTMLElement>("button, a, [role='button'], [role='treeitem']")].filter(
        (element) => element.innerText.trim().split("\n")[0]?.trim() === name,
      );
    const usable = (element: HTMLElement) => {
      const box = element.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) return false;
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return hit !== null && element.contains(hit);
    };
    document.addEventListener(
      "click",
      () => {
        probe.clickedAt = performance.now();
        const check = () => {
          if (loadingScreenShown()) probe.loadingScreenSeen = true;
          const ready = named(shown).some(usable) && (hidden === null || named(hidden).length === 0);
          if (ready) probe.readyAt = performance.now();
          else requestAnimationFrame(check);
        };
        requestAnimationFrame(check);
      },
      { capture: true, once: true },
    );
  }, expected);
}

async function switchServer(page: Page, from: string, to: string, savedWorkspace: boolean): Promise<void> {
  await page.getByRole("button", { name: t("server.menu.open", { name: from }), exact: true }).click();
  const item = page.getByRole("menuitem", { name: to, exact: true });
  await item.waitFor();
  const toRemote = to === REMOTE_NAME;
  await armProbe(
    page,
    toRemote ? { shown: REMOTE_ONLY_AGENT, hidden: null } : { shown: SHARED_AGENT, hidden: REMOTE_ONLY_AGENT },
  );
  await item.click();
  await page.waitForFunction(() => window.switchProbe?.readyAt !== null, undefined, { timeout: READY_LIMIT_MS });
  if (toRemote)
    await page.waitForFunction(() => window.switchProbe?.dataAt !== null, undefined, { timeout: READY_LIMIT_MS });
  const probe = await page.evaluate(() => window.switchProbe);
  assert.ok(probe?.clickedAt != null && probe.readyAt != null, "The switch probe recorded no times.");
  const dataMs = toRemote && probe.dataAt !== null ? Math.round(probe.dataAt - probe.clickedAt) : null;
  const readyMs = Math.round(probe.readyAt - probe.clickedAt);
  await page
    .getByText(toRemote ? REMOTE_ONLY_AGENT : SHARED_AGENT, { exact: true })
    .first()
    .click({ trial: true, timeout: READY_LIMIT_MS });
  if (!toRemote) assert.equal(await page.getByText(REMOTE_ONLY_AGENT, { exact: true }).count(), 0);
  report.switches.push({
    to,
    savedWorkspace,
    readyMs,
    dataMs,
    waitAfterDataMs: dataMs === null ? null : readyMs - dataMs,
    loadingScreenSeen: probe.loadingScreenSeen,
  });
  if (savedWorkspace) assert.ok(readyMs < (dataMs ?? 0), "The saved workspace waited for the server.");
  await page.screenshot({
    path: resolve(OUT, `switch-${report.switches.length}-${toRemote ? "remote" : "local"}.png`),
  });
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1400, height: 900 },
    reducedMotion: reducedMotion ? "reduce" : "no-preference",
  });
  await page.goto(`${storybook}/iframe.html?id=app--playground&viewMode=story`, {
    waitUntil: "domcontentloaded",
    timeout: FIRST_LOAD_LIMIT_MS,
  });
  await page
    .getByRole("button", { name: t("server.menu.open", { name: LOCAL_NAME }), exact: true })
    .waitFor({ timeout: FIRST_LOAD_LIMIT_MS });
  await page.evaluate(() => {
    for (const key of Object.keys(window.localStorage))
      if (key.startsWith("openbot:remote-frame:")) window.localStorage.removeItem(key);
  });
  await installSlowRemote(page);

  await switchServer(page, LOCAL_NAME, REMOTE_NAME, false);
  await switchServer(page, REMOTE_NAME, LOCAL_NAME, false);
  await switchServer(page, LOCAL_NAME, REMOTE_NAME, true);
  await switchServer(page, REMOTE_NAME, LOCAL_NAME, false);
  await switchServer(page, LOCAL_NAME, REMOTE_NAME, true);
  report.passed = true;
} finally {
  writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await browser.close();
}
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);

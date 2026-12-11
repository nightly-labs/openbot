import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { translateFor } from "@openbot/i18n";
import { createOpenBotLogger } from "@openbot/logging";
import type { RemoteRequestRecord } from "@openbot/team-client/sync-profile";
import { type Browser, chromium, type Page } from "playwright-core";
import { argument, WAIT_MS } from "./channel-e2e-support";
import { completeLines } from "./complete-lines";
import { assertMutationAllowed, connectToDevApp } from "./dev-automation/cdp-client";
import { type DevInstanceRecord, readDevInstanceRecords } from "./dev-automation/instance-registry";
import { resolveDevelopmentAppDataRoot } from "./development-state-paths";
import { delay, instrumentRemotePeer, literal, readSyncSink, signInDevHost } from "./remote-perf-support";

declare global {
  interface Window {
    __scheduleProbe?: {
      openedAt: number | null;
      shownAt: number | null;
      frames: number;
      blockedMs: number;
      longestFrameMs: number;
    };
  }
}

const NAME = "routine-schedule-perf";
const ROOT = resolve(import.meta.dirname, "..");
const SYNC_FILE = "dev-sync-profile.ndjson";
const QUIET_MS = 1_500;
const POLL_MS = 100;
const english = translateFor("en");
const logger = createOpenBotLogger(NAME);

const runs = Number(argument("runs") ?? "5");
assert.ok(Number.isInteger(runs) && runs >= 1, "--runs takes a whole number, 1 or more.");
const label = argument("label") ?? "current";
assert.match(label, /^\w[\w.-]*$/, "--label takes a file name, not a path.");
const OUT = resolve(ROOT, ".openbot-build", NAME);
const api = (argument("api") ?? "http://localhost:3100").replace(/\/$/, "");
const clients = new Set((argument("clients") ?? "web,desktop").split(","));
for (const client of clients) assert.ok(client === "web" || client === "desktop", `Unknown client: ${client}.`);
const webLatencyMs = Number(argument("latency") ?? "0");
assert.ok(Number.isInteger(webLatencyMs) && webLatencyMs >= 0, "--latency takes a whole number of milliseconds.");
const browserExecutable = argument("browser-executable");
const allowMutations = process.argv.includes("--allow-mutations");
const comparePath = argument("compare");
const hostName = argument("host-name") ?? "OpenBot Local Dev Host";

interface Sample {
  shownMs: number;
  completeMs: number;
  requests: number;
  calendarRequests: number;
  responseKb: number;
  blockedMs: number;
  longestFrameMs: number;
}

interface ClientReport {
  client: "web" | "desktop";
  latencyMs: number;
  downlinkKbps: number | null;
  samples: Sample[];
  median: Sample;
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.floor((sorted.length - 1) / 2)] ?? 0;
}

function medianSample(samples: readonly Sample[]): Sample {
  const of = (key: keyof Sample) => median(samples.map((sample) => sample[key]));
  return {
    shownMs: of("shownMs"),
    completeMs: of("completeMs"),
    requests: of("requests"),
    calendarRequests: of("calendarRequests"),
    responseKb: of("responseKb"),
    blockedMs: of("blockedMs"),
    longestFrameMs: of("longestFrameMs"),
  };
}

function railButton(page: Page, key: "app.rail.schedule" | "app.rail.usage" | "app.rail.more") {
  return page.getByRole("button", { name: english(key), exact: true }).first();
}

async function scheduleEntry(page: Page) {
  const onRail = railButton(page, "app.rail.schedule");
  if (await onRail.isVisible()) return onRail;
  await page
    .getByRole("button", { name: english("app.rail.more"), exact: true })
    .first()
    .click();
  return page.getByRole("menuitem", { name: english("app.rail.schedule") }).first();
}

async function pageNow(page: Page): Promise<number> {
  return page.evaluate(() => performance.timeOrigin + performance.now());
}

async function leaveSchedule(page: Page, quiet: (from: number) => Promise<RemoteRequestRecord[]>): Promise<void> {
  const from = await pageNow(page);
  if (await page.locator(".schedule-pane").count()) await railButton(page, "app.rail.usage").click();
  await page.locator(".schedule-pane").waitFor({ state: "detached", timeout: WAIT_MS });
  await quiet(from);
}

async function openSchedule(page: Page, quiet: (from: number) => Promise<RemoteRequestRecord[]>): Promise<Sample> {
  await leaveSchedule(page, quiet);
  const button = await (await scheduleEntry(page)).elementHandle({ timeout: WAIT_MS }).catch(async (error: unknown) => {
    await page.screenshot({ path: join(OUT, "failure.png") }).catch(() => undefined);
    throw error;
  });
  assert.ok(button, "The page rail has no Schedule button.");
  await page.evaluate((budget) => {
    const probe: NonNullable<Window["__scheduleProbe"]> = {
      openedAt: null,
      shownAt: null,
      frames: 0,
      blockedMs: 0,
      longestFrameMs: 0,
    };
    window.__scheduleProbe = probe;
    let last = performance.now();
    const tick = (now: number) => {
      const gap = now - last;
      last = now;
      probe.frames += 1;
      probe.blockedMs += Math.max(0, gap - budget);
      probe.longestFrameMs = Math.max(probe.longestFrameMs, gap);
      const pane = document.querySelector(".schedule-pane");
      if (probe.shownAt === null && pane && !pane.querySelector('[aria-busy="true"]')) probe.shownAt = now;
      if (window.__scheduleProbe === probe) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, 25);
  const openedWall = await page.evaluate(() => {
    const probe = window.__scheduleProbe;
    const wallOffset = performance.timeOrigin;
    document.addEventListener(
      "pointerdown",
      () => {
        if (probe && probe.openedAt === null) probe.openedAt = performance.now();
      },
      { capture: true, once: true },
    );
    return wallOffset + performance.now();
  });
  await button.click();
  await page
    .waitForFunction(() => window.__scheduleProbe?.shownAt != null, undefined, { timeout: WAIT_MS, polling: POLL_MS })
    .catch(async (error: unknown) => {
      await page.screenshot({ path: join(OUT, "failure.png") }).catch(() => undefined);
      throw error;
    });
  const records = await quiet(openedWall);
  const probe = await page.evaluate(() => {
    const value = window.__scheduleProbe;
    window.__scheduleProbe = undefined;
    return value ?? null;
  });
  assert.ok(probe && probe.openedAt !== null && probe.shownAt !== null, "The schedule probe recorded no open.");
  const lastEnd = Math.max(openedWall, ...records.map((record) => record.endedAt));
  return {
    shownMs: Math.round(probe.shownAt - probe.openedAt),
    completeMs: Math.round(Math.max(lastEnd - openedWall, probe.shownAt - probe.openedAt)),
    requests: records.length,
    calendarRequests: records.filter((record) => record.route.includes("routine-calendar")).length,
    responseKb: Math.round(records.reduce((sum, record) => sum + record.responseBytes, 0) / 102.4) / 10,
    blockedMs: Math.round(probe.blockedMs),
    longestFrameMs: Math.round(probe.longestFrameMs),
  };
}

async function quietFrom(
  read: () => Promise<{ records: RemoteRequestRecord[]; open: number }>,
  now: () => Promise<number>,
) {
  return async (from: number) => {
    const deadline = Date.now() + WAIT_MS * 4;
    for (;;) {
      const sink = await read();
      const mine = sink.records.filter((record) => record.startedAt >= from);
      const lastEnd = Math.max(from, ...mine.map((record) => record.endedAt));
      if (sink.open <= 0 && (await now()) - lastEnd >= QUIET_MS) return mine;
      if (Date.now() > deadline) throw new Error("The network of the client did not become quiet.");
      await delay(POLL_MS);
    }
  };
}

async function measure(page: Page, quiet: (from: number) => Promise<RemoteRequestRecord[]>, client: string) {
  const samples: Sample[] = [];
  for (let index = 0; index < runs; index += 1) {
    const sample = await openSchedule(page, quiet);
    logger.info(`${client} open ${index + 1}/${runs}: ${JSON.stringify(sample)}`);
    samples.push(sample);
  }
  await leaveSchedule(page, quiet);
  return samples;
}

async function webReport(): Promise<ClientReport> {
  const browser: Browser = await chromium.launch(
    browserExecutable ? { executablePath: browserExecutable } : { channel: "chrome" },
  );
  try {
    const sessionFile = join(OUT, "web-session.json");
    const saved = existsSync(sessionFile);
    const context = await browser.newContext({
      viewport: { width: 1440, height: 960 },
      ...(saved ? { storageState: sessionFile } : {}),
    });
    await instrumentRemotePeer(context, webLatencyMs);
    const page = await context.newPage();
    if (saved) await page.goto(`${api}/app`);
    else await signInDevHost(page, api, OUT);
    await page.waitForFunction(
      () => performance.getEntriesByName("openbot:remote-workspace-ready").length > 0,
      undefined,
      { timeout: WAIT_MS, polling: POLL_MS },
    );
    if (!saved) await context.storageState({ path: sessionFile });
    const quiet = await quietFrom(
      () => readSyncSink(page),
      () => pageNow(page),
    );
    await quiet(await pageNow(page));
    const samples = await measure(page, quiet, "web");
    return { client: "web", latencyMs: webLatencyMs, downlinkKbps: null, samples, median: medianSample(samples) };
  } finally {
    await browser.close();
  }
}

function isRequestRecord(value: unknown): value is RemoteRequestRecord {
  return (
    isDynamicRecord(value) &&
    isString(value.route) &&
    isString(value.method) &&
    (value.transport === "webrtc" || value.transport === "http") &&
    isNumber(value.startedAt) &&
    isNumber(value.endedAt) &&
    isNumber(value.requestBytes) &&
    isNumber(value.responseBytes)
  );
}

function readSyncFile(path: string): { records: RemoteRequestRecord[]; open: number; roundTripMs: number } {
  const records: RemoteRequestRecord[] = [];
  let started = 0;
  let roundTripMs = 0;
  for (const line of completeLines(existsSync(path) ? readFileSync(path, "utf8") : "")) {
    if (!line) continue;
    const value = JSON.parse(line);
    if (!isDynamicRecord(value)) continue;
    if (value.event === "process" && isNumber(value.roundTripMs)) roundTripMs = value.roundTripMs;
    else if (value.event === "start") started += 1;
    else if (value.event === "end" && isRequestRecord(value)) records.push(value);
  }
  return { records, open: started - records.length, roundTripMs };
}

function testClient(): DevInstanceRecord {
  const instances = readDevInstanceRecords().filter(
    (record) => record.service === "test-client" && resolve(record.projectRoot) === ROOT,
  );
  assert.equal(instances.length, 1, "Start `OPENBOT_DEV_SYNC_PROFILE=1 bun run dev:test-client` in this worktree.");
  const [instance] = instances;
  assert.ok(instance);
  return instance;
}

function clientEnvironment(pid: number): Record<string, string> {
  const text = execFileSync("ps", ["eww", "-o", "command=", "-p", String(pid)], { encoding: "utf8" });
  const found: Record<string, string> = {};
  for (const name of ["OPENBOT_DEV_RTT_MS", "OPENBOT_DEV_DOWNLINK_KBPS"]) {
    const match = new RegExp(`${name}=(\\d+)`).exec(text);
    if (match?.[1]) found[name] = match[1];
  }
  return found;
}

async function selectJoinedServer(page: Page): Promise<void> {
  const current = page.getByRole("button", { name: english("server.menu.open", { name: hostName }) }).first();
  if (await current.isVisible()) return;
  await page
    .getByRole("button", { name: new RegExp(`^${literal(english("server.menu.open", { name: "" }))}`) })
    .first()
    .click();
  await page.getByRole("menuitem", { name: hostName, exact: true }).first().click();
  await current.waitFor({ timeout: WAIT_MS });
}

async function desktopReport(): Promise<ClientReport> {
  const instance = testClient();
  assertMutationAllowed({
    command: "routine schedule perf desktop opens",
    allowMutations,
    instanceNamed: true,
    target: instance.instanceId,
  });
  const syncPath = join(resolveDevelopmentAppDataRoot(), instance.profile, SYNC_FILE);
  assert.ok(existsSync(syncPath), `${syncPath} is missing. Start the stack with OPENBOT_DEV_SYNC_PROFILE=1.`);
  const session = await connectToDevApp(instance.remoteDebuggingPort, logger, {
    expectedRendererPort: instance.rendererPort,
    ownerPid: instance.pid,
  });
  try {
    const page = session.page;
    await selectJoinedServer(page);
    const quiet = await quietFrom(
      async () => readSyncFile(syncPath),
      async () => Date.now(),
    );
    await quiet(Date.now());
    const samples = await measure(page, quiet, "desktop");
    const environment = clientEnvironment(instance.pid);
    return {
      client: "desktop",
      latencyMs: readSyncFile(syncPath).roundTripMs,
      downlinkKbps: environment.OPENBOT_DEV_DOWNLINK_KBPS ? Number(environment.OPENBOT_DEV_DOWNLINK_KBPS) : null,
      samples,
      median: medianSample(samples),
    };
  } finally {
    await session.close();
  }
}

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  const reports: ClientReport[] = [];
  if (clients.has("web")) reports.push(await webReport());
  if (clients.has("desktop")) reports.push(await desktopReport());
  const commit = execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: ROOT, encoding: "utf8" }).trim();
  const report = { label, commit, createdAt: new Date().toISOString(), reports };
  const file = join(OUT, `${label}.json`);
  writeFileSync(file, `${JSON.stringify(report, null, 2)}\n`);
  for (const entry of reports)
    logger.info(`${entry.client} at ${entry.latencyMs} ms: median ${JSON.stringify(entry.median)}`);
  if (comparePath) {
    const previous = JSON.parse(readFileSync(comparePath, "utf8"));
    for (const entry of reports) {
      const was = (Array.isArray(previous.reports) ? previous.reports : []).find(
        (item: unknown) => isDynamicRecord(item) && item.client === entry.client,
      )?.median;
      if (!isDynamicRecord(was) || !isNumber(was.shownMs)) continue;
      logger.info(
        `${entry.client}: shown ${(was.shownMs / entry.median.shownMs).toFixed(1)}x faster, requests ${was.requests} -> ${entry.median.requests}`,
      );
    }
  }
  logger.info(`Report: ${file}`);
}

main().then(
  () => process.exit(0),
  (error: unknown) => {
    logger.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  },
);

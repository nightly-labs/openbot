import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createInterface } from "node:readline";
import { Schema } from "effect";
import type { Page } from "playwright-core";
import { argument, connectChannelE2e, writeReport } from "./channel-e2e-support";
import { findBrowserProcessId } from "./dev-automation/cdp-client";

assert.equal(process.platform, "darwin", "This check needs macOS.");
const name = "screen-ask-open";
const runs = Number(argument("runs") ?? "6");
const label = argument("label") ?? "current";
const visibleLimitMs = Number(argument("visible-limit-ms") ?? "150");
const out = resolve(import.meta.dirname, `../.openbot-build/${name}/${label}`);
const source = resolve(import.meta.dirname, "screen-ask-open-probe.swift");
const probe = resolve(import.meta.dirname, `../.openbot-build/${name}/probe`);
mkdirSync(out, { recursive: true });
if (!existsSync(probe) || statSync(probe).mtimeMs < statSync(source).mtimeMs) {
  execFileSync("/usr/bin/swiftc", ["-O", source, "-o", probe], { stdio: "inherit" });
}

const ProbeReport = Schema.Struct({
  display: Schema.Tuple([Schema.Number, Schema.Number]),
  visibleMs: Schema.NullOr(Schema.Number),
  firstChangeMs: Schema.NullOr(Schema.Number),
  maxChanged: Schema.Number,
  settledChanged: Schema.Number,
  settledShift: Schema.Struct({ dx: Schema.Number, dy: Schema.Number, changed: Schema.Number }),
  frames: Schema.Array(Schema.Struct({ ms: Schema.Number, changed: Schema.Number })),
});
type ProbeReport = typeof ProbeReport.Type;
const decodeProbeReport = Schema.decodeUnknownSync(Schema.fromJsonString(ProbeReport));

const client = await connectChannelE2e(name);
const { page } = client;
page.setDefaultTimeout(10_000);
const browser = page.context().browser();
assert.ok(browser, "The CDP browser is missing.");
const session = await browser.newBrowserCDPSession();
const { processInfo } = await session.send("SystemInfo.getProcessInfo").finally(() => session.detach());
const appPid = findBrowserProcessId(processInfo);
assert.ok(appPid, "The app process is missing.");
const welcomeKey = "openbot:screen-ask-welcome";

const { target, savedWelcome } = await page.evaluate(async (key) => {
  const server = (await window.openbot.servers.list()).find((item) => item.active);
  if (!server) throw new Error("Select the development server.");
  const [agent] = await window.openbot.agent.listAgents(server.id);
  if (!agent) throw new Error("Create a development agent.");
  if (!(await window.openbot.computerUse.hasScreenRecordingAccess())) throw new Error("Allow Screen Recording.");
  const savedWelcome = localStorage.getItem(key);
  localStorage.setItem(key, "1");
  return { target: { serverId: server.id, agentId: agent.id }, savedWelcome };
}, welcomeKey);

function selectionPages(): Page[] {
  return page
    .context()
    .pages()
    .filter((item) => item.url().includes("surface=screen-ask"));
}

async function visibleSelection(): Promise<Page | undefined> {
  for (const candidate of selectionPages()) {
    const visible = await candidate
      .evaluate(() => document.querySelector("canvas.screen-ask-image:not([hidden])") !== null)
      .catch(() => false);
    if (visible) return candidate;
  }
}

async function standbyReady(): Promise<boolean> {
  for (const candidate of selectionPages()) {
    const waiting = await candidate
      .evaluate(() => document.querySelector("canvas.screen-ask-image[hidden]") !== null)
      .catch(() => false);
    if (waiting) return true;
  }
  return false;
}

async function waitForStandby(): Promise<boolean> {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    if (await standbyReady()) return true;
    await page.waitForTimeout(100);
  }
  return false;
}

async function measure(run: number): Promise<ProbeReport> {
  const child = spawn(probe, [String(appPid), resolve(out, `run-${run}`)], { stdio: ["pipe", "pipe", "inherit"] });
  const lines = createInterface({ input: child.stdout });
  const iterator = lines[Symbol.asyncIterator]();
  const first = await iterator.next();
  assert.equal(first.value, "ready", "The probe did not start.");
  child.stdin.write("go\n");
  await page.evaluate((value) => window.openbot.screenAsk.open(value), target);
  const result = await iterator.next();
  assert.ok(typeof result.value === "string", "The probe did not report.");
  return decodeProbeReport(result.value);
}

async function dismiss(): Promise<void> {
  const deadline = Date.now() + 5_000;
  let picker = await visibleSelection();
  while (!picker && Date.now() < deadline) {
    await page.waitForTimeout(50);
    picker = await visibleSelection();
  }
  if (picker) await picker.keyboard.press("Escape").catch(() => undefined);
  while ((await visibleSelection()) && Date.now() < deadline) await page.waitForTimeout(50);
  assert.equal(await visibleSelection(), undefined, "The selection window did not close.");
}

const results: (Omit<ProbeReport, "frames"> & { run: number; standby: boolean })[] = [];
try {
  await waitForStandby();
  await page.evaluate((value) => window.openbot.screenAsk.open(value), target);
  await dismiss();
  for (let run = 0; run < runs; run++) {
    const standby = await waitForStandby();
    const { frames, ...report } = await measure(run);
    writeFileSync(resolve(out, `run-${run}`, "frames.json"), `${JSON.stringify(frames)}\n`);
    results.push({ run, standby, ...report });
    process.stdout.write(
      `run ${run}${standby ? " (standby)" : ""}: visible ${report.visibleMs} ms, first change ${report.firstChangeMs} ms, max change ${(report.maxChanged * 100).toFixed(2)}%, settled ${(report.settledChanged * 100).toFixed(2)}%, shift ${report.settledShift.dx},${report.settledShift.dy}\n`,
    );
    await dismiss();
  }
} finally {
  await page.evaluate(
    ({ key, value }) => {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    },
    { key: welcomeKey, value: savedWelcome },
  );
}

const visibleOf = (items: typeof results) =>
  items.map((item) => item.visibleMs ?? Number.POSITIVE_INFINITY).sort((a, b) => a - b);
const visible = visibleOf(results);
const warm = visibleOf(results.filter((item) => item.standby));
const median = (values: number[]) => values[Math.floor(values.length / 2)] ?? Number.POSITIVE_INFINITY;
const summary = {
  label,
  runs,
  standbyRuns: warm.length,
  visibleMedianMs: median(visible),
  visibleWarmMedianMs: median(warm),
  visibleMaxMs: visible.at(-1),
  maxChanged: Math.max(...results.map((item) => item.maxChanged)),
  maxSettledChanged: Math.max(...results.map((item) => item.settledChanged)),
  shifted: results.some((item) => item.settledShift.dx !== 0 || item.settledShift.dy !== 0),
};
const passed = summary.visibleWarmMedianMs <= visibleLimitMs && summary.maxChanged < 0.02 && !summary.shifted;
const path = writeReport(`${name}/${label}`, { passed, summary, results });
process.stdout.write(`${JSON.stringify(summary)}\nreport: ${path}\n`);
await client.close();
process.exit(passed ? 0 : 1);

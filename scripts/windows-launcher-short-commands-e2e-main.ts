import { type ChildProcess, spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { monitorEventLoopDelay, performance } from "node:perf_hooks";
import { Effect } from "effect";
import { app } from "electron";
import { forgetWindowsLookups, resolvePiCli, windowsWhere } from "../src/backend/cli";
import type { ProcessLaunch } from "../src/backend/process-launch";
import { setWindowsProcessTreeLauncher, stopWindowsProcessTree } from "../src/backend/windows-process-tree";
import { forkProcessLauncherHost, ProcessLauncher } from "../src/main/process-launcher";

const reportPath = process.env.SHORT_COMMANDS_E2E_REPORT ?? "";
const hostPath = process.env.SHORT_COMMANDS_E2E_HOST ?? "";
const PROBE = "openbot-where-probe";
const MISSING_PROBE = "openbot-missing-probe";
const GONE_DEADLINE_MS = 10_000;

const TREE_PROGRAM = `
const { spawn } = require("node:child_process");
const grandchild = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "ignore", env: process.env });
process.stdout.write(String(grandchild.pid) + "\\n");
setInterval(() => {}, 1000);
`;

type Source = "launcher" | "fallback" | "execFile";
const SOURCES: readonly Source[] = ["launcher", "fallback", "execFile"];

interface LaunchRecord {
  readonly command: string;
  readonly args: readonly string[];
}

function recording(launch: ProcessLaunch, records: LaunchRecord[]): ProcessLaunch {
  return (options) => {
    records.push({ command: options.command, args: [...options.args] });
    return launch(options);
  };
}

function toolLaunches(records: readonly LaunchRecord[], tool: string): number {
  return records.filter((record) => record.command.toLowerCase().endsWith(tool)).length;
}

async function measured<A>(work: () => Promise<A>) {
  const delay = monitorEventLoopDelay({ resolution: 1 });
  delay.enable();
  const started = performance.now();
  const value = await work();
  const durationMs = Number((performance.now() - started).toFixed(3));
  delay.disable();
  return { value, durationMs, maxEventLoopDelayMs: Number((delay.max / 1e6).toFixed(3)) };
}

async function whereCase(launch: ProcessLaunch | undefined, path: string | null) {
  const records: LaunchRecord[] = [];
  const launchProcess = launch ? recording(launch, records) : undefined;
  forgetWindowsLookups();
  const found = await measured(() => windowsWhere(PROBE, path, launchProcess));
  const missing = await measured(() => windowsWhere(MISSING_PROBE, path, launchProcess));
  const missingAgain = await windowsWhere(MISSING_PROBE, path, launchProcess);
  forgetWindowsLookups();
  return {
    found: found.value,
    foundDurationMs: found.durationMs,
    foundMaxEventLoopDelayMs: found.maxEventLoopDelayMs,
    missing: missing.value,
    missingAgain,
    missingMaxEventLoopDelayMs: missing.maxEventLoopDelayMs,
    whereLaunches: toolLaunches(records, "where.exe"),
  };
}

function processGone(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return false;
  } catch (error) {
    return error instanceof Error && "code" in error && error.code === "ESRCH";
  }
}

async function waitUntilGone(pid: number): Promise<boolean> {
  const deadline = Date.now() + GONE_DEADLINE_MS;
  while (Date.now() < deadline) {
    if (processGone(pid)) return true;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return processGone(pid);
}

function firstLine(child: ChildProcess): Promise<string> {
  return new Promise((resolve, reject) => {
    let text = "";
    child.once("error", reject);
    child.stdout?.on("data", (chunk: Buffer) => {
      text += chunk.toString();
      const end = text.indexOf("\n");
      if (end >= 0) resolve(text.slice(0, end).trim());
    });
  });
}

async function taskkillCase(launch: ProcessLaunch | null) {
  const records: LaunchRecord[] = [];
  setWindowsProcessTreeLauncher(launch ? recording(launch, records) : null);
  const child = spawn(process.execPath, ["-e", TREE_PROGRAM], {
    env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" },
    stdio: ["ignore", "pipe", "ignore"],
    windowsHide: true,
  });
  const grandchildPid = Number(await firstLine(child));
  const stop = await measured(() => Effect.runPromise(stopWindowsProcessTree(child)));
  setWindowsProcessTreeLauncher(null);
  const grandchildGone = await waitUntilGone(grandchildPid);
  if (!grandchildGone) process.kill(grandchildPid, "SIGKILL");
  return {
    childExit: { code: child.exitCode, signal: child.signalCode },
    childStopped: child.exitCode !== null || child.signalCode !== null,
    grandchildGone,
    durationMs: stop.durationMs,
    maxEventLoopDelayMs: stop.maxEventLoopDelayMs,
    taskkillLaunches: toolLaunches(records, "taskkill.exe"),
    taskkillArgs: records.find((record) => record.command.toLowerCase().endsWith("taskkill.exe"))?.args ?? null,
    expectedArgs: ["/pid", String(child.pid), "/T", "/F"],
  };
}

async function resolverCase(launch: ProcessLaunch) {
  if (process.platform !== "win32") return null;
  const records: LaunchRecord[] = [];
  forgetWindowsLookups();
  await Effect.runPromise(
    Effect.result(resolvePiCli({ bundledExecutable: null, launchProcess: recording(launch, records) })),
  );
  forgetWindowsLookups();
  return { whereLaunches: toolLaunches(records, "where.exe") };
}

async function withProbe<A>(work: (folder: string | null) => Promise<A>): Promise<A> {
  if (process.platform !== "win32") return work(null);
  const folder = await mkdtemp(join(tmpdir(), "openbot where probe "));
  await writeFile(join(folder, `${PROBE}.cmd`), "@echo off\r\n");
  try {
    return await work(folder);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

async function run() {
  const hostStarts: number[] = [];
  const launcher = new ProcessLauncher(() => {
    hostStarts.push(Date.now());
    return forkProcessLauncherHost(hostPath);
  });
  const failingLauncher = new ProcessLauncher(() => {
    throw new Error("host start refused in this test");
  });
  const launches: Record<Source, ProcessLaunch | undefined> = {
    launcher: launcher.launch,
    fallback: failingLauncher.launch,
    execFile: undefined,
  };

  const where: Partial<Record<Source, Awaited<ReturnType<typeof whereCase>>>> = {};
  const taskkill: Partial<Record<Source, Awaited<ReturnType<typeof taskkillCase>>>> = {};
  await withProbe(async (folder) => {
    for (const source of SOURCES) where[source] = await whereCase(launches[source], folder);
  });
  for (const source of SOURCES) taskkill[source] = await taskkillCase(launches[source] ?? null);
  const resolver = await resolverCase(launcher.launch);

  launcher.dispose();
  failingLauncher.dispose();

  await writeFile(
    reportPath,
    JSON.stringify(
      {
        platform: process.platform,
        arch: process.arch,
        electron: process.versions.electron,
        standIn: process.platform !== "win32",
        hostStarts: hostStarts.length,
        where,
        taskkill,
        resolver,
      },
      null,
      2,
    ),
  );
}

if (process.platform === "darwin") app.dock?.hide();
app
  .whenReady()
  .then(run)
  .then(
    () => app.exit(0),
    async (error: unknown) => {
      await writeFile(reportPath, JSON.stringify({ failure: String(error instanceof Error ? error.stack : error) }));
      app.exit(1);
    },
  );

import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import { Effect } from "effect";
import { app } from "electron";
import type { LaunchedProcess, ProcessLaunchOptions } from "../src/backend/process-launch";
import { stopWindowsProcessTree } from "../src/backend/windows-process-tree";
import { forkProcessLauncherHost, ProcessLauncher, type ProcessLauncherHost } from "../src/main/process-launcher";
import { runOutputCases } from "./process-launcher-e2e-output";

const reportPath = process.env.PROCESS_LAUNCHER_E2E_REPORT ?? "";
const hostPath = process.env.PROCESS_LAUNCHER_E2E_HOST ?? "";
const SPAWN_SAMPLES = 20;
const LARGE_OUTPUT_BYTES = 5 * 1024 * 1024;

const ECHO_PROGRAM = `
let input = "";
process.stdin.on("data", (chunk) => { input += chunk; process.stdout.write(String(chunk).toUpperCase()); });
process.stdin.on("end", () => { process.stderr.write("stderr:" + input.length); process.exit(7); });
`;
const WAIT_PROGRAM =
  "process.stdout.write('started'); process.stdin.on('end', () => process.exit(0)); process.stdin.resume();";
const LARGE_OUTPUT_PROGRAM = `process.stdout.write(Buffer.alloc(${LARGE_OUTPUT_BYTES}, 97), () => process.exit(0));`;
const EXIT_PROGRAM = "process.stdout.write('again'); process.exit(3);";
const FIRST_BYTE_PROGRAM = "process.stdout.write('x'); process.exit(0);";
const ORPHAN_HOLD_MS = 30_000;
const ORPHAN_HOLDER = `setTimeout(() => {}, ${ORPHAN_HOLD_MS});`;
const ORPHAN_PARENT = `
const { spawn } = require("node:child_process");
const holder = spawn(process.execPath, ["-e", ${JSON.stringify(ORPHAN_HOLDER)}], { stdio: "inherit", detached: true, env: process.env });
process.stderr.write("holder:" + holder.pid);
holder.unref();
process.exit(0);
`;
const ORPHAN_PIPE_PROGRAM = `
const { spawn } = require("node:child_process");
spawn(process.execPath, ["-e", ${JSON.stringify(ORPHAN_PARENT)}], { stdio: "inherit", env: process.env }).once("exit", () => process.stdout.write("started"));
process.stdin.resume();
`;

function nodeProgram(source: string): ProcessLaunchOptions {
  return {
    command: process.execPath,
    args: ["-e", source],
    env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" },
  };
}

interface Outcome {
  stdout: string;
  stdoutBytes: number;
  stderr: string;
  exit: { code: number | null; signal: NodeJS.Signals | null } | null;
  error: { message: string; code: string | null } | null;
  exitAfterError: boolean;
}

function settle(child: LaunchedProcess, settleAfterErrorMs = 300): Promise<Outcome> {
  const outcome: Outcome = { stdout: "", stdoutBytes: 0, stderr: "", exit: null, error: null, exitAfterError: false };
  child.stdout.on("data", (chunk: Buffer) => {
    outcome.stdoutBytes += chunk.length;
    if (outcome.stdout.length < 4096) outcome.stdout += chunk.toString();
  });
  child.stderr.on("data", (chunk: Buffer) => {
    outcome.stderr += chunk.toString();
  });
  return new Promise((resolve) => {
    child.once("exit", (code, signal) => {
      outcome.exit = { code, signal };
      if (outcome.error) outcome.exitAfterError = true;
      resolve(outcome);
    });
    child.once("error", (error) => {
      outcome.error = { message: error.message, code: "code" in error ? String(error.code) : null };
      setTimeout(() => resolve(outcome), settleAfterErrorMs);
    });
  });
}

function firstOutput(child: LaunchedProcess): Promise<void> {
  return new Promise((resolve) => child.stdout.once("data", () => resolve()));
}

function percentile(samples: number[], q: number): number {
  const sorted = [...samples].sort((a, b) => a - b);
  return Number((sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] ?? 0).toFixed(3));
}

function summary(samples: number[]) {
  return {
    n: samples.length,
    p50: percentile(samples, 0.5),
    p95: percentile(samples, 0.95),
    max: percentile(samples, 1),
  };
}

async function measureSpawns(start: (options: ProcessLaunchOptions) => LaunchedProcess) {
  const blocking: number[] = [];
  const firstByte: number[] = [];
  for (let index = 0; index < SPAWN_SAMPLES; index += 1) {
    const before = performance.now();
    const child = start(nodeProgram(FIRST_BYTE_PROGRAM));
    blocking.push(performance.now() - before);
    const done = settle(child);
    await firstOutput(child);
    firstByte.push(performance.now() - before);
    await done;
  }
  return { mainThreadBlockingMs: summary(blocking), firstOutputMs: summary(firstByte) };
}

function directSpawn(options: ProcessLaunchOptions): LaunchedProcess {
  return spawn(options.command, [...options.args], {
    env: options.env,
    stdio: ["pipe", "pipe", "pipe"],
    windowsHide: true,
  });
}

function processAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function closeWithin(child: LaunchedProcess, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(false), timeoutMs);
    child.once("close", () => {
      clearTimeout(timer);
      resolve(true);
    });
  });
}

async function stopWithOrphanPipe(start: (options: ProcessLaunchOptions) => LaunchedProcess) {
  const child = start(nodeProgram(ORPHAN_PIPE_PROGRAM));
  const done = settle(child);
  await firstOutput(child);
  const before = performance.now();
  await Effect.runPromise(
    process.platform === "win32" ? stopWindowsProcessTree(child) : Effect.sync(() => child.kill("SIGKILL")),
  );
  const outcome = await done;
  const stopMs = Number((performance.now() - before).toFixed(1));
  const holderPid = Number(/holder:(\d+)/.exec(outcome.stderr)?.[1] ?? Number.NaN);
  const holderAliveAtStop = Number.isInteger(holderPid) && processAlive(holderPid);
  const closed = closeWithin(child, 10_000);
  if (holderAliveAtStop) process.kill(holderPid);
  return { exit: outcome.exit, stopMs, holderAliveAtStop, closedAfterHolder: await closed, holdMs: ORPHAN_HOLD_MS };
}

async function run() {
  const hosts: ProcessLauncherHost[] = [];
  const launcher = new ProcessLauncher(() => {
    const host = forkProcessLauncherHost(hostPath);
    hosts.push(host);
    return host;
  });

  const echoChild = launcher.launch(nodeProgram(ECHO_PROGRAM));
  const echoDone = settle(echoChild);
  echoChild.stdin.write("hello ");
  echoChild.stdin.end("launcher");
  const echo = await echoDone;

  const waitChild = launcher.launch(nodeProgram(WAIT_PROGRAM));
  const waitDone = settle(waitChild);
  await firstOutput(waitChild);
  const killAccepted = waitChild.kill("SIGTERM");
  const kill = { ...(await waitDone), killAccepted, killedFlag: waitChild.killed };

  const missing = await settle(
    launcher.launch({ command: "/openbot-missing/program", args: [], env: { ...process.env } }),
  );

  const large = await settle(launcher.launch(nodeProgram(LARGE_OUTPUT_PROGRAM)));

  const orphanChild = launcher.launch(nodeProgram(WAIT_PROGRAM));
  const orphanDone = settle(orphanChild);
  await firstOutput(orphanChild);
  hosts.at(-1)?.kill();
  const hostLoss = await orphanDone;
  const afterHostLoss = await settle(launcher.launch(nodeProgram(EXIT_PROGRAM)));

  const failingLauncher = new ProcessLauncher(() => {
    throw new Error("host start refused in this test");
  });
  const fallbackChild = failingLauncher.launch(nodeProgram(ECHO_PROGRAM));
  const fallbackDone = settle(fallbackChild);
  fallbackChild.stdin.end("fallback");
  const fallback = await fallbackDone;

  const output = await runOutputCases(launcher.launch, failingLauncher.launch);
  const orphanPipe = {
    launcher: await stopWithOrphanPipe(launcher.launch),
    direct: await stopWithOrphanPipe(failingLauncher.launch),
  };

  const launcherTiming = await measureSpawns(launcher.launch);
  const directTiming = await measureSpawns(directSpawn);

  launcher.dispose();
  failingLauncher.dispose();

  writeFileSync(
    reportPath,
    JSON.stringify(
      {
        platform: process.platform,
        arch: process.arch,
        electron: process.versions.electron,
        hostStarts: hosts.length,
        echo,
        kill,
        missing,
        large: { ...large, stdout: undefined, expectedBytes: LARGE_OUTPUT_BYTES },
        hostLoss,
        afterHostLoss,
        fallback,
        output,
        orphanPipe,
        timing: { launcher: launcherTiming, direct: directTiming },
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
    (error: unknown) => {
      writeFileSync(reportPath, JSON.stringify({ failure: String(error instanceof Error ? error.stack : error) }));
      app.exit(1);
    },
  );

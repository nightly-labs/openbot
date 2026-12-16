import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import { Effect, Fiber, Result } from "effect";
import { app } from "electron";
import { PiProcessClosedError, PiRpc } from "../src/backend/pi-rpc";
import type { LaunchedProcess, ProcessLaunch, ProcessLaunchOptions } from "../src/backend/process-launch";
import { launchedProcessOutput } from "../src/backend/process-launch-output";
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
holder.unref();
process.stderr.write("holder:" + holder.pid, () => process.exit(0));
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

async function readWithOrphanPipe(start: ProcessLaunch, cancel = false) {
  const probe = nodeProgram(`process.stdout.write("probe complete");\n${ORPHAN_PARENT}`);
  const child = start(probe);
  const exited = new Promise<void>((resolve) => child.once("exit", () => resolve()));
  const closed = closeWithin(child, 5_000);
  let errorText = "";
  child.stderr.on("data", (chunk: Buffer) => {
    errorText += chunk.toString();
  });
  const read = Effect.runFork(launchedProcessOutput(() => child, { ...probe, timeoutMs: 5_000 }));
  await exited;
  const exitTime = performance.now();
  const output = cancel
    ? await Effect.runPromise(Fiber.interrupt(read)).then(() => null)
    : await Effect.runPromise(Fiber.join(read));
  const waitMs = Math.round(performance.now() - exitTime);
  const pipesClosed = await closed;
  const holder = Number(/holder:(\d+)/.exec(errorText)?.[1]);
  const holderAlive = Number.isInteger(holder) && processAlive(holder);
  if (holderAlive) process.kill(holder);
  return {
    waitMs,
    pipesClosed,
    holderAlive,
    intact: cancel || (output?.stdout === "probe complete" && output.stderr === errorText),
  };
}

async function piWithOrphanPipe() {
  const source = `
const commands = [];
require("node:readline").createInterface({input:process.stdin}).on("line", (line) => {
  commands.push(JSON.parse(line));
  if (commands.length !== 2) return;
  const holder = require("node:child_process").spawn(process.execPath, ["-e", ${JSON.stringify(ORPHAN_HOLDER)}], {stdio:"inherit",detached:true});
  holder.unref();
  const record = {type:"response",id:commands[0].id,success:true,data:{holder:holder.pid}};
  process.stderr.write("final diagnostic", () => process.stdout.write(JSON.stringify(record)+"\\n", () => process.exit(0)));
});
`;
  const rpc = new PiRpc((text) => text);
  const diagnostics: string[] = [];
  let exits = 0;
  rpc.on("diagnostic", (message) => diagnostics.push(message));
  rpc.on("exit", () => {
    exits += 1;
  });
  rpc.start({ command: process.execPath, args: ["-e", source], windowsVerbatimArguments: false }, process.cwd(), {
    ...process.env,
    ELECTRON_RUN_AS_NODE: "1",
  });
  try {
    const [answer, pending] = await Promise.all([
      Effect.runPromise(rpc.request({ type: "get_state" }, 5_000)),
      Effect.runPromise(Effect.result(rpc.request({ type: "get_messages" }, 5_000))),
    ]);
    const holder = Number(answer.holder);
    const holderAlive = Number.isInteger(holder) && processAlive(holder);
    if (holderAlive) process.kill(holder);
    return {
      holderAlive,
      exits,
      diagnostic: diagnostics.some((line) => line.includes("final diagnostic")),
      closed: Result.isFailure(pending) && pending.failure.cause instanceof PiProcessClosedError,
    };
  } finally {
    await Effect.runPromise(rpc.stop());
  }
}

async function cancelBeforeReady(fallback: boolean) {
  const ready = Promise.withResolvers<() => void>();
  const launcher = new ProcessLauncher(() => {
    const host = forkProcessLauncherHost(hostPath);
    return {
      ...host,
      onEvent: (listener) =>
        host.onEvent((event) => {
          if (event.kind === "ready") ready.resolve(() => (fallback ? host.kill() : listener(event)));
          else listener(event);
        }),
    };
  });
  try {
    const probe = nodeProgram(FIRST_BYTE_PROGRAM);
    const expired = launcher.launch(probe);
    const expiredClosed = closeWithin(expired, 5_000);
    const timeout = await Effect.runPromise(
      Effect.result(launchedProcessOutput(() => expired, { ...probe, timeoutMs: 20 })),
    );
    const cancelled = launcher.launch(probe);
    const cancelledClosed = closeWithin(cancelled, 5_000);
    cancelled.kill("SIGKILL");
    const retry = launcher.launch(probe);
    const done = Effect.runPromise(launchedProcessOutput(() => retry, { ...probe, timeoutMs: 5_000 }));
    const start = await ready.promise;
    start();
    const output = await done;
    return {
      timedOut: Result.isFailure(timeout),
      closed: (await expiredClosed) && (await cancelledClosed),
      expiredSignal: expired.signalCode,
      cancelledSignal: cancelled.signalCode,
      started: [expired, cancelled, retry].filter((child) => child.pid !== undefined).length,
      retryOutput: output.stdout,
    };
  } finally {
    launcher.dispose();
  }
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
  const pending = { launcher: await cancelBeforeReady(false), fallback: await cancelBeforeReady(true) };
  const orphanPipe = {
    launcher: await stopWithOrphanPipe(launcher.launch),
    direct: await stopWithOrphanPipe(failingLauncher.launch),
    read: await readWithOrphanPipe(launcher.launch),
    fallbackRead: await readWithOrphanPipe(failingLauncher.launch),
    cancelled: await readWithOrphanPipe(launcher.launch, true),
    pi: await piWithOrphanPipe(),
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
        pending,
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

import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { isBoolean, isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { Effect, Result } from "effect";
import { forgetWindowsLookups, resolvePiCli, windowsLauncherScriptTarget } from "../src/backend/cli";
import type { ProcessLaunch } from "../src/backend/process-launch";
import { launchedProcessOutput } from "../src/backend/process-launch-output";

const execFileAsync = promisify(execFile);
const MISSING_PROGRAM = "/openbot-missing/program";
const TIMEOUT_MS = 500;
const MAX_BUFFER_BYTES = 1000;
const LAUNCHER_SCRIPT_VERSION = "4.5.6";

export interface OutputCase {
  stdout: string;
  stderr: string;
  message: string | null;
  code: string | number | null;
  signal: string | null;
  killed: boolean | null;
  syscall: string | null;
  cmd: string | null;
}

export interface OutputCases {
  success: OutputCase;
  exitFailure: OutputCase;
  timeout: OutputCase;
  missing: OutputCase;
  maxBuffer: OutputCase;
}

interface LauncherScriptSource {
  output: OutputCase;
  cliVersion: string | null;
}

interface LauncherScriptReport {
  launcher: LauncherScriptSource;
  fallback: LauncherScriptSource;
  execFile: LauncherScriptSource;
}

export interface OutputReport {
  launcher: OutputCases;
  fallback: OutputCases;
  execFile: OutputCases;
  launcherScript: LauncherScriptReport | null;
}

interface CaseInput {
  command: string;
  args: readonly string[];
  env: NodeJS.ProcessEnv;
  timeoutMs?: number;
  maxBuffer?: number;
  windowsVerbatimArguments?: boolean;
}

function nodeProgram(source: string, extra: Partial<CaseInput> = {}): CaseInput {
  return {
    command: process.execPath,
    args: ["-e", source],
    env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" },
    ...extra,
  };
}

const CASE_NAMES = ["success", "exitFailure", "timeout", "missing", "maxBuffer"] as const;

const CASES: Record<keyof OutputCases, CaseInput> = {
  success: nodeProgram("process.stdout.write('version 1.2.3\\n'); process.stderr.write('note');"),
  exitFailure: nodeProgram("process.stdout.write('partial'); process.stderr.write('bad input'); process.exit(5);"),
  timeout: nodeProgram("setInterval(() => {}, 1000);", { timeoutMs: TIMEOUT_MS }),
  missing: { command: MISSING_PROGRAM, args: ["--version"], env: { ...process.env } },
  maxBuffer: nodeProgram("process.stdout.write('a'.repeat(4000));", { maxBuffer: MAX_BUFFER_BYTES }),
};

const isCode = (item: unknown): item is string | number => isString(item) || isNumber(item);

function field<T>(value: unknown, key: string, guard: (item: unknown) => item is T): T | null {
  if (!isDynamicRecord(value)) return null;
  const item = value[key];
  return guard(item) ? item : null;
}

function successCase(output: { stdout: string; stderr: string }): OutputCase {
  return {
    stdout: output.stdout,
    stderr: output.stderr,
    message: null,
    code: null,
    signal: null,
    killed: null,
    syscall: null,
    cmd: null,
  };
}

function failureCase(error: unknown): OutputCase {
  return {
    stdout: field(error, "stdout", isString) ?? "",
    stderr: field(error, "stderr", isString) ?? "",
    message: error instanceof Error ? error.message : String(error),
    code: field(error, "code", isCode),
    signal: field(error, "signal", isString),
    killed: field(error, "killed", isBoolean),
    syscall: field(error, "syscall", isString),
    cmd: field(error, "cmd", isString),
  };
}

async function launchedCase(launch: ProcessLaunch, input: CaseInput): Promise<OutputCase> {
  const result = await Effect.runPromise(Effect.result(launchedProcessOutput(launch, input)));
  return Result.isSuccess(result) ? successCase(result.success) : failureCase(result.failure.cause);
}

async function execFileCase(input: CaseInput): Promise<OutputCase> {
  try {
    return successCase(
      await execFileAsync(input.command, input.args, {
        encoding: "utf8",
        env: input.env,
        windowsHide: true,
        ...(input.timeoutMs === undefined ? {} : { timeout: input.timeoutMs }),
        ...(input.maxBuffer === undefined ? {} : { maxBuffer: input.maxBuffer }),
        ...(input.windowsVerbatimArguments ? { windowsVerbatimArguments: true } : {}),
      }),
    );
  } catch (error) {
    return failureCase(error);
  }
}

async function runCases(run: (input: CaseInput) => Promise<OutputCase>): Promise<OutputCases> {
  return {
    success: await run(CASES.success),
    exitFailure: await run(CASES.exitFailure),
    timeout: await run(CASES.timeout),
    missing: await run(CASES.missing),
    maxBuffer: await run(CASES.maxBuffer),
  };
}

async function cliVersion(script: string, launch: ProcessLaunch | undefined): Promise<string | null> {
  forgetWindowsLookups();
  const result = await Effect.runPromise(
    Effect.result(resolvePiCli({ systemCandidates: [script], bundledExecutable: null, launchProcess: launch })),
  );
  return Result.isSuccess(result) ? result.success.version : null;
}

async function launcherScriptSource(
  script: string,
  run: (input: CaseInput) => Promise<OutputCase>,
  launch: ProcessLaunch | undefined,
): Promise<LauncherScriptSource> {
  return {
    output: await run({ ...windowsLauncherScriptTarget(script, ["--version"]), env: { ...process.env } }),
    cliVersion: await cliVersion(script, launch),
  };
}

async function runLauncherScriptCases(
  launch: ProcessLaunch,
  fallbackLaunch: ProcessLaunch,
): Promise<LauncherScriptReport | null> {
  if (process.platform !== "win32") return null;
  const folder = await mkdtemp(join(tmpdir(), "openbot launcher script "));
  const script = join(folder, "pi.cmd");
  try {
    await writeFile(script, `@echo off\r\necho pi ${LAUNCHER_SCRIPT_VERSION} %*\r\n`);
    return {
      launcher: await launcherScriptSource(script, (input) => launchedCase(launch, input), launch),
      fallback: await launcherScriptSource(script, (input) => launchedCase(fallbackLaunch, input), fallbackLaunch),
      execFile: await launcherScriptSource(script, execFileCase, undefined),
    };
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

export async function runOutputCases(launch: ProcessLaunch, fallbackLaunch: ProcessLaunch): Promise<OutputReport> {
  return {
    launcher: await runCases((input) => launchedCase(launch, input)),
    fallback: await runCases((input) => launchedCase(fallbackLaunch, input)),
    execFile: await runCases(execFileCase),
    launcherScript: await runLauncherScriptCases(launch, fallbackLaunch),
  };
}

const COMPARED_FIELDS: readonly (keyof OutputCase)[] = [
  "stdout",
  "stderr",
  "message",
  "code",
  "signal",
  "killed",
  "syscall",
  "cmd",
];

function differences(actual: OutputCase, expected: OutputCase): string[] {
  return COMPARED_FIELDS.filter((key) => actual[key] !== expected[key]).map(
    (key) => `${key}: ${JSON.stringify(actual[key])} != ${JSON.stringify(expected[key])}`,
  );
}

export function outputChecks(report: OutputReport): Array<[string, boolean, string[]]> {
  const checks: Array<[string, boolean, string[]]> = [];
  for (const source of ["launcher", "fallback"] as const) {
    for (const name of CASE_NAMES) {
      const diff = differences(report[source][name], report.execFile[name]);
      checks.push([`launchedProcessOutput (${source}) ${name} matches execFile`, diff.length === 0, diff]);
    }
  }
  const scripts = report.launcherScript;
  if (scripts) {
    for (const source of ["launcher", "fallback"] as const) {
      const diff = differences(scripts[source].output, scripts.execFile.output);
      checks.push([
        `launchedProcessOutput (${source}) cmd.exe launcher script matches execFile`,
        diff.length === 0,
        diff,
      ]);
    }
    checks.push([
      "a cmd.exe launcher script gets its arguments",
      scripts.launcher.output.stdout.trim() === `pi ${LAUNCHER_SCRIPT_VERSION} --version`,
      [],
    ]);
    for (const source of ["launcher", "fallback", "execFile"] as const) {
      checks.push([
        `the CLI version read (${source}) reads a cmd.exe launcher script`,
        scripts[source].cliVersion === LAUNCHER_SCRIPT_VERSION,
        [],
      ]);
    }
  }
  const { launcher } = report;
  checks.push(
    ["success gives stdout", launcher.success.stdout === "version 1.2.3\n", []],
    ["a non-zero exit gives its code and stderr", launcher.exitFailure.code === 5, []],
    ["a timeout kills the program", launcher.timeout.killed === true && launcher.timeout.signal === "SIGTERM", []],
    [
      "a missing program gives spawn error fields",
      launcher.missing.code === "ENOENT" && launcher.missing.syscall === `spawn ${MISSING_PROGRAM}`,
      [],
    ],
    [
      "too much output stops at maxBuffer",
      launcher.maxBuffer.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER" &&
        launcher.maxBuffer.stdout.length === MAX_BUFFER_BYTES,
      [],
    ],
  );
  return checks;
}

import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createOpenBotLogger } from "@openbot/logging";
import electronPath from "electron";
import { completeLines } from "./complete-lines";

const NAME = "main-stall-stack-e2e";
const logger = createOpenBotLogger(NAME);
const ROOT = join(import.meta.dirname, "..");
const BUILD_DIRECTORY = join(ROOT, ".openbot-build", NAME);
const BUNDLE_DIRECTORY = join(BUILD_DIRECTORY, "bundle");
const SCENARIOS = ["stall", "memory", "quiet"] as const;
const MAX_PAUSE_COST_MS = 2_000;
const BLOCK_MS = 5_000;

type Scenario = (typeof SCENARIOS)[number];

interface Check {
  name: string;
  expected: string;
  actual: string;
  pass: boolean;
}

interface ProcessResult {
  blockedMs: number;
  recorded: boolean;
  ticksAtRecord: number;
  ticksAfter: number;
}

interface StackRecord {
  trigger?: string;
  failed?: string;
  samples?: { paused?: false; heapUsedMb?: number; frames?: string[] }[];
}

const checks: Check[] = [];

function check(name: string, expected: unknown, actual: unknown): void {
  checks.push({ name, expected: String(expected), actual: String(actual), pass: String(expected) === String(actual) });
}

async function buildBundles(): Promise<{ process: string; worker: string }> {
  const result = await Bun.build({
    entrypoints: [
      join(ROOT, "scripts", "main-stall-stack-e2e-process.ts"),
      join(ROOT, "src", "main", "main-stall-stack-worker.ts"),
    ],
    outdir: BUNDLE_DIRECTORY,
    target: "node",
    format: "esm",
    naming: "[name].mjs",
  });
  if (!result.success) throw new Error(result.logs.map(String).join("\n"));
  return {
    process: join(BUNDLE_DIRECTORY, "main-stall-stack-e2e-process.mjs"),
    worker: join(BUNDLE_DIRECTORY, "main-stall-stack-worker.mjs"),
  };
}

function runScenario(
  bundles: { process: string; worker: string },
  scenario: Scenario,
  logsDirectory: string,
  marker: string,
): Promise<ProcessResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(String(electronPath), [bundles.process, scenario, bundles.worker, logsDirectory, marker], {
      env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    child.once("error", reject);
    child.once("exit", (code) => {
      if (code !== 0) {
        reject(new Error(`The ${scenario} process exited with ${code}: ${stderr.slice(-2000)}`));
        return;
      }
      resolve(JSON.parse(stdout.trim().split("\n").at(-1) ?? "{}"));
    });
  });
}

async function readRecords(logsDirectory: string): Promise<{ text: string; records: StackRecord[] }> {
  const text = await readFile(join(logsDirectory, "main-stall-stacks.ndjson"), "utf8").catch(() => "");
  return {
    text,
    records: completeLines(text)
      .filter(Boolean)
      .map((line) => JSON.parse(line)),
  };
}

async function runChecks(bundles: { process: string; worker: string }): Promise<void> {
  for (const scenario of SCENARIOS) {
    const logsDirectory = join(BUILD_DIRECTORY, scenario, "logs");
    await rm(join(BUILD_DIRECTORY, scenario), { recursive: true, force: true });
    const marker = `openbot-e2e-marker-${randomUUID()}`;
    const result = await runScenario(bundles, scenario, logsDirectory, marker);
    const { text, records } = await readRecords(logsDirectory);
    const record = records[0];
    const pausedSamples = (record?.samples ?? []).filter((sample) => sample.paused !== false);
    if (scenario === "quiet") {
      check("quiet: a stall with low memory writes no stack", 0, records.length);
      continue;
    }
    check(`${scenario}: one stack record is written`, 1, records.length);
    check(`${scenario}: the capture does not fail`, "none", record?.failed ?? "none");
    check(`${scenario}: the trigger`, scenario, record?.trigger);
    check(`${scenario}: at least one sample paused the main thread`, true, pausedSamples.length > 0);
    check(
      `${scenario}: each paused sample has the main heap size`,
      true,
      pausedSamples.every((sample) => (sample.heapUsedMb ?? 0) > 0),
    );
    check(`${scenario}: the main thread runs after the capture`, true, result.ticksAfter > result.ticksAtRecord);
    check(`${scenario}: the stack file has no data values`, false, text.includes(marker));
    if (scenario === "stall") {
      check(
        "stall: a sample names the blocking function and its file",
        true,
        pausedSamples.some((sample) =>
          sample.frames?.[0]?.startsWith("growHeapInTightLoop app:main-stall-stack-e2e-process.mjs:"),
        ),
      );
      check("stall: the pauses add less than 2 s to the block", true, result.blockedMs - BLOCK_MS < MAX_PAUSE_COST_MS);
    }
  }
}

async function main(): Promise<void> {
  await mkdir(BUILD_DIRECTORY, { recursive: true });
  let error: string | null = null;
  try {
    await runChecks(await buildBundles());
  } catch (cause) {
    error = cause instanceof Error ? cause.message : String(cause);
  }
  const failed = checks.filter((entry) => !entry.pass);
  const reportPath = join(BUILD_DIRECTORY, "report.json");
  const report = { at: new Date().toISOString(), electron: String(electronPath), failed: failed.length, error, checks };
  await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  for (const entry of failed) logger.error("A check failed.", { ...entry });
  if (error) logger.error("The test stopped.", { error });
  logger.info("Wrote the main stall stack report.", { reportPath, checks: checks.length, failed: failed.length });
  if (failed.length > 0 || error) process.exitCode = 1;
}

await main();

import { spawn } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createOpenBotLogger } from "@openbot/logging";
import electronPath from "electron";

const NAME = "hung-renderer-stop-e2e";
const logger = createOpenBotLogger(NAME);
const ROOT = join(import.meta.dirname, "..");
const BUILD_DIRECTORY = join(ROOT, ".openbot-build", NAME);
const MAX_KILL_CALL_MS = 50;

interface MethodResult {
  method: string;
  callMs: number;
  timerLateMs: number;
  reason: string;
  newDumps: number;
}

interface RunResult {
  platform: string;
  electron: string;
  results: MethodResult[];
}

interface Check {
  name: string;
  expected: string;
  actual: string;
  pass: boolean;
}

const checks: Check[] = [];

function check(name: string, expected: unknown, actual: unknown): void {
  checks.push({ name, expected: String(expected), actual: String(actual), pass: String(expected) === String(actual) });
}

async function buildMain(): Promise<string> {
  const result = await Bun.build({
    entrypoints: [join(ROOT, "scripts", "hung-renderer-stop-e2e-main.ts")],
    outdir: join(BUILD_DIRECTORY, "bundle"),
    target: "node",
    format: "cjs",
    external: ["electron"],
    naming: "[name].cjs",
  });
  if (!result.success) throw new Error(result.logs.map(String).join("\n"));
  return join(BUILD_DIRECTORY, "bundle", "hung-renderer-stop-e2e-main.cjs");
}

function run(main: string, crashDumps: string): Promise<RunResult> {
  return new Promise((resolve, reject) => {
    const environment = { ...process.env };
    delete environment.ELECTRON_RUN_AS_NODE;
    const child = spawn(String(electronPath), [main, crashDumps, "forcefullyCrashRenderer", "kill"], {
      env: environment,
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
      const line = stdout
        .trim()
        .split("\n")
        .findLast((entry) => entry.startsWith("{"));
      if (code !== 0 || !line) {
        reject(new Error(`Electron exited with ${code}: ${stderr.slice(-2000)}`));
        return;
      }
      resolve(JSON.parse(line));
    });
  });
}

async function main(): Promise<void> {
  await rm(BUILD_DIRECTORY, { recursive: true, force: true });
  const crashDumps = join(BUILD_DIRECTORY, "crash-dumps");
  await mkdir(crashDumps, { recursive: true });
  let error: string | null = null;
  let result: RunResult | null = null;
  try {
    result = await run(await buildMain(), crashDumps);
    const crash = result.results.find((entry) => entry.method === "forcefullyCrashRenderer");
    const kill = result.results.find((entry) => entry.method === "kill");
    check("kill: the renderer process stops", "killed", kill?.reason);
    check("kill: no crash dump is written", 0, kill?.newDumps);
    check(`kill: the call takes less than ${MAX_KILL_CALL_MS} ms`, true, (kill?.callMs ?? Infinity) < MAX_KILL_CALL_MS);
    check(
      "forcefullyCrashRenderer: the renderer process stops",
      true,
      crash !== undefined && crash.reason !== "no event",
    );
  } catch (cause) {
    error = cause instanceof Error ? cause.message : String(cause);
  }
  const failed = checks.filter((entry) => !entry.pass);
  const reportPath = join(BUILD_DIRECTORY, "report.json");
  await writeFile(
    reportPath,
    `${JSON.stringify({ at: new Date().toISOString(), result, failed: failed.length, error, checks }, null, 2)}\n`,
  );
  for (const entry of failed) logger.error("A check failed.", { ...entry });
  if (error) logger.error("The test stopped.", { error });
  logger.info("Wrote the hung renderer stop report.", { reportPath, checks: checks.length, failed: failed.length });
  if (failed.length > 0 || error) process.exitCode = 1;
}

await main();

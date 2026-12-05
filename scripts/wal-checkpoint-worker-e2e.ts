import { spawn } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import electronPath from "electron";

const NAME = "wal-checkpoint-worker-e2e";
const ROOT = join(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", NAME);
const BUNDLE_DIRECTORY = join(OUT, "bundle");

interface ProcessReport {
  cases: { name: string; passed: boolean }[];
  passed: boolean;
  error?: string;
}

async function buildBundles(): Promise<{ process: string; worker: string }> {
  const result = await Bun.build({
    entrypoints: [
      join(ROOT, "scripts", "wal-checkpoint-worker-e2e-process.ts"),
      join(ROOT, "src", "backend", "database", "wal-checkpoint-worker.ts"),
    ],
    outdir: BUNDLE_DIRECTORY,
    target: "node",
    format: "esm",
    naming: "[name].mjs",
  });
  if (!result.success) throw new Error(result.logs.map(String).join("\n"));
  return {
    process: join(BUNDLE_DIRECTORY, "wal-checkpoint-worker-e2e-process.mjs"),
    worker: join(BUNDLE_DIRECTORY, "wal-checkpoint-worker.mjs"),
  };
}

function runCases(bundles: { process: string; worker: string }): Promise<ProcessReport> {
  return new Promise((resolve, reject) => {
    const child = spawn(String(electronPath), [bundles.process, bundles.worker, OUT], {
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
      const line = stdout
        .trim()
        .split("\n")
        .findLast((candidate) => candidate.startsWith("{"));
      if (code !== 0 || !line) {
        reject(new Error(`The case process exited with ${code}: ${stderr.slice(-2000)}`));
        return;
      }
      resolve(JSON.parse(line));
    });
  });
}

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
let report: ProcessReport;
try {
  report = await runCases(await buildBundles());
} catch (error) {
  report = { cases: [], passed: false, error: error instanceof Error ? error.message : String(error) };
}
await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
if (report.error) process.stdout.write(`${report.error}\n`);
if (!report.passed) process.exitCode = 1;

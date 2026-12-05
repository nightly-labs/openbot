import { execFileSync, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { withoutElectronRuntimeFlags } from "./electron-spawn-env";

const PROCESS_GUARD_MS = 80 * 60_000;
const TASK_IDS = ["signup-form", "order-weights", "warehouse-stock"];

const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const option = (name: string) => process.argv.find((item) => item.startsWith(`--${name}=`))?.slice(name.length + 3);
const model = option("model") ?? "claude-haiku-5-5";
const repeats = Number(option("repeats") ?? "2");
const tasks = option("tasks") ?? TASK_IDS.join(",");
if (!/^claude-[a-z0-9-]+$/u.test(model)) throw new Error("--model takes a Claude model id.");
if (!Number.isInteger(repeats) || repeats < 1 || repeats > 2) throw new Error("--repeats takes 1 or 2.");
if (!tasks.split(",").every((task) => TASK_IDS.includes(task))) throw new Error(`--tasks takes ${TASK_IDS.join(",")}.`);
const outputRoot = join(projectRoot, ".openbot-build/browser-snapshot-diff-live");
const reportPath = join(outputRoot, "report.json");
const fixtureRoot = await mkdtemp(join(tmpdir(), "openbot-snapshot-diff-live-"));
const runId = randomUUID();
const claudePath = execFileSync("which", ["claude"], { encoding: "utf8" }).trim();

try {
  await mkdir(outputRoot, { recursive: true });
  const entry = join(outputRoot, "browser-snapshot-diff-live.mjs");
  await run(process.execPath, [
    "build",
    join(projectRoot, "scripts/browser-snapshot-diff-live-electron.ts"),
    "--target=node",
    "--format=esm",
    "--external=electron",
    "--external=quickjs-emscripten-core",
    "--external=@jitl/quickjs-wasmfile-release-sync",
    "--external=@anthropic-ai/claude-agent-sdk",
    `--outfile=${entry}`,
  ]);
  await run(
    join(projectRoot, "node_modules/.bin/electron"),
    [
      ...(process.platform === "linux" ? ["--no-sandbox"] : []),
      entry,
      `--fixture-root=${fixtureRoot}`,
      `--report-path=${reportPath}`,
      `--run-id=${runId}`,
      `--model=${model}`,
      `--claude=${claudePath}`,
      `--repeats=${repeats}`,
      `--tasks=${tasks}`,
    ],
    true,
  ).catch((error: unknown) => process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`));
  const report = z
    .object({
      status: z.string(),
      runId: z.literal(runId),
      failure: z.string().optional(),
      summary: z.array(z.record(z.string(), z.unknown())),
    })
    .parse(JSON.parse(await readFile(reportPath, "utf8")));
  process.stdout.write(`${JSON.stringify({ status: report.status, report: reportPath, summary: report.summary })}\n`);
  if (report.status !== "finished") process.exitCode = 1;
} finally {
  await rm(fixtureRoot, { recursive: true, force: true });
}

async function run(command: string, args: string[], electron = false): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: projectRoot,
      stdio: "inherit",
      env: electron ? withoutElectronRuntimeFlags(process.env) : process.env,
    });
    let force: NodeJS.Timeout | undefined;
    const guard = setTimeout(() => {
      child.kill("SIGTERM");
      force = setTimeout(() => child.kill("SIGKILL"), 3_000);
    }, PROCESS_GUARD_MS);
    child.once("error", (error) => {
      clearTimeout(guard);
      clearTimeout(force);
      reject(error);
    });
    child.once("exit", (code, signal) => {
      clearTimeout(guard);
      clearTimeout(force);
      if (code === 0 && signal === null) resolve();
      else reject(new Error(`${command} failed (${code ?? signal}).`));
    });
  });
}

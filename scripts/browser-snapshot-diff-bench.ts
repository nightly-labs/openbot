import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { withoutElectronRuntimeFlags } from "./electron-spawn-env";

const PROCESS_GUARD_MS = 180_000;

const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const label = process.argv.find((item) => item.startsWith("--label="))?.slice("--label=".length) ?? "after";
if (!/^[a-z0-9-]+$/u.test(label)) throw new Error("--label takes lowercase letters, digits and hyphens.");
const outputRoot = join(projectRoot, ".openbot-build/browser-snapshot-diff");
const reportPath = join(outputRoot, `${label}.json`);
const buildRoot = await mkdtemp(join(tmpdir(), "openbot-snapshot-diff-"));
const runId = randomUUID();

try {
  await mkdir(outputRoot, { recursive: true });
  const entry = join(outputRoot, "browser-snapshot-diff.mjs");
  await run(process.execPath, [
    "build",
    join(projectRoot, "scripts/browser-snapshot-diff-electron.ts"),
    "--target=node",
    "--format=esm",
    "--external=electron",
    "--external=quickjs-emscripten-core",
    "--external=@jitl/quickjs-wasmfile-release-sync",
    `--outfile=${entry}`,
  ]);
  const sourceSha = (await output("git", ["rev-parse", "HEAD"])).trim();
  await run(
    join(projectRoot, "node_modules/.bin/electron"),
    [
      ...(process.platform === "linux" ? ["--no-sandbox"] : []),
      entry,
      `--fixture-root=${buildRoot}`,
      `--report-path=${reportPath}`,
      `--source-sha=${sourceSha}`,
      `--run-id=${runId}`,
      `--label=${label}`,
    ],
    true,
  );
  const report = z
    .object({
      status: z.literal("passed"),
      runId: z.literal(runId),
      summary: z.object({
        steps: z.number().int().min(25),
        firstSnapshot: z.object({ bytes: z.number(), tokens: z.number() }),
        repeatSnapshots: z.object({ count: z.number(), medianBytes: z.number(), medianTokens: z.number() }),
        total: z.object({ bytes: z.number(), tokens: z.number() }),
      }),
    })
    .parse(JSON.parse(await readFile(reportPath, "utf8")));
  process.stdout.write(`${JSON.stringify({ status: report.status, report: reportPath, ...report.summary })}\n`);
} finally {
  await rm(buildRoot, { recursive: true, force: true });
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

async function output(command: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: projectRoot, stdio: ["ignore", "pipe", "inherit"] });
    let text = "";
    child.stdout.on("data", (chunk: Buffer) => {
      text += chunk.toString("utf8");
    });
    child.once("error", reject);
    child.once("exit", (code) => (code === 0 ? resolve(text) : reject(new Error(`${command} failed.`))));
  });
}

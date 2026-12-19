import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { withoutElectronRuntimeFlags } from "./electron-spawn-env";

const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const buildRoot = await mkdtemp(join(tmpdir(), "openbot-hidden-tab-input-"));
const reportPath = join(projectRoot, ".openbot-build/browser-hidden-tab-input-e2e/report.json");
const runId = randomUUID();
try {
  await mkdir(dirname(reportPath), { recursive: true });
  const entry = join(dirname(reportPath), "browser-hidden-tab-input.mjs");
  await run(process.execPath, [
    "build",
    join(projectRoot, "scripts/browser-hidden-tab-input-electron.ts"),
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
      `--host-platform=${process.platform}`,
    ],
    true,
  );
  const report = z
    .object({
      status: z.literal("passed"),
      runId: z.literal(runId),
      sourceSha: z.literal(sourceSha),
      wheelEvents: z.number(),
      scrollY: z.number(),
      scriptMs: z.number(),
    })
    .parse(JSON.parse(await readFile(reportPath, "utf8")));
  process.stdout.write(
    `${JSON.stringify({ status: report.status, wheelEvents: report.wheelEvents, scrollY: report.scrollY, scriptMs: report.scriptMs, report: reportPath })}\n`,
  );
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
    const timeout = setTimeout(() => {
      child.kill("SIGTERM");
      force = setTimeout(() => child.kill("SIGKILL"), 3_000);
    }, 120_000);
    child.once("error", (error) => {
      clearTimeout(timeout);
      clearTimeout(force);
      reject(error);
    });
    child.once("exit", (code, signal) => {
      clearTimeout(timeout);
      clearTimeout(force);
      if (code === 0 && signal === null) resolve();
      else reject(new Error(`Hidden tab input fixture process failed (${code ?? signal}).`));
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
    child.once("exit", (code) => (code === 0 ? resolve(text) : reject(new Error("Unable to read the source SHA."))));
  });
}

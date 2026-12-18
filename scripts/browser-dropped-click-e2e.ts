import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { withoutElectronRuntimeFlags } from "./electron-spawn-env";

const DROPPED_CLICK_CASES = 10;

const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const buildRoot = await mkdtemp(join(tmpdir(), "openbot-dropped-click-"));
const reportPath = join(projectRoot, ".openbot-build/browser-dropped-click-e2e/report.json");
const runId = randomUUID();
let sourceSha: string | undefined;
try {
  await mkdir(dirname(reportPath), { recursive: true });
  const entry = join(dirname(reportPath), "browser-dropped-click.mjs");
  await run(process.execPath, [
    "build",
    join(projectRoot, "scripts/browser-dropped-click-electron.ts"),
    "--target=node",
    "--format=esm",
    "--external=electron",
    "--external=quickjs-emscripten-core",
    "--external=@jitl/quickjs-wasmfile-release-sync",
    `--outfile=${entry}`,
  ]);
  sourceSha = (await output("git", ["rev-parse", "HEAD"])).trim();
  await run(
    join(projectRoot, "node_modules/.bin/electron"),
    [
      ...(process.platform === "linux" ? ["--no-sandbox"] : []),
      entry,
      `--fixture-root=${buildRoot}`,
      `--report-path=${reportPath}`,
      `--source-sha=${sourceSha}`,
      `--run-id=${runId}`,
    ],
    true,
  );
  const report = z
    .object({
      status: z.literal("passed"),
      cases: z.array(z.string()).min(DROPPED_CLICK_CASES),
      runId: z.literal(runId),
      sourceSha: z.literal(sourceSha),
    })
    .parse(JSON.parse(await readFile(reportPath, "utf8")));
  process.stdout.write(
    `${JSON.stringify({ status: report.status, cases: report.cases.length, report: reportPath })}\n`,
  );
} catch (error) {
  const failed = await readFile(reportPath, "utf8")
    .then((text) => z.object({ runId: z.literal(runId), status: z.literal("failed") }).safeParse(JSON.parse(text)))
    .catch(() => undefined);
  if (!failed?.success) {
    await writeFile(
      reportPath,
      `${JSON.stringify({ status: "failed", runId, sourceSha, reason: "Fixture process completion or report verification failed." }, null, 2)}\n`,
    );
  }
  throw error;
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
    let timedOut = false;
    const timeout = setTimeout(() => {
      timedOut = true;
      child.kill("SIGTERM");
      force = setTimeout(() => child.kill("SIGKILL"), 3_000);
    }, 180_000);
    child.once("error", (error) => {
      clearTimeout(timeout);
      clearTimeout(force);
      reject(error);
    });
    child.once("exit", (code, signal) => {
      clearTimeout(timeout);
      clearTimeout(force);
      if (timedOut) reject(new Error("Browser dropped click fixture timed out."));
      else if (code === 0 && signal === null) resolve();
      else reject(new Error(`Browser dropped click fixture process failed (${code}).`));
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
    child.once("exit", (code) =>
      code === 0 ? resolve(text) : reject(new Error("Unable to read fixture source SHA.")),
    );
  });
}

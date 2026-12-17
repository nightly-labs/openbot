import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { withoutElectronRuntimeFlags } from "./electron-spawn-env";

const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const outputRoot = join(projectRoot, ".openbot-build/renderer-profile-e2e");
const reportPath = join(outputRoot, "report.json");
const entry = join(outputRoot, "renderer-profile.mjs");
const runId = randomUUID();

await mkdir(outputRoot, { recursive: true });
await run(process.execPath, [
  "build",
  join(projectRoot, "scripts/renderer-profile-electron.ts"),
  "--target=node",
  "--format=esm",
  "--external=electron",
  `--outfile=${entry}`,
]);
const exitCode = await run(
  join(projectRoot, "node_modules/.bin/electron"),
  [
    ...(process.platform === "linux" ? ["--no-sandbox"] : []),
    entry,
    `--report-path=${reportPath}`,
    `--run-id=${runId}`,
  ],
  true,
);
const report = z
  .object({
    status: z.string(),
    runId: z.literal(runId),
    checks: z.array(z.object({ name: z.string(), passed: z.boolean(), detail: z.unknown().optional() })),
    failure: z.string().optional(),
  })
  .parse(JSON.parse(await readFile(reportPath, "utf8")));
const failed = report.checks.filter((item) => !item.passed);
process.stdout.write(
  `${JSON.stringify({ status: report.status, checks: report.checks.length, failed, failure: report.failure, report: reportPath })}\n`,
);
if (exitCode !== 0 || report.status !== "passed") process.exitCode = 1;

function run(command: string, args: string[], allowFailure = false): Promise<number> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: projectRoot,
      env: withoutElectronRuntimeFlags(process.env),
      stdio: "inherit",
    });
    const guard = setTimeout(() => child.kill("SIGKILL"), 180_000);
    child.once("error", reject);
    child.once("exit", (code) => {
      clearTimeout(guard);
      if (code === 0 || allowFailure) resolve(code ?? 1);
      else reject(new Error(`${command} exited with ${code}.`));
    });
  });
}

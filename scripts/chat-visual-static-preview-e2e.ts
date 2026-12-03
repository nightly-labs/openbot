import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { withoutElectronRuntimeFlags } from "./electron-spawn-env";

const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const outDir = join(projectRoot, ".openbot-build/chat-visual-static-preview-e2e");
const buildRoot = await mkdtemp(join(tmpdir(), "openbot-visual-preview-"));
const runId = randomUUID();

function run(command: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: "inherit", env: withoutElectronRuntimeFlags(process.env) });
    const guard = setTimeout(() => child.kill("SIGKILL"), 120_000);
    child.on("error", reject);
    child.on("exit", (code) => {
      clearTimeout(guard);
      if (code === 0) resolve();
      else reject(new Error(`${command} exited with ${code}.`));
    });
  });
}

try {
  const entry = join(buildRoot, "chat-visual-static-preview.mjs");
  await run(process.execPath, [
    "build",
    join(projectRoot, "scripts/chat-visual-static-preview-electron.ts"),
    "--target=node",
    "--format=esm",
    "--external=electron",
    `--outfile=${entry}`,
  ]);
  const electron = join(projectRoot, "node_modules/.bin/electron");
  const electronArgs = [entry, `--out-dir=${outDir}`, `--run-id=${runId}`];
  if (process.platform === "linux") {
    const linuxArgs = [electron, "--no-sandbox", ...electronArgs];
    if (process.env.DISPLAY) await run(linuxArgs[0] ?? electron, linuxArgs.slice(1));
    else await run("xvfb-run", ["-a", ...linuxArgs]);
  } else {
    await run(electron, electronArgs);
  }
  const report = z
    .object({ status: z.literal("passed"), runId: z.literal(runId) })
    .parse(JSON.parse(await readFile(join(outDir, "report.json"), "utf8")));
  process.stdout.write(`${JSON.stringify({ status: report.status, report: join(outDir, "report.json") })}\n`);
} finally {
  await rm(buildRoot, { recursive: true, force: true });
}

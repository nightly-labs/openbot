import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { copyFile, mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { withoutElectronRuntimeFlags } from "./electron-spawn-env";

const root = process.cwd();
const buildRoot = join(root, ".openbot-build", "browser-select-autosave");
const entry = join(buildRoot, "fixture.mjs");
const reportPath = join(buildRoot, "report.json");
const runId = randomUUID();
await mkdir(buildRoot, { recursive: true });
await run(process.execPath, [
  "build",
  join(root, "scripts", "browser-select-autosave-electron.ts"),
  "--target=node",
  "--format=esm",
  "--external=electron",
  `--outfile=${entry}`,
]);
await copyFile(
  join(root, "node_modules", "@jitl", "quickjs-wasmfile-release-sync", "dist", "emscripten-module.wasm"),
  join(buildRoot, "emscripten-module.wasm"),
);
await run(
  join(root, "node_modules", ".bin", "electron"),
  [entry, `--report=${reportPath}`, `--run-id=${runId}`, ...(process.platform === "linux" ? ["--no-sandbox"] : [])],
  withoutElectronRuntimeFlags(process.env),
);
const report = z
  .object({ status: z.string(), cases: z.array(z.string()), runId: z.literal(runId) })
  .parse(JSON.parse(await readFile(reportPath, "utf8")));
if (report.status !== "passed" || report.cases.length < 8) throw new Error("Select autosave report is incomplete.");
process.stdout.write(`${JSON.stringify({ status: report.status, cases: report.cases.length, report: reportPath })}\n`);

async function run(command: string, args: string[], env = process.env): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, { cwd: root, env, stdio: "inherit", windowsHide: true });
    const timeout = setTimeout(() => child.kill(), 120_000);
    child.once("error", reject);
    child.once("exit", (code) => {
      clearTimeout(timeout);
      if (code === 0) resolve();
      else reject(new Error(`Fixture process exited with code ${code}.`));
    });
  });
}

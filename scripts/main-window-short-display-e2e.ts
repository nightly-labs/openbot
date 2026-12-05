import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { z } from "zod";
import { withoutElectronRuntimeFlags } from "./electron-spawn-env";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "main-window-short-display-e2e");
const SCREEN = { width: 900, height: 590 };
const RUN_TIMEOUT_MS = 60_000;
const electronPath = join(
  ROOT,
  "node_modules",
  "electron",
  "dist",
  readFileSync(join(ROOT, "node_modules", "electron", "path.txt"), "utf8").trim(),
);

if (process.platform !== "linux") {
  process.stdout.write("SKIP: the script makes a short screen with Xvfb\n");
  process.exit(0);
}

const RectangleSchema = z.object({ x: z.number(), y: z.number(), width: z.number(), height: z.number() });
const ElectronReportSchema = z.object({
  workArea: RectangleSchema,
  placements: z.array(
    z.object({ name: z.string(), bounds: RectangleSchema, minimumSize: z.array(z.number()), fits: z.boolean() }),
  ),
  displayChange: z.object({
    beforeFit: RectangleSchema,
    beforeFitFits: z.boolean(),
    afterFit: RectangleSchema,
    afterFitFits: z.boolean(),
  }),
});

let electronStderr = "";

function runElectron(args: string[]): Promise<number | null> {
  const child = spawn(
    "xvfb-run",
    ["-a", "-s", `-screen 0 ${SCREEN.width}x${SCREEN.height}x24`, electronPath, "--no-sandbox", ...args],
    { env: withoutElectronRuntimeFlags(process.env), stdio: ["ignore", "ignore", "pipe"] },
  );
  child.stderr?.on("data", (chunk: Buffer) => {
    electronStderr += chunk.toString();
  });
  return new Promise((resolveExit, rejectExit) => {
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      rejectExit(new Error("Electron did not finish in time"));
    }, RUN_TIMEOUT_MS);
    child.once("error", rejectExit);
    child.once("exit", (code) => {
      clearTimeout(timer);
      resolveExit(code);
    });
  });
}

await mkdir(OUT, { recursive: true });
const root = await mkdtemp(join(tmpdir(), "openbot-main-window-short-display-"));
let passed = false;
let error: string | undefined;
let report: z.infer<typeof ElectronReportSchema> | undefined;

try {
  const bundle = join(root, "main-window-short-display-electron.mjs");
  const reportFile = join(root, "report.json");
  const build = spawnSync(process.execPath, [
    "build",
    join(ROOT, "scripts", "main-window-short-display-electron.ts"),
    "--target=node",
    "--format=esm",
    "--external=electron",
    `--outfile=${bundle}`,
  ]);
  assert.equal(build.status, 0, `bun build failed: ${build.stderr.toString()}`);

  const exitCode = await runElectron([bundle, `--user-data=${join(root, "user-data")}`, `--report-file=${reportFile}`]);
  assert.equal(exitCode, 0, `Electron exited with an error: ${electronStderr.slice(-4000)}`);
  report = ElectronReportSchema.parse(JSON.parse(await readFile(reportFile, "utf8")));

  assert.equal(report.workArea.height, SCREEN.height, "the work area is the short screen");
  assert.equal(
    report.displayChange.beforeFitFits,
    false,
    "a fixed 960x640 minimum makes the window larger than the screen",
  );
  for (const placement of report.placements) {
    assert.equal(placement.fits, true, `${placement.name}: the window stays inside the work area`);
    assert.deepEqual(
      placement.minimumSize,
      [SCREEN.width, SCREEN.height],
      `${placement.name}: the minimum fits the screen`,
    );
  }
  assert.equal(report.displayChange.afterFitFits, true, "a display change fits the window into the work area");
  passed = true;
} catch (caught) {
  error = caught instanceof Error ? caught.message : String(caught);
} finally {
  await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, error, screen: SCREEN, report }, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}

process.stdout.write(`${JSON.stringify({ passed, report: join(OUT, "report.json") })}\n`);
if (!passed) {
  process.stderr.write(`${error}\n`);
  process.exit(1);
}

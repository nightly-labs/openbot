import assert from "node:assert/strict";
import { type ChildProcess, spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { FuseV1Options, FuseVersion, flipFuses, getCurrentFuseWire } from "@electron/fuses";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build/inspector-signal-e2e");
const ELECTRON_DIST = join(ROOT, "node_modules/electron/dist");
const FUSE_DISABLED = 48;
const TICKS_AFTER_SIGNAL = 25;
const DEADLINE_MS = 30_000;

const PROBE_MAIN = `
const { app } = require("electron");
if (process.env.OPENBOT_E2E_GUARD === "1") require(process.env.OPENBOT_E2E_GUARD_MODULE).ignoreInspectorSignal(true, process.platform);
app.whenReady().then(() => {
  process.stdout.write("READY\\n");
  setInterval(() => process.stdout.write("TICK\\n"), 100);
});
`;

interface CaseResult {
  guard: boolean;
  ticksAfterSignal: number;
  exitCode: number | null;
  exitSignal: string | null;
  survived: boolean;
}

interface Report {
  platform: NodeJS.Platform;
  electron: string;
  inspectFuse: number;
  cases: CaseResult[];
  passed: boolean;
}

function electronExecutable(dist: string): string {
  if (process.platform === "darwin") return join(dist, "Electron.app/Contents/MacOS/Electron");
  if (process.platform === "linux") return join(dist, "electron");
  throw new Error(`This check runs on macOS or Linux, not ${process.platform}.`);
}

function runCase(executable: string, appDir: string, guardModule: string, guard: boolean): Promise<CaseResult> {
  const child: ChildProcess = spawn(executable, ["--no-sandbox", "--ozone-platform=headless", appDir], {
    env: { ...process.env, OPENBOT_E2E_GUARD: guard ? "1" : "0", OPENBOT_E2E_GUARD_MODULE: guardModule },
    stdio: ["ignore", "pipe", "ignore"],
  });
  return new Promise((done, fail) => {
    let signalSent = false;
    let ticksAfterSignal = 0;
    let buffered = "";
    const deadline = setTimeout(() => {
      child.kill("SIGKILL");
      fail(new Error(`The probe with guard ${guard} gave no result in ${DEADLINE_MS} ms.`));
    }, DEADLINE_MS);
    const finish = (result: CaseResult) => {
      clearTimeout(deadline);
      done(result);
    };
    child.stdout?.on("data", (chunk: Buffer) => {
      buffered += chunk.toString("utf8");
      const lines = buffered.split("\n");
      buffered = lines.pop() ?? "";
      for (const line of lines) {
        if (line === "READY" && !signalSent && child.pid !== undefined) {
          signalSent = true;
          process.kill(child.pid, "SIGUSR1");
        } else if (line === "TICK" && signalSent) {
          ticksAfterSignal += 1;
          if (ticksAfterSignal === TICKS_AFTER_SIGNAL) {
            child.removeAllListeners("exit");
            child.kill("SIGKILL");
            finish({ guard, ticksAfterSignal, exitCode: null, exitSignal: null, survived: true });
          }
        }
      }
    });
    child.once("exit", (code, signal) => {
      finish({ guard, ticksAfterSignal, exitCode: code, exitSignal: signal, survived: false });
    });
  });
}

const work = await mkdtemp(join(tmpdir(), "openbot-inspector-signal-"));
try {
  const dist = join(work, "dist");
  await cp(ELECTRON_DIST, dist, { recursive: true, verbatimSymlinks: true });
  const executable = electronExecutable(dist);
  await flipFuses(executable, {
    version: FuseVersion.V1,
    resetAdHocDarwinSignature: process.platform === "darwin",
    [FuseV1Options.EnableNodeCliInspectArguments]: false,
  });
  const wire = await getCurrentFuseWire(executable);
  const inspectFuse = wire[FuseV1Options.EnableNodeCliInspectArguments];
  assert.equal(inspectFuse, FUSE_DISABLED, "The copied Electron still has the inspector fuse on.");

  const appDir = join(work, "app");
  await mkdir(appDir);
  await writeFile(join(appDir, "package.json"), JSON.stringify({ name: "inspector-signal-probe", main: "main.js" }));
  await writeFile(join(appDir, "main.js"), PROBE_MAIN);
  const built = await Bun.build({
    entrypoints: [join(ROOT, "src/main/inspector-signal.ts")],
    outdir: join(work, "guard"),
    format: "cjs",
    target: "node",
  });
  assert.ok(built.success && built.outputs[0], "The guard module did not build.");
  const guardModule = built.outputs[0].path;

  const unguarded = await runCase(executable, appDir, guardModule, false);
  const guarded = await runCase(executable, appDir, guardModule, true);
  const report: Report = {
    platform: process.platform,
    electron: (await Bun.file(join(ROOT, "node_modules/electron/package.json")).json()).version,
    inspectFuse,
    cases: [unguarded, guarded],
    passed: !unguarded.survived && unguarded.exitSignal === "SIGUSR1" && guarded.survived,
  };
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`Wrote ${join(OUT, "report.json")}\n`);
  assert.ok(report.passed, "A packaged OpenBot must stay running after SIGUSR1.");
} finally {
  await rm(work, { recursive: true, force: true });
}

import { spawn } from "node:child_process";
import { chmodSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { delimiter, join, resolve } from "node:path";
import { createOpenBotLogger } from "@openbot/logging";

const logger = createOpenBotLogger("windows-launcher-short-commands-e2e");
const OUTPUT = resolve(".openbot-build/windows-launcher-short-commands-e2e");
const BUNDLE = join(OUTPUT, "bundle");
const STAND_INS = join(OUTPUT, "stand-ins");
const REPORT = join(OUTPUT, "report.json");
const ELECTRON = String(createRequire(import.meta.url)("electron"));
const STAND_IN_SYSTEM_ROOT = "openbot-stand-in";
const PROBE = "openbot-where-probe";

const TASKKILL_STAND_IN = `#!/bin/sh
pid="$2"
kill -0 "$pid" 2>/dev/null || exit 128
pkill -9 -P "$pid" 2>/dev/null
kill -9 "$pid"
`;
const WHERE_STAND_IN = `#!/bin/sh
command -v "$1" || exit 1
`;

async function bundle(entry: string, name: string): Promise<void> {
  const result = await Bun.build({
    entrypoints: [resolve(entry)],
    outdir: BUNDLE,
    naming: `${name}.cjs`,
    target: "node",
    format: "cjs",
    external: ["electron"],
  });
  if (!result.success) throw new Error(result.logs.map(String).join("\n"));
}

function writeStandIn(name: string, source: string): void {
  const path = join(STAND_INS, name);
  writeFileSync(path, source);
  chmodSync(path, 0o755);
}

function standInEnvironment(): NodeJS.ProcessEnv {
  if (process.platform === "win32") return {};
  mkdirSync(STAND_INS, { recursive: true });
  writeStandIn(`${STAND_IN_SYSTEM_ROOT}\\System32\\taskkill.exe`, TASKKILL_STAND_IN);
  writeStandIn(`${STAND_IN_SYSTEM_ROOT}\\System32\\where.exe`, WHERE_STAND_IN);
  writeStandIn(PROBE, "#!/bin/sh\n");
  return { SystemRoot: STAND_IN_SYSTEM_ROOT, PATH: [STAND_INS, process.env.PATH ?? ""].join(delimiter) };
}

function runElectron(): Promise<number | null> {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    ...standInEnvironment(),
    SHORT_COMMANDS_E2E_REPORT: REPORT,
    SHORT_COMMANDS_E2E_HOST: join(BUNDLE, "process-launcher-host.cjs"),
  };
  delete env.ELECTRON_RUN_AS_NODE;
  return new Promise((resolveExit, reject) => {
    const child = spawn(ELECTRON, [BUNDLE], { env, stdio: ["ignore", "inherit", "inherit"] });
    const deadline = setTimeout(() => child.kill("SIGKILL"), 120_000);
    child.once("error", reject);
    child.once("exit", (code) => {
      clearTimeout(deadline);
      resolveExit(code);
    });
  });
}

interface WhereCase {
  found: string;
  missing: string;
  missingAgain: string;
  whereLaunches: number;
}

interface TaskkillCase {
  childStopped: boolean;
  grandchildGone: boolean;
  taskkillLaunches: number;
  taskkillArgs: string[] | null;
  expectedArgs: string[];
}

type Source = "launcher" | "fallback" | "execFile";

interface Report {
  failure?: string;
  hostStarts: number;
  where: Record<Source, WhereCase>;
  taskkill: Record<Source, TaskkillCase>;
  resolver: { whereLaunches: number } | null;
}

rmSync(OUTPUT, { recursive: true, force: true });
mkdirSync(BUNDLE, { recursive: true });
writeFileSync(
  join(BUNDLE, "package.json"),
  JSON.stringify({ name: "windows-launcher-short-commands-e2e", main: "main.cjs" }),
);
await bundle("src/main/process-launcher-host.ts", "process-launcher-host");
await bundle("scripts/windows-launcher-short-commands-e2e-main.ts", "main");
const exitCode = await runElectron();
const report: Report = JSON.parse(readFileSync(REPORT, "utf8"));
if (report.failure) throw new Error(report.failure);

const { where, taskkill } = report;
const checks: Array<[string, boolean]> = [
  ["Electron exited cleanly", exitCode === 0],
  ["the launcher host started", report.hostStarts >= 1],
  ["where finds the probe through execFile", where.execFile.found.toLowerCase().includes(PROBE)],
  ["where gives no output for a missing command through execFile", where.execFile.missing === ""],
  ["execFile where starts nothing through a launcher", where.execFile.whereLaunches === 0],
];
for (const source of ["launcher", "fallback"] as const) {
  checks.push(
    [`where (${source}) finds the same paths as execFile`, where[source].found === where.execFile.found],
    [`where (${source}) gives no output for a missing command`, where[source].missing === ""],
    [`where (${source}) keeps a missing command as a miss`, where[source].missingAgain === ""],
    [`where (${source}) runs where.exe once for each lookup`, where[source].whereLaunches === 2],
    [
      `taskkill (${source}) runs through the launcher with the same arguments`,
      taskkill[source].taskkillLaunches === 1 &&
        JSON.stringify(taskkill[source].taskkillArgs) === JSON.stringify(taskkill[source].expectedArgs),
    ],
  );
}
for (const source of ["launcher", "fallback", "execFile"] as const) {
  checks.push(
    [`taskkill (${source}) stops the process`, taskkill[source].childStopped],
    [`taskkill (${source}) stops the child of the process`, taskkill[source].grandchildGone],
  );
}
checks.push(["execFile taskkill starts nothing through a launcher", taskkill.execFile.taskkillLaunches === 0]);
if (report.resolver)
  checks.push(["the CLI resolver runs where.exe through the launcher", report.resolver.whereLaunches >= 1]);

for (const [name, passed] of checks) logger.info(`${passed ? "pass" : "FAIL"}  ${name}`);
logger.info(`Report: ${REPORT}`);
if (checks.some(([, passed]) => !passed)) process.exit(1);

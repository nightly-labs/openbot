import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import {
  constants,
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statfsSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { z } from "zod";
import { buildDatabaseAtVersion, openHarnessDatabase } from "../src/backend/migration-harness";
import { LATEST_SCHEMA_VERSION } from "../src/backend/openbot-database-schema";
import { completeLines } from "./complete-lines";
import { withoutElectronRuntimeFlags } from "./electron-spawn-env";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build/database-check-start-e2e");
const PROFILE = join(OUT, "profile");
const MIGRATION_PROFILE = join(OUT, "profile-migration");
const DATABASE = join(PROFILE, "openbot.db");
const PREPARED = join(OUT, "prepared.db");
const PREPARED_BEFORE_MIGRATION = join(OUT, "prepared-before-migration.db");
const WINDOW_LIST = join(OUT, "window-list");
const LOOP_PROBE = join(OUT, "main-loop-probe.cjs");
const GIB = 1024 ** 3;
const START_TIMEOUT_MS = 900_000;
const QUIT_TIMEOUT_MS = 120_000;
const MAIN_WINDOW_MIN_WIDTH = 900;
const PROBE_INTERVAL_MS = 50;
const PROBE_REPORT_MS = 50;
const LONGEST_BLOCK_WHILE_CHECKING_MS = 2_000;
const FORCED_EXIT_LOG_LINE = "did not quit within";

function flag(name: string): string | undefined {
  return process.argv.find((argument) => argument.startsWith(`--${name}=`))?.slice(name.length + 3);
}

const label = flag("label") ?? "run";
const sizeGb = Number(flag("size-gb") ?? "4");
const removeDatabase = process.argv.includes("--remove-database");
if (process.platform !== "darwin") throw new Error("This check reads the macOS window list.");
if (!(sizeGb > 0)) throw new Error("Usage: bun scripts/database-check-start-e2e.ts --label=<name> [--size-gb=<GB>]");
if (!existsSync(join(ROOT, "out/main/index.js"))) throw new Error("Build the app first: bun run build");

const WINDOW_LIST_SOURCE = `
import CoreGraphics
import Foundation
let pid = Int32(CommandLine.arguments[1])!
let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly], kCGNullWindowID) as? [[String: Any]] ?? []
var rows: [String] = []
for window in list {
  guard (window[kCGWindowOwnerPID as String] as? Int32) == pid else { continue }
  guard (window[kCGWindowLayer as String] as? Int) == 0 else { continue }
  let bounds = window[kCGWindowBounds as String] as? [String: Any] ?? [:]
  let width = (bounds["Width"] as? Double) ?? 0
  let height = (bounds["Height"] as? Double) ?? 0
  let alpha = (window[kCGWindowAlpha as String] as? Double) ?? 0
  let id = (window[kCGWindowNumber as String] as? Int) ?? 0
  if alpha > 0 && width > 0 && height > 0 { rows.append("[\\(width),\\(height),\\(id)]") }
}
print("[" + rows.joined(separator: ",") + "]")
`;

const LOOP_PROBE_SOURCE = `
if (process.type === "browser" && process.env.OPENBOT_E2E_LOOP_PROBE_FILE) {
  const { appendFileSync } = require("node:fs");
  const path = process.env.OPENBOT_E2E_LOOP_PROBE_FILE;
  let last = Date.now();
  setInterval(() => {
    const now = Date.now();
    const blockedMs = now - last - ${PROBE_INTERVAL_MS};
    last = now;
    if (blockedMs >= ${PROBE_REPORT_MS}) appendFileSync(path, JSON.stringify({ at: now, blockedMs }) + "\\n");
  }, ${PROBE_INTERVAL_MS}).unref();
}
`;

function freeBytes(): number {
  const stats = statfsSync(OUT);
  return stats.bavail * stats.bsize;
}

function fileBytes(path: string): number {
  return existsSync(path) ? statSync(path).size : 0;
}

function compileWindowList(): void {
  if (existsSync(WINDOW_LIST)) return;
  const source = join(OUT, "window-list.swift");
  writeFileSync(source, WINDOW_LIST_SOURCE);
  execFileSync("swiftc", ["-O", source, "-o", WINDOW_LIST], { stdio: "inherit" });
}

const windowRows = z.array(z.tuple([z.number(), z.number(), z.number()]));
type WindowRow = z.infer<typeof windowRows>[number];

function windowsOf(pid: number): WindowRow[] {
  return windowRows.parse(JSON.parse(execFileSync(WINDOW_LIST, [String(pid)], { encoding: "utf8" })));
}

function captureWindow(windowId: number, name: string): void {
  setTimeout(() => {
    try {
      execFileSync("screencapture", ["-x", "-o", `-l${windowId}`, join(OUT, `${name}-check-window-${label}.png`)]);
    } catch {}
  }, 500);
}

const probeLine = z.object({ at: z.number(), blockedMs: z.number() });
type MainBlock = { endSeconds: number; blockedMs: number };

function readBlocks(path: string, startedAt: number): MainBlock[] {
  if (!existsSync(path)) return [];
  return completeLines(readFileSync(path, "utf8"))
    .filter((line) => line.length > 0)
    .map((line) => probeLine.parse(JSON.parse(line)))
    .map(({ at, blockedMs }) => ({ endSeconds: Math.round((at - startedAt) / 100) / 10, blockedMs }));
}

function longestBlock(blocks: readonly MainBlock[], fromSeconds: number, toSeconds: number): number {
  return blocks
    .filter((block) => block.endSeconds - block.blockedMs / 1000 < toSeconds && block.endSeconds > fromSeconds)
    .reduce((longest, block) => Math.max(longest, block.blockedMs), 0);
}

function mainLogHas(profile: string, text: string): boolean {
  const directory = join(profile, "logs", "main");
  if (!existsSync(directory)) return false;
  return readdirSync(directory).some((name) => readFileSync(join(directory, name), "utf8").includes(text));
}

interface AppRunOptions {
  name: string;
  profile: string;
  env?: Record<string, string>;
}

interface AppRun {
  pid: number;
  firstWindowSeconds: number | null;
  firstWindowSize: [number, number] | null;
  checkWindowShownSeconds: number | null;
  checkWindowClosedSeconds: number | null;
  mainWindowSeconds: number | null;
  longestMainBlockBeforeMainWindowMs: number | null;
  longestMainBlockWhileCheckWindowShowsMs: number | null;
  longestMainBlocks: MainBlock[];
  quitSeconds: number | null;
  forcedExitLogged: boolean;
  walAfterQuit: boolean;
  exitCode: number | null;
}

async function runApp({ name, profile, env = {} }: AppRunOptions): Promise<AppRun> {
  const electronRoot = join(ROOT, "node_modules", "electron");
  const electron = join(electronRoot, "dist", readFileSync(join(electronRoot, "path.txt"), "utf8").trim());
  const probeFile = join(OUT, `main-blocks-${name}-${label}.ndjson`);
  rmSync(probeFile, { force: true });
  const startedAt = Date.now();
  const started = performance.now();
  const child = spawn(electron, [ROOT, `--user-data-dir=${profile}`, "--use-mock-keychain"], {
    cwd: ROOT,
    env: {
      ...withoutElectronRuntimeFlags(process.env),
      ...env,
      NODE_OPTIONS: `--require=${LOOP_PROBE}`,
      OPENBOT_E2E_LOOP_PROBE_FILE: probeFile,
    },
    stdio: ["ignore", "ignore", "ignore"],
  });
  const pid = child.pid;
  if (pid === undefined) throw new Error("Electron did not start.");
  let exitCode: number | null = null;
  let exited = false;
  child.once("exit", (code) => {
    exited = true;
    exitCode = code;
  });
  const seconds = () => Math.round((performance.now() - started) / 100) / 10;
  let firstWindowSeconds: number | null = null;
  let firstWindowSize: [number, number] | null = null;
  let checkWindowShownSeconds: number | null = null;
  let checkWindowClosedSeconds: number | null = null;
  let mainWindowSeconds: number | null = null;
  try {
    while (mainWindowSeconds === null) {
      if (exited) throw new Error(`The app exited with ${exitCode} before the main window showed.`);
      if (performance.now() - started > START_TIMEOUT_MS) throw new Error("The main window did not show.");
      const windows = windowsOf(pid);
      const first = windows[0];
      if (firstWindowSeconds === null && first) {
        firstWindowSeconds = seconds();
        firstWindowSize = [first[0], first[1]];
      }
      const checkWindow = windows.find(([width]) => width < MAIN_WINDOW_MIN_WIDTH);
      if (checkWindow && checkWindowShownSeconds === null) {
        checkWindowShownSeconds = seconds();
        captureWindow(checkWindow[2], name);
      }
      if (!checkWindow && checkWindowShownSeconds !== null && checkWindowClosedSeconds === null)
        checkWindowClosedSeconds = seconds();
      if (windows.some(([width]) => width >= MAIN_WINDOW_MIN_WIDTH)) mainWindowSeconds = seconds();
      await sleep(100);
    }
    await sleep(5_000);
    const quitStarted = performance.now();
    child.kill("SIGTERM");
    while (!exited && performance.now() - quitStarted < QUIT_TIMEOUT_MS) await sleep(100);
    const quitSeconds = exited ? Math.round((performance.now() - quitStarted) / 100) / 10 : null;
    const blocks = readBlocks(probeFile, startedAt);
    const checkEnd = checkWindowClosedSeconds ?? mainWindowSeconds;
    return {
      pid,
      firstWindowSeconds,
      firstWindowSize,
      checkWindowShownSeconds,
      checkWindowClosedSeconds,
      mainWindowSeconds,
      longestMainBlockBeforeMainWindowMs: existsSync(probeFile) ? longestBlock(blocks, 0, mainWindowSeconds) : null,
      longestMainBlockWhileCheckWindowShowsMs:
        checkWindowShownSeconds === null ? null : longestBlock(blocks, checkWindowShownSeconds, checkEnd),
      longestMainBlocks: [...blocks].sort((left, right) => right.blockedMs - left.blockedMs).slice(0, 5),
      quitSeconds,
      forcedExitLogged: mainLogHas(profile, FORCED_EXIT_LOG_LINE),
      walAfterQuit: existsSync(`${join(profile, "openbot.db")}-wal`),
      exitCode,
    };
  } finally {
    if (!exited) child.kill("SIGKILL");
  }
}

function fill(path: string, targetBytes: number): number {
  const db = openHarnessDatabase(path);
  db.exec("CREATE TABLE IF NOT EXISTS e2e_database_check_fill (id INTEGER PRIMARY KEY, key TEXT NOT NULL, body BLOB)");
  db.exec("CREATE INDEX IF NOT EXISTS e2e_database_check_fill_key ON e2e_database_check_fill (key)");
  const insert = db.prepare("INSERT INTO e2e_database_check_fill (key, body) VALUES (?, ?)");
  const rowBytes = 8_000;
  const rows = Math.ceil(targetBytes / rowBytes);
  const batch = 20_000;
  for (let start = 0; start < rows; start += batch) {
    db.exec("BEGIN");
    for (let row = start; row < Math.min(rows, start + batch); row += 1) {
      insert.run(randomBytes(12).toString("hex"), randomBytes(rowBytes));
    }
    db.exec("COMMIT");
  }
  db.exec("PRAGMA wal_checkpoint(TRUNCATE)");
  db.close();
  return rows;
}

function buildDatabaseBeforeLatestMigration(path: string): void {
  const db = openHarnessDatabase(path);
  try {
    buildDatabaseAtVersion(db, LATEST_SCHEMA_VERSION - 1);
  } finally {
    db.close();
  }
}

function checkWindowShowedFirst(run: AppRun | undefined): boolean {
  return (
    run !== undefined &&
    run.firstWindowSize !== null &&
    run.firstWindowSize[0] < MAIN_WINDOW_MIN_WIDTH &&
    run.firstWindowSeconds !== null &&
    run.mainWindowSeconds !== null &&
    run.firstWindowSeconds < run.mainWindowSeconds
  );
}

function mainProcessStayedResponsive(run: AppRun | undefined): boolean {
  return (
    run?.longestMainBlockWhileCheckWindowShowsMs !== null &&
    run?.longestMainBlockWhileCheckWindowShowsMs !== undefined &&
    run.longestMainBlockWhileCheckWindowShowsMs < LONGEST_BLOCK_WHILE_CHECKING_MS
  );
}

interface Report {
  label: string;
  startedAt: string;
  sizeGb: number;
  preparedDatabaseBytes?: number;
  fillRows?: number;
  setupRun?: AppRun;
  cleanStart?: AppRun;
  uncleanStart?: AppRun;
  uncleanStartWithoutHost?: AppRun;
  migrationStart?: AppRun;
  forcedExit?: AppRun;
  checks?: Record<string, boolean>;
  passed?: boolean;
  error?: string;
  finishedAt?: string;
}

mkdirSync(OUT, { recursive: true });
const report: Report = { label, startedAt: new Date().toISOString(), sizeGb };
const reportPath = join(OUT, `report-${label}.json`);
const save = () => writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);

try {
  compileWindowList();
  writeFileSync(LOOP_PROBE, LOOP_PROBE_SOURCE);
  if (!existsSync(PREPARED) || !existsSync(PREPARED_BEFORE_MIGRATION)) {
    const needed = sizeGb * GIB * 4;
    if (freeBytes() < needed) throw new Error(`This run needs ${(needed / GIB).toFixed(1)} GB of free disk.`);
    rmSync(PROFILE, { recursive: true, force: true });
    rmSync(PREPARED, { force: true });
    rmSync(PREPARED_BEFORE_MIGRATION, { force: true });
    buildDatabaseBeforeLatestMigration(PREPARED_BEFORE_MIGRATION);
    report.fillRows = fill(PREPARED_BEFORE_MIGRATION, sizeGb * GIB);
    mkdirSync(PROFILE, { recursive: true });
    copyFileSync(PREPARED_BEFORE_MIGRATION, DATABASE, constants.COPYFILE_FICLONE);
    report.setupRun = await runApp({ name: "setup", profile: PROFILE });
    if (report.setupRun.walAfterQuit) throw new Error("A clean quit left the WAL file.");
    copyFileSync(DATABASE, PREPARED, constants.COPYFILE_FICLONE);
  }
  report.preparedDatabaseBytes = fileBytes(PREPARED);
  const restorePrepared = () => {
    rmSync(`${DATABASE}-wal`, { force: true });
    rmSync(`${DATABASE}-shm`, { force: true });
    copyFileSync(PREPARED, DATABASE, constants.COPYFILE_FICLONE);
  };
  restorePrepared();
  report.cleanStart = await runApp({ name: "clean", profile: PROFILE });
  save();
  restorePrepared();
  writeFileSync(`${DATABASE}-wal`, "");
  report.uncleanStart = await runApp({ name: "unclean", profile: PROFILE });
  save();
  restorePrepared();
  writeFileSync(`${DATABASE}-wal`, "");
  report.uncleanStartWithoutHost = await runApp({
    name: "unclean-without-host",
    profile: PROFILE,
    env: { OPENBOT_E2E_SKIP_DATABASE_HOST_CHECK: "1" },
  });
  save();
  rmSync(MIGRATION_PROFILE, { recursive: true, force: true });
  mkdirSync(MIGRATION_PROFILE, { recursive: true });
  copyFileSync(PREPARED_BEFORE_MIGRATION, join(MIGRATION_PROFILE, "openbot.db"), constants.COPYFILE_FICLONE);
  report.migrationStart = await runApp({ name: "migration", profile: MIGRATION_PROFILE });
  rmSync(MIGRATION_PROFILE, { recursive: true, force: true });
  save();
  restorePrepared();
  rmSync(join(PROFILE, "logs", "main"), { recursive: true, force: true });
  report.forcedExit = await runApp({
    name: "forced-exit",
    profile: PROFILE,
    env: { OPENBOT_E2E_HANG_SHUTDOWN: "1" },
  });
  const forcedExit = report.forcedExit;
  report.checks = {
    cleanQuitRemovesWal: !report.cleanStart.walAfterQuit,
    uncleanStartQuitRemovesWal: !report.uncleanStart.walAfterQuit,
    uncleanStartShowsCheckWindow: checkWindowShowedFirst(report.uncleanStart),
    uncleanStartKeepsMainProcessResponsive: mainProcessStayedResponsive(report.uncleanStart),
    workerCheckShowsCheckWindow: checkWindowShowedFirst(report.uncleanStartWithoutHost),
    workerCheckKeepsMainProcessResponsive: mainProcessStayedResponsive(report.uncleanStartWithoutHost),
    migrationStartShowsCheckWindow: checkWindowShowedFirst(report.migrationStart),
    migrationStartKeepsMainProcessResponsive: mainProcessStayedResponsive(report.migrationStart),
    forcedExitHappened: forcedExit.forcedExitLogged && forcedExit.quitSeconds !== null,
    forcedExitRemovesWal: !forcedExit.walAfterQuit,
  };
  report.passed = Object.values(report.checks).every(Boolean);
} catch (error) {
  report.passed = false;
  report.error = error instanceof Error ? error.message : String(error);
} finally {
  report.finishedAt = new Date().toISOString();
  save();
  rmSync(MIGRATION_PROFILE, { recursive: true, force: true });
  if (removeDatabase) {
    rmSync(PROFILE, { recursive: true, force: true });
    rmSync(PREPARED, { force: true });
    rmSync(PREPARED_BEFORE_MIGRATION, { force: true });
  }
}

process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
if (!report.passed) process.exitCode = 1;

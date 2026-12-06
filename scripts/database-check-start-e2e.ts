import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import {
  constants,
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statfsSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { z } from "zod";
import { openHarnessDatabase } from "../src/backend/migration-harness";
import { withoutElectronRuntimeFlags } from "./electron-spawn-env";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build/database-check-start-e2e");
const PROFILE = join(OUT, "profile");
const DATABASE = join(PROFILE, "openbot.db");
const PREPARED = join(OUT, "prepared.db");
const WINDOW_LIST = join(OUT, "window-list");
const GIB = 1024 ** 3;
const START_TIMEOUT_MS = 900_000;
const QUIT_TIMEOUT_MS = 120_000;
const MAIN_WINDOW_MIN_WIDTH = 900;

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

function captureWindow(windowId: number): void {
  setTimeout(() => {
    try {
      execFileSync("screencapture", ["-x", "-o", `-l${windowId}`, join(OUT, `database-check-window-${label}.png`)]);
    } catch {}
  }, 500);
}

interface AppRun {
  pid: number;
  firstWindowSeconds: number | null;
  firstWindowSize: [number, number] | null;
  mainWindowSeconds: number | null;
  quitSeconds: number | null;
  walAfterQuit: boolean;
  exitCode: number | null;
}

async function runApp(): Promise<AppRun> {
  const electronRoot = join(ROOT, "node_modules", "electron");
  const electron = join(electronRoot, "dist", readFileSync(join(electronRoot, "path.txt"), "utf8").trim());
  const started = performance.now();
  const child = spawn(electron, [ROOT, `--user-data-dir=${PROFILE}`, "--use-mock-keychain"], {
    cwd: ROOT,
    env: withoutElectronRuntimeFlags(process.env),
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
        if (first[0] < MAIN_WINDOW_MIN_WIDTH) captureWindow(first[2]);
      }
      if (windows.some(([width]) => width >= MAIN_WINDOW_MIN_WIDTH)) mainWindowSeconds = seconds();
      await sleep(100);
    }
    await sleep(5_000);
    const quitStarted = performance.now();
    child.kill("SIGTERM");
    while (!exited && performance.now() - quitStarted < QUIT_TIMEOUT_MS) await sleep(100);
    const quitSeconds = exited ? Math.round((performance.now() - quitStarted) / 100) / 10 : null;
    return {
      pid,
      firstWindowSeconds,
      firstWindowSize,
      mainWindowSeconds,
      quitSeconds,
      walAfterQuit: existsSync(`${DATABASE}-wal`),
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

interface Report {
  label: string;
  startedAt: string;
  sizeGb: number;
  preparedDatabaseBytes?: number;
  fillRows?: number;
  setupRun?: AppRun;
  cleanStart?: AppRun;
  uncleanStart?: AppRun;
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
  if (!existsSync(PREPARED)) {
    const needed = sizeGb * GIB * 3;
    if (freeBytes() < needed) throw new Error(`This run needs ${(needed / GIB).toFixed(1)} GB of free disk.`);
    rmSync(PROFILE, { recursive: true, force: true });
    mkdirSync(PROFILE, { recursive: true });
    report.setupRun = await runApp();
    if (report.setupRun.walAfterQuit) throw new Error("A clean quit left the WAL file.");
    report.fillRows = fill(DATABASE, sizeGb * GIB);
    copyFileSync(DATABASE, PREPARED, constants.COPYFILE_FICLONE);
  }
  report.preparedDatabaseBytes = fileBytes(PREPARED);
  const restorePrepared = () => {
    rmSync(`${DATABASE}-wal`, { force: true });
    rmSync(`${DATABASE}-shm`, { force: true });
    copyFileSync(PREPARED, DATABASE, constants.COPYFILE_FICLONE);
  };
  restorePrepared();
  report.cleanStart = await runApp();
  save();
  restorePrepared();
  writeFileSync(`${DATABASE}-wal`, "");
  report.uncleanStart = await runApp();
  const unclean = report.uncleanStart;
  report.passed =
    !report.cleanStart.walAfterQuit &&
    !unclean.walAfterQuit &&
    unclean.firstWindowSize !== null &&
    unclean.firstWindowSize[0] < MAIN_WINDOW_MIN_WIDTH &&
    unclean.firstWindowSeconds !== null &&
    unclean.mainWindowSeconds !== null &&
    unclean.firstWindowSeconds < unclean.mainWindowSeconds;
} catch (error) {
  report.passed = false;
  report.error = error instanceof Error ? error.message : String(error);
} finally {
  report.finishedAt = new Date().toISOString();
  save();
  if (removeDatabase) {
    rmSync(PROFILE, { recursive: true, force: true });
    rmSync(PREPARED, { force: true });
  }
}

process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
if (!report.passed) process.exitCode = 1;

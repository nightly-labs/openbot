import assert from "node:assert/strict";
import { existsSync, rmSync, writeFileSync } from "node:fs";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { drainCommitDurations, withTransaction } from "../src/backend/database/sqlite-transaction";
import {
  BACKSTOP_WAL_AUTOCHECKPOINT_FRAMES,
  MAIN_WAL_AUTOCHECKPOINT_FRAMES,
} from "../src/backend/database/wal-checkpoint";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const [workerPath = "", outDirectory = ""] = process.argv.slice(2);
const ROUNDS = 6;
const COMMITS_PER_ROUND = 400;
const ROWS_PER_COMMIT = 3;
const ROW_BYTES = 4_000;
const WAIT_FOR_WORKER_MS = 10_000;

interface WalState {
  log: number;
  checkpointed: number;
}

type CaseValue = number | boolean | WalState | readonly { written: WalState; settled: WalState }[];

interface CaseResult {
  name: string;
  passed: boolean;
  detail: Readonly<Record<string, CaseValue>>;
}

const report: { cases: CaseResult[]; passed: boolean; error?: string } = { cases: [], passed: false };
const openDatabases = new Set<{ close(): void }>();

function writeExitingWorker(): string {
  const path = join(outDirectory, "ready-then-exit-worker.cjs");
  writeFileSync(
    path,
    `const { parentPort } = require("node:worker_threads");
parentPort.postMessage({ kind: "ready" });
setTimeout(() => process.exit(3), 300);
`,
  );
  return path;
}

function autocheckpoint(connection: DatabaseSync): number {
  return Number(connection.prepare("PRAGMA wal_autocheckpoint").get()?.wal_autocheckpoint);
}

function walState(connection: DatabaseSync): WalState {
  const row = connection.prepare("PRAGMA wal_checkpoint(NOOP)").get();
  return { log: Number(row?.log), checkpointed: Number(row?.checkpointed) };
}

async function waitFor<T>(label: string, read: () => T | null | false, timeoutMs = WAIT_FOR_WORKER_MS): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

function writeRound(connection: DatabaseSync, round: number): void {
  const insert = connection.prepare("INSERT OR REPLACE INTO e2e_writes (id, body) VALUES (?, ?)");
  const body = "x".repeat(ROW_BYTES);
  for (let commit = 0; commit < COMMITS_PER_ROUND; commit += 1) {
    withTransaction(connection, () => {
      for (let row = 0; row < ROWS_PER_COMMIT; row += 1) insert.run(`${commit}-${row}`, `${body}${round}`);
    });
  }
}

async function openDatabase(userDataPath: string, workerPath?: string) {
  const database = new OpenBotDatabase(userDataPath, undefined, workerPath);
  await runCauseEffect(database.initialize());
  openDatabases.add(database);
  database.connection.exec("CREATE TABLE IF NOT EXISTS e2e_writes (id TEXT PRIMARY KEY, body TEXT NOT NULL)");
  return database;
}

function record(name: string, passed: boolean, detail: CaseResult["detail"]): void {
  report.cases.push({ name, passed, detail });
  assert.ok(passed, `${name}: ${JSON.stringify(detail)}`);
}

async function checkpointsMoveToWorker(workerPath: string, root: string): Promise<void> {
  const userData = join(root, "worker");
  const database = await openDatabase(userData, workerPath);
  const connection = database.connection;
  await waitFor(
    "the worker to take the checkpoints",
    () => autocheckpoint(connection) === BACKSTOP_WAL_AUTOCHECKPOINT_FRAMES,
  );
  drainCommitDurations();
  const rounds: { written: WalState; settled: WalState }[] = [];
  for (let round = 0; round < ROUNDS; round += 1) {
    writeRound(connection, round);
    const written = walState(connection);
    const settled = await waitFor("the worker checkpoint", () => {
      const state = walState(connection);
      return state.checkpointed === state.log && state.log > 0 ? state : null;
    });
    rounds.push({ written, settled });
  }
  const commits = drainCommitDurations();
  const maxFramesInRound = Math.max(...rounds.map((round) => round.written.log - round.written.checkpointed));
  record(
    "the worker checkpoints each round, and no round reaches the main-thread backstop",
    maxFramesInRound > MAIN_WAL_AUTOCHECKPOINT_FRAMES && maxFramesInRound < BACKSTOP_WAL_AUTOCHECKPOINT_FRAMES,
    {
      rounds,
      backstopFrames: BACKSTOP_WAL_AUTOCHECKPOINT_FRAMES,
      maxFramesInRound,
      commits: commits.length,
      maxCommitMs: Math.max(...commits),
    },
  );

  const reader = new DatabaseSync(database.path, { readOnly: true });
  reader.exec("BEGIN");
  reader.prepare("SELECT count(*) AS count FROM e2e_writes").get();
  writeRound(connection, ROUNDS);
  const pinned = walState(connection);
  await new Promise((done) => setTimeout(done, 2_500));
  const whilePinned = walState(connection);
  reader.exec("COMMIT");
  reader.close();
  const released = await waitFor("the worker checkpoint after the reader ends", () => {
    const state = walState(connection);
    return state.checkpointed === state.log ? state : null;
  });
  record(
    "frames that a reader kept are checkpointed after the reader ends, with no new write",
    whilePinned.checkpointed < whilePinned.log && released.log === pinned.log,
    { pinned, whilePinned, released },
  );

  database.close();
  record("a synchronous close stops the worker and removes the WAL file", !existsSync(`${database.path}-wal`), {
    walExists: existsSync(`${database.path}-wal`),
  });
}

async function missingWorkerKeepsMainCheckpoints(root: string): Promise<void> {
  const database = await openDatabase(join(root, "missing"), join(root, "missing", "no-worker.cjs"));
  const frames = autocheckpoint(database.connection);
  database.close();
  record("a missing worker file keeps the main-thread checkpoints", frames === MAIN_WAL_AUTOCHECKPOINT_FRAMES, {
    frames,
  });
}

async function exitedWorkerRestoresMainCheckpoints(root: string): Promise<void> {
  const database = await openDatabase(join(root, "exited"), writeExitingWorker());
  const connection = database.connection;
  const raised = await waitFor("the backstop", () => autocheckpoint(connection) === BACKSTOP_WAL_AUTOCHECKPOINT_FRAMES);
  const restored = await waitFor(
    "the main-thread checkpoints after the worker exits",
    () => autocheckpoint(connection) === MAIN_WAL_AUTOCHECKPOINT_FRAMES,
  );
  database.close();
  record("a worker that stops restores the main-thread checkpoints", raised && restored, {
    raised,
    restored,
  });
}

const root = await mkdtemp(join(tmpdir(), "openbot-wal-checkpoint-"));
try {
  await checkpointsMoveToWorker(workerPath, root);
  await missingWorkerKeepsMainCheckpoints(root);
  await exitedWorkerRestoresMainCheckpoints(root);
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  for (const database of openDatabases) database.close();
  rmSync(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report)}\n`);
  process.exit(0);
}

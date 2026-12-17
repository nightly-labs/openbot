import { existsSync } from "node:fs";
import { join } from "node:path";
import { Worker } from "node:worker_threads";
import type { SpreadsheetCellValue } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import type {
  SpreadsheetEditRefusal,
  SpreadsheetWorkerJob,
  SpreadsheetWorkerReply,
  SpreadsheetWorkerRequest,
} from "./spreadsheet-cell-worker-protocol";

const WORKER_IDLE_MS = 30_000;

export class SpreadsheetEditRefused extends Error {
  constructor(readonly reason: SpreadsheetEditRefusal) {
    super(
      reason === "too-large"
        ? sourceText("error.backend.spreadsheetTooLarge")
        : reason === "sheet-missing"
          ? sourceText("error.backend.spreadsheetSheetMissing")
          : sourceText("error.backend.spreadsheetEditFailed"),
    );
  }
}

interface PendingJob {
  resolve: (value: SpreadsheetCellValue | null) => void;
  reject: (error: Error) => void;
}

let worker: Worker | null = null;
let nextJobId = 0;
let idleTimer: ReturnType<typeof setTimeout> | undefined;
const pendingJobs = new Map<number, PendingJob>();
const fileQueues = new Map<string, Promise<unknown>>();

function workerPath(): string {
  const built = join(__dirname, "spreadsheet-cell-worker.js");
  return existsSync(built) ? built : join(__dirname, "spreadsheet-cell-worker.ts");
}

function failPendingJobs(error: Error): void {
  for (const job of pendingJobs.values()) job.reject(error);
  pendingJobs.clear();
}

function settle(reply: SpreadsheetWorkerReply): void {
  const job = pendingJobs.get(reply.id);
  if (!job) return;
  pendingJobs.delete(reply.id);
  if ("refusal" in reply) job.reject(new SpreadsheetEditRefused(reply.refusal));
  else if ("failure" in reply) job.reject(new Error(reply.failure));
  else job.resolve(reply.value);
  if (pendingJobs.size === 0) idle();
}

function idle(): void {
  const current = worker;
  if (!current) return;
  current.unref();
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (worker !== current || pendingJobs.size > 0) return;
    worker = null;
    void current.terminate();
  }, WORKER_IDLE_MS);
  idleTimer.unref();
}

function startWorker(): Worker {
  clearTimeout(idleTimer);
  if (worker) {
    worker.ref();
    return worker;
  }
  const started = new Worker(workerPath());
  started.on("message", settle);
  started.on("error", (error) => {
    if (worker === started) worker = null;
    failPendingJobs(error);
  });
  started.on("exit", () => {
    if (worker === started) worker = null;
    failPendingJobs(new Error("The spreadsheet worker stopped."));
  });
  worker = started;
  return started;
}

function runInWorker(job: SpreadsheetWorkerJob): Promise<SpreadsheetCellValue | null> {
  return new Promise((resolve, reject) => {
    const id = nextJobId++;
    pendingJobs.set(id, { resolve, reject });
    startWorker().postMessage({ ...job, id } satisfies SpreadsheetWorkerRequest);
  });
}

function serialized<T>(path: string, run: () => Promise<T>): Promise<T> {
  const previous = fileQueues.get(path) ?? Promise.resolve();
  const next = previous.then(run, run);
  const settled = next.catch(() => undefined);
  fileQueues.set(path, settled);
  void settled.then(() => {
    if (fileQueues.get(path) === settled) fileQueues.delete(path);
  });
  return next;
}

export function readSpreadsheetCell(
  path: string,
  sheet: string,
  row: number,
  column: number,
): Promise<SpreadsheetCellValue> {
  return serialized(path, async () => {
    const value = await runInWorker({ kind: "read", path, sheet, row, column });
    if (!value) throw new SpreadsheetEditRefused("not-editable");
    return value;
  });
}

export function editSpreadsheetCell(
  path: string,
  sheet: string,
  row: number,
  column: number,
  input: string,
): Promise<void> {
  return serialized(path, async () => {
    await runInWorker({ kind: "edit", path, sheet, row, column, input });
  });
}

import { existsSync } from "node:fs";
import { join } from "node:path";
import { Worker } from "node:worker_threads";
import type {
  SpreadsheetCellValue,
  SpreadsheetPreviewCellInput,
  SpreadsheetPreviewSession,
  SpreadsheetViewportFrame,
  SpreadsheetViewportInput,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import type {
  SpreadsheetEditRefusal,
  SpreadsheetWorkerJob,
  SpreadsheetWorkerReply,
  SpreadsheetWorkerRequest,
  SpreadsheetWorkerValue,
} from "./spreadsheet-cell-worker-protocol";

const WORKER_IDLE_MS = 30_000;
const PREVIEW_IDLE_MS = 300_000;
const MAX_TRACKED_PREVIEWS = 4;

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
  resolve: (value: SpreadsheetWorkerValue) => void;
  reject: (error: Error) => void;
}

let worker: Worker | null = null;
let nextJobId = 0;
let idleTimer: ReturnType<typeof setTimeout> | undefined;
const pendingJobs = new Map<number, PendingJob>();
const fileQueues = new Map<string, Promise<unknown>>();
const openPreviewHandles = new Set<string>();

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
  if ("refusal" in reply) {
    job.reject(
      reply.refusal === "preview-closed"
        ? new Error("Spreadsheet preview closed.")
        : new SpreadsheetEditRefused(reply.refusal),
    );
  } else if ("failure" in reply) {
    job.reject(new Error(reply.failure));
  } else {
    job.resolve(reply.value);
  }
  if (pendingJobs.size === 0) idle();
}

function idle(): void {
  const current = worker;
  if (!current) return;
  current.unref();
  clearTimeout(idleTimer);
  const timeoutMs = openPreviewHandles.size > 0 ? PREVIEW_IDLE_MS : WORKER_IDLE_MS;
  idleTimer = setTimeout(() => {
    if (worker !== current || pendingJobs.size > 0) return;
    worker = null;
    openPreviewHandles.clear();
    void current.terminate();
  }, timeoutMs);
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
  const stopped = (error: Error) => {
    if (worker !== started) return;
    worker = null;
    openPreviewHandles.clear();
    failPendingJobs(error);
  };
  started.on("error", stopped);
  started.on("exit", () => stopped(new Error("The spreadsheet worker stopped.")));
  worker = started;
  return started;
}

function runInWorker(job: SpreadsheetWorkerJob): Promise<SpreadsheetWorkerValue> {
  return new Promise((resolve, reject) => {
    const id = nextJobId++;
    pendingJobs.set(id, { resolve, reject });
    try {
      startWorker().postMessage({ ...job, id } satisfies SpreadsheetWorkerRequest);
    } catch (error) {
      pendingJobs.delete(id);
      if (pendingJobs.size === 0) idle();
      reject(error);
    }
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

function trackPreviewHandle(handleId: string): void {
  openPreviewHandles.delete(handleId);
  openPreviewHandles.add(handleId);
  while (openPreviewHandles.size > MAX_TRACKED_PREVIEWS) {
    const oldest = openPreviewHandles.values().next().value;
    if (!oldest) break;
    openPreviewHandles.delete(oldest);
  }
  if (pendingJobs.size === 0) idle();
}

function touchPreviewHandle(handleId: string): void {
  if (!openPreviewHandles.has(handleId)) return;
  openPreviewHandles.delete(handleId);
  openPreviewHandles.add(handleId);
  if (pendingJobs.size === 0) idle();
}

export function readSpreadsheetCell(
  path: string,
  sheet: string,
  row: number,
  column: number,
): Promise<SpreadsheetCellValue> {
  return serialized(path, async () => {
    const value = await runInWorker({ kind: "read", path, sheet, row, column });
    if (!value || !("input" in value)) throw new SpreadsheetEditRefused("not-editable");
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

export async function openSpreadsheetPreview(bytes: Uint8Array): Promise<SpreadsheetPreviewSession> {
  const value = await runInWorker({ kind: "preview-open", bytes });
  if (!value || !("handleId" in value)) throw new SpreadsheetEditRefused("not-editable");
  trackPreviewHandle(value.handleId);
  return value;
}

export async function renderSpreadsheetViewport(input: SpreadsheetViewportInput): Promise<SpreadsheetViewportFrame> {
  const value = await runInWorker({ kind: "preview-render", ...input });
  if (!value || !("displayList" in value)) throw new SpreadsheetEditRefused("not-editable");
  touchPreviewHandle(input.handleId);
  return value;
}

export async function readSpreadsheetMedia(handleId: string, assetId: string): Promise<Uint8Array | null> {
  const value = await runInWorker({ kind: "preview-media", handleId, assetId });
  if (value === null) return null;
  if (!(value instanceof Uint8Array)) throw new SpreadsheetEditRefused("not-editable");
  touchPreviewHandle(handleId);
  return value;
}

export async function readSpreadsheetPreviewCell(
  input: SpreadsheetPreviewCellInput,
): Promise<SpreadsheetCellValue | null> {
  const value = await runInWorker({ kind: "preview-cell", ...input });
  if (value === null) return null;
  if (!("input" in value)) throw new SpreadsheetEditRefused("not-editable");
  touchPreviewHandle(input.handleId);
  return value;
}

export async function closeSpreadsheetPreview(handleId: string): Promise<void> {
  openPreviewHandles.delete(handleId);
  if (!worker) return;
  await runInWorker({ kind: "preview-close", handleId });
}

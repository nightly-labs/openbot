import { DatabaseSync } from "node:sqlite";
import { parentPort, workerData } from "node:worker_threads";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import {
  WAL_CHECKPOINT_CLOSED_SLOT,
  WAL_CHECKPOINT_STOP_SLOT,
  type WalCheckpointWorkerData,
  type WalCheckpointWorkerReply,
} from "./wal-checkpoint-protocol";

const BUSY_TIMEOUT_MS = 5_000;
const MAX_FAILURES_IN_A_ROW = 3;

function readWorkerData(value: unknown): WalCheckpointWorkerData {
  if (
    !isDynamicRecord(value) ||
    typeof value.databasePath !== "string" ||
    !(value.control instanceof SharedArrayBuffer) ||
    typeof value.intervalMs !== "number"
  )
    throw new Error("The WAL checkpoint worker received invalid worker data.");
  return { databasePath: value.databasePath, control: value.control, intervalMs: value.intervalMs };
}

const port = parentPort;
if (!port) throw new Error("The WAL checkpoint worker has no parent port.");
const data = readWorkerData(workerData);
const control = new Int32Array(data.control);

function reply(message: WalCheckpointWorkerReply): void {
  port?.postMessage(message);
}

function markClosed(): void {
  Atomics.store(control, WAL_CHECKPOINT_CLOSED_SLOT, 1);
  Atomics.notify(control, WAL_CHECKPOINT_CLOSED_SLOT);
}

function messageOf(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

function runCheckpoints(connection: DatabaseSync): void {
  connection.exec(`PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS}`);
  connection.exec("PRAGMA synchronous = NORMAL");
  const checkpoint = connection.prepare("PRAGMA wal_checkpoint(PASSIVE)");
  reply({ kind: "ready" });
  let failuresInARow = 0;
  while (Atomics.wait(control, WAL_CHECKPOINT_STOP_SLOT, 0, data.intervalMs) === "timed-out") {
    try {
      checkpoint.get();
      failuresInARow = 0;
    } catch (cause) {
      failuresInARow += 1;
      reply({ kind: "failed", message: messageOf(cause) });
      if (failuresInARow >= MAX_FAILURES_IN_A_ROW) return;
    }
  }
}

let connection: DatabaseSync | null = null;
try {
  connection = new DatabaseSync(data.databasePath);
  runCheckpoints(connection);
} catch (cause) {
  reply({ kind: "failed", message: messageOf(cause) });
} finally {
  try {
    connection?.close();
  } finally {
    markClosed();
    port.close();
  }
}

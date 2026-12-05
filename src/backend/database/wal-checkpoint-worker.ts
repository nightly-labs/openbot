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

function readWorkerData(value: unknown): WalCheckpointWorkerData {
  if (
    !isDynamicRecord(value) ||
    typeof value.databasePath !== "string" ||
    !(value.control instanceof SharedArrayBuffer) ||
    typeof value.intervalMs !== "number"
  )
    throw new Error("The WAL checkpoint worker received no database path.");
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

const connection = new DatabaseSync(data.databasePath);
try {
  connection.exec(`PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS}`);
  connection.exec("PRAGMA synchronous = NORMAL");
  const checkpoint = connection.prepare("PRAGMA wal_checkpoint(PASSIVE)");
  reply({ kind: "ready" });
  while (Atomics.wait(control, WAL_CHECKPOINT_STOP_SLOT, 0, data.intervalMs) === "timed-out") checkpoint.get();
} catch (cause) {
  reply({ kind: "failed", message: cause instanceof Error ? cause.message : String(cause) });
} finally {
  connection.close();
  markClosed();
  port.close();
}

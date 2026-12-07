import { DatabaseSync } from "node:sqlite";
import { parentPort, workerData } from "node:worker_threads";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { runMessageSearch, SEARCH_LIVE_FUNCTION } from "./conversation-message-search";
import {
  SEARCH_CANCELLED_MESSAGE,
  type SearchWorkerData,
  type SearchWorkerReply,
  type SearchWorkerRequest,
} from "./conversation-search-protocol";
import { registerTextFunctions } from "./text-functions";

const BUSY_TIMEOUT_MS = 5_000;
const CACHE_SIZE_KIB = 65_536;

function readWorkerData(value: unknown): SearchWorkerData {
  if (
    !isDynamicRecord(value) ||
    typeof value.databasePath !== "string" ||
    !(value.cancelFlag instanceof SharedArrayBuffer)
  )
    throw new Error("The conversation search worker received no database path.");
  return { databasePath: value.databasePath, cancelFlag: value.cancelFlag };
}

const port = parentPort;
if (!port) throw new Error("The conversation search worker has no parent port.");
const data = readWorkerData(workerData);
const cancelled = new Int32Array(data.cancelFlag);
const connection = new DatabaseSync(data.databasePath, { readOnly: true });
let runningId = 0;
connection.exec(`PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS}`);
connection.exec(`PRAGMA cache_size = -${CACHE_SIZE_KIB}`);
registerTextFunctions(connection);
connection.function(SEARCH_LIVE_FUNCTION, { deterministic: false, varargs: true }, () => {
  if (Atomics.load(cancelled, 0) === runningId) throw new Error(SEARCH_CANCELLED_MESSAGE);
  return 1;
});

function reply(message: SearchWorkerReply): void {
  port?.postMessage(message);
}

port.on("message", (request: SearchWorkerRequest) => {
  if (request.kind === "close") {
    connection.close();
    port.close();
    return;
  }
  runningId = request.id;
  try {
    reply({ kind: "page", id: request.id, page: runMessageSearch(connection, request.plan, { checkLive: true }) });
  } catch (cause) {
    reply({ kind: "failed", id: request.id, message: cause instanceof Error ? cause.message : String(cause) });
  } finally {
    runningId = 0;
  }
});
reply({ kind: "ready" });

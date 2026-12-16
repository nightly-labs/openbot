import { basename } from "node:path";
import { Worker } from "node:worker_threads";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Effect } from "effect";
import { DamagedDatabaseError } from "../openbot-database-schema";

const logger = createOpenBotLogger("database-check");

const DAMAGED_DATABASE_CODES: ReadonlySet<number> = new Set([11, 26]);
const MAX_CAUSE_DEPTH = 8;

const CHECK_WORKER_SOURCE = `
const { DatabaseSync } = require("node:sqlite");
const { parentPort, workerData } = require("node:worker_threads");
let result;
try {
  const db = new DatabaseSync(workerData, { readOnly: true, timeout: 5000 });
  try {
    result = { problems: db.prepare("PRAGMA quick_check(20)").all().map((row) => String(row.quick_check)) };
  } finally {
    db.close();
  }
} catch (error) {
  result = {
    failure: error instanceof Error ? error.message : String(error),
    code: typeof error === "object" && error !== null && "errcode" in error ? Number(error.errcode) : 0,
  };
}
parentPort.postMessage(result);
`;

export function isDamagedDatabaseCode(code: number | undefined): boolean {
  return DAMAGED_DATABASE_CODES.has((code ?? 0) & 0xff);
}

export function isDamagedDatabaseFailure(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < MAX_CAUSE_DEPTH && typeof current === "object" && current !== null; depth += 1) {
    if (current instanceof DamagedDatabaseError) return true;
    if ("errcode" in current && typeof current.errcode === "number" && isDamagedDatabaseCode(current.errcode))
      return true;
    current = "cause" in current ? current.cause : undefined;
  }
  return false;
}

function checkResult(message: unknown, databasePath: string): readonly unknown[] | null {
  if (typeof message !== "object" || message === null) return null;
  if ("problems" in message && Array.isArray(message.problems)) return message.problems;
  const failure = "failure" in message ? String(message.failure).replaceAll(databasePath, basename(databasePath)) : "";
  const code = "code" in message && typeof message.code === "number" ? message.code : 0;
  if (isDamagedDatabaseCode(code)) return [failure];
  logger.warn("The database check thread could not run the check.", { failure, code });
  return null;
}

export function checkDatabaseIntegrityInWorker(databasePath: string): Effect.Effect<readonly unknown[] | null> {
  return Effect.callback<readonly unknown[] | null>((resume) => {
    let worker: Worker;
    try {
      worker = new Worker(CHECK_WORKER_SOURCE, { eval: true, workerData: databasePath });
    } catch (error) {
      logger.warn("Could not start the database check thread.", toLogValue(error));
      resume(Effect.succeed(null));
      return;
    }
    let settled = false;
    const settle = (problems: readonly unknown[] | null) => {
      if (settled) return;
      settled = true;
      resume(Effect.succeed(problems));
    };
    worker.once("message", (message: unknown) => settle(checkResult(message, databasePath)));
    worker.once("error", (error) => {
      logger.warn("The database check thread stopped with an error.", toLogValue(error));
      settle(null);
    });
    worker.once("exit", () => {
      if (!settled) logger.warn("The database check thread stopped before the check ended.");
      settle(null);
    });
    return Effect.promise(async () => {
      settled = true;
      await worker.terminate();
    });
  });
}

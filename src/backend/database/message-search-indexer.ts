import type { DatabaseSync } from "node:sqlite";
import { Worker } from "node:worker_threads";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { databaseRows, requiredNumberColumn, requiredStringColumn } from "./database-rows";
import { withTransaction } from "./sqlite-transaction";

const logger = createOpenBotLogger("message-search-indexer");

const IDLE = 0;
const RUNNING = 1;
const CLOSED = 2;
const BATCH_ROWS = 64;
const BATCH_BUDGET_MS = 4;
const FIRST_BATCH_DELAY_MS = 250;
const SHORTEST_REST_MS = 5;
const REST_PER_WORK = 2;
const LONGEST_CLOSE_WAIT_MS = 5000;
const BUSY_RETRY_MS = 1000;

const PENDING_ROWS_SQL = `SELECT rowid AS pending_rowid, thread_id, message_id
  FROM thread_message_search_pending ORDER BY rowid LIMIT ${BATCH_ROWS}`;
const ENSURE_MAP_SQL = `INSERT INTO thread_message_search_map(thread_id, message_id)
  SELECT ?1, ?2
  WHERE EXISTS (SELECT 1 FROM projection_thread_messages WHERE thread_id = ?1 AND message_id = ?2)
    AND NOT EXISTS (SELECT 1 FROM thread_message_search_map WHERE thread_id = ?1 AND message_id = ?2)`;
const REMOVE_INDEXED_SQL = `DELETE FROM thread_message_search
  WHERE rowid IN (SELECT search_rowid FROM thread_message_search_map WHERE thread_id = ?1 AND message_id = ?2)`;
const INDEX_SQL = `INSERT INTO thread_message_search(rowid, text)
  SELECT fts_map.search_rowid, COALESCE(json_extract(message.message_json, '$.text'), '')
  FROM thread_message_search_map fts_map
  JOIN projection_thread_messages message
    ON message.thread_id = fts_map.thread_id AND message.message_id = fts_map.message_id
  WHERE fts_map.thread_id = ?1 AND fts_map.message_id = ?2 AND message.status IS NOT 'streaming'`;
const DONE_SQL = "DELETE FROM thread_message_search_pending WHERE rowid = ?";
const ANY_PENDING_SQL = "SELECT 1 AS pending FROM thread_message_search_pending LIMIT 1";

const INDEXER_WORKER_SOURCE = `
const { DatabaseSync } = require("node:sqlite");
const { parentPort, workerData } = require("node:worker_threads");
const state = new Int32Array(workerData.state);
function indexBatch(db) {
  const pending = db.prepare(${JSON.stringify(PENDING_ROWS_SQL)});
  const ensureMap = db.prepare(${JSON.stringify(ENSURE_MAP_SQL)});
  const removeIndexed = db.prepare(${JSON.stringify(REMOVE_INDEXED_SQL)});
  const index = db.prepare(${JSON.stringify(INDEX_SQL)});
  const done = db.prepare(${JSON.stringify(DONE_SQL)});
  if (!db.prepare(${JSON.stringify(ANY_PENDING_SQL)}).get()) return { indexed: 0, more: false };
  db.exec("BEGIN IMMEDIATE");
  try {
    const started = performance.now();
    const rows = pending.all();
    let indexed = 0;
    for (const row of rows) {
      ensureMap.run(row.thread_id, row.message_id);
      removeIndexed.run(row.thread_id, row.message_id);
      index.run(row.thread_id, row.message_id);
      done.run(row.pending_rowid);
      indexed += 1;
      if (performance.now() - started >= ${BATCH_BUDGET_MS}) break;
    }
    db.exec("COMMIT");
    return { indexed, more: indexed < rows.length || rows.length === ${BATCH_ROWS} };
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  }
}
parentPort.on("message", () => {
  if (Atomics.compareExchange(state, 0, ${IDLE}, ${RUNNING}) !== ${IDLE}) return;
  const started = performance.now();
  let failure = null;
  let busy = false;
  let result = { indexed: 0, more: false };
  try {
    const db = new DatabaseSync(workerData.path);
    try {
      db.exec("PRAGMA busy_timeout = 5000");
      db.exec("PRAGMA synchronous = NORMAL");
      result = indexBatch(db);
    } finally {
      db.close();
    }
  } catch (error) {
    failure = error instanceof Error ? error.message : String(error);
    const primaryCode = typeof error?.errcode === "number" ? error.errcode & 0xff : null;
    busy = primaryCode === 5 || primaryCode === 6;
  }
  Atomics.store(state, 0, ${IDLE});
  Atomics.notify(state, 0);
  parentPort.postMessage({ failure, busy, indexed: result.indexed, more: result.more, workMs: performance.now() - started });
});
`;

interface BatchResult {
  failure: unknown;
  busy: boolean;
  more: boolean;
  workMs: number;
}

function batchResult(message: unknown): BatchResult {
  if (typeof message !== "object" || message === null)
    return { failure: "Invalid index result", busy: false, more: false, workMs: 0 };
  const failure = "failure" in message ? message.failure : null;
  const busy = "busy" in message && message.busy === true;
  const more = "more" in message && message.more === true;
  const workMs = "workMs" in message && typeof message.workMs === "number" ? message.workMs : 0;
  return { failure, busy, more, workMs };
}

export function indexPendingMessageSearchBatch(db: DatabaseSync): { indexed: number; more: boolean } {
  if (!db.prepare(ANY_PENDING_SQL).get()) return { indexed: 0, more: false };
  return withTransaction(db, () => {
    const started = performance.now();
    const rows = databaseRows(db.prepare(PENDING_ROWS_SQL).all());
    const ensureMap = db.prepare(ENSURE_MAP_SQL);
    const removeIndexed = db.prepare(REMOVE_INDEXED_SQL);
    const index = db.prepare(INDEX_SQL);
    const done = db.prepare(DONE_SQL);
    let indexed = 0;
    for (const row of rows) {
      const threadId = requiredStringColumn(row, "thread_id");
      const messageId = requiredStringColumn(row, "message_id");
      ensureMap.run(threadId, messageId);
      removeIndexed.run(threadId, messageId);
      index.run(threadId, messageId);
      done.run(requiredNumberColumn(row, "pending_rowid"));
      indexed += 1;
      if (performance.now() - started >= BATCH_BUDGET_MS) break;
    }
    return { indexed, more: indexed < rows.length || rows.length === BATCH_ROWS };
  });
}

export interface MessageSearchIndexerOptions {
  path: string;
  connection: DatabaseSync;
}

export class MessageSearchIndexer {
  readonly #path: string;
  readonly #connection: DatabaseSync;
  readonly #state = new Int32Array(new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT));
  #worker: Worker | null = null;
  #timer: ReturnType<typeof setTimeout> | null = null;
  #requested = false;
  #dirty = false;
  #onMainThread = false;
  #mainThreadBatch = false;
  #stopped = false;
  #idleWaiters: Array<() => void> = [];

  constructor(options: MessageSearchIndexerOptions) {
    this.#path = options.path;
    this.#connection = options.connection;
    this.#schedule(0);
  }

  noteCommit(): void {
    if (this.#mainThreadBatch) return;
    this.#dirty = true;
    this.#schedule(FIRST_BATCH_DELAY_MS);
  }

  idle(): Promise<void> {
    if (this.#stopped || (!this.#timer && !this.#requested)) return Promise.resolve();
    this.#holdProcess(true);
    return new Promise((resolve) => this.#idleWaiters.push(resolve));
  }

  close(): void {
    this.#stopped = true;
    if (this.#timer) clearTimeout(this.#timer);
    this.#timer = null;
    const worker = this.#worker;
    this.#worker = null;
    if (worker) {
      this.#waitForRunningBatch();
      void worker.terminate();
    }
    this.#settleIdle();
  }

  #schedule(delayMs: number): void {
    if (this.#stopped || this.#timer || this.#requested) return;
    this.#timer = setTimeout(() => {
      this.#timer = null;
      this.#run();
    }, delayMs);
    if (this.#idleWaiters.length === 0) this.#timer.unref?.();
  }

  #run(): void {
    if (this.#stopped) return;
    this.#dirty = false;
    if (this.#onMainThread) {
      this.#runOnMainThread();
      return;
    }
    try {
      this.#ensureWorker().postMessage(null);
      this.#requested = true;
    } catch (error) {
      this.#fail(error);
    }
  }

  #runOnMainThread(): void {
    const started = performance.now();
    let more = false;
    this.#mainThreadBatch = true;
    try {
      more = indexPendingMessageSearchBatch(this.#connection).more;
    } catch (error) {
      logger.warn("Unable to update the message search index", toLogValue(error));
    } finally {
      this.#mainThreadBatch = false;
    }
    this.#afterBatch(more, performance.now() - started);
  }

  #ensureWorker(): Worker {
    if (this.#worker) return this.#worker;
    const worker = new Worker(INDEXER_WORKER_SOURCE, {
      eval: true,
      workerData: { path: this.#path, state: this.#state.buffer },
    });
    if (this.#idleWaiters.length === 0) worker.unref();
    worker.on("message", (message: unknown) => this.#indexed(batchResult(message)));
    worker.once("error", (error) => this.#fail(error));
    worker.once("exit", (exitCode) => {
      if (this.#worker === worker) this.#fail(new Error(`Message search worker exited with code ${exitCode}`));
    });
    this.#worker = worker;
    return worker;
  }

  #indexed({ failure, busy, more, workMs }: BatchResult): void {
    this.#requested = false;
    if (this.#stopped) return;
    if (failure !== null && busy) {
      this.#schedule(BUSY_RETRY_MS);
      return;
    }
    if (failure !== null) {
      this.#fail(failure);
      return;
    }
    this.#afterBatch(more, workMs);
  }

  #afterBatch(more: boolean, workMs: number): void {
    if (more || this.#dirty) this.#schedule(Math.max(SHORTEST_REST_MS, workMs * REST_PER_WORK));
    else this.#settleIdle();
  }

  #fail(error: unknown): void {
    if (this.#stopped || this.#onMainThread) return;
    logger.warn(
      "Unable to update the message search index off the main thread; the main thread updates it",
      toLogValue(error),
    );
    this.#onMainThread = true;
    this.#requested = false;
    const worker = this.#worker;
    this.#worker = null;
    Atomics.store(this.#state, 0, CLOSED);
    if (worker) void worker.terminate();
    this.#schedule(FIRST_BATCH_DELAY_MS);
  }

  #settleIdle(): void {
    const waiters = this.#idleWaiters;
    this.#idleWaiters = [];
    if (waiters.length > 0) this.#holdProcess(false);
    for (const resolve of waiters) resolve();
  }

  #holdProcess(hold: boolean): void {
    if (hold) {
      this.#timer?.ref?.();
      this.#worker?.ref();
    } else {
      this.#timer?.unref?.();
      this.#worker?.unref();
    }
  }

  #waitForRunningBatch(): void {
    const deadline = performance.now() + LONGEST_CLOSE_WAIT_MS;
    while (Atomics.compareExchange(this.#state, 0, IDLE, CLOSED) === RUNNING) {
      const remaining = deadline - performance.now();
      if (remaining <= 0) return;
      Atomics.wait(this.#state, 0, RUNNING, remaining);
    }
  }
}

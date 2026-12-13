import type { DatabaseSync } from "node:sqlite";
import { Worker } from "node:worker_threads";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";

const logger = createOpenBotLogger("wal-checkpointer");

const IDLE = 0;
const RUNNING = 1;
const CLOSED = 2;
const COMMITS_PER_CHECKPOINT = 64;
const SHORTEST_CHECKPOINT_GAP_MS = 1000;
const LONGEST_CLOSE_WAIT_MS = 5000;
export const MAIN_THREAD_CHECKPOINT_PAGES = 2000;
const BACKSTOP_CHECKPOINT_PAGES = 8000;
const WORKER_CHECKPOINT_FRAMES = 2000;

const CHECKPOINT_WORKER_SOURCE = `
const { DatabaseSync } = require("node:sqlite");
const { parentPort, workerData } = require("node:worker_threads");
const state = new Int32Array(workerData.state);
parentPort.on("message", () => {
  if (Atomics.compareExchange(state, 0, ${IDLE}, ${RUNNING}) !== ${IDLE}) return;
  let failure = null;
  let frames = 0;
  try {
    const db = new DatabaseSync(workerData.path);
    try {
      frames = Number(db.prepare("PRAGMA wal_checkpoint(PASSIVE)").get()?.log ?? 0);
    } finally {
      db.close();
    }
  } catch (error) {
    failure = error instanceof Error ? error.message : String(error);
  }
  Atomics.store(state, 0, ${IDLE});
  Atomics.notify(state, 0);
  parentPort.postMessage({ failure, frames });
});
`;

interface CheckpointResult {
  failure: unknown;
  frames: number;
}

function checkpointResult(message: unknown): CheckpointResult {
  if (typeof message !== "object" || message === null) return { failure: "Invalid checkpoint result", frames: 0 };
  const failure = "failure" in message ? message.failure : null;
  const frames = "frames" in message && typeof message.frames === "number" ? message.frames : 0;
  return { failure, frames };
}

export interface WalCheckpointerOptions {
  path: string;
  connection: DatabaseSync;
}

export class WalCheckpointer {
  readonly #path: string;
  readonly #connection: DatabaseSync;
  readonly #state = new Int32Array(new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT));
  #worker: Worker | null = null;
  #commits = 0;
  #commitsSinceCheckpoint = 0;
  #commitsPerCheckpoint = 1;
  #lastRequestAt = Number.NEGATIVE_INFINITY;
  #requested = false;
  #backstop = false;
  #stopped = false;

  constructor(options: WalCheckpointerOptions) {
    this.#path = options.path;
    this.#connection = options.connection;
  }

  noteCommit(): void {
    this.#commits += 1;
    this.#commitsSinceCheckpoint += 1;
    if (this.#stopped || this.#requested || this.#commits < this.#commitsPerCheckpoint) return;
    const now = performance.now();
    const gap = (SHORTEST_CHECKPOINT_GAP_MS * this.#commitsPerCheckpoint) / COMMITS_PER_CHECKPOINT;
    if (now - this.#lastRequestAt < gap) return;
    this.#commits = 0;
    this.#lastRequestAt = now;
    try {
      this.#ensureWorker().postMessage(null);
      this.#requested = true;
    } catch (error) {
      this.#fail(error);
    }
  }

  close(): void {
    const worker = this.#worker;
    this.#worker = null;
    this.#stopped = true;
    if (!worker) return;
    this.#waitForRunningCheckpoint();
    void worker.terminate();
  }

  #ensureWorker(): Worker {
    if (this.#worker) return this.#worker;
    const worker = new Worker(CHECKPOINT_WORKER_SOURCE, {
      eval: true,
      workerData: { path: this.#path, state: this.#state.buffer },
    });
    worker.unref();
    worker.on("message", (message: unknown) => this.#checkpointed(checkpointResult(message)));
    worker.once("error", (error) => this.#fail(error));
    worker.once("exit", (exitCode) => {
      if (this.#worker === worker) this.#fail(new Error(`WAL checkpoint worker exited with code ${exitCode}`));
    });
    this.#worker = worker;
    return worker;
  }

  #checkpointed({ failure, frames }: CheckpointResult): void {
    this.#requested = false;
    if (this.#stopped) return;
    const succeeded = failure === null;
    if (succeeded) this.#adaptToFrames(frames);
    if (!succeeded && this.#backstop) {
      logger.warn(
        "Unable to checkpoint the database off the main thread; the main thread checkpoints it",
        toLogValue(failure),
      );
    }
    this.#setBackstop(succeeded);
  }

  #adaptToFrames(frames: number): void {
    const framesPerCommit = frames / Math.max(1, this.#commitsSinceCheckpoint);
    this.#commitsSinceCheckpoint = 0;
    const commits =
      framesPerCommit > 0 ? Math.floor(WORKER_CHECKPOINT_FRAMES / framesPerCommit) : COMMITS_PER_CHECKPOINT;
    this.#commitsPerCheckpoint = Math.max(1, Math.min(COMMITS_PER_CHECKPOINT, commits));
  }

  #fail(error: unknown): void {
    if (this.#stopped) return;
    logger.warn(
      "Unable to checkpoint the database off the main thread; the main thread checkpoints it",
      toLogValue(error),
    );
    this.#stopped = true;
    this.#requested = false;
    this.#setBackstop(false);
    const worker = this.#worker;
    this.#worker = null;
    Atomics.store(this.#state, 0, CLOSED);
    if (worker) void worker.terminate();
  }

  #setBackstop(enabled: boolean): void {
    if (this.#backstop === enabled) return;
    try {
      this.#connection.exec(
        `PRAGMA wal_autocheckpoint = ${enabled ? BACKSTOP_CHECKPOINT_PAGES : MAIN_THREAD_CHECKPOINT_PAGES}`,
      );
      this.#backstop = enabled;
    } catch (error) {
      logger.warn("Unable to change the database checkpoint size", toLogValue(error));
    }
  }

  #waitForRunningCheckpoint(): void {
    const deadline = performance.now() + LONGEST_CLOSE_WAIT_MS;
    while (Atomics.compareExchange(this.#state, 0, IDLE, CLOSED) === RUNNING) {
      const remaining = deadline - performance.now();
      if (remaining <= 0) return;
      Atomics.wait(this.#state, 0, RUNNING, remaining);
    }
  }
}

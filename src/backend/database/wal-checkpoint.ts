import { existsSync } from "node:fs";
import { Worker } from "node:worker_threads";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import {
  WAL_CHECKPOINT_CLOSED_SLOT,
  WAL_CHECKPOINT_CONTROL_SLOTS,
  WAL_CHECKPOINT_STOP_SLOT,
  type WalCheckpointWorkerData,
  type WalCheckpointWorkerReply,
} from "./wal-checkpoint-protocol";

export const MAIN_WAL_AUTOCHECKPOINT_FRAMES = 2_000;
export const BACKSTOP_WAL_AUTOCHECKPOINT_FRAMES = 10_000;
const CHECKPOINT_INTERVAL_MS = 2_000;
const STOP_DEADLINE_MS = 2_000;

const logger = createOpenBotLogger("wal-checkpoint");

export interface WalCheckpointWorkerOptions {
  readonly workerPath: string;
  readonly databasePath: string;
  readonly setAutocheckpoint: (frames: number) => void;
  readonly intervalMs?: number;
}

export class WalCheckpointWorker {
  readonly #worker: Worker;
  readonly #control: Int32Array;
  readonly #setAutocheckpoint: (frames: number) => void;
  #stopped = false;

  private constructor(worker: Worker, control: Int32Array, setAutocheckpoint: (frames: number) => void) {
    this.#worker = worker;
    this.#control = control;
    this.#setAutocheckpoint = setAutocheckpoint;
    worker.unref();
    worker.on("message", (reply: WalCheckpointWorkerReply) => this.#onReply(reply));
    worker.on("error", (cause) => logger.warn("The WAL checkpoint worker failed.", toLogValue(cause)));
    worker.once("exit", (exitCode) => this.#onExit(exitCode));
  }

  static start(options: WalCheckpointWorkerOptions): WalCheckpointWorker | null {
    if (!existsSync(options.workerPath)) {
      logger.warn("The WAL checkpoint worker file is missing. The main thread checkpoints the database.", {
        workerPath: options.workerPath,
      });
      return null;
    }
    const shared = new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT * WAL_CHECKPOINT_CONTROL_SLOTS);
    const workerData: WalCheckpointWorkerData = {
      databasePath: options.databasePath,
      control: shared,
      intervalMs: options.intervalMs ?? CHECKPOINT_INTERVAL_MS,
    };
    try {
      return new WalCheckpointWorker(
        new Worker(options.workerPath, { workerData }),
        new Int32Array(shared),
        options.setAutocheckpoint,
      );
    } catch (cause) {
      logger.warn("The WAL checkpoint worker did not start. The main thread checkpoints the database.", {
        cause: toLogValue(cause),
      });
      return null;
    }
  }

  stop(): void {
    if (this.#stopped) return;
    this.#stopped = true;
    this.#restoreMainCheckpoints();
    Atomics.store(this.#control, WAL_CHECKPOINT_STOP_SLOT, 1);
    Atomics.notify(this.#control, WAL_CHECKPOINT_STOP_SLOT);
    if (Atomics.wait(this.#control, WAL_CHECKPOINT_CLOSED_SLOT, 0, STOP_DEADLINE_MS) !== "timed-out") return;
    logger.warn("The WAL checkpoint worker did not close in time.", { deadlineMs: STOP_DEADLINE_MS });
    void this.#worker.terminate();
  }

  #onReply(reply: WalCheckpointWorkerReply): void {
    if (this.#stopped) return;
    if (reply.kind === "failed") {
      logger.warn("A WAL checkpoint in the worker failed. The main thread checkpoints the database.", {
        message: reply.message,
      });
      return;
    }
    this.#apply(BACKSTOP_WAL_AUTOCHECKPOINT_FRAMES);
  }

  #onExit(exitCode: number): void {
    if (this.#stopped) return;
    this.#stopped = true;
    logger.warn("The WAL checkpoint worker stopped. The main thread checkpoints the database.", { exitCode });
    this.#restoreMainCheckpoints();
  }

  #restoreMainCheckpoints(): void {
    this.#apply(MAIN_WAL_AUTOCHECKPOINT_FRAMES);
  }

  #apply(frames: number): void {
    try {
      this.#setAutocheckpoint(frames);
    } catch (cause) {
      logger.warn("The WAL checkpoint limit did not change.", { frames, cause: toLogValue(cause) });
    }
  }
}

import type { IdleRestart as IdleRestartStatus, IdleRestartTarget, UpdateStatus } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect, Result } from "effect";
import type { RoutineHoldWindow } from "../backend/routine-store";
import { type RestartReadiness, withoutOpenQuestions } from "./update-readiness";
import type { UpdateService } from "./update-service";

interface IdleRestartUpdater {
  getStatus(): UpdateStatus;
  installHandedOff(): boolean;
  installUpdate: UpdateService["installUpdate"];
  stageUpdate: UpdateService["stageUpdate"];
  setIdleRestart(restart: IdleRestartStatus | null): void;
}

export interface IdleRestartOptions {
  updater: IdleRestartUpdater;
  describeReadiness: () => RestartReadiness;
  holdRoutines: () => void;
  releaseRoutines: () => void;
  recordHold: (window: RoutineHoldWindow | null) => void;
  relaunch: () => void;
  log: (message: string) => void;
  pollMs?: number;
  maxRoutineHoldMs?: number;
}

const DEFAULT_POLL_MS = 5_000;
const DEFAULT_MAX_ROUTINE_HOLD_MS = 30 * 60_000;
const REASONS_THAT_LET_ROUTINES_RUN: ReadonlySet<string> = new Set(["open-question", "background-work"]);

export class IdleRestart {
  readonly #updater: IdleRestartUpdater;
  readonly #describeReadiness: () => RestartReadiness;
  readonly #holdRoutines: () => void;
  readonly #releaseRoutines: () => void;
  readonly #recordHold: (window: RoutineHoldWindow | null) => void;
  readonly #relaunch: () => void;
  readonly #log: (message: string) => void;
  readonly #pollMs: number;
  readonly #maxRoutineHoldMs: number;
  #status: IdleRestartStatus | null = null;
  #heldSince: Date | null = null;
  #requestedAt: number | null = null;
  #timer: ReturnType<typeof setTimeout> | null = null;
  #restarting = false;
  #handedOff = false;
  #ignoresOpenQuestions = false;

  constructor(options: IdleRestartOptions) {
    this.#updater = options.updater;
    this.#describeReadiness = options.describeReadiness;
    this.#holdRoutines = options.holdRoutines;
    this.#releaseRoutines = options.releaseRoutines;
    this.#recordHold = options.recordHold;
    this.#relaunch = options.relaunch;
    this.#log = options.log;
    this.#pollMs = options.pollMs ?? DEFAULT_POLL_MS;
    this.#maxRoutineHoldMs = options.maxRoutineHoldMs ?? DEFAULT_MAX_ROUTINE_HOLD_MS;
  }

  request(target: IdleRestartTarget, options: { ignoreOpenQuestions?: boolean } = {}): UpdateStatus {
    if (this.#restarting || this.#updater.getStatus().phase === "installing") {
      throw new Error(sourceText("error.update.alreadyRestarting"));
    }
    if (target === "update") {
      const status = this.#updater.getStatus();
      if (status.managedByHost) throw new Error(sourceText("error.update.managedByHost"));
      if (status.phase !== "ready") throw new Error(sourceText("error.update.notReady"));
    }
    this.#ignoresOpenQuestions = options.ignoreOpenQuestions === true;
    this.#requestedAt = Date.now();
    this.#hold();
    this.#log(`The user asked for a restart when idle (${target}).`);
    this.#publish({ target, waitingFor: [] });
    this.#schedule(0);
    return this.#updater.getStatus();
  }

  restartNow(): UpdateStatus {
    if (this.#restarting || this.#updater.getStatus().phase === "installing") {
      throw new Error(sourceText("error.update.alreadyRestarting"));
    }
    const status = this.#status;
    if (!status || status.error) return this.#updater.getStatus();
    this.#clearTimer();
    this.#log(`The user asked to restart now while waiting for: ${status.waitingFor.join(", ") || "nothing"}.`);
    this.#startRestart(status);
    Effect.runFork(this.#restart(status));
    return this.#updater.getStatus();
  }

  cancel(): UpdateStatus {
    if (this.#restarting) throw new Error(sourceText("error.update.alreadyRestarting"));
    if (this.#status && !this.#status.error) this.#log("The restart when idle was cancelled.");
    this.#end(null);
    return this.#updater.getStatus();
  }

  dispose(): void {
    this.#clearTimer();
    this.#keepHold();
  }

  #schedule(delayMs: number): void {
    this.#clearTimer();
    this.#timer = setTimeout(() => {
      this.#timer = null;
      Effect.runFork(this.#attempt());
    }, delayMs);
    this.#timer.unref?.();
  }

  readonly #attempt = Effect.fn("IdleRestart.attempt")(function* (this: IdleRestart) {
    const status = this.#status;
    if (!status || status.error || this.#waitsForWork(status)) return;
    if (status.target === "update" && this.#updater.getStatus().phase === "ready") {
      const staged = yield* Effect.result(this.#updater.stageUpdate());
      if (this.#status !== status || this.#restarting) return;
      if (Result.isFailure(staged)) {
        this.#failRestart(status, staged.failure.cause);
        return;
      }
      if (this.#waitsForWork(status)) return;
    }
    this.#log("No work runs.");
    this.#startRestart(status);
    yield* this.#restart(status);
  });

  #waitsForWork(status: IdleRestartStatus): boolean {
    const readiness = this.#describeReadiness();
    const { safeToRestart, reasons } = this.#ignoresOpenQuestions ? withoutOpenQuestions(readiness) : readiness;
    if (safeToRestart) return false;
    if (this.#routineHoldExpired() || reasons.every((reason) => REASONS_THAT_LET_ROUTINES_RUN.has(reason)))
      this.#release();
    else this.#hold();
    const waitingFor = [...new Set(reasons)];
    if (waitingFor.join() !== status.waitingFor.join()) this.#publish({ ...status, waitingFor });
    this.#schedule(this.#pollMs);
    return true;
  }

  #routineHoldExpired(): boolean {
    return this.#requestedAt !== null && Date.now() - this.#requestedAt >= this.#maxRoutineHoldMs;
  }

  #startRestart(status: IdleRestartStatus): void {
    this.#hold();
    this.#restarting = true;
    this.#publish({ ...status, waitingFor: [] });
    this.#keepHold();
  }

  readonly #restart = Effect.fn("IdleRestart.restart")(function* (this: IdleRestart, status: IdleRestartStatus) {
    if (status.target === "relaunch") {
      this.#log("Restarting OpenBot.");
      this.#relaunch();
      return;
    }
    this.#log("Installing the update.");
    const installed = yield* Effect.result(this.#updater.installUpdate());
    if (Result.isSuccess(installed)) {
      this.#restarting = false;
      this.#handedOff = true;
      this.#publish(null);
    } else {
      this.#restarting = false;
      if (this.#updater.installHandedOff()) this.#handedOff = true;
      this.#failRestart(status, installed.failure.cause);
    }
  });

  #failRestart(status: IdleRestartStatus, error: unknown): void {
    const message = error instanceof Error ? error.message : String(error);
    this.#log(`The restart when idle failed: ${message}`);
    this.#end({ ...status, waitingFor: [], error: message });
  }

  #end(status: IdleRestartStatus | null): void {
    this.#clearTimer();
    this.#requestedAt = null;
    this.#publish(status);
    this.#release();
  }

  #hold(): void {
    if (this.#heldSince) return;
    this.#heldSince = new Date();
    this.#holdRoutines();
  }

  #release(): void {
    if (!this.#heldSince || this.#handedOff) return;
    this.#heldSince = null;
    this.#recordHold(null);
    this.#releaseRoutines();
  }

  #keepHold(): void {
    if (!this.#heldSince) return;
    this.#recordHold({ since: this.#heldSince, until: new Date(), restart: this.#restarting || this.#handedOff });
  }

  #publish(status: IdleRestartStatus | null): void {
    this.#status = status;
    this.#updater.setIdleRestart(status);
  }

  #clearTimer(): void {
    if (this.#timer) clearTimeout(this.#timer);
    this.#timer = null;
  }
}

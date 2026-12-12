import type { HostPhase } from "@openbot/contracts/ipc";
import { Deferred, Effect } from "effect";
import { runCauseEffect } from "../backend/effect-boundary";
import type { RemoteWorkflowError } from "./remote-service-effects";

const CHECK_INTERVAL_MS = 5_000;
const START_RETRY_DELAYS_MS = [10_000, 30_000, 60_000, 2 * 60_000, 5 * 60_000, 10 * 60_000];
const LAUNCH_PUBLISH_RETRY_DELAYS_MS = [10_000, 30_000, 60_000, 2 * 60_000];
const ONLINE_READS_AFTER_OFFLINE = 2;
const RETRY_PHASES: ReadonlySet<HostPhase> = new Set(["error", "idle", "unconfigured"]);

function delayAfter(delays: readonly number[], failures: number): number {
  return delays[Math.min(failures, delays.length - 1)] ?? 0;
}

export function launchPublishRetryDelayMs(failures: number): number {
  return Math.round(delayAfter(LAUNCH_PUBLISH_RETRY_DELAYS_MS, failures) * (0.75 + Math.random() * 0.25));
}

export interface HostedServerStartRetryOptions {
  hostPhase: () => HostPhase;
  startHost: () => Effect.Effect<unknown, RemoteWorkflowError>;
  onError: (message: string, error: unknown) => void;
  now?: () => number;
  canStart?: () => boolean;
  isOnline?: () => boolean;
  retryDelayMs?: (failures: number) => number;
}

export class HostedServerStartRetry {
  readonly #options: HostedServerStartRetryOptions;
  readonly #now: () => number;
  readonly #retryDelayMs: (failures: number) => number;
  #timer: ReturnType<typeof setInterval> | null = null;
  #pending: Deferred.Deferred<void, RemoteWorkflowError> | null = null;
  #startFailures = 0;
  #nextStartAt = 0;
  #offlineSeen = false;
  #onlineReadsAfterOffline = 0;
  #networkReturned = false;

  constructor(options: HostedServerStartRetryOptions) {
    this.#options = options;
    this.#now = options.now ?? Date.now;
    this.#retryDelayMs = options.retryDelayMs ?? ((failures) => delayAfter(START_RETRY_DELAYS_MS, failures));
  }

  start(): void {
    if (this.#timer) return;
    this.#timer = setInterval(() => {
      void runCauseEffect(this.tick()).catch((error) => this.#options.onError("The server start retry failed.", error));
    }, CHECK_INTERVAL_MS);
    this.#timer.unref();
  }

  stop(): Effect.Effect<void> {
    return Effect.suspend(() => {
      if (this.#timer) clearInterval(this.#timer);
      this.#timer = null;
      return this.#pending ? Deferred.await(this.#pending).pipe(Effect.catch(() => Effect.void)) : Effect.void;
    });
  }

  tick(): Effect.Effect<void, RemoteWorkflowError> {
    return Effect.suspend(() => {
      this.#readNetwork();
      if (this.#pending) return Deferred.await(this.#pending);
      const pending = Deferred.makeUnsafe<void, RemoteWorkflowError>();
      this.#pending = pending;
      return this.#tickEffect().pipe(
        Effect.onExit((exit) =>
          Effect.gen({ self: this }, function* () {
            this.#pending = null;
            yield* Deferred.done(pending, exit);
          }),
        ),
      );
    }).pipe(Effect.uninterruptible);
  }

  readonly #tickEffect = Effect.fn("HostedServerStartRetry.tick")(function* (this: HostedServerStartRetry) {
    const now = this.#now();
    const phase = this.#options.hostPhase();
    if (phase === "online" || (RETRY_PHASES.has(phase) && this.#takeNetworkReturned())) {
      this.#startFailures = 0;
      this.#nextStartAt = 0;
    }
    if (!RETRY_PHASES.has(phase) || now < this.#nextStartAt) return;
    this.#nextStartAt = now + this.#retryDelayMs(this.#startFailures);
    if (this.#options.canStart?.() === false) return;
    this.#startFailures += 1;
    yield* this.#options.startHost();
  });

  #readNetwork(): void {
    const isOnline = this.#options.isOnline;
    if (!isOnline || this.#options.hostPhase() === "online") {
      this.#offlineSeen = false;
      this.#onlineReadsAfterOffline = 0;
      this.#networkReturned = false;
      return;
    }
    if (!isOnline()) {
      this.#offlineSeen = true;
      this.#onlineReadsAfterOffline = 0;
      return;
    }
    if (!this.#offlineSeen) return;
    this.#onlineReadsAfterOffline += 1;
    if (this.#onlineReadsAfterOffline < ONLINE_READS_AFTER_OFFLINE) return;
    this.#offlineSeen = false;
    this.#onlineReadsAfterOffline = 0;
    this.#networkReturned = true;
  }

  #takeNetworkReturned(): boolean {
    const returned = this.#networkReturned;
    this.#networkReturned = false;
    return returned;
  }
}

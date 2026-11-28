import {
  APP_MINIMUM_VERSION_PATH,
  isBelowMinimumVersion,
  parseAppMinimumVersion,
} from "@openbot/contracts/app-minimum-version";
import type { UpdateStatus } from "@openbot/contracts/ipc";
import { Effect, Exit, Result, Schema, Scope } from "effect";

export const REQUIRED_UPDATE_INITIAL_DELAY_MS = 15_000;
export const REQUIRED_UPDATE_INTERVAL_MS = 6 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 10_000;

class RequiredUpdateCheckError extends Schema.TaggedError<RequiredUpdateCheckError>()("RequiredUpdateCheckError", {
  cause: Schema.Defect(),
}) {}

export type RequiredUpdateFetch = (url: URL, init: RequestInit) => Promise<Response>;

export interface RequiredUpdateOptions {
  surface: "desktop" | "host";
  currentVersion: string;
  resolveApiUrl: (path: string) => string;
  updater: { getStatus(): UpdateStatus; setRequiredVersion(version: string | null): void };
  setRequired: (required: boolean) => void;
  log: (message: string) => void;
  fetch?: RequiredUpdateFetch;
  initialDelayMs?: number;
  intervalMs?: number;
  random?: () => number;
}

type RequiredUpdateOutcome = "supported" | "required" | "unknown";

export class RequiredUpdate {
  readonly #options: RequiredUpdateOptions;
  readonly #fetch: RequiredUpdateFetch;
  readonly #initialDelayMs: number;
  readonly #intervalMs: number;
  readonly #random: () => number;
  readonly #workScope = Scope.makeUnsafe();
  #timer: ReturnType<typeof setTimeout> | null = null;
  #required: string | null = null;
  #disposed = false;

  constructor(options: RequiredUpdateOptions) {
    this.#options = options;
    this.#fetch = options.fetch ?? fetch;
    this.#initialDelayMs = options.initialDelayMs ?? REQUIRED_UPDATE_INITIAL_DELAY_MS;
    this.#intervalMs = options.intervalMs ?? REQUIRED_UPDATE_INTERVAL_MS;
    this.#random = options.random ?? Math.random;
  }

  start(): void {
    this.#schedule(this.#initialDelayMs);
  }

  readonly check = Effect.fn("RequiredUpdate.check")(function* (this: RequiredUpdate) {
    const url = new URL(this.#options.resolveApiUrl(APP_MINIMUM_VERSION_PATH));
    url.searchParams.set("surface", this.#options.surface);
    const answer = yield* Effect.result(
      Effect.tryPromise({
        try: async (signal) => {
          const response = await this.#fetch(url, {
            headers: { Accept: "application/json" },
            signal: AbortSignal.any([signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]),
          });
          if (!response.ok) throw new Error(`The account service answered ${response.status}.`);
          return parseAppMinimumVersion(await response.json());
        },
        catch: (cause) => new RequiredUpdateCheckError({ cause }),
      }),
    );
    if (Result.isFailure(answer)) {
      const { cause } = answer.failure;
      this.#options.log(`The minimum version check failed: ${cause instanceof Error ? cause.message : String(cause)}`);
      return "unknown" satisfies RequiredUpdateOutcome;
    }
    const required =
      !this.#options.updater.getStatus().managedByHost &&
      isBelowMinimumVersion(this.#options.currentVersion, answer.success);
    this.#apply(required ? answer.success : null);
    return (required ? "required" : "supported") satisfies RequiredUpdateOutcome;
  }).bind(this);

  readonly dispose = Effect.fn("RequiredUpdate.dispose")(function* (this: RequiredUpdate) {
    this.#disposed = true;
    if (this.#timer) clearTimeout(this.#timer);
    this.#timer = null;
    yield* Scope.close(this.#workScope, Exit.void);
  }).bind(this);

  #apply(minimumVersion: string | null): void {
    if (this.#required === minimumVersion) return;
    this.#required = minimumVersion;
    this.#options.log(
      minimumVersion
        ? `OpenBot ${this.#options.currentVersion} is below the minimum version ${minimumVersion}.`
        : "OpenBot is at or above the minimum version.",
    );
    this.#options.updater.setRequiredVersion(minimumVersion);
    this.#options.setRequired(minimumVersion !== null);
  }

  #schedule(delayMs: number): void {
    if (this.#disposed) return;
    const sample = Math.min(1, Math.max(0, this.#random()));
    const jitteredMs = delayMs <= 0 ? 0 : Math.round(delayMs * (0.7 + sample * 0.6));
    this.#timer = setTimeout(() => {
      this.#timer = null;
      const next = Effect.sync(() => this.#schedule(this.#intervalMs));
      Effect.runFork(
        Effect.forkIn(this.check().pipe(Effect.ensuring(next)), this.#workScope, { startImmediately: true }),
      );
    }, jitteredMs);
    this.#timer.unref?.();
  }
}

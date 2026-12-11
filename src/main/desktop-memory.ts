import { execFile } from "node:child_process";
import { Effect, Fiber } from "effect";
import type { HostMemory, HostMemoryLevel } from "../backend/host-memory";

const SAMPLE_INTERVAL_MS = 5_000;
const SYSCTL_TIMEOUT_MS = 2_000;
const WARNING_HOLD_MS = 30_000;
const SHORTAGE_WINDOW_MS = 60_000;
const SYSCTL = "/usr/sbin/sysctl";
const PRESSURE_LEVEL = "kern.memorystatus_vm_pressure_level";
const PRESSURE_WARNING = 2;
const PRESSURE_CRITICAL = 4;

export interface DesktopMemoryOptions {
  onError: (message: string, error: unknown) => void;
  readPressure?: Effect.Effect<number, Error>;
  now?: () => number;
}

export class DesktopMemory implements HostMemory {
  readonly host = "computer";
  readonly #options: DesktopMemoryOptions;
  readonly #readPressure: Effect.Effect<number, Error>;
  readonly #listeners = new Set<() => void>();
  #timer: ReturnType<typeof setInterval> | null = null;
  #pending: Fiber.Fiber<void> | null = null;
  #level: HostMemoryLevel = "ok";
  #warningSince: number | null = null;
  #shortAt: number | null = null;
  #readErrorLogged = false;

  constructor(options: DesktopMemoryOptions) {
    this.#options = options;
    this.#readPressure = options.readPressure ?? readPressureLevel;
  }

  start(): void {
    if (this.#timer) return;
    this.#sample();
    this.#timer = setInterval(() => this.#sample(), SAMPLE_INTERVAL_MS);
    this.#timer.unref();
  }

  stop(): Effect.Effect<void> {
    return Effect.suspend(() => {
      if (this.#timer) clearInterval(this.#timer);
      this.#timer = null;
      return this.#pending ? Fiber.interrupt(this.#pending) : Effect.void;
    });
  }

  level(): HostMemoryLevel {
    return this.#level;
  }

  recentShortage(): boolean {
    return this.#shortAt !== null && this.#now() - this.#shortAt <= SHORTAGE_WINDOW_MS;
  }

  turnLimit(): null {
    return null;
  }

  reserveTurn(): () => void {
    return () => {};
  }

  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  tick(): Effect.Effect<void> {
    return this.#tick();
  }

  #sample(): void {
    if (this.#pending) return;
    const fiber = Effect.runFork(this.#tick());
    this.#pending = fiber;
    fiber.addObserver(() => {
      if (this.#pending === fiber) this.#pending = null;
    });
  }

  #tick = Effect.fn("DesktopMemory.tick")(function* (this: DesktopMemory) {
    const pressure = yield* Effect.result(this.#readPressure);
    if (pressure._tag === "Success") this.#level = this.#nextLevel(pressure.success);
    else if (!this.#readErrorLogged) {
      this.#readErrorLogged = true;
      this.#options.onError("This computer could not read its memory pressure.", pressure.failure);
    }
    for (const listener of this.#listeners) {
      try {
        listener();
      } catch (error) {
        this.#options.onError("A computer memory listener failed.", error);
      }
    }
  });

  #nextLevel(pressure: number): HostMemoryLevel {
    const now = this.#now();
    if (pressure < PRESSURE_WARNING) {
      this.#warningSince = null;
      return "ok";
    }
    this.#warningSince ??= now;
    if (pressure >= PRESSURE_CRITICAL) {
      this.#shortAt = now;
      return "critical";
    }
    return this.#level !== "ok" || now - this.#warningSince >= WARNING_HOLD_MS ? "low" : "ok";
  }

  #now(): number {
    return this.#options.now?.() ?? Date.now();
  }
}

const readPressureLevel = Effect.callback<number, Error>((resume) => {
  const child = execFile(
    SYSCTL,
    ["-n", PRESSURE_LEVEL],
    { encoding: "utf8", timeout: SYSCTL_TIMEOUT_MS },
    (error, stdout) => {
      const level = Number(stdout.trim());
      if (error) resume(Effect.fail(error));
      else if (Number.isInteger(level) && level > 0) resume(Effect.succeed(level));
      else resume(Effect.fail(new Error(`${PRESSURE_LEVEL} gave an unknown value.`)));
    },
  );
  return Effect.sync(() => {
    child.kill();
  });
});

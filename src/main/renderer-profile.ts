import { Effect } from "effect";
import type { WebContents } from "electron";
import { AnalyticsOperationFailure } from "./analytics-effects";
import {
  type CpuProfile,
  decodeProfileStop,
  type MainLoopProfileSummary,
  SAMPLING_INTERVAL_US,
  summarizeRendererProfile,
} from "./main-loop-profile";

export const RENDERER_PROFILE_START_LONG_TASKS = 2;
const RENDERER_PROFILE_KEEP_LONG_TASKS = 1;
const RENDERER_PROFILE_START_INTERVAL_MS = 30 * 60_000;
const RENDERER_PROFILE_SEND_INTERVAL_MS = 6 * 60 * 60_000;
const RENDERER_PROFILE_MAX_MS = 3 * 60_000;

export interface RendererLongTaskProfile extends MainLoopProfileSummary {
  longTasks: number;
  mainWindow: boolean;
}

interface RunningProfile {
  readonly contents: WebContents;
  readonly mainWindow: boolean;
  readonly timer: NodeJS.Timeout;
  readonly onDestroyed: () => void;
}

export interface RendererProfilerOptions {
  now?: () => number;
  startIntervalMs?: number;
  sendIntervalMs?: number;
  maxProfileMs?: number;
}

export class RendererProfiler {
  readonly #now: () => number;
  readonly #startIntervalMs: number;
  readonly #sendIntervalMs: number;
  readonly #maxProfileMs: number;
  #running: RunningProfile | null = null;
  #startedAt: number | null = null;
  #sentAt: number | null = null;

  constructor(options: RendererProfilerOptions = {}) {
    this.#now = options.now ?? Date.now;
    this.#startIntervalMs = options.startIntervalMs ?? RENDERER_PROFILE_START_INTERVAL_MS;
    this.#sendIntervalMs = options.sendIntervalMs ?? RENDERER_PROFILE_SEND_INTERVAL_MS;
    this.#maxProfileMs = options.maxProfileMs ?? RENDERER_PROFILE_MAX_MS;
  }

  get running(): boolean {
    return this.#running !== null;
  }

  readonly observe = Effect.fn("RendererProfiler.observe")(function* (
    this: RendererProfiler,
    contents: WebContents,
    longTasks: number,
    mainWindow: boolean,
  ) {
    const running = this.#running;
    if (running) {
      if (running.contents !== contents) return null;
      const profile = yield* this.#stop();
      if (!profile || longTasks < RENDERER_PROFILE_KEEP_LONG_TASKS) return null;
      this.#sentAt = this.#now();
      return { ...summarizeRendererProfile(profile), longTasks, mainWindow: running.mainWindow };
    }
    if (!this.#mayStart(contents, longTasks)) return null;
    this.#startedAt = this.#now();
    yield* this.#start(contents, mainWindow);
    return null;
  });

  discard(): void {
    const running = this.#running;
    if (!running) return;
    this.#running = null;
    clearTimeout(running.timer);
    const { contents } = running;
    if (contents.isDestroyed()) return;
    contents.off("destroyed", running.onDestroyed);
    try {
      if (contents.debugger.isAttached()) contents.debugger.detach();
    } catch {}
  }

  #mayStart(contents: WebContents, longTasks: number): boolean {
    if (longTasks < RENDERER_PROFILE_START_LONG_TASKS) return false;
    const now = this.#now();
    if (this.#startedAt !== null && now - this.#startedAt < this.#startIntervalMs) return false;
    if (this.#sentAt !== null && now - this.#sentAt < this.#sendIntervalMs) return false;
    return !contents.isDestroyed() && !contents.isCrashed() && !contents.debugger.isAttached();
  }

  readonly #start = Effect.fnUntraced(function* (this: RendererProfiler, contents: WebContents, mainWindow: boolean) {
    yield* Effect.try({
      try: () => contents.debugger.attach("1.3"),
      catch: (cause) => new AnalyticsOperationFailure({ cause }),
    });
    const onDestroyed = () => this.discard();
    contents.once("destroyed", onDestroyed);
    const timer = setTimeout(() => this.discard(), this.#maxProfileMs);
    timer.unref();
    this.#running = { contents, mainWindow, timer, onDestroyed };
    yield* Effect.gen(function* () {
      yield* command(contents, "Profiler.enable");
      yield* command(contents, "Profiler.setSamplingInterval", { interval: SAMPLING_INTERVAL_US });
      yield* command(contents, "Profiler.start");
    }).pipe(Effect.tapError(() => Effect.sync(() => this.discard())));
  });

  readonly #stop = Effect.fnUntraced(function* (this: RendererProfiler) {
    const running = this.#running;
    if (!running || running.contents.isDestroyed()) {
      this.discard();
      return null;
    }
    return yield* command(running.contents, "Profiler.stop").pipe(
      Effect.map((result): CpuProfile | null => decodeProfileStop(result)),
      Effect.ensuring(Effect.sync(() => this.discard())),
    );
  });
}

function command(contents: WebContents, method: string, params?: { interval: number }) {
  return Effect.tryPromise({
    try: (): Promise<unknown> => contents.debugger.sendCommand(method, params),
    catch: (cause) => new AnalyticsOperationFailure({ cause }),
  });
}

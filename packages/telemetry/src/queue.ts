import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect, Schema, Semaphore } from "effect";
import { type FailureProperties, isReportProfileId, type Report, type ReportContext, safeReport } from "./events";

export class TelemetryFailure extends Schema.TaggedError<TelemetryFailure>()("TelemetryFailure", {
  retryAfterMs: Schema.optional(Schema.Number),
  throttled: Schema.optional(Schema.Boolean),
}) {}
export const telemetryIO = <A>(run: () => Promise<A>) =>
  Effect.tryPromise({ try: run, catch: () => new TelemetryFailure() });
export interface ReportStorage {
  acquire?(): Effect.Effect<() => void, TelemetryFailure>;
  read(): Effect.Effect<unknown, TelemetryFailure>;
  clear?(): Effect.Effect<void, TelemetryFailure>;
  write(value: unknown): Effect.Effect<void, TelemetryFailure>;
}
export type ReportTransportOutcome =
  | boolean
  | {
      readonly accepted: boolean;
      readonly retryAfterMs?: number | undefined;
      readonly throttled?: boolean | undefined;
    };
export type ReportTransport = (
  report: Report,
  signal: AbortSignal,
) => Effect.Effect<ReportTransportOutcome, TelemetryFailure>;
export interface ReportQueueOptions {
  readonly batchLimit?: number;
  readonly flushPaceMs?: number;
  readonly persistDebounceMs?: number;
}
export const REPORT_LIMIT = 1_000;
export const REPORT_BYTES = 1_048_576;
export const REPORT_TTL = 7 * 24 * 60 * 60 * 1_000;
export const REPORT_FLUSH_BATCH_LIMIT = 10;
export const REPORT_FLUSH_PACE_MS = 1_000;
export const REPORT_PERSIST_DEBOUNCE_MS = 250;
const REPORT_THROTTLED_MIN_DELAY_MS = 5_000;
const REPORT_MAX_RETRY_DELAY_MS = 300_000;
const REPORT_MAX_RETRY_AFTER_MS = 60 * 60 * 1_000;

function unrefTimer(timer: unknown): void {
  if (isDynamicRecord(timer) && typeof timer.unref === "function") {
    timer.unref();
  }
}

function normalizeOutcome(outcome: ReportTransportOutcome): {
  accepted: boolean;
  retryAfterMs?: number;
  throttled?: boolean;
} {
  if (typeof outcome === "boolean") return { accepted: outcome };
  return {
    accepted: outcome.accepted,
    ...(outcome.retryAfterMs === undefined ? {} : { retryAfterMs: outcome.retryAfterMs }),
    ...(outcome.throttled === undefined ? {} : { throttled: outcome.throttled }),
  };
}

export class ReportQueue {
  readonly #lock = Semaphore.makeUnsafe(1);
  readonly #batchLimit: number;
  readonly #flushPaceMs: number;
  readonly #persistDebounceMs: number;
  #reports: Report[] = [];
  #unwritten: Report[] = [];
  #loadedUnwrittenIds = new Set<string>();
  #writeEpoch = 0;
  #dirty = false;
  #clearAll = false;
  #profileId: string | null = null;
  #enabled = false;
  #configured = false;
  #loaded = false;
  #generation = 0;
  #active = false;
  #closed = false;
  #closing = false;
  #retry = 0;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #persistTimer: ReturnType<typeof setTimeout> | undefined;
  #request: AbortController | undefined;

  constructor(
    readonly storage: ReportStorage,
    readonly transport: ReportTransport,
    readonly context: ReportContext,
    readonly now: () => number = Date.now,
    readonly random: () => number = Math.random,
    readonly makeId: () => string = () => crypto.randomUUID(),
    options: ReportQueueOptions = {},
  ) {
    this.#batchLimit = Math.max(1, options.batchLimit ?? REPORT_FLUSH_BATCH_LIMIT);
    this.#flushPaceMs = Math.max(0, options.flushPaceMs ?? REPORT_FLUSH_PACE_MS);
    this.#persistDebounceMs = Math.max(0, options.persistDebounceMs ?? REPORT_PERSIST_DEBOUNCE_MS);
  }

  configure(enabled: boolean, profileId: string | null): Effect.Effect<void> {
    if (!isReportProfileId(profileId)) return this.configure(false, null);
    if (this.#closed || (this.#configured && this.#enabled === enabled && this.#profileId === profileId))
      return Effect.void;
    const first = !this.#configured;
    const previousProfile = this.#profileId;
    this.#configured = true;
    this.#enabled = enabled;
    this.#profileId = profileId;
    this.#generation += 1;
    const generation = this.#generation;
    this.#request?.abort();
    clearTimeout(this.#timer);
    this.#timer = undefined;
    clearTimeout(this.#persistTimer);
    this.#persistTimer = undefined;
    this.#retry = 0;
    if (!enabled || (!first && previousProfile !== profileId)) this.#clearAll = true;
    return this.#locked(
      Effect.gen({ self: this }, function* () {
        if (generation !== this.#generation) return;
        if (!first || !enabled || profileId !== null) {
          this.#reports = [];
          this.#unwritten = [];
          this.#loadedUnwrittenIds.clear();
          this.#writeEpoch += 1;
          this.#dirty = false;
          this.#loaded = false;
        }
        yield* this.#clearStored();
      }),
    ).pipe(
      Effect.catch(() => Effect.void),
      Effect.andThen(() => this.flush()),
    );
  }

  scope(): { record: (name: Report["name"], properties: FailureProperties) => Effect.Effect<void> } {
    const generation = this.#generation;
    return {
      record: (name, properties) => (generation === this.#generation ? this.record(name, properties) : Effect.void),
    };
  }

  record(name: Report["name"], properties: FailureProperties, timestamp = this.now()): Effect.Effect<void> {
    if ((this.#configured && !this.#enabled) || this.#closed || this.#closing) return Effect.void;
    const generation = this.#generation;
    const report = safeReport({
      ...this.context,
      id: this.makeId(),
      timestamp: new Date(timestamp).toISOString(),
      profileId: this.#profileId,
      name,
      properties,
    });
    if (!report) return Effect.void;
    if (!this.#configured) {
      this.#unwritten.push(report);
      this.#unwritten = this.#bounded(this.#unwritten);
      return Effect.void;
    }
    return Effect.sync(() => {
      if (generation !== this.#generation || !this.#enabled || this.#closed || this.#closing) return;
      this.#unwritten.push(report);
      this.#unwritten = this.#bounded(this.#unwritten);
      this.#writeEpoch += 1;
      this.#dirty = true;
      if (this.#loaded && !this.storage.acquire) {
        this.#reports.push(report);
        this.#loadedUnwrittenIds.add(report.id);
        this.#prune();
      }
      this.#scheduleRecordWork(generation);
    });
  }

  #scheduleRecordWork(generation: number): void {
    if (this.#persistDebounceMs === 0) {
      if (this.#timer) {
        Effect.runFork(this.#persistPending(generation));
      } else {
        Effect.runFork(this.flush());
      }
      return;
    }
    if (this.#persistTimer !== undefined) return;
    this.#persistTimer = setTimeout(() => {
      this.#persistTimer = undefined;
      if (generation !== this.#generation || !this.#enabled || this.#closed || this.#closing) return;
      if (this.#timer || this.#active) {
        Effect.runFork(this.#persistPending(generation));
      } else {
        Effect.runFork(this.flush());
      }
    }, this.#persistDebounceMs);
    unrefTimer(this.#persistTimer);
  }

  readonly #persistPending = Effect.fn("ReportQueue.persistPending")(function* (this: ReportQueue, generation: number) {
    yield* this.#locked(
      Effect.gen({ self: this }, function* () {
        if (generation !== this.#generation || !this.#enabled || this.#closed) return;
        yield* this.#load();
        this.#prune();
        yield* this.#persistIfDirty();
      }),
    ).pipe(Effect.catch(() => Effect.void));
  });

  #absorbUnwritten(): void {
    if (this.#unwritten.length === 0) return;
    const seen = new Set(this.#reports.map((entry) => entry.id));
    let added = false;
    for (const entry of this.#unwritten) {
      if (!this.#loadedUnwrittenIds.has(entry.id)) {
        this.#loadedUnwrittenIds.add(entry.id);
        if (!seen.has(entry.id)) {
          this.#reports.push(entry);
          seen.add(entry.id);
          added = true;
        }
      }
    }
    if (added) {
      this.#writeEpoch += 1;
      this.#prune();
      this.#dirty = true;
    }
  }

  readonly #load = Effect.fn("ReportQueue.load")(function* (this: ReportQueue) {
    yield* this.#clearStored();
    const hadUnwritten = this.#unwritten.length > 0;
    if (this.#loaded && !this.storage.acquire) {
      this.#absorbUnwritten();
      if (hadUnwritten) this.#dirty = true;
      return;
    }
    const stored = yield* this.storage.read();
    const pending = [...this.#unwritten];
    let storedCount = 0;
    let validStored: Report[] = [];
    if (
      isDynamicRecord(stored) &&
      stored.version === 1 &&
      stored.profileId === this.#profileId &&
      Array.isArray(stored.reports)
    ) {
      storedCount = stored.reports.length;
      validStored = stored.reports.flatMap((entry) => {
        const report = safeReport(entry);
        return report && report.profileId === this.#profileId && report.surface === this.context.surface
          ? [report]
          : [];
      });
    } else if (stored !== null && stored !== undefined) {
      this.#dirty = true;
    }
    const merged = [...validStored, ...pending];
    const seen = new Set<string>();
    const deduped = merged.filter((entry) => {
      if (seen.has(entry.id)) return false;
      seen.add(entry.id);
      return true;
    });
    this.#reports = deduped;
    this.#loadedUnwrittenIds = new Set(pending.map((entry) => entry.id));
    this.#loaded = true;
    const beforePrune = this.#reports.length;
    this.#prune();
    if (hadUnwritten || validStored.length !== storedCount || this.#reports.length !== beforePrune) {
      this.#dirty = true;
    }
  });

  #bounded(reports: Report[]): Report[] {
    const now = this.now();
    const retained = reports.filter((report) => {
      const age = now - Date.parse(report.timestamp);
      return age >= 0 && age < REPORT_TTL;
    });
    while (
      retained.length > REPORT_LIMIT ||
      (retained.length &&
        new TextEncoder().encode(JSON.stringify({ version: 1, profileId: this.#profileId, reports: retained }))
          .byteLength > REPORT_BYTES)
    ) {
      let oldest = 0;
      for (let index = 1; index < retained.length; index++) {
        if ((retained[index]?.timestamp ?? "") < (retained[oldest]?.timestamp ?? "")) oldest = index;
      }
      retained.splice(oldest, 1);
    }
    return retained;
  }

  #prune(): void {
    const before = this.#reports.length;
    this.#reports = this.#bounded(this.#reports);
    if (this.#reports.length !== before) this.#dirty = true;
  }

  readonly #clearStored = Effect.fn("ReportQueue.clearStored")(function* (this: ReportQueue) {
    if (this.#clearAll) {
      yield* this.storage.clear?.() ?? this.storage.write({ version: 1, profileId: this.#profileId, reports: [] });
      this.#clearAll = false;
      this.#dirty = false;
      this.#loaded = false;
    }
  });

  readonly #persistIfDirty = Effect.fn("ReportQueue.persistIfDirty")(function* (this: ReportQueue) {
    this.#absorbUnwritten();
    if (!this.#dirty && this.#unwritten.length === 0) return;
    const reportsToWrite = [...this.#reports];
    const absorbedIds = new Set(this.#loadedUnwrittenIds);
    const epochBeforeWrite = this.#writeEpoch;
    yield* this.storage.write({ version: 1, profileId: this.#profileId, reports: reportsToWrite });
    this.#unwritten = this.#unwritten.filter((entry) => !absorbedIds.has(entry.id));
    for (const id of absorbedIds) this.#loadedUnwrittenIds.delete(id);
    this.#dirty = this.#unwritten.length > 0 || this.#writeEpoch !== epochBeforeWrite;
  });

  #locked<A, E>(work: Effect.Effect<A, E>): Effect.Effect<A, E | TelemetryFailure> {
    return this.#lock.withPermit(
      this.storage.acquire
        ? Effect.acquireUseRelease(
            this.storage.acquire(),
            () => work,
            (release) => Effect.sync(release),
          )
        : work,
    );
  }

  #nextRetryDelay(failure: TelemetryFailure): number {
    const sample = Math.min(1, Math.max(0, this.random()));
    const expBase = Math.min(REPORT_MAX_RETRY_DELAY_MS, 1_000 * 2 ** Math.min(this.#retry++, 9));
    if (failure.retryAfterMs !== undefined && Number.isFinite(failure.retryAfterMs) && failure.retryAfterMs > 0) {
      const jitterSpan = Math.min(failure.retryAfterMs, 60_000);
      return Math.min(REPORT_MAX_RETRY_AFTER_MS, Math.round(failure.retryAfterMs + sample * jitterSpan));
    }
    const ceiling = failure.throttled ? Math.max(REPORT_THROTTLED_MIN_DELAY_MS, expBase) : expBase;
    return Math.max(250, Math.round(sample * ceiling));
  }

  #nextPaceDelay(): number {
    if (this.#flushPaceMs <= 0) return 0;
    const sample = Math.min(1, Math.max(0, this.random()));
    return Math.round(this.#flushPaceMs * (0.5 + sample));
  }

  readonly flush = Effect.fn("ReportQueue.flush")(function* (this: ReportQueue) {
    if (this.#active || !this.#enabled || this.#closed || this.#closing) return;
    this.#active = true;
    clearTimeout(this.#timer);
    this.#timer = undefined;
    clearTimeout(this.#persistTimer);
    this.#persistTimer = undefined;
    const generation = this.#generation;
    let hasMore = false;
    yield* Effect.gen({ self: this }, function* () {
      let sentInBatch = 0;
      while (
        sentInBatch < this.#batchLimit &&
        this.#enabled &&
        !this.#closed &&
        !this.#closing &&
        generation === this.#generation
      ) {
        const step = yield* this.#locked(
          Effect.gen({ self: this }, function* () {
            yield* this.#load();
            this.#prune();
            const report = this.#reports[0];
            if (!report || generation !== this.#generation || !this.#enabled || this.#closed) {
              yield* this.#persistIfDirty();
              return { sent: false, remaining: 0 };
            }
            const controller = new AbortController();
            this.#request = controller;
            const raw = yield* this.transport(report, controller.signal).pipe(
              Effect.timeout(10_000),
              Effect.catch(() => Effect.succeed<ReportTransportOutcome>({ accepted: false })),
              Effect.ensuring(Effect.sync(() => controller.abort())),
            );
            if (generation !== this.#generation || this.#closed || !this.#enabled) {
              return { sent: false, remaining: 0 };
            }
            const outcome = normalizeOutcome(raw);
            this.#reports = this.#reports.filter((entry) => entry.id !== report.id);
            this.#writeEpoch += 1;
            this.#dirty = true;
            if (!outcome.accepted) {
              this.#reports.push(report);
              yield* this.#persistIfDirty();
              return yield* new TelemetryFailure({
                ...(outcome.retryAfterMs === undefined ? {} : { retryAfterMs: outcome.retryAfterMs }),
                ...(outcome.throttled === undefined ? {} : { throttled: outcome.throttled }),
              });
            }
            this.#unwritten = this.#unwritten.filter((entry) => entry.id !== report.id);
            this.#loadedUnwrittenIds.delete(report.id);
            this.#absorbUnwritten();
            const remaining = this.#reports.length;
            if (this.storage.acquire || remaining === 0 || sentInBatch + 1 >= this.#batchLimit) {
              yield* this.#persistIfDirty();
            }
            return { sent: true, remaining: this.#reports.length + this.#unwritten.length };
          }),
        );
        if (!step.sent) break;
        this.#retry = 0;
        sentInBatch += 1;
        hasMore = step.remaining > 0;
        if (!hasMore) break;
      }
      if (this.#dirty && this.#enabled && !this.#closed && generation === this.#generation) {
        yield* this.#locked(this.#persistIfDirty());
      }
    }).pipe(
      Effect.catch((failure) =>
        Effect.sync(() => {
          if (this.#enabled && !this.#closed && !this.#closing && generation === this.#generation) {
            const delay = this.#nextRetryDelay(failure);
            this.#timer = setTimeout(() => Effect.runFork(this.flush()), delay);
            unrefTimer(this.#timer);
          }
        }),
      ),
      Effect.ensuring(
        Effect.sync(() => {
          this.#request = undefined;
          this.#active = false;
          if (generation !== this.#generation && this.#enabled && !this.#closed && !this.#closing) {
            Effect.runFork(this.flush());
          } else if (hasMore && !this.#timer && this.#enabled && !this.#closed && !this.#closing) {
            this.#timer = setTimeout(() => Effect.runFork(this.flush()), this.#nextPaceDelay());
            unrefTimer(this.#timer);
          } else if (this.#unwritten.length > 0 && !this.#timer && this.#enabled && !this.#closed && !this.#closing) {
            Effect.runFork(this.flush());
          }
        }),
      ),
    );
  });

  close(): Effect.Effect<void> {
    this.#closing = true;
    if (!this.#configured) {
      this.#unwritten = [];
      this.#loadedUnwrittenIds.clear();
      this.#dirty = false;
      this.#closed = true;
      return Effect.void;
    }
    this.#request?.abort();
    clearTimeout(this.#timer);
    this.#timer = undefined;
    clearTimeout(this.#persistTimer);
    this.#persistTimer = undefined;
    return this.#locked(
      Effect.gen({ self: this }, function* () {
        yield* this.#load();
        this.#prune();
        yield* this.#persistIfDirty();
      }),
    ).pipe(
      Effect.catch(() => Effect.void),
      Effect.ensuring(
        Effect.sync(() => {
          this.#closed = true;
        }),
      ),
    );
  }
}

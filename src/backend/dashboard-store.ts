import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import {
  applyDashboardChange,
  DASHBOARD_LIMITS,
  type DashboardChange,
  type DashboardRefreshChange,
  DashboardRefusal,
  type DashboardRefusalReason,
  type DashboardSnapshot,
  dashboardSnapshotUsesNumberForms,
  decodeDashboardSnapshot,
  EMPTY_DASHBOARD,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect, Semaphore } from "effect";
import { writeFileAtomically } from "./atomic-json-file";
import { StoredStateFailure, storedIO, storedSync } from "./stored-state-effects";
import { readVersionedJsonFile, type VersionedJsonFormat } from "./versioned-json-store";

export const DASHBOARD_FILE = "openbot-dashboard-v1.json";

const STORED_VERSION = 3;
const NUMBER_FORMS_VERSION = 2;
const PLAIN_NUMBERS_VERSION = 1;

const REFRESH_WRITE_DELAY_MS = 60_000;

const DASHBOARD_FORMAT: VersionedJsonFormat<DashboardSnapshot> = {
  current: STORED_VERSION,
  releases: { 1: decodeDashboardSnapshot, 2: decodeDashboardSnapshot, 3: decodeDashboardSnapshot },
};

export class DashboardChangeRefused extends Error {
  readonly reason: DashboardRefusalReason;

  constructor(reason: DashboardRefusalReason) {
    super(refusalText(reason));
    this.name = "DashboardChangeRefused";
    this.reason = reason;
  }
}

function refusalText(reason: DashboardRefusalReason): string {
  switch (reason) {
    case "card-limit":
      return sourceText("error.backend.dashboardCardLimit", { limit: DASHBOARD_LIMITS.cards });
    case "unknown-card":
      return sourceText("error.backend.dashboardCardGone");
    case "size":
      return sourceText("error.backend.dashboardCardSize");
    case "chart":
      return sourceText("error.backend.dashboardChart");
    case "content":
    case "taken-id":
      return sourceText("error.backend.dashboardContent");
    case "refresh":
      return sourceText("error.backend.dashboardRefresh");
  }
}

function apply(current: DashboardSnapshot, change: DashboardChange): DashboardSnapshot {
  try {
    return applyDashboardChange(current, change, new Date().toISOString());
  } catch (error) {
    if (error instanceof DashboardRefusal) throw new DashboardChangeRefused(error.reason);
    throw error;
  }
}

export class DashboardStore {
  readonly #path: string;
  #writePath: string;
  #snapshot = structuredClone(EMPTY_DASHBOARD);
  readonly #operationQueue = Semaphore.makeUnsafe(1);
  readonly #listeners = new Set<() => void>();
  #unsaved = false;
  #saveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(path: string) {
    this.#path = path;
    this.#writePath = path;
  }

  initialize() {
    return Effect.gen({ self: this }, function* () {
      yield* storedIO(() => mkdir(dirname(this.#path), { recursive: true, mode: 0o700 }));
      const loaded = yield* readVersionedJsonFile(this.#path, DASHBOARD_FORMAT);
      this.#writePath = loaded.writePath;
      this.#snapshot = loaded.value ?? structuredClone(EMPTY_DASHBOARD);
    });
  }

  onChanged(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  cardCount(keep?: (agentId: string) => boolean): number {
    if (!keep) return this.#snapshot.cards.length;
    return this.#snapshot.cards.reduce((count, card) => (keep(card.agentId) ? count + 1 : count), 0);
  }

  getSnapshot(): DashboardSnapshot {
    return structuredClone(this.#snapshot);
  }

  mutate(change: DashboardChange): Effect.Effect<DashboardSnapshot, StoredStateFailure> {
    return this.#enqueue(
      Effect.gen({ self: this }, function* () {
        const next = yield* storedSync(() => apply(this.#snapshot, change));
        if (next !== this.#snapshot) yield* this.#commit(next);
        return this.getSnapshot();
      }),
    );
  }

  refresh(change: DashboardRefreshChange): Effect.Effect<void, StoredStateFailure> {
    return this.#enqueue(
      Effect.gen({ self: this }, function* () {
        const next = yield* storedSync(() => apply(this.#snapshot, change));
        if (next === this.#snapshot) return;
        this.#snapshot = next;
        this.#unsaved = true;
        this.#saveTimer ??= setTimeout(() => {
          this.#saveTimer = null;
          Effect.runFork(this.flush().pipe(Effect.ignore));
        }, REFRESH_WRITE_DELAY_MS);
        this.#saveTimer.unref?.();
        this.#notify();
      }),
    );
  }

  flush(): Effect.Effect<void, StoredStateFailure> {
    return this.#enqueue(
      Effect.gen({ self: this }, function* () {
        if (this.#unsaved) yield* this.#write(this.#snapshot);
      }),
    );
  }

  removeAgent(agentId: string): Effect.Effect<DashboardSnapshot, StoredStateFailure> {
    return this.#enqueue(
      Effect.gen({ self: this }, function* () {
        const cards = this.#snapshot.cards.filter((card) => card.agentId !== agentId);
        if (cards.length === this.#snapshot.cards.length) return this.getSnapshot();
        yield* this.#commit({ revision: this.#snapshot.revision + 1, cards });
        return this.getSnapshot();
      }),
    );
  }

  reconcileAgents(agentIds: Pick<ReadonlySet<string>, "has">): Effect.Effect<void, StoredStateFailure> {
    return Effect.gen({ self: this }, function* () {
      const gone = new Set(
        this.#snapshot.cards.filter((card) => !agentIds.has(card.agentId)).map((card) => card.agentId),
      );
      for (const agentId of gone) yield* this.removeAgent(agentId);
    });
  }

  #enqueue<T, E>(operation: Effect.Effect<T, E>): Effect.Effect<T, E> {
    return this.#operationQueue.withPermit(operation.pipe(Effect.uninterruptible));
  }

  #write = Effect.fn("Dashboard.write")(function* (this: DashboardStore, next: DashboardSnapshot) {
    const version = next.cards.some(({ body }) => body.kind === "stat" && body.sparkline)
      ? STORED_VERSION
      : dashboardSnapshotUsesNumberForms(next)
        ? NUMBER_FORMS_VERSION
        : PLAIN_NUMBERS_VERSION;
    yield* writeFileAtomically(this.#writePath, `${JSON.stringify({ version, ...next })}\n`).pipe(
      Effect.mapError(({ cause }) => new StoredStateFailure({ cause })),
    );
    this.#unsaved = false;
    if (this.#saveTimer) clearTimeout(this.#saveTimer);
    this.#saveTimer = null;
  });

  #commit = Effect.fn("Dashboard.commit")(function* (this: DashboardStore, next: DashboardSnapshot) {
    yield* this.#write(next);
    this.#snapshot = next;
    this.#notify();
  });

  #notify(): void {
    for (const listener of this.#listeners) {
      try {
        listener();
      } catch {}
    }
  }
}

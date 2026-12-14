import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import {
  applyDashboardPageChange,
  DASHBOARD_PAGE_LIMITS,
  type DashboardPage,
  type DashboardPageChange,
  DashboardPageRefusal,
  type DashboardPageRefusalReason,
  type DashboardPagesSnapshot,
  decodeDashboardPagesSnapshot,
  EMPTY_DASHBOARD_PAGES,
  withoutDashboardPageAgents,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { redactSecrets } from "@openbot/logging";
import { Effect, Semaphore } from "effect";
import { writeFileAtomically } from "./atomic-json-file";
import { StoredStateFailure, storedIO, storedSync } from "./stored-state-effects";
import { readVersionedJsonFile, type VersionedJsonFormat } from "./versioned-json-store";

export const DASHBOARD_PAGES_FILE = "openbot-dashboard-pages-v1.json";

const STORED_VERSION = 1;

type StoredPages = DashboardPagesSnapshot & { pendingDeletes: string[] };

const DASHBOARD_PAGES_FORMAT: VersionedJsonFormat<StoredPages> = {
  current: STORED_VERSION,
  releases: {
    1: (file) => ({
      ...decodeDashboardPagesSnapshot(file),
      pendingDeletes: Array.isArray(file.pendingDeletes)
        ? file.pendingDeletes.filter((id): id is string => typeof id === "string" && id.length > 0)
        : [],
    }),
  },
};

export class DashboardPageChangeRefused extends Error {
  readonly reason: DashboardPageRefusalReason;

  constructor(reason: DashboardPageRefusalReason) {
    super(refusalText(reason));
    this.name = "DashboardPageChangeRefused";
    this.reason = reason;
  }
}

function refusalText(reason: DashboardPageRefusalReason): string {
  switch (reason) {
    case "changed":
      return sourceText("error.backend.dashboardPageChanged");
    case "page-limit":
      return sourceText("error.backend.dashboardPageLimit", { limit: DASHBOARD_PAGE_LIMITS.pages });
    case "unknown-page":
      return sourceText("error.backend.dashboardPageGone");
    case "content":
      return sourceText("error.backend.dashboardPageContent");
  }
}

function apply(current: DashboardPagesSnapshot, change: DashboardPageChange): DashboardPagesSnapshot {
  try {
    return applyDashboardPageChange(current, change, new Date().toISOString());
  } catch (error) {
    if (error instanceof DashboardPageRefusal) throw new DashboardPageChangeRefused(error.reason);
    throw error;
  }
}

export function dashboardPageForSharing(page: DashboardPage, includeBody = true): DashboardPage {
  return {
    ...page,
    title: redactSecrets(page.title).slice(0, DASHBOARD_PAGE_LIMITS.title),
    ...(page.sources
      ? { sources: page.sources.map((name) => redactSecrets(name).slice(0, DASHBOARD_PAGE_LIMITS.source)) }
      : {}),
    ...(!includeBody || page.markdown === undefined
      ? {}
      : { markdown: redactSecrets(page.markdown).slice(0, DASHBOARD_PAGE_LIMITS.markdown) }),
    ...(!includeBody || page.html === undefined
      ? {}
      : { html: redactSecrets(page.html).slice(0, DASHBOARD_PAGE_LIMITS.html) }),
  };
}

export class DashboardPagesStore {
  readonly #path: string;
  #writePath: string;
  #pendingDeletes: string[] = [];
  #snapshot = structuredClone(EMPTY_DASHBOARD_PAGES);
  readonly #operationQueue = Semaphore.makeUnsafe(1);
  readonly #listeners = new Set<() => void>();

  constructor(path: string) {
    this.#path = path;
    this.#writePath = path;
  }

  initialize() {
    return Effect.gen({ self: this }, function* () {
      yield* storedIO(() => mkdir(dirname(this.#path), { recursive: true, mode: 0o700 }));
      const loaded = yield* readVersionedJsonFile(this.#path, DASHBOARD_PAGES_FORMAT);
      this.#writePath = loaded.writePath;
      const { pendingDeletes, ...snapshot } = loaded.value ?? {
        ...structuredClone(EMPTY_DASHBOARD_PAGES),
        pendingDeletes: [],
      };
      this.#pendingDeletes = pendingDeletes;
      this.#snapshot = snapshot;
    });
  }

  onChanged(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  getSnapshot(): DashboardPagesSnapshot {
    return structuredClone(this.#snapshot);
  }

  mutate(change: DashboardPageChange): Effect.Effect<DashboardPagesSnapshot, StoredStateFailure> {
    return this.#enqueue(
      Effect.gen({ self: this }, function* () {
        const next = yield* storedSync(() => apply(this.#snapshot, change));
        if (next !== this.#snapshot) yield* this.#commit(next);
        return this.getSnapshot();
      }),
    );
  }

  clearPublicationForSite(siteId: string) {
    return this.#enqueue(
      Effect.suspend(() => {
        const page = this.#snapshot.pages.find((entry) => entry.published?.siteId === siteId);
        if (!page) return Effect.void;
        return this.#commit(apply(this.#snapshot, { type: "set-publication", pageId: page.id, publication: null }));
      }),
    );
  }

  pendingDeletes(): readonly string[] {
    return this.#pendingDeletes;
  }

  updatePendingDelete(siteId: string, pending: boolean) {
    return this.#enqueue(
      Effect.suspend(() => {
        if (this.#pendingDeletes.includes(siteId) === pending) return Effect.void;
        const next = pending ? [...this.#pendingDeletes, siteId] : this.#pendingDeletes.filter((id) => id !== siteId);
        return this.#commit(this.#snapshot, next);
      }),
    );
  }

  removeAgent(agentId: string): Effect.Effect<DashboardPagesSnapshot, StoredStateFailure> {
    return this.#keepAgents((candidate) => candidate !== agentId);
  }

  reconcileAgents(
    agentIds: Pick<ReadonlySet<string>, "has">,
  ): Effect.Effect<DashboardPagesSnapshot, StoredStateFailure> {
    return this.#keepAgents((agentId) => agentIds.has(agentId));
  }

  #keepAgents(keep: (agentId: string) => boolean): Effect.Effect<DashboardPagesSnapshot, StoredStateFailure> {
    return this.#enqueue(
      Effect.gen({ self: this }, function* () {
        const kept = withoutDashboardPageAgents(this.#snapshot, keep);
        if (kept !== this.#snapshot) {
          const removed = this.#snapshot.pages.flatMap((page) =>
            page.published && !keep(page.agentId) ? [page.published.siteId] : [],
          );
          yield* this.#commit({ ...kept, revision: kept.revision + 1 }, [
            ...new Set([...this.#pendingDeletes, ...removed]),
          ]);
        }
        return this.getSnapshot();
      }),
    );
  }

  #enqueue<T, E>(operation: Effect.Effect<T, E>): Effect.Effect<T, E> {
    return this.#operationQueue.withPermit(operation.pipe(Effect.uninterruptible));
  }

  #commit = Effect.fn("DashboardPages.commit")(function* (
    this: DashboardPagesStore,
    next: DashboardPagesSnapshot,
    pendingDeletes = this.#pendingDeletes,
  ) {
    yield* writeFileAtomically(
      this.#writePath,
      `${JSON.stringify({ version: STORED_VERSION, ...next, pendingDeletes })}\n`,
    ).pipe(Effect.mapError(({ cause }) => new StoredStateFailure({ cause })));
    this.#pendingDeletes = pendingDeletes;
    if (this.#snapshot !== next) {
      this.#snapshot = next;
      this.#notify();
    }
  });

  #notify(): void {
    for (const listener of this.#listeners) {
      try {
        listener();
      } catch {}
    }
  }
}

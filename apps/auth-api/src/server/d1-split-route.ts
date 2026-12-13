import type { D1SplitMode } from "./d1-split-mode";
import { observedD1, replicaD1, setReplicaRoute } from "./observed-d1";

export type D1SplitTruth = "main" | "split";

const TRUTH_TTL_MS = 2_000;
const SETTLED_TRUTH_TTL_MS = 60_000;
const TRUTH_SETTLE_MARGIN_MS = 500;
export const D1_SPLIT_TRUTH_SETTLE_MS = TRUTH_TTL_MS + TRUTH_SETTLE_MARGIN_MS;
export const D1_SPLIT_SETTLED_TRUTH_SETTLE_MS = SETTLED_TRUTH_TTL_MS + TRUTH_SETTLE_MARGIN_MS;
const MOVED_TRIES = 8;
const MOVED_BASE_DELAY_MS = 100;
const MOVED_MAX_DELAY_MS = 2_000;
const CAUSE_DEPTH = 4;

interface CachedTruth {
  readonly truth: D1SplitTruth;
  readonly at: number;
  readonly ttl: number;
}

interface StateRow {
  readonly truth: string;
  readonly closed: number;
  readonly reverse: number;
  readonly hold: string | null;
  readonly updated_at: number;
  readonly synced_at: number | null;
}

const truthCache = new WeakMap<D1Database, CachedTruth>();

function isMoved(error: unknown, moved: string): boolean {
  let current = error;
  for (let depth = 0; depth < CAUSE_DEPTH; depth += 1) {
    if (typeof current === "string") return current.includes(moved);
    if (!(current instanceof Error)) return false;
    if (current.message.includes(moved)) return true;
    current = current.cause;
  }
  return false;
}

function movedDelay(attempt: number): number {
  const ceiling = Math.min(MOVED_MAX_DELAY_MS, MOVED_BASE_DELAY_MS * 2 ** (attempt - 1));
  return ceiling / 2 + Math.random() * (ceiling / 2);
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export function forgetD1SplitTruth(split: D1Database): void {
  truthCache.delete(split);
}

export function settledD1SplitTruth(split: D1Database, now = Date.now()): boolean {
  const cached = truthCache.get(split);
  return (
    cached !== undefined &&
    cached.truth === "split" &&
    cached.ttl === SETTLED_TRUTH_TTL_MS &&
    now >= cached.at &&
    now - cached.at < cached.ttl
  );
}

class D1SplitRoute {
  #truth: Promise<D1SplitTruth> | null = null;
  #truthAt = 0;

  constructor(
    readonly prefix: string,
    readonly main: D1Database,
    readonly split: D1Database,
    readonly splitSource: D1Database,
    readonly mode: D1SplitMode,
  ) {}

  get fallback(): D1SplitTruth | null {
    return this.mode === "write" ? null : "main";
  }

  #settled(row: StateRow | null): boolean {
    return (
      this.mode === "write" &&
      row !== null &&
      row.truth === this.prefix &&
      row.closed === 0 &&
      row.reverse === 1 &&
      row.hold === null &&
      row.synced_at !== null &&
      row.updated_at <= row.synced_at
    );
  }

  async #read(): Promise<D1SplitTruth> {
    const cached = truthCache.get(this.splitSource);
    if (cached && Date.now() - cached.at < cached.ttl) return cached.truth;
    try {
      const row = await this.splitSource
        .prepare(`SELECT truth, closed, reverse, hold, updated_at, synced_at FROM ${this.prefix}_d1_state WHERE id = 1`)
        .first<StateRow>();
      const truth: D1SplitTruth = row?.truth === this.prefix ? "split" : "main";
      const ttl = this.#settled(row) ? SETTLED_TRUTH_TTL_MS : TRUTH_TTL_MS;
      truthCache.set(this.splitSource, { truth, at: Date.now(), ttl });
      return truth;
    } catch (error) {
      truthCache.delete(this.splitSource);
      const fallback = this.fallback;
      if (fallback === null || !(await this.#mainOpen())) throw error;
      truthCache.set(this.splitSource, { truth: fallback, at: Date.now(), ttl: TRUTH_TTL_MS });
      return fallback;
    }
  }

  async #mainOpen(): Promise<boolean> {
    try {
      const row = await this.main
        .prepare(`SELECT closed FROM ${this.prefix}_d1_capture WHERE id = 1`)
        .first<{ closed: number }>();
      return row?.closed !== 1;
    } catch {
      return false;
    }
  }

  #current(): Promise<D1SplitTruth> {
    if (this.#truth && Date.now() - this.#truthAt < TRUTH_TTL_MS) return this.#truth;
    const truth = this.#read();
    this.#truth = truth;
    this.#truthAt = Date.now();
    truth.catch(() => {
      if (this.#truth === truth) this.#truth = null;
    });
    return truth;
  }

  #moved(truth: Promise<D1SplitTruth>): void {
    if (this.#truth === truth) this.#truth = null;
    truthCache.delete(this.splitSource);
  }

  async run<T>(call: (truth: D1SplitTruth) => Promise<T>): Promise<T> {
    for (let attempt = 1; ; attempt += 1) {
      const pending = this.#current();
      const truth = await pending;
      try {
        return await call(truth);
      } catch (error) {
        if (!isMoved(error, `${this.prefix}_d1_moved`) || attempt >= MOVED_TRIES) throw error;
        this.#moved(pending);
        await wait(movedDelay(attempt));
      }
    }
  }
}

type RouteTarget = D1Database | D1DatabaseSession;

class RoutedStatement implements D1PreparedStatement {
  constructor(
    readonly route: D1SplitRoute,
    readonly target: (truth: D1SplitTruth) => RouteTarget,
    readonly query: string,
    readonly values: readonly unknown[] | null,
  ) {}

  on(target: RouteTarget): D1PreparedStatement {
    const statement = target.prepare(this.query);
    return this.values === null ? statement : statement.bind(...this.values);
  }

  #statement(truth: D1SplitTruth): D1PreparedStatement {
    return this.on(this.target(truth));
  }

  bind(...values: unknown[]): D1PreparedStatement {
    return new RoutedStatement(this.route, this.target, this.query, values);
  }

  first<T>(column?: string): Promise<T | null> {
    return this.route.run((truth) =>
      column === undefined ? this.#statement(truth).first<T>() : this.#statement(truth).first<T>(column),
    );
  }

  run<T>(): Promise<D1Result<T>> {
    return this.route.run((truth) => this.#statement(truth).run<T>());
  }

  all<T>(): Promise<D1Result<T>> {
    return this.route.run((truth) => this.#statement(truth).all<T>());
  }

  raw<T = unknown[]>(options: { columnNames: true }): Promise<[string[], ...T[]]>;
  raw<T = unknown[]>(options?: { columnNames?: false }): Promise<T[]>;
  raw<T = unknown[]>(options?: { columnNames?: boolean }): Promise<[string[], ...T[]] | T[]> {
    if (options?.columnNames) return this.route.run((truth) => this.#statement(truth).raw<T>({ columnNames: true }));
    return this.route.run((truth) => this.#statement(truth).raw<T>());
  }
}

function routedBatch<T>(
  route: D1SplitRoute,
  target: (truth: D1SplitTruth) => RouteTarget,
  statements: D1PreparedStatement[],
): Promise<D1Result<T>[]> {
  return route.run((truth) => {
    const chosen = target(truth);
    if (truth === "split" && !statements.every((statement) => statement instanceof RoutedStatement)) {
      return Promise.reject(new Error(`${route.prefix}_d1_mixed_batch`));
    }
    return chosen.batch<T>(
      statements.map((statement) => (statement instanceof RoutedStatement ? statement.on(chosen) : statement)),
    );
  });
}

class RoutedSession implements D1DatabaseSession {
  readonly #sessions = new Map<D1SplitTruth, RouteTarget>();
  #last: D1SplitTruth | null = null;

  constructor(
    readonly route: D1SplitRoute,
    readonly open: (truth: D1SplitTruth) => RouteTarget,
  ) {}

  readonly #target = (truth: D1SplitTruth): RouteTarget => {
    this.#last = truth;
    const known = this.#sessions.get(truth);
    if (known) return known;
    const session = this.open(truth);
    this.#sessions.set(truth, session);
    return session;
  };

  prepare(query: string): D1PreparedStatement {
    return new RoutedStatement(this.route, this.#target, query, null);
  }

  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
    return routedBatch(this.route, this.#target, statements);
  }

  getBookmark(): D1SessionBookmark | null {
    const session = this.#last ? this.#sessions.get(this.#last) : undefined;
    return session && "getBookmark" in session ? session.getBookmark() : null;
  }
}

class RoutedDatabase implements D1Database {
  constructor(
    readonly route: D1SplitRoute,
    readonly target: (truth: D1SplitTruth) => D1Database,
  ) {}

  prepare(query: string): D1PreparedStatement {
    return new RoutedStatement(this.route, this.target, query, null);
  }

  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
    return routedBatch(this.route, this.target, statements);
  }

  exec(query: string): Promise<D1ExecResult> {
    return this.route.run((truth) => this.target(truth).exec(query));
  }

  withSession(constraintOrBookmark?: D1SessionBookmark | D1SessionConstraint): D1DatabaseSession {
    return new RoutedSession(this.route, (truth) =>
      constraintOrBookmark === "first-unconstrained"
        ? replicaD1(this.target(truth))
        : this.target(truth).withSession(constraintOrBookmark),
    );
  }

  dump(): Promise<ArrayBuffer> {
    return this.route.run((truth) => this.target(truth).dump());
  }
}

export function routedD1Split(prefix: string, main: D1Database, split: D1Database, mode: D1SplitMode): D1Database {
  const route = new D1SplitRoute(prefix, main, observedD1(split), split, mode);
  const primary = (truth: D1SplitTruth) => (truth === "split" ? route.split : route.main);
  const routed = new RoutedDatabase(route, primary);
  const replica = new RoutedDatabase(route, (truth) => replicaD1(primary(truth)));
  setReplicaRoute(routed, replica);
  return routed;
}

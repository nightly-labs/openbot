import { observedD1, replicaD1, setReplicaRoute } from "./observed-d1";

export type BillingD1Truth = "main" | "billing";

const MOVED = "billing_d1_moved";
const TRUTH_TTL_MS = 2_000;
export const BILLING_D1_TRUTH_SETTLE_MS = TRUTH_TTL_MS + 500;
const MOVED_TRIES = 8;
const MOVED_BASE_DELAY_MS = 100;
const MOVED_MAX_DELAY_MS = 2_000;
const CAUSE_DEPTH = 4;

const TRUTH_SQL = "SELECT truth FROM billing_d1_state WHERE id = 1";
const MAIN_FENCE_SQL = "SELECT closed FROM billing_d1_capture WHERE id = 1";

interface CachedTruth {
  readonly truth: BillingD1Truth;
  readonly at: number;
}

const truthCache = new WeakMap<D1Database, CachedTruth>();

function isBillingD1Moved(error: unknown): boolean {
  let current = error;
  for (let depth = 0; depth < CAUSE_DEPTH; depth += 1) {
    if (typeof current === "string") return current.includes(MOVED);
    if (!(current instanceof Error)) return false;
    if (current.message.includes(MOVED)) return true;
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

function truthOf(value: unknown): BillingD1Truth {
  return value === "billing" ? "billing" : "main";
}

export function forgetBillingD1Truth(billing: D1Database): void {
  truthCache.delete(billing);
}

class BillingD1Route {
  #truth: Promise<BillingD1Truth> | null = null;
  #truthAt = 0;

  constructor(
    readonly main: D1Database,
    readonly billing: D1Database,
    readonly billingSource: D1Database,
    readonly fallback: BillingD1Truth | null,
  ) {}

  async #read(): Promise<BillingD1Truth> {
    const cached = truthCache.get(this.billingSource);
    if (cached && Date.now() - cached.at < TRUTH_TTL_MS) return cached.truth;
    try {
      const row = await this.billingSource.prepare(TRUTH_SQL).first<{ truth: string }>();
      const truth = truthOf(row?.truth);
      truthCache.set(this.billingSource, { truth, at: Date.now() });
      return truth;
    } catch (error) {
      truthCache.delete(this.billingSource);
      if (this.fallback === null || !(await this.#mainOpen())) throw error;
      truthCache.set(this.billingSource, { truth: this.fallback, at: Date.now() });
      return this.fallback;
    }
  }

  async #mainOpen(): Promise<boolean> {
    try {
      const row = await this.main.prepare(MAIN_FENCE_SQL).first<{ closed: number }>();
      return row?.closed !== 1;
    } catch {
      return false;
    }
  }

  #current(): Promise<BillingD1Truth> {
    if (this.#truth && Date.now() - this.#truthAt < TRUTH_TTL_MS) return this.#truth;
    const truth = this.#read();
    this.#truth = truth;
    this.#truthAt = Date.now();
    truth.catch(() => {
      if (this.#truth === truth) this.#truth = null;
    });
    return truth;
  }

  #moved(truth: Promise<BillingD1Truth>): void {
    if (this.#truth === truth) this.#truth = null;
    truthCache.delete(this.billingSource);
  }

  async run<T>(call: (truth: BillingD1Truth) => Promise<T>): Promise<T> {
    for (let attempt = 1; ; attempt += 1) {
      const pending = this.#current();
      const truth = await pending;
      try {
        return await call(truth);
      } catch (error) {
        if (!isBillingD1Moved(error) || attempt >= MOVED_TRIES) throw error;
        this.#moved(pending);
        await wait(movedDelay(attempt));
      }
    }
  }
}

type RouteTarget = D1Database | D1DatabaseSession;

class RoutedStatement implements D1PreparedStatement {
  constructor(
    readonly route: BillingD1Route,
    readonly target: (truth: BillingD1Truth) => RouteTarget,
    readonly query: string,
    readonly values: readonly unknown[] | null,
  ) {}

  on(target: RouteTarget): D1PreparedStatement {
    const statement = target.prepare(this.query);
    return this.values === null ? statement : statement.bind(...this.values);
  }

  #statement(truth: BillingD1Truth): D1PreparedStatement {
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
  route: BillingD1Route,
  target: (truth: BillingD1Truth) => RouteTarget,
  statements: D1PreparedStatement[],
): Promise<D1Result<T>[]> {
  return route.run((truth) => {
    const chosen = target(truth);
    if (truth === "billing" && !statements.every((statement) => statement instanceof RoutedStatement)) {
      return Promise.reject(new Error("billing_d1_mixed_batch"));
    }
    return chosen.batch<T>(
      statements.map((statement) => (statement instanceof RoutedStatement ? statement.on(chosen) : statement)),
    );
  });
}

class RoutedSession implements D1DatabaseSession {
  readonly #sessions = new Map<BillingD1Truth, RouteTarget>();
  #last: BillingD1Truth | null = null;

  constructor(
    readonly route: BillingD1Route,
    readonly open: (truth: BillingD1Truth) => RouteTarget,
  ) {}

  readonly #target = (truth: BillingD1Truth): RouteTarget => {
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
    readonly route: BillingD1Route,
    readonly target: (truth: BillingD1Truth) => D1Database,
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

export function routedBillingD1(main: D1Database, billing: D1Database, fallback: BillingD1Truth | null): D1Database {
  const route = new BillingD1Route(main, observedD1(billing), billing, fallback);
  const primary = (truth: BillingD1Truth) => (truth === "billing" ? route.billing : route.main);
  const routed = new RoutedDatabase(route, primary);
  const replica = new RoutedDatabase(route, (truth) => replicaD1(primary(truth)));
  setReplicaRoute(routed, replica);
  return routed;
}

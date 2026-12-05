import { BILLING_D1_TABLES } from "./billing-d1-tables";
import { d1FailureClass, isReadOnlySql, observedD1, observedD1Session } from "./observed-d1";

const READY_CHECK_MS = 5_000;
const BILLING_D1_SYNC_STALE_MS = 3 * 60_000;

const BILLING_D1_READY_SQL = `SELECT s.synced_at,
       (SELECT count(*) FROM billing_d1_backfill b WHERE b.phase = 'done' AND b.epoch = s.epoch) AS done
  FROM billing_d1_state s
 WHERE s.id = 1`;

interface ReadyRow {
  synced_at: number | null;
  done: number;
}

interface Readiness {
  readonly checkedAt: number;
  readonly ready: Promise<boolean>;
}

const readinessByDatabase = new WeakMap<D1Database, Readiness>();

function billingD1ReadyRow(row: ReadyRow | null, now: number): boolean {
  if (!row || row.synced_at === null) return false;
  return row.done === BILLING_D1_TABLES.length && now - row.synced_at <= BILLING_D1_SYNC_STALE_MS;
}

function readReady(billing: D1Database): Promise<boolean> {
  const checkedAt = Date.now();
  return billing
    .prepare(BILLING_D1_READY_SQL)
    .first<ReadyRow>()
    .then(
      (row) => billingD1ReadyRow(row, checkedAt),
      (error: unknown) => {
        console.warn("billing reads: BILLING_DB state failed", d1FailureClass(error));
        return false;
      },
    );
}

function billingReady(binding: D1Database, billing: D1Database): Promise<boolean> {
  const now = Date.now();
  const known = readinessByDatabase.get(binding);
  if (known && now - known.checkedAt < READY_CHECK_MS) return known.ready;
  const ready = readReady(billing);
  readinessByDatabase.set(binding, { checkedAt: now, ready });
  return ready;
}

type ReadTarget = D1Database | D1DatabaseSession;

interface ReadRoute {
  readonly main: ReadTarget;
  read<T>(readOnly: boolean, call: (target: ReadTarget) => Promise<T>): Promise<T>;
}

class BillingReadsStatement implements D1PreparedStatement {
  constructor(
    readonly route: ReadRoute,
    readonly sql: string,
    readonly values: readonly unknown[] = [],
  ) {}

  bind(...values: unknown[]): D1PreparedStatement {
    return new BillingReadsStatement(this.route, this.sql, values);
  }

  on(target: ReadTarget): D1PreparedStatement {
    const statement = target.prepare(this.sql);
    return this.values.length > 0 ? statement.bind(...this.values) : statement;
  }

  first<T>(column?: string): Promise<T | null> {
    return this.route.read(isReadOnlySql(this.sql), (target) =>
      column === undefined ? this.on(target).first<T>() : this.on(target).first<T>(column),
    );
  }

  run<T>(): Promise<D1Result<T>> {
    return this.on(this.route.main).run<T>();
  }

  all<T>(): Promise<D1Result<T>> {
    return this.route.read(isReadOnlySql(this.sql), (target) => this.on(target).all<T>());
  }

  raw<T = unknown[]>(options: { columnNames: true }): Promise<[string[], ...T[]]>;
  raw<T = unknown[]>(options?: { columnNames?: false }): Promise<T[]>;
  raw<T = unknown[]>(options?: { columnNames?: boolean }): Promise<[string[], ...T[]] | T[]> {
    if (options?.columnNames) {
      return this.route.read(isReadOnlySql(this.sql), (target) => this.on(target).raw<T>({ columnNames: true }));
    }
    return this.route.read(isReadOnlySql(this.sql), (target) => this.on(target).raw<T>());
  }
}

function routeBatch<T>(route: ReadRoute, statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
  const own = statements.map((statement) => {
    if (statement instanceof BillingReadsStatement && statement.route === route) return statement;
    throw new TypeError("billing reads: a batch takes only its own statements");
  });
  const batched = (target: ReadTarget) => target.batch<T>(own.map((statement) => statement.on(target)));
  return route.read(
    own.every((statement) => isReadOnlySql(statement.sql)),
    batched,
  );
}

function billingSessionStart(
  constraintOrBookmark: D1SessionBookmark | D1SessionConstraint | undefined,
): D1SessionConstraint {
  return constraintOrBookmark === "first-primary" ? "first-primary" : "first-unconstrained";
}

class BillingReadsSession implements D1DatabaseSession, ReadRoute {
  readonly main: D1DatabaseSession;
  #billing: D1DatabaseSession | null = null;

  constructor(
    readonly reads: BillingReadsDatabase,
    readonly start: D1SessionConstraint,
    constraintOrBookmark: D1SessionBookmark | D1SessionConstraint | undefined,
  ) {
    this.main = reads.main.withSession(constraintOrBookmark);
  }

  read<T>(readOnly: boolean, call: (target: ReadTarget) => Promise<T>): Promise<T> {
    if (!readOnly) return call(this.main);
    return this.reads.preferBilling(() => this.#billingSession(), this.main, call);
  }

  #billingSession(): D1DatabaseSession {
    this.#billing ??= observedD1Session(this.reads.billing, this.start);
    return this.#billing;
  }

  prepare(query: string): D1PreparedStatement {
    return new BillingReadsStatement(this, query);
  }

  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
    return routeBatch<T>(this, statements);
  }

  getBookmark(): D1SessionBookmark | null {
    return this.main.getBookmark();
  }
}

class BillingReadsDatabase implements D1Database, ReadRoute {
  constructor(
    readonly binding: D1Database,
    readonly billing: D1Database,
    readonly main: D1Database,
    readonly replicaReads: boolean,
  ) {}

  read<T>(readOnly: boolean, call: (target: ReadTarget) => Promise<T>): Promise<T> {
    if (!readOnly) return call(this.main);
    return this.preferBilling(() => this.#billingTarget(), this.main, call);
  }

  #billingTarget(): ReadTarget {
    return this.replicaReads ? observedD1Session(this.billing, "first-unconstrained") : this.billing;
  }

  async preferBilling<T>(
    billing: () => ReadTarget,
    main: ReadTarget,
    call: (target: ReadTarget) => Promise<T>,
  ): Promise<T> {
    if (!(await billingReady(this.binding, this.billing))) return call(main);
    try {
      return await call(billing());
    } catch (error) {
      console.warn("billing reads: BILLING_DB read failed, main answers", d1FailureClass(error));
      readinessByDatabase.delete(this.binding);
      return call(main);
    }
  }

  prepare(query: string): D1PreparedStatement {
    return new BillingReadsStatement(this, query);
  }

  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
    return routeBatch<T>(this, statements);
  }

  exec(query: string): Promise<D1ExecResult> {
    return this.main.exec(query);
  }

  withSession(constraintOrBookmark?: D1SessionBookmark | D1SessionConstraint): D1DatabaseSession {
    if (!this.replicaReads) return this.main.withSession(constraintOrBookmark);
    return new BillingReadsSession(this, billingSessionStart(constraintOrBookmark), constraintOrBookmark);
  }

  dump(): Promise<ArrayBuffer> {
    return this.main.dump();
  }
}

export function billingD1ReadsDatabase(billing: D1Database, main: D1Database, replicaReads: boolean): D1Database {
  return new BillingReadsDatabase(billing, observedD1(billing), main, replicaReads);
}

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

class BillingReadsStatement implements D1PreparedStatement {
  constructor(
    readonly reads: BillingReadsDatabase,
    readonly sql: string,
    readonly values: readonly unknown[] = [],
  ) {}

  bind(...values: unknown[]): D1PreparedStatement {
    return new BillingReadsStatement(this.reads, this.sql, values);
  }

  on(database: ReadTarget): D1PreparedStatement {
    const statement = database.prepare(this.sql);
    return this.values.length > 0 ? statement.bind(...this.values) : statement;
  }

  first<T>(column?: string): Promise<T | null> {
    return this.reads.read(this.sql, (database) =>
      column === undefined ? this.on(database).first<T>() : this.on(database).first<T>(column),
    );
  }

  run<T>(): Promise<D1Result<T>> {
    return this.on(this.reads.main).run<T>();
  }

  all<T>(): Promise<D1Result<T>> {
    return this.reads.read(this.sql, (database) => this.on(database).all<T>());
  }

  raw<T = unknown[]>(options: { columnNames: true }): Promise<[string[], ...T[]]>;
  raw<T = unknown[]>(options?: { columnNames?: false }): Promise<T[]>;
  raw<T = unknown[]>(options?: { columnNames?: boolean }): Promise<[string[], ...T[]] | T[]> {
    if (options?.columnNames) {
      return this.reads.read(this.sql, (database) => this.on(database).raw<T>({ columnNames: true }));
    }
    return this.reads.read(this.sql, (database) => this.on(database).raw<T>());
  }
}

function sourceStatement(reads: BillingReadsDatabase, statement: D1PreparedStatement): BillingReadsStatement {
  if (statement instanceof BillingReadsStatement && statement.reads === reads) return statement;
  throw new TypeError("billing reads: a batch takes only its own statements");
}

class BillingReadsDatabase implements D1Database {
  constructor(
    readonly binding: D1Database,
    readonly billing: D1Database,
    readonly main: D1Database,
    readonly replicaReads: boolean,
  ) {}

  read<T>(sql: string, call: (database: ReadTarget) => Promise<T>): Promise<T> {
    return isReadOnlySql(sql) ? this.#preferBilling(call) : call(this.main);
  }

  #billingTarget(): ReadTarget {
    return this.replicaReads ? observedD1Session(this.billing, "first-unconstrained") : this.billing;
  }

  async #preferBilling<T>(call: (database: ReadTarget) => Promise<T>): Promise<T> {
    if (!(await billingReady(this.binding, this.billing))) return call(this.main);
    try {
      return await call(this.#billingTarget());
    } catch (error) {
      console.warn("billing reads: BILLING_DB read failed, main answers", d1FailureClass(error));
      readinessByDatabase.delete(this.binding);
      return call(this.main);
    }
  }

  prepare(query: string): D1PreparedStatement {
    return new BillingReadsStatement(this, query);
  }

  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
    const own = statements.map((statement) => sourceStatement(this, statement));
    const batched = (database: ReadTarget) => database.batch<T>(own.map((statement) => statement.on(database)));
    if (!own.every((statement) => isReadOnlySql(statement.sql))) return batched(this.main);
    return this.#preferBilling(batched);
  }

  exec(query: string): Promise<D1ExecResult> {
    return this.main.exec(query);
  }

  withSession(constraintOrBookmark?: D1SessionBookmark | D1SessionConstraint): D1DatabaseSession {
    return this.main.withSession(constraintOrBookmark);
  }

  dump(): Promise<ArrayBuffer> {
    return this.main.dump();
  }
}

export function billingD1ReadsDatabase(billing: D1Database, main: D1Database, replicaReads: boolean): D1Database {
  return new BillingReadsDatabase(billing, observedD1(billing), main, replicaReads);
}

import { deferD1SplitWork } from "./d1-split-mode";
import type { D1Split } from "./d1-split-tables";
import { d1FailureClass, isReadOnlySql, observedD1, observedD1Session } from "./observed-d1";

const READY_CHECK_MS = 5_000;
const SYNC_STALE_MS = 3 * 60_000;
const SETTLED_TRUST_MS = 30_000;

function readySql(prefix: string): string {
  return `SELECT s.synced_at,
       (SELECT count(*) FROM ${prefix}_d1_backfill b WHERE b.phase = 'done' AND b.epoch = s.epoch) AS done
  FROM ${prefix}_d1_state s
 WHERE s.id = 1`;
}

interface ReadyRow {
  synced_at: number | null;
  done: number;
}

interface Readiness {
  readonly checkedAt: number;
  readonly ready: Promise<boolean>;
}

const readinessByDatabase = new WeakMap<D1Database, Readiness>();

function readyRow(split: D1Split, row: ReadyRow | null, now: number): boolean {
  if (!row || row.synced_at === null) return false;
  return row.done === split.tables.length && now - row.synced_at <= SYNC_STALE_MS;
}

function readReady(split: D1Split, database: D1Database): Promise<boolean> {
  const checkedAt = Date.now();
  return database
    .prepare(readySql(split.prefix))
    .first<ReadyRow>()
    .then(
      (row) => readyRow(split, row, checkedAt),
      (error: unknown) => {
        console.warn(`${split.prefix} reads: ${split.prefix.toUpperCase()}_DB state failed`, d1FailureClass(error));
        return false;
      },
    );
}

function splitReady(split: D1Split, binding: D1Database, database: D1Database): Promise<boolean> {
  const now = Date.now();
  const known = readinessByDatabase.get(binding);
  if (known && now - known.checkedAt < READY_CHECK_MS) return known.ready;
  const ready = readReady(split, database);
  readinessByDatabase.set(binding, { checkedAt: now, ready });
  return ready;
}

interface SettledCheck {
  checkedAt: number;
  startedAt: number;
  running: boolean;
  ready: boolean;
}

const settledByDatabase = new WeakMap<D1Database, SettledCheck>();

function d1SplitSettled(split: D1Split, binding: D1Database): boolean {
  const now = Date.now();
  const check = settledByDatabase.get(binding) ?? { checkedAt: 0, startedAt: 0, running: false, ready: false };
  settledByDatabase.set(binding, check);
  if (now - check.startedAt >= (check.running ? SETTLED_TRUST_MS : READY_CHECK_MS)) {
    check.running = true;
    check.startedAt = now;
    deferD1SplitWork(
      readReady(split, binding).then((ready) => {
        if (check.startedAt !== now) return;
        check.ready = ready;
        check.checkedAt = now;
        check.running = false;
      }),
    );
  }
  return check.ready && now - check.checkedAt <= SETTLED_TRUST_MS;
}

type ReadTarget = D1Database | D1DatabaseSession;

class SplitReadsStatement implements D1PreparedStatement {
  constructor(
    readonly reads: SplitReadsDatabase,
    readonly sql: string,
    readonly values: readonly unknown[] = [],
  ) {}

  bind(...values: unknown[]): D1PreparedStatement {
    return new SplitReadsStatement(this.reads, this.sql, values);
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

function sourceStatement(reads: SplitReadsDatabase, statement: D1PreparedStatement): SplitReadsStatement {
  if (statement instanceof SplitReadsStatement && statement.reads === reads) return statement;
  throw new TypeError(`${reads.split.prefix} reads: a batch takes only its own statements`);
}

class SplitReadsDatabase implements D1Database {
  constructor(
    readonly split: D1Split,
    readonly binding: D1Database,
    readonly database: D1Database,
    readonly main: D1Database,
    readonly replicaReads: boolean,
    readonly settled = false,
  ) {}

  read<T>(sql: string, call: (database: ReadTarget) => Promise<T>): Promise<T> {
    return isReadOnlySql(sql) ? this.#preferSplit(call) : call(this.main);
  }

  #splitTarget(): ReadTarget {
    return this.replicaReads ? observedD1Session(this.database, "first-unconstrained") : this.database;
  }

  async #preferSplit<T>(call: (database: ReadTarget) => Promise<T>): Promise<T> {
    if (!this.settled && !(await splitReady(this.split, this.binding, this.database))) return call(this.main);
    try {
      return await call(this.#splitTarget());
    } catch (error) {
      const prefix = this.split.prefix;
      console.warn(`${prefix} reads: ${prefix.toUpperCase()}_DB read failed, main answers`, d1FailureClass(error));
      readinessByDatabase.delete(this.binding);
      settledByDatabase.delete(this.binding);
      return call(this.main);
    }
  }

  prepare(query: string): D1PreparedStatement {
    return new SplitReadsStatement(this, query);
  }

  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
    const own = statements.map((statement) => sourceStatement(this, statement));
    const batched = (database: ReadTarget) => database.batch<T>(own.map((statement) => statement.on(database)));
    if (!own.every((statement) => isReadOnlySql(statement.sql))) return batched(this.main);
    return this.#preferSplit(batched);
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

export function d1SplitReadsDatabase(
  split: D1Split,
  database: D1Database,
  main: D1Database,
  replicaReads: boolean,
): D1Database {
  return new SplitReadsDatabase(split, database, observedD1(database), main, replicaReads);
}

const settledReadsByDatabase = new WeakMap<D1Database, SplitReadsDatabase>();

export function d1SplitSettledReads(split: D1Split, database: D1Database, main: D1Database): D1Database {
  if (!d1SplitSettled(split, database)) return main;
  const known = settledReadsByDatabase.get(database);
  if (known && known.main === main) return known;
  const reads = new SplitReadsDatabase(split, database, observedD1(database), main, false, true);
  settledReadsByDatabase.set(database, reads);
  return reads;
}

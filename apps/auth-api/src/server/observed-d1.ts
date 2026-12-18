import { AsyncLocalStorage } from "node:async_hooks";
import {
  d1RequestClientBookmark,
  d1RequestClientReplicaTarget,
  d1RequestLatestBookmark,
  d1RequestRechecks,
  d1RequestReplicaTarget,
  d1RequestShowsClientWrites,
  d1RequestTarget,
} from "./d1-request-session";

type D1FailureClass = "overloaded" | "constraint" | "schema" | "network" | "other";

type D1RetryOutcome = "none" | "succeeded" | "failed";

type D1Operation = "first" | "all" | "raw" | "run" | "batch" | "exec";

const OVERLOADED_RETRY_MIN_DELAY_MS = 500;
const OVERLOADED_RETRY_DELAY_SPREAD_MS = 1_000;
const UNRECOVERED_OVERLOAD_WINDOW_MS = 10_000;
const READ_ONLY_SQL = /^\s*(SELECT|WITH)\b/i;
const WRITE_KEYWORD = /\b(INSERT|UPDATE|DELETE|REPLACE|UPSERT)\b/i;

type DatabaseReads = "request" | "replica" | "primary";

export type D1ReadSampler = (sql: string, values: readonly unknown[]) => void;

const observedDatabases = new WeakMap<D1Database, D1Database>();
const replicaDatabases = new WeakMap<D1Database, D1Database>();
const primaryDatabases = new WeakMap<D1Database, D1Database>();
const replicaRoutes = new WeakMap<D1Database, D1Database>();
const failureObserver = new AsyncLocalStorage<(error: unknown) => void>();

export function withD1FailureObserver<T>(observer: (error: unknown) => void, work: () => Promise<T>): Promise<T> {
  const parent = failureObserver.getStore();
  return failureObserver.run(
    parent
      ? (error) => {
          observer(error);
          parent(error);
        }
      : observer,
    work,
  );
}

let unrecoveredOverloadAt = Number.NEGATIVE_INFINITY;

export function d1OverloadedRecently(now: number): boolean {
  return now - unrecoveredOverloadAt < UNRECOVERED_OVERLOAD_WINDOW_MS;
}

export function rememberD1Overload(): void {
  unrecoveredOverloadAt = Date.now();
}

function rememberUnrecovered(failure: D1FailureClass): void {
  if (failure === "overloaded") rememberD1Overload();
}

export function d1FailureClass(error: unknown): D1FailureClass {
  const message = error instanceof Error ? error.message : String(error);
  if (/overloaded/i.test(message)) return "overloaded";
  if (/constraint failed/i.test(message)) return "constraint";
  if (/no such (table|column)/i.test(message)) return "schema";
  if (/network connection lost|connection reset|internal error|timed? ?out/i.test(message)) return "network";
  return "other";
}

function logD1Failure(operation: D1Operation, failure: D1FailureClass, retry: D1RetryOutcome): void {
  console.error("D1 call failed:", failure, operation, `retry=${retry}`);
}

export function isReadOnlySql(sql: string): boolean {
  return READ_ONLY_SQL.test(sql) && !WRITE_KEYWORD.test(sql);
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function observedCall<T>(operation: D1Operation, readOnly: boolean, call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (error) {
    failureObserver.getStore()?.(error);
    const failure = d1FailureClass(error);
    if (failure !== "overloaded" || !readOnly) {
      logD1Failure(operation, failure, "none");
      rememberUnrecovered(failure);
      throw error;
    }
    await wait(OVERLOADED_RETRY_MIN_DELAY_MS + Math.random() * OVERLOADED_RETRY_DELAY_SPREAD_MS);
    try {
      const result = await call();
      logD1Failure(operation, failure, "succeeded");
      return result;
    } catch (retryError) {
      const retryFailure = d1FailureClass(retryError);
      logD1Failure(operation, retryFailure, "failed");
      rememberUnrecovered(retryFailure);
      throw retryError;
    }
  }
}

class ObservedStatement implements D1PreparedStatement {
  readonly #readOnly: boolean;

  constructor(
    readonly source: D1PreparedStatement,
    readonly sql: string,
    readonly sampler?: D1ReadSampler,
    readonly values: readonly unknown[] = [],
  ) {
    this.#readOnly = isReadOnlySql(sql);
  }

  bind(...values: unknown[]): D1PreparedStatement {
    return new ObservedStatement(this.source.bind(...values), this.sql, this.sampler, values);
  }

  async #read<T>(operation: D1Operation, call: () => Promise<T>): Promise<T> {
    const result = await observedCall(operation, this.#readOnly, call);
    if (this.sampler && this.#readOnly) this.sampler(this.sql, this.values);
    return result;
  }

  first<T>(column?: string): Promise<T | null> {
    return this.#read("first", () => (column === undefined ? this.source.first<T>() : this.source.first<T>(column)));
  }

  run<T>(): Promise<D1Result<T>> {
    return observedCall("run", this.#readOnly, () => this.source.run<T>());
  }

  all<T>(): Promise<D1Result<T>> {
    return this.#read("all", () => this.source.all<T>());
  }

  raw<T = unknown[]>(options: { columnNames: true }): Promise<[string[], ...T[]]>;
  raw<T = unknown[]>(options?: { columnNames?: false }): Promise<T[]>;
  raw<T = unknown[]>(options?: { columnNames?: boolean }): Promise<[string[], ...T[]] | T[]> {
    if (options?.columnNames) {
      return this.#read("raw", () => this.source.raw<T>({ columnNames: true }));
    }
    return this.#read("raw", () => this.source.raw<T>());
  }
}

function observedBatch<T>(
  target: D1Database | D1DatabaseSession,
  statements: D1PreparedStatement[],
): Promise<D1Result<T>[]> {
  const sources = statements.map((statement) =>
    statement instanceof ObservedStatement ? statement.source : statement,
  );
  const readOnly = statements.every(
    (statement) => statement instanceof ObservedStatement && isReadOnlySql(statement.sql),
  );
  return observedCall("batch", readOnly, () => target.batch<T>(sources));
}

class ObservedSession implements D1DatabaseSession {
  constructor(
    readonly source: D1DatabaseSession,
    readonly sampler?: D1ReadSampler,
  ) {}

  prepare(query: string): D1PreparedStatement {
    return new ObservedStatement(this.source.prepare(query), query, this.sampler);
  }

  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
    return observedBatch(this.source, statements);
  }

  getBookmark(): D1SessionBookmark | null {
    return this.source.getBookmark();
  }
}

class ObservedDatabase implements D1Database {
  constructor(
    readonly source: D1Database,
    readonly reads: DatabaseReads,
    readonly sampler?: D1ReadSampler,
  ) {}

  #target(): D1Database | D1DatabaseSession {
    if (this.reads === "primary") return this.source;
    if (this.reads === "replica") {
      return d1RequestReplicaTarget(this.source) ?? this.source.withSession("first-unconstrained");
    }
    return d1RequestTarget(this.source) ?? this.source;
  }

  prepare(query: string): D1PreparedStatement {
    return new ObservedStatement(this.#target().prepare(query), query, this.sampler);
  }

  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
    return observedBatch(this.#target(), statements);
  }

  exec(query: string): Promise<D1ExecResult> {
    return observedCall("exec", false, () => this.source.exec(query));
  }

  withSession(constraintOrBookmark?: D1SessionBookmark | D1SessionConstraint): D1DatabaseSession {
    return new ObservedSession(this.source.withSession(constraintOrBookmark), this.sampler);
  }

  dump(): Promise<ArrayBuffer> {
    return this.source.dump();
  }
}

export function observedD1(database: D1Database): D1Database {
  if (database instanceof ObservedDatabase) return database;
  const known = observedDatabases.get(database);
  if (known) return known;
  const observed = new ObservedDatabase(database, "request");
  observedDatabases.set(database, observed);
  return observed;
}

const sampledViews = new WeakMap<D1Database, Map<DatabaseReads, D1Database>>();

function sampledView(database: D1Database, reads: DatabaseReads, sampler: D1ReadSampler): D1Database {
  const views = sampledViews.get(database) ?? new Map<DatabaseReads, D1Database>();
  sampledViews.set(database, views);
  const existing = views.get(reads);
  if (existing) return existing;
  const view = new ObservedDatabase(sourceOf(database), reads, sampler);
  views.set(reads, view);
  return view;
}

function samplerOf(database: D1Database): D1ReadSampler | undefined {
  return database instanceof ObservedDatabase ? database.sampler : undefined;
}

function sourceOf(database: D1Database): D1Database {
  return database instanceof ObservedDatabase ? database.source : database;
}

export function d1Source(database: D1Database): D1Database {
  return sourceOf(database);
}

function observedWith(database: D1Database, reads: DatabaseReads, known: WeakMap<D1Database, D1Database>): D1Database {
  const sampler = samplerOf(database);
  if (sampler) return sampledView(database, reads, sampler);
  const source = sourceOf(database);
  const existing = known.get(source);
  if (existing) return existing;
  const observed = new ObservedDatabase(source, reads);
  known.set(source, observed);
  return observed;
}

export function sampledD1(database: D1Database, sampler: D1ReadSampler): D1Database {
  return new ObservedDatabase(sourceOf(database), "request", sampler);
}

export function setReplicaRoute(database: D1Database, replica: D1Database): void {
  replicaRoutes.set(database, replica);
}

export function replicaD1(database: D1Database): D1Database {
  return replicaRoutes.get(database) ?? observedWith(database, "replica", replicaDatabases);
}

export function primaryD1(database: D1Database): D1Database {
  return observedWith(database, "primary", primaryDatabases);
}

export function requestRechecksOnPrimary(database: D1Database): boolean {
  return d1RequestRechecks(sourceOf(database));
}

export function replicaShowsClientWrites(database: D1Database): boolean {
  return d1RequestShowsClientWrites(sourceOf(database));
}

export function observedD1Session(
  database: D1Database,
  constraintOrBookmark: D1SessionBookmark | D1SessionConstraint,
): D1DatabaseSession {
  return new ObservedSession(sourceOf(database).withSession(constraintOrBookmark), samplerOf(database));
}

export function clientBookmarkD1(database: D1Database): D1SessionBookmark | null {
  return d1RequestClientBookmark(sourceOf(database));
}

export function requestBookmarkD1(database: D1Database): D1SessionBookmark | null {
  return d1RequestLatestBookmark(sourceOf(database));
}

export function clientReplicaD1(database: D1Database): D1DatabaseSession | null {
  const target = d1RequestClientReplicaTarget(sourceOf(database));
  return target ? new ObservedSession(target, samplerOf(database)) : null;
}

export function d1Wrote(result: { readonly meta: { readonly changes: number } } | null | undefined): boolean {
  return (result?.meta.changes ?? 0) > 0;
}

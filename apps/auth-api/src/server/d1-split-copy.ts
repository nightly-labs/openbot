import { Effect, Option, Schema } from "effect";
import type { D1SplitMode } from "./d1-split-mode";
import {
  D1_SPLIT_SETTLED_TRUTH_SETTLE_MS,
  D1_SPLIT_TRUTH_SETTLE_MS,
  type D1SplitTruth,
  forgetD1SplitTruth,
} from "./d1-split-route";
import {
  type D1Split,
  type D1SplitTable,
  d1SplitInsertRows,
  d1SplitKeptNames,
  d1SplitMovedTables,
  d1SplitRowJson,
  d1SplitRowKey,
  d1SplitTableNamed,
  d1SplitUpsertRows,
} from "./d1-split-tables";
import { type D1SplitAggregate, d1SplitAggregateDifferences, d1SplitAggregateStatements } from "./d1-split-verify";
import { d1FailureClass, isReadOnlySql, primaryD1 } from "./observed-d1";

type D1SplitStage =
  | "gate"
  | "lease"
  | "reset"
  | "drain"
  | "backfill"
  | "compare"
  | "release"
  | "cutover"
  | "reverse"
  | "rollback"
  | "verify";

export class D1SplitCopyError extends Schema.TaggedError<D1SplitCopyError>()("D1SplitCopyError", {
  stage: Schema.String,
  failure: Schema.String,
}) {}

type D1SplitStep = "copy" | "cutover" | "hold" | "rollback" | "overflow" | "busy";

interface D1SplitCopyResult {
  readonly mode: D1SplitMode;
  readonly step: D1SplitStep;
  readonly truth: D1SplitTruth;
  readonly afterRollback?: true;
  readonly drained: number;
  readonly backfilled: number;
  readonly compared: number;
  readonly reversed: number;
  readonly busy: boolean;
}

type Phase = "wipe" | "copy" | "done";

interface GateRow {
  enabled: number;
  epoch: number;
  closed: number;
  span: number | null;
}

interface LeaseRow {
  epoch: number;
  truth: string;
  closed: number;
  reverse: number;
  hold: string | null;
}

interface CopyCounts {
  readonly drained: number;
  readonly backfilled: number;
  readonly compared: number;
  readonly reversed: number;
}

interface BackfillRow {
  table_name: string;
  phase: Phase;
  cursor: number;
}

interface ChangeRow {
  change_id: number;
  table_name: string;
  row_key: string;
}

interface CompareCursor {
  created_at: number;
  queue_id: number;
}

interface PendingCompareRow extends CompareCursor {
  query_key: string;
  sql: string;
  params: string;
  tables: string;
  attempts: number;
}

type CompareOutcome = "same" | "different" | "unsettled" | "failed";

interface CompareResult {
  readonly outcome: CompareOutcome;
  readonly mainRows: number;
  readonly splitRows: number;
}

const LEASE_MS = 5 * 60_000;
const DRAIN_BATCH = 200;
const DRAIN_ROUNDS = 5;
const WIPE_BATCH = 1_000;
const MAX_CHANGE_SPAN = 250_000;
const ROWS_CHUNK_BYTES = 500_000;
const COMPARE_BATCH = 25;
const COMPARE_ROUNDS = 5;
const COMPARE_ATTEMPTS = 5;
const KEPT_DIFFERENCES = 100;
const SETTLE_ROUNDS = 5;
const REVERSE_BATCH = 200;
const REVERSE_ROUNDS = 5;
const REVERSE_BUDGET_MS = 20_000;

function gateSql(prefix: string): string {
  return `SELECT enabled, epoch, closed, (SELECT max(change_id) - min(change_id) FROM ${prefix}_d1_changes) AS span
  FROM ${prefix}_d1_capture WHERE id = 1`;
}

const NO_COUNTS: CopyCounts = { drained: 0, backfilled: 0, compared: 0, reversed: 0 };

type D1Value = null | number | string | ArrayBuffer;

type CompareRow = Readonly<Record<string, D1Value>>;

const decodeCompareParams = Schema.decodeUnknownOption(
  Schema.fromJsonString(Schema.Array(Schema.Union([Schema.Null, Schema.String, Schema.Number]))),
);

const decodeCompareTables = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Array(Schema.String)));

function d1Call<A>(stage: D1SplitStage, operation: () => Promise<A>): Effect.Effect<A, D1SplitCopyError> {
  return Effect.tryPromise({
    try: operation,
    catch: (error) => new D1SplitCopyError({ stage, failure: d1FailureClass(error) }),
  });
}

function jsonArray(items: readonly string[]): string {
  return `[${items.join(",")}]`;
}

function chunkRows(rows: readonly string[]): string[] {
  const chunks: string[] = [];
  let current: string[] = [];
  let size = 0;
  for (const row of rows) {
    if (current.length > 0 && size + row.length > ROWS_CHUNK_BYTES) {
      chunks.push(jsonArray(current));
      current = [];
      size = 0;
    }
    current.push(row);
    size += row.length + 1;
  }
  if (current.length > 0) chunks.push(jsonArray(current));
  return chunks;
}

function canonicalRows(rows: readonly unknown[]): string {
  return rows
    .map((row) => JSON.stringify(row))
    .sort()
    .join("\n");
}

function utcDay(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

function clearChanges(spec: D1Split, main: D1Database): D1PreparedStatement {
  const kept = d1SplitKeptNames(spec);
  if (kept.length === 0) return main.prepare(`DELETE FROM ${spec.prefix}_d1_changes`);
  return main
    .prepare(`DELETE FROM ${spec.prefix}_d1_changes WHERE table_name NOT IN (SELECT value FROM json_each(?1))`)
    .bind(JSON.stringify(kept));
}

function disableCapture(spec: D1Split, main: D1Database, now: number, failure: string | null) {
  return d1Call("gate", () =>
    main.batch([
      main
        .prepare(
          `UPDATE ${spec.prefix}_d1_capture
              SET enabled = 0,
                  copy_failures = copy_failures + CASE WHEN ?2 IS NULL THEN 0 ELSE 1 END,
                  last_failure_at = CASE WHEN ?2 IS NULL THEN last_failure_at ELSE ?1 END,
                  last_failure = COALESCE(?2, last_failure),
                  updated_at = ?1
            WHERE id = 1`,
        )
        .bind(now, failure),
      clearChanges(spec, main),
    ]),
  );
}

class D1SplitCopy {
  readonly #spec: D1Split;
  readonly #prefix: string;
  readonly #main: D1Database;
  readonly #split: D1Database;
  readonly #now: number;
  readonly #backfillRows: number;
  readonly #owner = crypto.randomUUID();
  #caughtUp = false;
  #leasedAt = 0;

  constructor(spec: D1Split, main: D1Database, split: D1Database, now: number, backfillRows: number) {
    this.#spec = spec;
    this.#prefix = spec.prefix;
    this.#main = main;
    this.#split = split;
    this.#now = now;
    this.#backfillRows = backfillRows;
  }

  #splitBatch<T>(stage: D1SplitStage, statements: D1PreparedStatement[]) {
    return d1Call(stage, async () => {
      const results = await this.#split.batch<T>([
        this.#split.prepare(`UPDATE ${this.#prefix}_d1_state SET bypass = 1 WHERE id = 1`),
        ...statements,
        this.#split.prepare(`UPDATE ${this.#prefix}_d1_state SET bypass = 0 WHERE id = 1`),
      ]);
      return results.slice(1, -1);
    });
  }

  #mainBatch(stage: D1SplitStage, statements: D1PreparedStatement[]) {
    return d1Call(stage, () =>
      this.#main.batch([
        this.#main.prepare(`UPDATE ${this.#prefix}_d1_capture SET bypass = 1 WHERE id = 1`),
        ...statements,
        this.#main.prepare(`UPDATE ${this.#prefix}_d1_capture SET bypass = 0 WHERE id = 1`),
      ]),
    );
  }

  #setMainClosed(stage: D1SplitStage, closed: 0 | 1) {
    return d1Call(stage, () =>
      this.#main
        .prepare(`UPDATE ${this.#prefix}_d1_capture SET closed = ?1, updated_at = ?2 WHERE id = 1`)
        .bind(closed, this.#now)
        .run(),
    );
  }

  #setSplitClosed(stage: D1SplitStage, closed: 0 | 1) {
    return d1Call(stage, () =>
      this.#split
        .prepare(`UPDATE ${this.#prefix}_d1_state SET closed = ?1, updated_at = ?2 WHERE id = 1`)
        .bind(closed, this.#now)
        .run(),
    );
  }

  #holdSwitch(stage: D1SplitStage, error: D1SplitCopyError) {
    return d1Call(stage, () =>
      this.#split
        .prepare(`UPDATE ${this.#prefix}_d1_state SET hold = ?1, updated_at = ?2 WHERE id = 1`)
        .bind(`${error.stage}:${error.failure}`, this.#now)
        .run(),
    );
  }

  readonly #gate = Effect.fn("D1SplitCopy.gate")(function* (this: D1SplitCopy) {
    const gate = yield* d1Call("gate", () => this.#main.prepare(gateSql(this.#prefix)).first<GateRow>());
    if (!gate) return yield* new D1SplitCopyError({ stage: "gate", failure: "missing" });
    return gate;
  }).bind(this);

  readonly recordFailure = Effect.fn("D1SplitCopy.recordFailure")(function* (
    this: D1SplitCopy,
    error: D1SplitCopyError,
  ) {
    yield* d1Call("gate", () =>
      this.#main
        .prepare(
          `UPDATE ${this.#prefix}_d1_capture
              SET copy_failures = copy_failures + 1, last_failure_at = ?1, last_failure = ?2, updated_at = ?1
            WHERE id = 1`,
        )
        .bind(this.#now, `${error.stage}:${error.failure}`)
        .run(),
    );
  }).bind(this);

  readonly #enable = Effect.fn("D1SplitCopy.enable")(function* (this: D1SplitCopy) {
    const row = yield* d1Call("gate", () =>
      this.#main
        .prepare(
          `UPDATE ${this.#prefix}_d1_capture SET enabled = 1, epoch = epoch + 1, updated_at = ?1
            WHERE id = 1 AND enabled = 0
           RETURNING epoch`,
        )
        .bind(this.#now)
        .first<{ epoch: number }>(),
    );
    return row?.epoch ?? null;
  }).bind(this);

  readonly #acquireLease = Effect.fn("D1SplitCopy.acquireLease")(function* (this: D1SplitCopy) {
    return yield* d1Call("lease", () =>
      this.#split
        .prepare(
          `UPDATE ${this.#prefix}_d1_state SET lease_owner = ?1, lease_until = ?2, updated_at = ?3
            WHERE id = 1 AND lease_until <= ?3
           RETURNING epoch, truth, closed, reverse, hold`,
        )
        .bind(this.#owner, this.#now + LEASE_MS, this.#now)
        .first<LeaseRow>(),
    );
  }).bind(this);

  readonly #releaseLease = Effect.fn("D1SplitCopy.releaseLease")(function* (this: D1SplitCopy) {
    yield* d1Call("release", () =>
      this.#split
        .prepare(
          `UPDATE ${this.#prefix}_d1_state SET lease_owner = NULL, lease_until = 0 WHERE id = 1 AND lease_owner = ?1`,
        )
        .bind(this.#owner)
        .run(),
    );
  }).bind(this);

  readonly #reset = Effect.fn("D1SplitCopy.reset")(function* (this: D1SplitCopy, epoch: number) {
    const statements = [
      this.#split.prepare(`DELETE FROM ${this.#prefix}_d1_backfill`),
      ...this.#spec.tables.map((entry) =>
        this.#split
          .prepare(
            `INSERT INTO ${this.#prefix}_d1_backfill (table_name, epoch, phase, cursor, copied, updated_at)
             VALUES (?1, ?2, 'wipe', 0, 0, ?3)`,
          )
          .bind(entry.name, epoch, this.#now),
      ),
      this.#split.prepare(`DELETE FROM ${this.#prefix}_d1_compare_pending`),
      this.#split
        .prepare(`UPDATE ${this.#prefix}_d1_state SET epoch = ?1, updated_at = ?2 WHERE id = 1`)
        .bind(epoch, this.#now),
    ];
    yield* d1Call("reset", () => this.#split.batch(statements));
  }).bind(this);

  readonly #readBackfill = Effect.fn("D1SplitCopy.readBackfill")(function* (this: D1SplitCopy) {
    const result = yield* d1Call("backfill", () =>
      this.#split.prepare(`SELECT table_name, phase, cursor FROM ${this.#prefix}_d1_backfill`).all<BackfillRow>(),
    );
    return new Map(result.results.map((row) => [row.table_name, row]));
  }).bind(this);

  readonly #drain = Effect.fn("D1SplitCopy.drain")(function* (
    this: D1SplitCopy,
    backfill: ReadonlyMap<string, BackfillRow>,
  ) {
    let drained = 0;
    this.#caughtUp = false;
    for (let round = 0; round < DRAIN_ROUNDS; round += 1) {
      const changes = yield* d1Call("drain", () =>
        this.#main
          .prepare(`SELECT change_id, table_name, row_key FROM ${this.#prefix}_d1_changes ORDER BY change_id LIMIT ?1`)
          .bind(DRAIN_BATCH)
          .all<ChangeRow>(),
      );
      const rows = changes.results;
      const last = rows.at(-1);
      if (!last) {
        this.#caughtUp = true;
        break;
      }
      const keys = new Map<D1SplitTable, Set<string>>();
      for (const change of rows) {
        const entry = d1SplitTableNamed(this.#spec, change.table_name);
        const phase = backfill.get(change.table_name)?.phase;
        if (!entry || phase === undefined || phase === "wipe") continue;
        const tableKeys = keys.get(entry) ?? new Set<string>();
        tableKeys.add(change.row_key);
        keys.set(entry, tableKeys);
      }
      const tables = [...keys.entries()].map(([entry, tableKeys]) => ({ entry, keys: jsonArray([...tableKeys]) }));
      if (tables.length > 0) {
        const current = yield* d1Call("drain", () =>
          this.#main.batch<{ row: string }>(
            tables.map(({ entry, keys: tableKeys }) =>
              this.#main
                .prepare(`SELECT ${d1SplitRowJson(entry)} AS row FROM ${entry.name} WHERE ${entry.keyMatch}`)
                .bind(tableKeys),
            ),
          ),
        );
        const writes = tables.flatMap(({ entry, keys: tableKeys }, index) => [
          this.#split.prepare(`DELETE FROM ${entry.name} WHERE ${entry.keyMatch}`).bind(tableKeys),
          ...chunkRows((current[index]?.results ?? []).map((result) => result.row)).map((chunk) =>
            this.#split.prepare(d1SplitInsertRows(entry)).bind(chunk),
          ),
        ]);
        writes.push(
          this.#split
            .prepare(
              `UPDATE ${this.#prefix}_d1_state SET drained_changes = drained_changes + ?1, last_drain_at = ?2 WHERE id = 1`,
            )
            .bind(rows.length, this.#now),
        );
        yield* this.#splitBatch("drain", writes);
      }
      yield* d1Call("drain", () =>
        this.#main.prepare(`DELETE FROM ${this.#prefix}_d1_changes WHERE change_id <= ?1`).bind(last.change_id).run(),
      );
      drained += rows.length;
      if (rows.length < DRAIN_BATCH) {
        this.#caughtUp = true;
        break;
      }
    }
    return drained;
  }).bind(this);

  readonly #backfillStep = Effect.fn("D1SplitCopy.backfillStep")(function* (
    this: D1SplitCopy,
    backfill: Map<string, BackfillRow>,
  ) {
    let budget = this.#backfillRows;
    let copied = 0;
    for (const entry of this.#spec.tables) {
      const state = backfill.get(entry.name);
      if (!state || state.phase === "done") continue;
      if (state.phase === "wipe") {
        const [, phase] = yield* this.#splitBatch<{ phase: Phase }>("backfill", [
          this.#split
            .prepare(`DELETE FROM ${entry.name} WHERE rowid IN (SELECT rowid FROM ${entry.name} LIMIT ?1)`)
            .bind(WIPE_BATCH),
          this.#split
            .prepare(
              `UPDATE ${this.#prefix}_d1_backfill
                    SET phase = CASE WHEN EXISTS (SELECT 1 FROM ${entry.name}) THEN 'wipe' ELSE 'copy' END,
                        updated_at = ?2
                  WHERE table_name = ?1
                 RETURNING phase`,
            )
            .bind(entry.name, this.#now),
        ]);
        const next = phase?.results[0]?.phase ?? "wipe";
        backfill.set(entry.name, { ...state, phase: next });
        if (next === "wipe") return copied;
      }
      const cursor = backfill.get(entry.name)?.cursor ?? 0;
      const page = yield* d1Call("backfill", () =>
        this.#main
          .prepare(
            entry.mainPage ??
              `SELECT rowid AS r, ${d1SplitRowJson(entry)} AS row FROM ${entry.name} WHERE rowid > ?1 ORDER BY rowid LIMIT ?2`,
          )
          .bind(cursor, budget)
          .all<{ r: number; row: string }>(),
      );
      const rows = page.results;
      const done = rows.length < budget;
      const nextCursor = rows.at(-1)?.r ?? cursor;
      const writes = chunkRows(rows.map((row) => row.row)).map((chunk) =>
        this.#split.prepare(d1SplitInsertRows(entry)).bind(chunk),
      );
      writes.push(
        this.#split
          .prepare(
            `UPDATE ${this.#prefix}_d1_backfill
                SET phase = ?2, cursor = ?3, copied = copied + ?4, done_at = ?5, updated_at = ?6
              WHERE table_name = ?1`,
          )
          .bind(entry.name, done ? "done" : "copy", nextCursor, rows.length, done ? this.#now : null, this.#now),
      );
      yield* this.#splitBatch("backfill", writes);
      backfill.set(entry.name, { table_name: entry.name, phase: done ? "done" : "copy", cursor: nextCursor });
      copied += rows.length;
      budget -= rows.length;
      if (budget <= 0) return copied;
    }
    return copied;
  }).bind(this);

  readonly #compareRead = Effect.fn("D1SplitCopy.compareRead")(function* (
    this: D1SplitCopy,
    pending: PendingCompareRow,
  ): Effect.fn.Return<CompareResult | null, D1SplitCopyError> {
    const decoded = decodeCompareParams(pending.params);
    if (Option.isNone(decoded)) return yield* new D1SplitCopyError({ stage: "compare", failure: "schema" });
    const params = decoded.value;
    const [main, waiting] = yield* d1Call("compare", () =>
      this.#main.batch<CompareRow>([
        this.#main.prepare(pending.sql).bind(...params),
        this.#main
          .prepare(
            `SELECT EXISTS(SELECT 1 FROM ${this.#prefix}_d1_changes WHERE table_name IN (SELECT value FROM json_each(?1))) AS waiting`,
          )
          .bind(pending.tables),
      ]),
    );
    const other = yield* d1Call("compare", () =>
      this.#split
        .prepare(pending.sql)
        .bind(...params)
        .all<CompareRow>(),
    );
    const mainRows = main?.results ?? [];
    const splitRows = other.results;
    if (canonicalRows(mainRows) === canonicalRows(splitRows))
      return { outcome: "same", mainRows: mainRows.length, splitRows: splitRows.length };
    if (Number(waiting?.results[0]?.waiting ?? 0) > 0) return null;
    return { outcome: "different", mainRows: mainRows.length, splitRows: splitRows.length };
  }).bind(this);

  readonly #compareOne = Effect.fn("D1SplitCopy.compareOne")(function* (
    this: D1SplitCopy,
    pending: PendingCompareRow,
  ): Effect.fn.Return<CompareResult | null> {
    const result = yield* this.#compareRead(pending).pipe(
      Effect.catch((error) => {
        const retry = error.failure === "network" && pending.attempts === 0 && isReadOnlySql(pending.sql);
        console.warn("D1 comparison failed", this.#prefix, error.failure, retry ? "deferred" : "final");
        return Effect.succeed<CompareResult | null>(retry ? null : { outcome: "failed", mainRows: 0, splitRows: 0 });
      }),
    );
    if (result) return result;
    if (pending.attempts + 1 >= COMPARE_ATTEMPTS) return { outcome: "unsettled", mainRows: 0, splitRows: 0 };
    return null;
  }).bind(this);

  readonly #compareStep = Effect.fn("D1SplitCopy.compareStep")(function* (
    this: D1SplitCopy,
    after: CompareCursor | null,
  ) {
    const pending = yield* d1Call("compare", () =>
      this.#split
        .prepare(
          `SELECT rowid AS queue_id, created_at, query_key, sql, params, tables, attempts
             FROM ${this.#prefix}_d1_compare_pending
            WHERE (created_at, rowid) > (?1, ?2)
            ORDER BY created_at, rowid LIMIT ?3`,
        )
        .bind(after?.created_at ?? -1, after?.queue_id ?? 0, COMPARE_BATCH)
        .all<PendingCompareRow>(),
    );
    const day = utcDay(this.#now);
    const writes: D1PreparedStatement[] = [];
    const next = pending.results.length === COMPARE_BATCH ? (pending.results.at(-1) ?? null) : null;
    let compared = 0;
    for (const row of pending.results) {
      const result = yield* this.#compareOne(row);
      if (!result) {
        writes.push(
          this.#split
            .prepare(`UPDATE ${this.#prefix}_d1_compare_pending SET attempts = attempts + 1 WHERE query_key = ?1`)
            .bind(row.query_key),
        );
        continue;
      }
      compared += 1;
      const tables = Option.getOrElse(decodeCompareTables(row.tables), () => ["invalid"]);
      for (const table of tables) {
        writes.push(
          this.#split
            .prepare(
              `INSERT INTO ${this.#prefix}_d1_compare_counts (day, table_name, ${result.outcome}) VALUES (?1, ?2, 1)
               ON CONFLICT (day, table_name) DO UPDATE SET ${result.outcome} = ${result.outcome} + 1`,
            )
            .bind(day, table),
        );
      }
      if (result.outcome === "different") {
        writes.push(
          this.#split
            .prepare(
              `INSERT INTO ${this.#prefix}_d1_compare_differences (day, table_name, sql, params, main_rows, ${this.#prefix}_rows, created_at)
               VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`,
            )
            .bind(day, tables.join(","), row.sql, row.params, result.mainRows, result.splitRows, this.#now),
        );
      }
      writes.push(
        this.#split.prepare(`DELETE FROM ${this.#prefix}_d1_compare_pending WHERE query_key = ?1`).bind(row.query_key),
      );
    }
    if (writes.length === 0) return { next, compared };
    writes.push(
      this.#split
        .prepare(
          `DELETE FROM ${this.#prefix}_d1_compare_differences
            WHERE difference_id <= (SELECT max(difference_id) FROM ${this.#prefix}_d1_compare_differences) - ?1`,
        )
        .bind(KEPT_DIFFERENCES),
    );
    yield* d1Call("compare", () => this.#split.batch(writes));
    return { next, compared };
  }).bind(this);

  readonly #copy = Effect.fn("D1SplitCopy.copy")(function* (
    this: D1SplitCopy,
    mode: D1SplitMode,
    epoch: number,
    leaseEpoch: number,
  ) {
    if (leaseEpoch !== epoch) yield* this.#reset(epoch);
    const backfill = yield* this.#readBackfill();
    let drained = yield* this.#drain(backfill);
    const backfilled = yield* this.#backfillStep(backfill);
    drained += yield* this.#drain(backfill);
    const backfillDone =
      backfill.size === this.#spec.tables.length && [...backfill.values()].every((row) => row.phase === "done");
    let compared = 0;
    if (mode !== "shadow" && mode !== "write" && backfillDone) {
      let after: CompareCursor | null = null;
      for (let round = 0; round < COMPARE_ROUNDS; round += 1) {
        if (round > 0) drained += yield* this.#drain(backfill);
        const step: { next: CompareCursor | null; compared: number } = yield* this.#compareStep(after);
        compared += step.compared;
        if (!step.next) break;
        after = step.next;
      }
    } else if (!backfillDone || mode === "write") {
      yield* d1Call("compare", () => this.#split.prepare(`DELETE FROM ${this.#prefix}_d1_compare_pending`).run());
    }
    if (backfillDone && this.#caughtUp) {
      yield* d1Call("drain", () =>
        this.#split.prepare(`UPDATE ${this.#prefix}_d1_state SET synced_at = ?1 WHERE id = 1`).bind(this.#now).run(),
      );
    }
    return { counts: { drained, backfilled, compared, reversed: 0 }, backfill, backfillDone };
  }).bind(this);

  readonly #verify = Effect.fn("D1SplitCopy.verify")(function* (this: D1SplitCopy, step: string) {
    const read = (database: D1Database) =>
      d1Call("verify", async () => {
        const results = await database.batch<D1SplitAggregate>(
          d1SplitAggregateStatements(this.#spec).map((sql) => database.prepare(sql)),
        );
        return results.flatMap((result) => result.results);
      });
    const main = yield* read(this.#main);
    const other = yield* read(this.#split);
    const differences = d1SplitAggregateDifferences(this.#spec, main, other);
    if (differences.length === 0) return;
    return yield* new D1SplitCopyError({
      stage: "verify",
      failure: `${step}:${differences.map((difference) => difference.table).join(",")}`,
    });
  }).bind(this);

  readonly #outboxSize = Effect.fn("D1SplitCopy.outboxSize")(function* (
    this: D1SplitCopy,
    stage: D1SplitStage,
    database: D1Database,
    table: string,
  ) {
    const row = yield* d1Call(stage, () =>
      database.prepare(`SELECT count(*) AS size FROM ${table}`).first<{ size: number }>(),
    );
    return Number(row?.size ?? 0);
  }).bind(this);

  readonly #settleForward = Effect.fn("D1SplitCopy.settleForward")(function* (
    this: D1SplitCopy,
    backfill: ReadonlyMap<string, BackfillRow>,
  ) {
    let drained = 0;
    for (let round = 0; round < SETTLE_ROUNDS; round += 1) {
      drained += yield* this.#drain(backfill);
      if (this.#caughtUp) break;
    }
    const left = yield* this.#outboxSize("cutover", this.#main, `${this.#prefix}_d1_changes`);
    if (left > 0) return yield* new D1SplitCopyError({ stage: "cutover", failure: "unsettled" });
    return drained;
  }).bind(this);

  readonly #settleCutover = Effect.fn("D1SplitCopy.settleCutover")(function* (
    this: D1SplitCopy,
    backfill: ReadonlyMap<string, BackfillRow>,
  ) {
    const settled = yield* this.#settleForward(backfill);
    yield* d1Call("cutover", () => this.#split.prepare(`DELETE FROM ${this.#prefix}_d1_compare_pending`).run());
    yield* this.#verify("cutover");
    return settled;
  }).bind(this);

  readonly #cutover = Effect.fn("D1SplitCopy.cutover")(function* (
    this: D1SplitCopy,
    backfill: ReadonlyMap<string, BackfillRow>,
  ) {
    yield* this.#setMainClosed("cutover", 1);
    const drained = yield* this.#settleCutover(backfill).pipe(
      Effect.onError(() => Effect.ignore(this.#setMainClosed("cutover", 0))),
      Effect.tapError((error) => Effect.ignore(this.#holdSwitch("cutover", error))),
    );
    yield* d1Call("cutover", () =>
      this.#split.batch([
        this.#split.prepare(`DELETE FROM ${this.#prefix}_d1_reverse_changes`),
        this.#split
          .prepare(
            `UPDATE ${this.#prefix}_d1_state SET truth = '${this.#prefix}', closed = 1, reverse = 1, synced_at = ?1, updated_at = ?1
              WHERE id = 1`,
          )
          .bind(this.#now),
      ]),
    );
    forgetD1SplitTruth(this.#split);
    yield* Effect.sleep(D1_SPLIT_TRUTH_SETTLE_MS);
    yield* this.#setSplitClosed("cutover", 0);
    yield* disableCapture(this.#spec, this.#main, this.#now, null);
    return drained;
  }).bind(this);

  readonly #reverseDrain = Effect.fn("D1SplitCopy.reverseDrain")(function* (
    this: D1SplitCopy,
    rounds: number,
    until: number,
  ) {
    let reversed = 0;
    let caughtUp = false;
    for (let round = 0; round < rounds && (round === 0 || Date.now() < until); round += 1) {
      const changes = yield* d1Call("reverse", () =>
        this.#split
          .prepare(
            `SELECT change_id, table_name, row_key FROM ${this.#prefix}_d1_reverse_changes ORDER BY change_id LIMIT ?1`,
          )
          .bind(REVERSE_BATCH)
          .all<ChangeRow>(),
      );
      const rows = changes.results;
      const last = rows.at(-1);
      if (!last) {
        caughtUp = true;
        break;
      }
      const keys = new Map<D1SplitTable, Set<string>>();
      for (const change of rows) {
        const entry = d1SplitTableNamed(this.#spec, change.table_name);
        if (!entry) continue;
        const tableKeys = keys.get(entry) ?? new Set<string>();
        tableKeys.add(change.row_key);
        keys.set(entry, tableKeys);
      }
      const tables = d1SplitMovedTables(this.#spec).flatMap((entry) => {
        const tableKeys = keys.get(entry);
        return tableKeys ? [{ entry, keys: [...tableKeys] }] : [];
      });
      if (tables.length > 0) {
        const current = yield* d1Call("reverse", () =>
          this.#split.batch<{ row_key: string; row: string }>(
            tables.map(({ entry, keys: tableKeys }) =>
              this.#split
                .prepare(
                  `SELECT ${d1SplitRowKey(entry)} AS row_key, ${d1SplitRowJson(entry)} AS row FROM ${entry.name} WHERE ${entry.keyMatch}`,
                )
                .bind(jsonArray(tableKeys)),
            ),
          ),
        );
        const copies = tables.map(({ entry, keys: tableKeys }, index) => {
          const present = current[index]?.results ?? [];
          const presentKeys = new Set(present.map((row) => row.row_key));
          const removed = entry.primaryKey ? tableKeys.filter((key) => !presentKeys.has(key)) : tableKeys;
          return { entry, removed, rows: present.map((row) => row.row) };
        });
        const deletes = copies
          .filter((copy) => copy.removed.length > 0)
          .reverse()
          .map((copy) =>
            this.#main
              .prepare(`DELETE FROM ${copy.entry.name} WHERE ${copy.entry.keyMatch}`)
              .bind(jsonArray(copy.removed)),
          );
        const writes = copies.flatMap((copy) =>
          chunkRows(copy.rows).map((chunk) =>
            this.#main
              .prepare(copy.entry.primaryKey ? d1SplitUpsertRows(copy.entry) : d1SplitInsertRows(copy.entry))
              .bind(chunk),
          ),
        );
        yield* this.#mainBatch("reverse", [...deletes, ...writes]);
      }
      yield* d1Call("reverse", () =>
        this.#split
          .prepare(`DELETE FROM ${this.#prefix}_d1_reverse_changes WHERE change_id <= ?1`)
          .bind(last.change_id)
          .run(),
      );
      reversed += rows.length;
      if (rows.length < REVERSE_BATCH) {
        caughtUp = true;
        break;
      }
    }
    return { reversed, caughtUp };
  }).bind(this);

  readonly #hold = Effect.fn("D1SplitCopy.hold")(function* (this: D1SplitCopy, gate: GateRow, lease: LeaseRow) {
    if (gate.closed !== 1) yield* this.#setMainClosed("gate", 1);
    if (gate.enabled === 1) yield* disableCapture(this.#spec, this.#main, this.#now, null);
    yield* d1Call("gate", () =>
      this.#split
        .prepare(
          `UPDATE ${this.#prefix}_d1_state SET closed = 0, reverse = 1, synced_at = ?1,
                  updated_at = CASE WHEN closed = 0 AND reverse = 1 THEN updated_at ELSE ?1 END
            WHERE id = 1`,
        )
        .bind(this.#now)
        .run(),
    );
    if (lease.closed === 1) forgetD1SplitTruth(this.#split);
    if (d1SplitKeptNames(this.#spec).length === 0) return 0;
    return yield* this.#drain(yield* this.#readBackfill());
  }).bind(this);

  readonly #rollback = Effect.fn("D1SplitCopy.rollback")(function* (this: D1SplitCopy, gate: GateRow, lease: LeaseRow) {
    if (gate.closed !== 1) yield* this.#setMainClosed("rollback", 1);
    if (gate.enabled === 1) yield* disableCapture(this.#spec, this.#main, this.#now, null);
    let reversed = 0;
    if (lease.closed !== 1) {
      forgetD1SplitTruth(this.#split);
      const open = yield* this.#reverseDrain(Number.POSITIVE_INFINITY, Date.now() + REVERSE_BUDGET_MS);
      reversed += open.reversed;
      if (!open.caughtUp || lease.hold !== null) return { reversed, done: false };
      yield* this.#awaitSettledTruthExpiry();
      const late = yield* this.#reverseDrain(Number.POSITIVE_INFINITY, Date.now() + REVERSE_BUDGET_MS);
      reversed += late.reversed;
      if (!late.caughtUp) return { reversed, done: false };
      yield* this.#setSplitClosed("rollback", 1);
      forgetD1SplitTruth(this.#split);
    }
    reversed += yield* this.#settleRollback().pipe(
      Effect.onError(() => Effect.ignore(this.#setSplitClosed("rollback", 0))),
      Effect.tapError((error) => Effect.ignore(this.#holdSwitch("rollback", error))),
    );
    yield* d1Call("rollback", () =>
      this.#split.batch([
        this.#split.prepare(`DELETE FROM ${this.#prefix}_d1_reverse_changes`),
        this.#split
          .prepare(
            `UPDATE ${this.#prefix}_d1_state SET truth = 'main', reverse = 0, synced_at = ?1, updated_at = ?1
              WHERE id = 1`,
          )
          .bind(this.#now),
      ]),
    );
    forgetD1SplitTruth(this.#split);
    yield* Effect.sleep(D1_SPLIT_TRUTH_SETTLE_MS);
    yield* this.#setMainClosed("rollback", 0);
    return { reversed, done: true };
  }).bind(this);

  readonly #awaitSettledTruthExpiry = Effect.fn("D1SplitCopy.awaitSettledTruthExpiry")(function* (this: D1SplitCopy) {
    const left = this.#leasedAt + D1_SPLIT_SETTLED_TRUTH_SETTLE_MS - Date.now();
    if (left > 0) yield* Effect.sleep(left);
  }).bind(this);

  readonly #settleRollback = Effect.fn("D1SplitCopy.settleRollback")(function* (this: D1SplitCopy) {
    let settled = 0;
    for (let round = 0; round < SETTLE_ROUNDS; round += 1) {
      const step = yield* this.#reverseDrain(REVERSE_ROUNDS, Number.POSITIVE_INFINITY);
      settled += step.reversed;
      if (step.caughtUp) break;
    }
    const left = yield* this.#outboxSize("rollback", this.#split, `${this.#prefix}_d1_reverse_changes`);
    if (left > 0) return yield* new D1SplitCopyError({ stage: "rollback", failure: "unsettled" });
    yield* this.#verify("rollback");
    yield* d1Call("rollback", () =>
      this.#main.batch([
        this.#main
          .prepare(`UPDATE ${this.#prefix}_d1_capture SET enabled = 1, updated_at = ?1 WHERE id = 1`)
          .bind(this.#now),
        clearChanges(this.#spec, this.#main),
      ]),
    );
    return settled;
  }).bind(this);

  readonly #mainTruth = Effect.fn("D1SplitCopy.mainTruth")(function* (
    this: D1SplitCopy,
    mode: D1SplitMode,
    gate: GateRow,
    lease: LeaseRow,
  ): Effect.fn.Return<{ step: D1SplitStep; truth: D1SplitTruth; counts: CopyCounts }, D1SplitCopyError> {
    if (gate.closed === 1 && mode !== "write") yield* this.#setMainClosed("gate", 0);
    if (mode === "off") {
      if (gate.enabled === 1) yield* disableCapture(this.#spec, this.#main, this.#now, null);
      return { step: "copy", truth: "main", counts: NO_COUNTS };
    }
    if (gate.closed !== 1 && (gate.span ?? 0) > MAX_CHANGE_SPAN) {
      yield* disableCapture(this.#spec, this.#main, this.#now, "overflow");
      return { step: "overflow", truth: "main", counts: NO_COUNTS };
    }
    const epoch = gate.enabled === 1 ? gate.epoch : ((yield* this.#enable()) ?? gate.epoch + 1);
    const copied = yield* this.#copy(mode, epoch, lease.epoch);
    const ready =
      mode === "write" && gate.enabled === 1 && copied.backfillDone && this.#caughtUp && lease.hold === null;
    if (!ready) {
      if (gate.closed === 1) yield* this.#setMainClosed("gate", 0);
      return { step: "copy", truth: "main", counts: copied.counts };
    }
    const settled = yield* this.#cutover(copied.backfill);
    return {
      step: "cutover",
      truth: "split",
      counts: { ...copied.counts, drained: copied.counts.drained + settled },
    };
  }).bind(this);

  readonly #underLease = Effect.fn("D1SplitCopy.underLease")(function* (
    this: D1SplitCopy,
    mode: D1SplitMode,
    lease: LeaseRow,
  ): Effect.fn.Return<{ step: D1SplitStep; truth: D1SplitTruth; counts: CopyCounts }, D1SplitCopyError> {
    const gate = yield* this.#gate();
    if (lease.truth !== this.#prefix) return yield* this.#mainTruth(mode, gate, lease);
    if (mode === "write") {
      const drained = yield* this.#hold(gate, lease);
      return { step: "hold", truth: "split", counts: { ...NO_COUNTS, drained } };
    }
    const rollback = yield* this.#rollback(gate, lease);
    return {
      step: "rollback",
      truth: rollback.done ? "main" : "split",
      counts: { ...NO_COUNTS, reversed: rollback.reversed },
    };
  }).bind(this);

  readonly run = Effect.fn("D1SplitCopy.run")(function* (this: D1SplitCopy, mode: D1SplitMode) {
    const lease = yield* this.#acquireLease();
    this.#leasedAt = Date.now();
    if (!lease) {
      const result: D1SplitCopyResult = { mode, step: "busy", truth: "main", ...NO_COUNTS, busy: true };
      return result;
    }
    const outcome = yield* this.#underLease(mode, lease).pipe(Effect.ensuring(Effect.ignore(this.#releaseLease())));
    const result: D1SplitCopyResult = {
      mode,
      step: outcome.step,
      truth: outcome.truth,
      ...(lease.truth === "main" && lease.closed === 1 && outcome.truth === "main" ? { afterRollback: true } : {}),
      ...outcome.counts,
      busy: false,
    };
    return result;
  }).bind(this);
}

export interface D1SplitCopyTarget {
  readonly main: D1Database;
  readonly split: D1Database | undefined;
  readonly mode: D1SplitMode;
  readonly backfillRows: number;
}

export const tickD1Split = Effect.fn("D1Split.tick")(function* (spec: D1Split, target: D1SplitCopyTarget, now: number) {
  const main = primaryD1(target.main);
  const gate = yield* d1Call("gate", () => main.prepare(gateSql(spec.prefix)).first<GateRow>());
  if (!gate) return null;
  if (!target.split) {
    if (gate.enabled === 1) yield* disableCapture(spec, main, now, null);
    return null;
  }
  if (target.mode === "off" && gate.closed !== 1) {
    if (gate.enabled === 1) yield* disableCapture(spec, main, now, null);
    return null;
  }
  const copy = new D1SplitCopy(spec, main, target.split, now, target.backfillRows);
  return yield* copy.run(target.mode).pipe(Effect.tapError((error) => Effect.ignore(copy.recordFailure(error))));
});

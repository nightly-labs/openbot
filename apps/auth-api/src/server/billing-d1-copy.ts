import { Effect, Option, Schema } from "effect";
import { type BillingD1Mode, billingD1Mode, positiveSetting } from "./billing-d1";
import { BILLING_D1_TRUTH_SETTLE_MS, forgetBillingD1Truth } from "./billing-d1-route";
import {
  BILLING_D1_TABLES,
  type BillingD1Table,
  billingD1InsertRows,
  billingD1RowJson,
  billingD1RowKey,
  billingD1Table,
  billingD1UpsertRows,
} from "./billing-d1-tables";
import {
  BILLING_D1_AGGREGATE_STATEMENTS,
  type BillingD1Aggregate,
  billingD1AggregateDifferences,
} from "./billing-d1-verify";
import { d1FailureClass, primaryD1 } from "./observed-d1";
import type { WorkerBindings } from "./types";

export const BILLING_D1_COPY_CRONS: ReadonlySet<string> = new Set(["*/1 * * * *", "* * * * *"]);

type BillingD1Stage =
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

export class BillingD1CopyError extends Schema.TaggedError<BillingD1CopyError>()("BillingD1CopyError", {
  stage: Schema.String,
  failure: Schema.String,
}) {}

export type BillingD1CopyBindings = Pick<WorkerBindings, "DB"> &
  Partial<Pick<WorkerBindings, "BILLING_DB" | "BILLING_D1_MODE" | "BILLING_D1_BACKFILL_ROWS">>;

type BillingD1Step = "copy" | "cutover" | "hold" | "rollback" | "overflow" | "busy";

interface BillingD1CopyResult {
  readonly mode: BillingD1Mode;
  readonly step: BillingD1Step;
  readonly truth: "main" | "billing";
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

interface PendingCompareRow {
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
  readonly billingRows: number;
}

const DEFAULT_BACKFILL_ROWS = 400;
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

const GATE_SQL = `SELECT enabled, epoch, closed, (SELECT max(change_id) - min(change_id) FROM billing_d1_changes) AS span
  FROM billing_d1_capture WHERE id = 1`;

const NO_COUNTS: CopyCounts = { drained: 0, backfilled: 0, compared: 0, reversed: 0 };

type D1Value = null | number | string | ArrayBuffer;

type CompareRow = Readonly<Record<string, D1Value>>;

const decodeCompareParams = Schema.decodeUnknownOption(
  Schema.fromJsonString(Schema.Array(Schema.Union([Schema.Null, Schema.String, Schema.Number]))),
);

const decodeCompareTables = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Array(Schema.String)));

function d1Call<A>(stage: BillingD1Stage, operation: () => Promise<A>): Effect.Effect<A, BillingD1CopyError> {
  return Effect.tryPromise({
    try: operation,
    catch: (error) => new BillingD1CopyError({ stage, failure: d1FailureClass(error) }),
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

function disableCapture(main: D1Database, now: number, failure: string | null) {
  return d1Call("gate", () =>
    main.batch([
      main
        .prepare(
          `UPDATE billing_d1_capture
              SET enabled = 0,
                  copy_failures = copy_failures + CASE WHEN ?2 IS NULL THEN 0 ELSE 1 END,
                  last_failure_at = CASE WHEN ?2 IS NULL THEN last_failure_at ELSE ?1 END,
                  last_failure = COALESCE(?2, last_failure),
                  updated_at = ?1
            WHERE id = 1`,
        )
        .bind(now, failure),
      main.prepare("DELETE FROM billing_d1_changes"),
    ]),
  );
}

class BillingD1Copy {
  readonly #main: D1Database;
  readonly #billing: D1Database;
  readonly #now: number;
  readonly #backfillRows: number;
  readonly #owner = crypto.randomUUID();
  #caughtUp = false;

  constructor(main: D1Database, billing: D1Database, now: number, backfillRows: number) {
    this.#main = main;
    this.#billing = billing;
    this.#now = now;
    this.#backfillRows = backfillRows;
  }

  #billingBatch<T>(stage: BillingD1Stage, statements: D1PreparedStatement[]) {
    return d1Call(stage, async () => {
      const results = await this.#billing.batch<T>([
        this.#billing.prepare("UPDATE billing_d1_state SET bypass = 1 WHERE id = 1"),
        ...statements,
        this.#billing.prepare("UPDATE billing_d1_state SET bypass = 0 WHERE id = 1"),
      ]);
      return results.slice(1, -1);
    });
  }

  #mainBatch(stage: BillingD1Stage, statements: D1PreparedStatement[]) {
    return d1Call(stage, () =>
      this.#main.batch([
        this.#main.prepare("UPDATE billing_d1_capture SET bypass = 1 WHERE id = 1"),
        ...statements,
        this.#main.prepare("UPDATE billing_d1_capture SET bypass = 0 WHERE id = 1"),
      ]),
    );
  }

  #setMainClosed(stage: BillingD1Stage, closed: 0 | 1) {
    return d1Call(stage, () =>
      this.#main
        .prepare("UPDATE billing_d1_capture SET closed = ?1, updated_at = ?2 WHERE id = 1")
        .bind(closed, this.#now)
        .run(),
    );
  }

  #setBillingClosed(stage: BillingD1Stage, closed: 0 | 1) {
    return d1Call(stage, () =>
      this.#billing
        .prepare("UPDATE billing_d1_state SET closed = ?1, updated_at = ?2 WHERE id = 1")
        .bind(closed, this.#now)
        .run(),
    );
  }

  #holdSwitch(stage: BillingD1Stage, error: BillingD1CopyError) {
    return d1Call(stage, () =>
      this.#billing
        .prepare("UPDATE billing_d1_state SET hold = ?1, updated_at = ?2 WHERE id = 1")
        .bind(`${error.stage}:${error.failure}`, this.#now)
        .run(),
    );
  }

  readonly #gate = Effect.fn("BillingD1Copy.gate")(function* (this: BillingD1Copy) {
    const gate = yield* d1Call("gate", () => this.#main.prepare(GATE_SQL).first<GateRow>());
    if (!gate) return yield* new BillingD1CopyError({ stage: "gate", failure: "missing" });
    return gate;
  }).bind(this);

  readonly recordFailure = Effect.fn("BillingD1Copy.recordFailure")(function* (
    this: BillingD1Copy,
    error: BillingD1CopyError,
  ) {
    yield* d1Call("gate", () =>
      this.#main
        .prepare(
          `UPDATE billing_d1_capture
              SET copy_failures = copy_failures + 1, last_failure_at = ?1, last_failure = ?2, updated_at = ?1
            WHERE id = 1`,
        )
        .bind(this.#now, `${error.stage}:${error.failure}`)
        .run(),
    );
  }).bind(this);

  readonly #enable = Effect.fn("BillingD1Copy.enable")(function* (this: BillingD1Copy) {
    const row = yield* d1Call("gate", () =>
      this.#main
        .prepare(
          `UPDATE billing_d1_capture SET enabled = 1, epoch = epoch + 1, updated_at = ?1
            WHERE id = 1 AND enabled = 0
           RETURNING epoch`,
        )
        .bind(this.#now)
        .first<{ epoch: number }>(),
    );
    return row?.epoch ?? null;
  }).bind(this);

  readonly #acquireLease = Effect.fn("BillingD1Copy.acquireLease")(function* (this: BillingD1Copy) {
    return yield* d1Call("lease", () =>
      this.#billing
        .prepare(
          `UPDATE billing_d1_state SET lease_owner = ?1, lease_until = ?2, updated_at = ?3
            WHERE id = 1 AND lease_until <= ?3
           RETURNING epoch, truth, closed, reverse, hold`,
        )
        .bind(this.#owner, this.#now + LEASE_MS, this.#now)
        .first<LeaseRow>(),
    );
  }).bind(this);

  readonly #releaseLease = Effect.fn("BillingD1Copy.releaseLease")(function* (this: BillingD1Copy) {
    yield* d1Call("release", () =>
      this.#billing
        .prepare("UPDATE billing_d1_state SET lease_owner = NULL, lease_until = 0 WHERE id = 1 AND lease_owner = ?1")
        .bind(this.#owner)
        .run(),
    );
  }).bind(this);

  readonly #reset = Effect.fn("BillingD1Copy.reset")(function* (this: BillingD1Copy, epoch: number) {
    const statements = [
      this.#billing.prepare("DELETE FROM billing_d1_backfill"),
      ...BILLING_D1_TABLES.map((entry) =>
        this.#billing
          .prepare(
            `INSERT INTO billing_d1_backfill (table_name, epoch, phase, cursor, copied, updated_at)
             VALUES (?1, ?2, 'wipe', 0, 0, ?3)`,
          )
          .bind(entry.name, epoch, this.#now),
      ),
      this.#billing.prepare("DELETE FROM billing_d1_compare_pending"),
      this.#billing
        .prepare("UPDATE billing_d1_state SET epoch = ?1, updated_at = ?2 WHERE id = 1")
        .bind(epoch, this.#now),
    ];
    yield* d1Call("reset", () => this.#billing.batch(statements));
  }).bind(this);

  readonly #readBackfill = Effect.fn("BillingD1Copy.readBackfill")(function* (this: BillingD1Copy) {
    const result = yield* d1Call("backfill", () =>
      this.#billing.prepare("SELECT table_name, phase, cursor FROM billing_d1_backfill").all<BackfillRow>(),
    );
    return new Map(result.results.map((row) => [row.table_name, row]));
  }).bind(this);

  readonly #drain = Effect.fn("BillingD1Copy.drain")(function* (
    this: BillingD1Copy,
    backfill: ReadonlyMap<string, BackfillRow>,
  ) {
    let drained = 0;
    this.#caughtUp = false;
    for (let round = 0; round < DRAIN_ROUNDS; round += 1) {
      const changes = yield* d1Call("drain", () =>
        this.#main
          .prepare("SELECT change_id, table_name, row_key FROM billing_d1_changes ORDER BY change_id LIMIT ?1")
          .bind(DRAIN_BATCH)
          .all<ChangeRow>(),
      );
      const rows = changes.results;
      const last = rows.at(-1);
      if (!last) {
        this.#caughtUp = true;
        break;
      }
      const keys = new Map<BillingD1Table, Set<string>>();
      for (const change of rows) {
        const entry = billingD1Table(change.table_name);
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
                .prepare(`SELECT ${billingD1RowJson(entry)} AS row FROM ${entry.name} WHERE ${entry.keyMatch}`)
                .bind(tableKeys),
            ),
          ),
        );
        const writes = tables.flatMap(({ entry, keys: tableKeys }, index) => [
          this.#billing.prepare(`DELETE FROM ${entry.name} WHERE ${entry.keyMatch}`).bind(tableKeys),
          ...chunkRows((current[index]?.results ?? []).map((result) => result.row)).map((chunk) =>
            this.#billing.prepare(billingD1InsertRows(entry)).bind(chunk),
          ),
        ]);
        writes.push(
          this.#billing
            .prepare(
              "UPDATE billing_d1_state SET drained_changes = drained_changes + ?1, last_drain_at = ?2 WHERE id = 1",
            )
            .bind(rows.length, this.#now),
        );
        yield* this.#billingBatch("drain", writes);
      }
      yield* d1Call("drain", () =>
        this.#main.prepare("DELETE FROM billing_d1_changes WHERE change_id <= ?1").bind(last.change_id).run(),
      );
      drained += rows.length;
      if (rows.length < DRAIN_BATCH) {
        this.#caughtUp = true;
        break;
      }
    }
    return drained;
  }).bind(this);

  readonly #backfillStep = Effect.fn("BillingD1Copy.backfillStep")(function* (
    this: BillingD1Copy,
    backfill: Map<string, BackfillRow>,
  ) {
    let budget = this.#backfillRows;
    let copied = 0;
    for (const entry of BILLING_D1_TABLES) {
      const state = backfill.get(entry.name);
      if (!state || state.phase === "done") continue;
      if (state.phase === "wipe") {
        const [, phase] = yield* this.#billingBatch<{ phase: Phase }>("backfill", [
          this.#billing
            .prepare(`DELETE FROM ${entry.name} WHERE rowid IN (SELECT rowid FROM ${entry.name} LIMIT ?1)`)
            .bind(WIPE_BATCH),
          this.#billing
            .prepare(
              `UPDATE billing_d1_backfill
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
            `SELECT rowid AS r, ${billingD1RowJson(entry)} AS row FROM ${entry.name} WHERE rowid > ?1 ORDER BY rowid LIMIT ?2`,
          )
          .bind(cursor, budget)
          .all<{ r: number; row: string }>(),
      );
      const rows = page.results;
      const done = rows.length < budget;
      const nextCursor = rows.at(-1)?.r ?? cursor;
      const writes = chunkRows(rows.map((row) => row.row)).map((chunk) =>
        this.#billing.prepare(billingD1InsertRows(entry)).bind(chunk),
      );
      writes.push(
        this.#billing
          .prepare(
            `UPDATE billing_d1_backfill
                SET phase = ?2, cursor = ?3, copied = copied + ?4, done_at = ?5, updated_at = ?6
              WHERE table_name = ?1`,
          )
          .bind(entry.name, done ? "done" : "copy", nextCursor, rows.length, done ? this.#now : null, this.#now),
      );
      yield* this.#billingBatch("backfill", writes);
      backfill.set(entry.name, { table_name: entry.name, phase: done ? "done" : "copy", cursor: nextCursor });
      copied += rows.length;
      budget -= rows.length;
      if (budget <= 0) return copied;
    }
    return copied;
  }).bind(this);

  readonly #compareRead = Effect.fn("BillingD1Copy.compareRead")(function* (
    this: BillingD1Copy,
    pending: PendingCompareRow,
  ): Effect.fn.Return<CompareResult | null, BillingD1CopyError> {
    const decoded = decodeCompareParams(pending.params);
    if (Option.isNone(decoded)) return yield* new BillingD1CopyError({ stage: "compare", failure: "schema" });
    const params = decoded.value;
    const [main, waiting] = yield* d1Call("compare", () =>
      this.#main.batch<CompareRow>([
        this.#main.prepare(pending.sql).bind(...params),
        this.#main
          .prepare(
            "SELECT count(*) AS waiting FROM billing_d1_changes WHERE table_name IN (SELECT value FROM json_each(?1))",
          )
          .bind(pending.tables),
      ]),
    );
    const billing = yield* d1Call("compare", () =>
      this.#billing
        .prepare(pending.sql)
        .bind(...params)
        .all<CompareRow>(),
    );
    const mainRows = main?.results ?? [];
    const billingRows = billing.results;
    if (canonicalRows(mainRows) === canonicalRows(billingRows))
      return { outcome: "same", mainRows: mainRows.length, billingRows: billingRows.length };
    if (Number(waiting?.results[0]?.waiting ?? 0) > 0) return null;
    return { outcome: "different", mainRows: mainRows.length, billingRows: billingRows.length };
  }).bind(this);

  readonly #compareOne = Effect.fn("BillingD1Copy.compareOne")(function* (
    this: BillingD1Copy,
    pending: PendingCompareRow,
  ): Effect.fn.Return<CompareResult | null> {
    const result = yield* this.#compareRead(pending).pipe(
      Effect.catch(() => Effect.succeed<CompareResult>({ outcome: "failed", mainRows: 0, billingRows: 0 })),
    );
    if (result) return result;
    if (pending.attempts + 1 >= COMPARE_ATTEMPTS) return { outcome: "unsettled", mainRows: 0, billingRows: 0 };
    return null;
  }).bind(this);

  readonly #compareStep = Effect.fn("BillingD1Copy.compareStep")(function* (this: BillingD1Copy) {
    const pending = yield* d1Call("compare", () =>
      this.#billing
        .prepare(
          "SELECT query_key, sql, params, tables, attempts FROM billing_d1_compare_pending ORDER BY created_at LIMIT ?1",
        )
        .bind(COMPARE_BATCH)
        .all<PendingCompareRow>(),
    );
    const day = utcDay(this.#now);
    const writes: D1PreparedStatement[] = [];
    const read = pending.results.length;
    let compared = 0;
    for (const row of pending.results) {
      const result = yield* this.#compareOne(row);
      if (!result) {
        writes.push(
          this.#billing
            .prepare("UPDATE billing_d1_compare_pending SET attempts = attempts + 1 WHERE query_key = ?1")
            .bind(row.query_key),
        );
        continue;
      }
      compared += 1;
      const tables = Option.getOrElse(decodeCompareTables(row.tables), () => ["invalid"]);
      for (const table of tables) {
        writes.push(
          this.#billing
            .prepare(
              `INSERT INTO billing_d1_compare_counts (day, table_name, ${result.outcome}) VALUES (?1, ?2, 1)
               ON CONFLICT (day, table_name) DO UPDATE SET ${result.outcome} = ${result.outcome} + 1`,
            )
            .bind(day, table),
        );
      }
      if (result.outcome === "different") {
        writes.push(
          this.#billing
            .prepare(
              `INSERT INTO billing_d1_compare_differences (day, table_name, sql, params, main_rows, billing_rows, created_at)
               VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`,
            )
            .bind(day, tables.join(","), row.sql, row.params, result.mainRows, result.billingRows, this.#now),
        );
      }
      writes.push(
        this.#billing.prepare("DELETE FROM billing_d1_compare_pending WHERE query_key = ?1").bind(row.query_key),
      );
    }
    if (writes.length === 0) return { read, compared };
    writes.push(
      this.#billing
        .prepare(
          `DELETE FROM billing_d1_compare_differences
            WHERE difference_id <= (SELECT max(difference_id) FROM billing_d1_compare_differences) - ?1`,
        )
        .bind(KEPT_DIFFERENCES),
    );
    yield* d1Call("compare", () => this.#billing.batch(writes));
    return { read, compared };
  }).bind(this);

  readonly #copy = Effect.fn("BillingD1Copy.copy")(function* (
    this: BillingD1Copy,
    mode: BillingD1Mode,
    epoch: number,
    leaseEpoch: number,
  ) {
    if (leaseEpoch !== epoch) yield* this.#reset(epoch);
    const backfill = yield* this.#readBackfill();
    let drained = yield* this.#drain(backfill);
    const backfilled = yield* this.#backfillStep(backfill);
    drained += yield* this.#drain(backfill);
    const backfillDone =
      backfill.size === BILLING_D1_TABLES.length && [...backfill.values()].every((row) => row.phase === "done");
    let compared = 0;
    if (mode !== "shadow" && mode !== "write" && backfillDone) {
      for (let round = 0; round < COMPARE_ROUNDS; round += 1) {
        if (round > 0) drained += yield* this.#drain(backfill);
        const step = yield* this.#compareStep();
        compared += step.compared;
        if (step.read < COMPARE_BATCH) break;
      }
    } else if (!backfillDone || mode === "write") {
      yield* d1Call("compare", () => this.#billing.prepare("DELETE FROM billing_d1_compare_pending").run());
    }
    if (backfillDone && this.#caughtUp) {
      yield* d1Call("drain", () =>
        this.#billing.prepare("UPDATE billing_d1_state SET synced_at = ?1 WHERE id = 1").bind(this.#now).run(),
      );
    }
    return { counts: { drained, backfilled, compared, reversed: 0 }, backfill, backfillDone };
  }).bind(this);

  readonly #verify = Effect.fn("BillingD1Copy.verify")(function* (this: BillingD1Copy, step: string) {
    const read = (database: D1Database) =>
      d1Call("verify", async () => {
        const results = await database.batch<BillingD1Aggregate>(
          BILLING_D1_AGGREGATE_STATEMENTS.map((sql) => database.prepare(sql)),
        );
        return results.flatMap((result) => result.results);
      });
    const main = yield* read(this.#main);
    const billing = yield* read(this.#billing);
    const differences = billingD1AggregateDifferences(main, billing);
    if (differences.length === 0) return;
    return yield* new BillingD1CopyError({
      stage: "verify",
      failure: `${step}:${differences.map((difference) => difference.table).join(",")}`,
    });
  }).bind(this);

  readonly #outboxSize = Effect.fn("BillingD1Copy.outboxSize")(function* (
    this: BillingD1Copy,
    stage: BillingD1Stage,
    database: D1Database,
    table: string,
  ) {
    const row = yield* d1Call(stage, () =>
      database.prepare(`SELECT count(*) AS size FROM ${table}`).first<{ size: number }>(),
    );
    return Number(row?.size ?? 0);
  }).bind(this);

  readonly #settleForward = Effect.fn("BillingD1Copy.settleForward")(function* (
    this: BillingD1Copy,
    backfill: ReadonlyMap<string, BackfillRow>,
  ) {
    let drained = 0;
    for (let round = 0; round < SETTLE_ROUNDS; round += 1) {
      drained += yield* this.#drain(backfill);
      if (this.#caughtUp) break;
    }
    const left = yield* this.#outboxSize("cutover", this.#main, "billing_d1_changes");
    if (left > 0) return yield* new BillingD1CopyError({ stage: "cutover", failure: "unsettled" });
    return drained;
  }).bind(this);

  readonly #settleCutover = Effect.fn("BillingD1Copy.settleCutover")(function* (
    this: BillingD1Copy,
    backfill: ReadonlyMap<string, BackfillRow>,
  ) {
    const settled = yield* this.#settleForward(backfill);
    yield* d1Call("cutover", () => this.#billing.prepare("DELETE FROM billing_d1_compare_pending").run());
    yield* this.#verify("cutover");
    return settled;
  }).bind(this);

  readonly #cutover = Effect.fn("BillingD1Copy.cutover")(function* (
    this: BillingD1Copy,
    backfill: ReadonlyMap<string, BackfillRow>,
  ) {
    yield* this.#setMainClosed("cutover", 1);
    const drained = yield* this.#settleCutover(backfill).pipe(
      Effect.onError(() => Effect.ignore(this.#setMainClosed("cutover", 0))),
      Effect.tapError((error) => Effect.ignore(this.#holdSwitch("cutover", error))),
    );
    yield* d1Call("cutover", () =>
      this.#billing.batch([
        this.#billing.prepare("DELETE FROM billing_d1_reverse_changes"),
        this.#billing
          .prepare(
            `UPDATE billing_d1_state SET truth = 'billing', closed = 1, reverse = 1, synced_at = ?1, updated_at = ?1
              WHERE id = 1`,
          )
          .bind(this.#now),
      ]),
    );
    forgetBillingD1Truth(this.#billing);
    yield* Effect.sleep(BILLING_D1_TRUTH_SETTLE_MS);
    yield* this.#setBillingClosed("cutover", 0);
    yield* disableCapture(this.#main, this.#now, null);
    return drained;
  }).bind(this);

  readonly #reverseDrain = Effect.fn("BillingD1Copy.reverseDrain")(function* (
    this: BillingD1Copy,
    rounds: number,
    until: number,
  ) {
    let reversed = 0;
    let caughtUp = false;
    for (let round = 0; round < rounds && (round === 0 || Date.now() < until); round += 1) {
      const changes = yield* d1Call("reverse", () =>
        this.#billing
          .prepare("SELECT change_id, table_name, row_key FROM billing_d1_reverse_changes ORDER BY change_id LIMIT ?1")
          .bind(REVERSE_BATCH)
          .all<ChangeRow>(),
      );
      const rows = changes.results;
      const last = rows.at(-1);
      if (!last) {
        caughtUp = true;
        break;
      }
      const keys = new Map<BillingD1Table, Set<string>>();
      for (const change of rows) {
        const entry = billingD1Table(change.table_name);
        if (!entry) continue;
        const tableKeys = keys.get(entry) ?? new Set<string>();
        tableKeys.add(change.row_key);
        keys.set(entry, tableKeys);
      }
      const tables = BILLING_D1_TABLES.flatMap((entry) => {
        const tableKeys = keys.get(entry);
        return tableKeys ? [{ entry, keys: [...tableKeys] }] : [];
      });
      if (tables.length > 0) {
        const current = yield* d1Call("reverse", () =>
          this.#billing.batch<{ row_key: string; row: string }>(
            tables.map(({ entry, keys: tableKeys }) =>
              this.#billing
                .prepare(
                  `SELECT ${billingD1RowKey(entry)} AS row_key, ${billingD1RowJson(entry)} AS row FROM ${entry.name} WHERE ${entry.keyMatch}`,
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
              .prepare(copy.entry.primaryKey ? billingD1UpsertRows(copy.entry) : billingD1InsertRows(copy.entry))
              .bind(chunk),
          ),
        );
        yield* this.#mainBatch("reverse", [...deletes, ...writes]);
      }
      yield* d1Call("reverse", () =>
        this.#billing
          .prepare("DELETE FROM billing_d1_reverse_changes WHERE change_id <= ?1")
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

  readonly #hold = Effect.fn("BillingD1Copy.hold")(function* (this: BillingD1Copy, gate: GateRow, lease: LeaseRow) {
    if (gate.closed !== 1) yield* this.#setMainClosed("gate", 1);
    if (gate.enabled === 1) yield* disableCapture(this.#main, this.#now, null);
    yield* d1Call("gate", () =>
      this.#billing
        .prepare(
          `UPDATE billing_d1_state SET closed = 0, reverse = 1, synced_at = ?1,
                  updated_at = CASE WHEN closed = 0 AND reverse = 1 THEN updated_at ELSE ?1 END
            WHERE id = 1`,
        )
        .bind(this.#now)
        .run(),
    );
    if (lease.closed === 1) forgetBillingD1Truth(this.#billing);
  }).bind(this);

  readonly #rollback = Effect.fn("BillingD1Copy.rollback")(function* (
    this: BillingD1Copy,
    gate: GateRow,
    lease: LeaseRow,
  ) {
    if (gate.closed !== 1) yield* this.#setMainClosed("rollback", 1);
    if (gate.enabled === 1) yield* disableCapture(this.#main, this.#now, null);
    let reversed = 0;
    if (lease.closed !== 1) {
      const open = yield* this.#reverseDrain(Number.POSITIVE_INFINITY, Date.now() + REVERSE_BUDGET_MS);
      reversed += open.reversed;
      if (!open.caughtUp || lease.hold !== null) return { reversed, done: false };
      yield* this.#setBillingClosed("rollback", 1);
    }
    reversed += yield* this.#settleRollback().pipe(
      Effect.onError(() => Effect.ignore(this.#setBillingClosed("rollback", 0))),
      Effect.tapError((error) => Effect.ignore(this.#holdSwitch("rollback", error))),
    );
    yield* d1Call("rollback", () =>
      this.#billing.batch([
        this.#billing.prepare("DELETE FROM billing_d1_reverse_changes"),
        this.#billing
          .prepare(
            `UPDATE billing_d1_state SET truth = 'main', reverse = 0, synced_at = ?1, updated_at = ?1
              WHERE id = 1`,
          )
          .bind(this.#now),
      ]),
    );
    forgetBillingD1Truth(this.#billing);
    yield* Effect.sleep(BILLING_D1_TRUTH_SETTLE_MS);
    yield* this.#setMainClosed("rollback", 0);
    return { reversed, done: true };
  }).bind(this);

  readonly #settleRollback = Effect.fn("BillingD1Copy.settleRollback")(function* (this: BillingD1Copy) {
    let settled = 0;
    for (let round = 0; round < SETTLE_ROUNDS; round += 1) {
      const step = yield* this.#reverseDrain(REVERSE_ROUNDS, Number.POSITIVE_INFINITY);
      settled += step.reversed;
      if (step.caughtUp) break;
    }
    const left = yield* this.#outboxSize("rollback", this.#billing, "billing_d1_reverse_changes");
    if (left > 0) return yield* new BillingD1CopyError({ stage: "rollback", failure: "unsettled" });
    yield* this.#verify("rollback");
    yield* d1Call("rollback", () =>
      this.#main.batch([
        this.#main.prepare("UPDATE billing_d1_capture SET enabled = 1, updated_at = ?1 WHERE id = 1").bind(this.#now),
        this.#main.prepare("DELETE FROM billing_d1_changes"),
      ]),
    );
    return settled;
  }).bind(this);

  readonly #mainTruth = Effect.fn("BillingD1Copy.mainTruth")(function* (
    this: BillingD1Copy,
    mode: BillingD1Mode,
    gate: GateRow,
    lease: LeaseRow,
  ): Effect.fn.Return<{ step: BillingD1Step; truth: "main" | "billing"; counts: CopyCounts }, BillingD1CopyError> {
    if (gate.closed === 1 && mode !== "write") yield* this.#setMainClosed("gate", 0);
    if (mode === "off") {
      if (gate.enabled === 1) yield* disableCapture(this.#main, this.#now, null);
      return { step: "copy", truth: "main", counts: NO_COUNTS };
    }
    if (gate.closed !== 1 && (gate.span ?? 0) > MAX_CHANGE_SPAN) {
      yield* disableCapture(this.#main, this.#now, "overflow");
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
      truth: "billing",
      counts: { ...copied.counts, drained: copied.counts.drained + settled },
    };
  }).bind(this);

  readonly #underLease = Effect.fn("BillingD1Copy.underLease")(function* (
    this: BillingD1Copy,
    mode: BillingD1Mode,
    lease: LeaseRow,
  ): Effect.fn.Return<{ step: BillingD1Step; truth: "main" | "billing"; counts: CopyCounts }, BillingD1CopyError> {
    const gate = yield* this.#gate();
    if (lease.truth !== "billing") return yield* this.#mainTruth(mode, gate, lease);
    if (mode === "write") {
      yield* this.#hold(gate, lease);
      return { step: "hold", truth: "billing", counts: NO_COUNTS };
    }
    const rollback = yield* this.#rollback(gate, lease);
    return {
      step: "rollback",
      truth: rollback.done ? "main" : "billing",
      counts: { ...NO_COUNTS, reversed: rollback.reversed },
    };
  }).bind(this);

  readonly run = Effect.fn("BillingD1Copy.run")(function* (this: BillingD1Copy, mode: BillingD1Mode) {
    const lease = yield* this.#acquireLease();
    if (!lease) {
      const result: BillingD1CopyResult = { mode, step: "busy", truth: "main", ...NO_COUNTS, busy: true };
      return result;
    }
    const outcome = yield* this.#underLease(mode, lease).pipe(Effect.ensuring(Effect.ignore(this.#releaseLease())));
    const result: BillingD1CopyResult = {
      mode,
      step: outcome.step,
      truth: outcome.truth,
      ...outcome.counts,
      busy: false,
    };
    return result;
  }).bind(this);
}

export const tickBillingD1 = Effect.fn("BillingD1.tick")(function* (bindings: BillingD1CopyBindings, now: number) {
  const mode = billingD1Mode(bindings);
  const main = primaryD1(bindings.DB);
  const gate = yield* d1Call("gate", () => main.prepare(GATE_SQL).first<GateRow>());
  if (!gate) return null;
  if (!bindings.BILLING_DB) {
    if (gate.enabled === 1) yield* disableCapture(main, now, null);
    return null;
  }
  if (mode === "off" && gate.closed !== 1) {
    if (gate.enabled === 1) yield* disableCapture(main, now, null);
    return null;
  }
  const copy = new BillingD1Copy(
    main,
    bindings.BILLING_DB,
    now,
    positiveSetting(bindings.BILLING_D1_BACKFILL_ROWS, DEFAULT_BACKFILL_ROWS),
  );
  return yield* copy.run(mode).pipe(Effect.tapError((error) => Effect.ignore(copy.recordFailure(error))));
});

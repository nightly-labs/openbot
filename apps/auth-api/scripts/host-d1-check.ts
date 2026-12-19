import { Schema } from "effect";
import { HOST_D1 } from "../src/server/host-d1-tables";
import { type D1SplitCheckTarget, execute, runD1SplitCheck } from "./d1-split-check";

const NAME = "host-d1-check";
const COMPLETE_DAYS = 7;
const DAY_MS = 86_400_000;
const KEPT_DIFFERENCES = 20;
const SYNC_WINDOW_MS = 5 * 60_000;

const MAIN_STATE_SQL = `SELECT enabled, epoch, closed, bypass, copy_failures, last_failure, last_failure_at,
       (SELECT max(change_id) - min(change_id) + 1 FROM host_d1_changes) AS change_span
  FROM host_d1_capture WHERE id = 1`;

function splitReportSql(since: string, through: string): string {
  return `SELECT epoch, truth, closed, bypass, reverse, hold, drained_changes, last_drain_at, synced_at,
       lease_until, (SELECT count(*) FROM host_d1_compare_pending) AS compare_pending,
       EXISTS(SELECT 1 FROM host_d1_compare_pending WHERE attempts > 0) AS compare_deferred,
       (SELECT json_group_array(json_object(
          'table_name', table_name, 'epoch', epoch, 'phase', phase, 'done_at', done_at
        )) FROM (SELECT table_name, epoch, phase, done_at FROM host_d1_backfill ORDER BY table_name)) AS backfill_rows,
       (SELECT json_group_array(json_object(
          'day', day, 'table_name', table_name, 'same', same, 'different', different,
          'unsettled', unsettled, 'failed', failed
        )) FROM (SELECT day, table_name, same, different, unsettled, failed
                   FROM host_d1_compare_counts WHERE day BETWEEN '${since}' AND '${through}'
                  ORDER BY day, table_name)) AS count_rows,
       (SELECT json_group_array(json_object(
          'day', day, 'table_name', table_name, 'sql', sql, 'main_rows', main_rows,
          'host_rows', host_rows, 'created_at', created_at
        )) FROM (SELECT day, table_name, sql, main_rows, host_rows, created_at
                   FROM host_d1_compare_differences ORDER BY difference_id DESC LIMIT ${KEPT_DIFFERENCES})) AS difference_rows
  FROM host_d1_state WHERE id = 1`;
}

const MainStateSchema = Schema.Struct({
  enabled: Schema.Number,
  epoch: Schema.Number,
  closed: Schema.Number,
  bypass: Schema.Number,
  last_failure_at: Schema.NullOr(Schema.Number),
  change_span: Schema.NullOr(Schema.Number),
});

const SplitStateSchema = Schema.Struct({
  epoch: Schema.Number,
  truth: Schema.String,
  closed: Schema.Number,
  bypass: Schema.Number,
  reverse: Schema.Number,
  compare_deferred: Schema.Number,
  hold: Schema.NullOr(Schema.String),
  synced_at: Schema.NullOr(Schema.Number),
});

const BackfillSchema = Schema.Array(
  Schema.Struct({
    table_name: Schema.String,
    epoch: Schema.Number,
    phase: Schema.String,
    done_at: Schema.NullOr(Schema.Number),
  }),
);

const CompareCountsSchema = Schema.Array(
  Schema.Struct({
    day: Schema.String,
    table_name: Schema.String,
    same: Schema.Number,
    different: Schema.Number,
    unsettled: Schema.Number,
    failed: Schema.Number,
  }),
);

const decodeMainState = Schema.decodeUnknownSync(MainStateSchema);
const decodeSplitState = Schema.decodeUnknownSync(SplitStateSchema);
const decodeBackfill = Schema.decodeUnknownSync(Schema.fromJsonString(BackfillSchema));
const decodeCompareCounts = Schema.decodeUnknownSync(Schema.fromJsonString(CompareCountsSchema));
const decodeDifferences = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Array(Schema.Record(Schema.String, Schema.Json))),
);

function utcDay(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

function comparisonTotals(rows: ReturnType<typeof decodeCompareCounts>) {
  return rows.reduce(
    (sum, row) => ({
      same: sum.same + row.same,
      different: sum.different + row.different,
      unsettled: sum.unsettled + row.unsettled,
      failed: sum.failed + row.failed,
    }),
    { same: 0, different: 0, unsettled: 0, failed: 0 },
  );
}

export async function checkHostD1(target: D1SplitCheckTarget, now = Date.now()) {
  const start = now - COMPLETE_DAYS * DAY_MS;
  const since = utcDay(start);
  const [beforeRow = {}] = await execute(NAME, target, "DB", [MAIN_STATE_SQL]);
  const [{ backfill_rows, count_rows, difference_rows, ...splitRow } = {}] = await execute(NAME, target, "HOST_DB", [
    splitReportSql(since, utcDay(now)),
  ]);
  const [mainRow = {}] = await execute(NAME, target, "DB", [MAIN_STATE_SQL]);
  const before = decodeMainState(beforeRow);
  const mainState = decodeMainState(mainRow);
  const splitState = decodeSplitState(splitRow);
  const backfill = decodeBackfill(backfill_rows);
  const counts = decodeCompareCounts(count_rows);
  const differences = decodeDifferences(difference_rows);
  const completed = backfill.filter((row) => row.phase === "done" && row.epoch === splitState.epoch);
  const tables = [...new Set(counts.map((row) => row.table_name))].sort().map((table_name) => ({
    table_name,
    ...comparisonTotals(counts.filter((row) => row.table_name === table_name)),
  }));
  const daily = Array.from({ length: COMPLETE_DAYS + 1 }, (_, index) => {
    const day = utcDay(start + index * DAY_MS);
    return { day, ...comparisonTotals(counts.filter((row) => row.day === day)) };
  });
  const totals = comparisonTotals(counts);
  const same = totals.different > 0 || totals.failed > 0 ? false : totals.same > 0 ? true : null;
  const synced =
    splitState.synced_at !== null && splitState.synced_at <= now && now - splitState.synced_at < SYNC_WINDOW_MS;
  const settled = synced && HOST_D1.tables.every((table) => completed.some((row) => row.table_name === table.name));
  const captureStable =
    before.epoch === mainState.epoch &&
    before.enabled === mainState.enabled &&
    before.closed === mainState.closed &&
    before.bypass === mainState.bypass &&
    before.last_failure_at === mainState.last_failure_at;
  const comparisonReady =
    settled &&
    captureStable &&
    same === true &&
    totals.unsettled === 0 &&
    daily.every((day) => day.same > 0) &&
    completed.every((row) => row.done_at !== null && row.done_at <= Date.parse(since)) &&
    mainState.epoch === splitState.epoch &&
    mainState.enabled === 1 &&
    mainState.closed === 0 &&
    mainState.bypass === 0 &&
    (mainState.last_failure_at === null || mainState.last_failure_at < splitState.synced_at) &&
    splitState.truth === "main" &&
    splitState.hold === null &&
    splitState.bypass === 0 &&
    splitState.reverse === 0 &&
    splitState.compare_deferred === 0;
  return {
    checkedAt: new Date(now).toISOString(),
    target: { env: target.env, local: target.local },
    truth: splitState.truth === HOST_D1.prefix ? HOST_D1.prefix : "main",
    capture: mainState.enabled === 1,
    captureStable,
    settled,
    same,
    comparisonReady,
    backfill: { done: completed.length, tables: HOST_D1.tables.length, rows: backfill },
    compare: { days: daily.length, totals, tables, daily },
    differences,
    mainState: mainRow,
    splitState: splitRow,
  };
}

if (import.meta.main) await runD1SplitCheck(NAME, checkHostD1);

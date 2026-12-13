import { Schema } from "effect";
import { HOST_D1 } from "../src/server/host-d1-tables";
import { type D1SplitCheckTarget, execute, runD1SplitCheck } from "./d1-split-check";

const NAME = "host-d1-check";
const COMPARE_DAYS = 7;
const KEPT_DIFFERENCES = 20;
const SYNC_WINDOW_MS = 5 * 60_000;

const MAIN_STATE_SQL = `SELECT enabled, epoch, closed, bypass, copy_failures, last_failure, last_failure_at,
       (SELECT max(change_id) - min(change_id) + 1 FROM host_d1_changes) AS change_span
  FROM host_d1_capture WHERE id = 1`;

const SPLIT_STATE_SQL = `SELECT epoch, truth, closed, bypass, reverse, hold, drained_changes, last_drain_at, synced_at,
       lease_until, (SELECT count(*) FROM host_d1_compare_pending) AS compare_pending
  FROM host_d1_state WHERE id = 1`;

const BACKFILL_SQL = "SELECT table_name, epoch, phase, copied, done_at FROM host_d1_backfill ORDER BY table_name";

const DIFFERENCES_SQL = `SELECT day, table_name, sql, main_rows, host_rows, created_at
  FROM host_d1_compare_differences ORDER BY difference_id DESC LIMIT ${KEPT_DIFFERENCES}`;

function compareCountsSql(since: string): string {
  return `SELECT table_name, sum(same) AS same, sum(different) AS different, sum(unsettled) AS unsettled,
       sum(failed) AS failed
  FROM host_d1_compare_counts WHERE day >= '${since}' GROUP BY table_name ORDER BY table_name`;
}

const MainStateSchema = Schema.Struct({
  enabled: Schema.Number,
  epoch: Schema.Number,
  change_span: Schema.NullOr(Schema.Number),
});

const SplitStateSchema = Schema.Struct({
  epoch: Schema.Number,
  truth: Schema.String,
  synced_at: Schema.NullOr(Schema.Number),
});

const BackfillSchema = Schema.Array(
  Schema.Struct({ table_name: Schema.String, epoch: Schema.Number, phase: Schema.String }),
);

const CompareCountsSchema = Schema.Array(
  Schema.Struct({
    table_name: Schema.String,
    same: Schema.Number,
    different: Schema.Number,
    unsettled: Schema.Number,
    failed: Schema.Number,
  }),
);

const decodeMainState = Schema.decodeUnknownSync(MainStateSchema);
const decodeSplitState = Schema.decodeUnknownSync(SplitStateSchema);
const decodeBackfill = Schema.decodeUnknownSync(BackfillSchema);
const decodeCompareCounts = Schema.decodeUnknownSync(CompareCountsSchema);

function utcDay(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

export async function checkHostD1(target: D1SplitCheckTarget, now = Date.now()) {
  const since = utcDay(now - (COMPARE_DAYS - 1) * 86_400_000);
  const [mainRow = {}] = await execute(NAME, target, "DB", [MAIN_STATE_SQL]);
  const [splitRow = {}] = await execute(NAME, target, "HOST_DB", [SPLIT_STATE_SQL]);
  const mainState = decodeMainState(mainRow);
  const splitState = decodeSplitState(splitRow);
  const backfill = decodeBackfill(await execute(NAME, target, "HOST_DB", [BACKFILL_SQL]));
  const counts = decodeCompareCounts(await execute(NAME, target, "HOST_DB", [compareCountsSql(since)]));
  const differences = await execute(NAME, target, "HOST_DB", [DIFFERENCES_SQL]);
  const backfillDone = backfill.filter((row) => row.phase === "done" && row.epoch === splitState.epoch).length;
  const totals = counts.reduce(
    (sum, row) => ({
      same: sum.same + row.same,
      different: sum.different + row.different,
      unsettled: sum.unsettled + row.unsettled,
      failed: sum.failed + row.failed,
    }),
    { same: 0, different: 0, unsettled: 0, failed: 0 },
  );
  const compared = totals.same + totals.different + totals.unsettled + totals.failed;
  const synced = splitState.synced_at !== null && now - splitState.synced_at < SYNC_WINDOW_MS;
  return {
    checkedAt: new Date(now).toISOString(),
    target: { env: target.env, local: target.local },
    truth: splitState.truth === HOST_D1.prefix ? HOST_D1.prefix : "main",
    capture: mainState.enabled === 1,
    settled: backfillDone === HOST_D1.tables.length && synced,
    same: compared === 0 ? null : totals.different === 0 && totals.failed === 0,
    backfill: { done: backfillDone, tables: HOST_D1.tables.length, rows: backfill },
    compare: { days: COMPARE_DAYS, totals, tables: counts },
    differences,
    mainState: mainRow,
    splitState: splitRow,
  };
}

if (import.meta.main) await runD1SplitCheck(NAME, checkHostD1);

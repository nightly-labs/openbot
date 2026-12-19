import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { Schema } from "effect";
import type { D1Split } from "../src/server/d1-split-tables";
import {
  type D1SplitAggregate,
  type D1SplitAggregateDifference,
  d1SplitAggregateDifferences,
  d1SplitAggregateStatements,
} from "../src/server/d1-split-verify";
import { isReadOnlySql } from "../src/server/observed-d1";

const APP = resolve(import.meta.dirname, "..");
const ROOT = resolve(APP, "../..");

function mainStateSql(prefix: string): string {
  return `SELECT enabled, epoch, closed, bypass, copy_failures, last_failure, last_failure_at,
       (SELECT count(*) FROM ${prefix}_d1_changes) AS changes
  FROM ${prefix}_d1_capture WHERE id = 1`;
}

function splitStateSql(prefix: string): string {
  return `SELECT epoch, truth, closed, bypass, reverse, hold, drained_changes, last_drain_at, synced_at, lease_until,
       (SELECT count(*) FROM ${prefix}_d1_reverse_changes) AS reverse_changes,
       (SELECT count(*) FROM ${prefix}_d1_backfill WHERE phase = 'done' AND epoch = s.epoch) AS backfill_done,
       (SELECT count(*) FROM ${prefix}_d1_compare_pending) AS compare_pending
  FROM ${prefix}_d1_state s WHERE id = 1`;
}

const AggregateSchema = Schema.Struct({
  table_name: Schema.String,
  row_count: Schema.Number,
  content_length: Schema.Number,
  sums: Schema.String,
});

const ExecuteSchema = Schema.Array(
  Schema.Struct({
    results: Schema.Array(Schema.Record(Schema.String, Schema.Json)),
    success: Schema.Boolean,
  }),
);

const decodeExecute = Schema.decodeUnknownSync(Schema.fromJsonString(ExecuteSchema));
const decodeAggregates = Schema.decodeUnknownSync(Schema.Array(AggregateSchema));

export interface D1SplitCheckTarget {
  readonly config: string;
  readonly env: string | null;
  readonly local: boolean;
  readonly persistTo: string | null;
}

function wranglerArgs(target: D1SplitCheckTarget, binding: string, sql: string): string[] {
  return [
    "wrangler",
    "d1",
    "execute",
    binding,
    "--config",
    target.config,
    ...(target.env ? ["--env", target.env] : []),
    ...(target.local ? ["--local"] : ["--remote"]),
    ...(target.persistTo ? ["--persist-to", target.persistTo] : []),
    "--json",
    "--command",
    sql,
  ];
}

export async function execute(
  name: string,
  target: D1SplitCheckTarget,
  binding: string,
  statements: readonly string[],
): Promise<readonly Schema.JsonObject[]> {
  if (!statements.every(isReadOnlySql)) throw new Error(`${name} runs only read-only SQL.`);
  const child = spawn("bunx", wranglerArgs(target, binding, statements.join(";\n")), {
    cwd: APP,
    env: { ...process.env, WRANGLER_SEND_METRICS: "false" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  let errors = "";
  child.stdout.on("data", (chunk) => {
    output += chunk;
  });
  child.stderr.on("data", (chunk) => {
    errors += chunk;
  });
  const code = await new Promise<number | null>((done) => child.once("exit", done));
  if (code !== 0) throw new Error(`wrangler d1 execute ${binding} failed:\n${`${output}${errors}`.slice(-2_000)}`);
  const result = decodeExecute(output.slice(output.indexOf("[")));
  if (result.length !== statements.length || !result.every((entry) => entry.success)) {
    throw new Error(`wrangler d1 execute ${binding} returned ${result.length} of ${statements.length} results.`);
  }
  return result.flatMap((entry) => entry.results);
}

function stateRow(rows: readonly Schema.JsonObject[]): Schema.JsonObject {
  return rows[0] ?? {};
}

function splitTruthSettled(mainState: Schema.JsonObject, splitState: Schema.JsonObject): boolean {
  return (
    splitState.closed === 0 &&
    splitState.reverse === 1 &&
    mainState.closed === 1 &&
    mainState.enabled === 0 &&
    mainState.changes === 0
  );
}

export interface D1SplitCheckSpec {
  readonly name: string;
  readonly split: D1Split;
  readonly binding: string;
}

export async function checkD1Split(spec: D1SplitCheckSpec, target: D1SplitCheckTarget) {
  const prefix = spec.split.prefix;
  const statements = d1SplitAggregateStatements(spec.split);
  const mainState = stateRow(await execute(spec.name, target, "DB", [mainStateSql(prefix)]));
  const splitState = stateRow(await execute(spec.name, target, spec.binding, [splitStateSql(prefix)]));
  const truth = splitState.truth === prefix ? prefix : "main";
  const split = decodeAggregates(await execute(spec.name, target, spec.binding, statements));
  const main = truth === "main" ? decodeAggregates(await execute(spec.name, target, "DB", statements)) : null;
  const differences: D1SplitAggregateDifference[] = main ? d1SplitAggregateDifferences(spec.split, main, split) : [];
  const settled = truth === prefix ? splitTruthSettled(mainState, splitState) : mainState.changes === 0;
  return {
    checkedAt: new Date().toISOString(),
    target: { env: target.env, local: target.local },
    truth,
    settled,
    same: main ? differences.length === 0 : null,
    differences,
    mainState,
    splitState,
    tables: split.map((row: D1SplitAggregate) => ({ table: row.table_name, rows: row.row_count })),
  };
}

export async function runD1SplitCheck<
  Report extends {
    truth: string;
    same: boolean | null;
    settled: boolean;
    differences: readonly unknown[];
    comparisonReady?: boolean;
  },
>(name: string, check: (target: D1SplitCheckTarget) => Promise<Report>) {
  const { values } = parseArgs({
    options: {
      env: { type: "string" },
      config: { type: "string" },
      local: { type: "boolean", default: false },
      "persist-to": { type: "string" },
      out: { type: "string" },
    },
  });
  const target: D1SplitCheckTarget = {
    config: values.config ? resolve(values.config) : join(APP, "wrangler.jsonc"),
    env: values.env ?? null,
    local: values.local ?? false,
    persistTo: values["persist-to"] ? resolve(values["persist-to"]) : null,
  };
  const report = await check(target);
  const out = values.out ? resolve(values.out) : join(ROOT, ".openbot-build", name, "report.json");
  await mkdir(resolve(out, ".."), { recursive: true });
  await writeFile(out, `${JSON.stringify(report, null, 2)}\n`);
  console.log(
    JSON.stringify(
      {
        truth: report.truth,
        same: report.same,
        settled: report.settled,
        comparisonReady: report.comparisonReady,
        differences: report.differences.length,
      },
      null,
      2,
    ),
  );
  console.log(`Report: ${out}`);
  if (report.same === false || (report.truth === "main" && report.comparisonReady === false)) process.exitCode = 1;
}

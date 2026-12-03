import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { Schema } from "effect";
import {
  BILLING_D1_AGGREGATE_STATEMENTS,
  type BillingD1Aggregate,
  billingD1AggregateDifferences,
} from "../src/server/billing-d1-verify";
import { isReadOnlySql } from "../src/server/observed-d1";

const APP = resolve(import.meta.dirname, "..");
const ROOT = resolve(APP, "../..");
const OUT = join(ROOT, ".openbot-build", "billing-d1-check");

const MAIN_STATE_SQL = `SELECT enabled, epoch, closed, bypass, copy_failures, last_failure, last_failure_at,
       (SELECT count(*) FROM billing_d1_changes) AS changes
  FROM billing_d1_capture WHERE id = 1`;

const BILLING_STATE_SQL = `SELECT epoch, truth, closed, bypass, reverse, hold, drained_changes, last_drain_at, synced_at, lease_until,
       (SELECT count(*) FROM billing_d1_reverse_changes) AS reverse_changes,
       (SELECT count(*) FROM billing_d1_backfill WHERE phase = 'done' AND epoch = s.epoch) AS backfill_done,
       (SELECT count(*) FROM billing_d1_compare_pending) AS compare_pending
  FROM billing_d1_state s WHERE id = 1`;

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

interface Target {
  readonly config: string;
  readonly env: string | null;
  readonly local: boolean;
  readonly persistTo: string | null;
}

function wranglerArgs(target: Target, binding: string, sql: string): string[] {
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

async function execute(
  target: Target,
  binding: string,
  statements: readonly string[],
): Promise<readonly Schema.JsonObject[]> {
  if (!statements.every(isReadOnlySql)) throw new Error("billing-d1-check runs only read-only SQL.");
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

function billingTruthSettled(mainState: Schema.JsonObject, billingState: Schema.JsonObject): boolean {
  return (
    billingState.closed === 0 &&
    billingState.reverse === 1 &&
    mainState.closed === 1 &&
    mainState.enabled === 0 &&
    mainState.changes === 0
  );
}

export async function checkBillingD1(target: Target) {
  const mainState = stateRow(await execute(target, "DB", [MAIN_STATE_SQL]));
  const billingState = stateRow(await execute(target, "BILLING_DB", [BILLING_STATE_SQL]));
  const truth = billingState.truth === "billing" ? "billing" : "main";
  const billing = decodeAggregates(await execute(target, "BILLING_DB", BILLING_D1_AGGREGATE_STATEMENTS));
  const main = truth === "main" ? decodeAggregates(await execute(target, "DB", BILLING_D1_AGGREGATE_STATEMENTS)) : null;
  const differences = main ? billingD1AggregateDifferences(main, billing) : [];
  const settled = truth === "billing" ? billingTruthSettled(mainState, billingState) : mainState.changes === 0;
  return {
    checkedAt: new Date().toISOString(),
    target: { env: target.env, local: target.local },
    truth,
    settled,
    same: main ? differences.length === 0 : null,
    differences,
    mainState,
    billingState,
    tables: billing.map((row: BillingD1Aggregate) => ({ table: row.table_name, rows: row.row_count })),
  };
}

async function main() {
  const { values } = parseArgs({
    options: {
      env: { type: "string" },
      config: { type: "string" },
      local: { type: "boolean", default: false },
      "persist-to": { type: "string" },
      out: { type: "string" },
    },
  });
  const target: Target = {
    config: values.config ? resolve(values.config) : join(APP, "wrangler.jsonc"),
    env: values.env ?? null,
    local: values.local ?? false,
    persistTo: values["persist-to"] ? resolve(values["persist-to"]) : null,
  };
  const report = await checkBillingD1(target);
  const out = values.out ? resolve(values.out) : join(OUT, "report.json");
  await mkdir(resolve(out, ".."), { recursive: true });
  await writeFile(out, `${JSON.stringify(report, null, 2)}\n`);
  console.log(
    JSON.stringify(
      { truth: report.truth, same: report.same, settled: report.settled, differences: report.differences.length },
      null,
      2,
    ),
  );
  console.log(`Report: ${out}`);
  if (report.same === false) process.exitCode = 1;
}

if (import.meta.main) await main();

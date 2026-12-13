import { execFile } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { type Unstable_DevWorker, unstable_dev } from "wrangler";
import type { D1SplitMode } from "../src/server/d1-split-mode";
import type { ProbeRequest, StateRead } from "./d1-split-state-cache-worker";

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, "../../..");
const APP = join(ROOT, "apps", "auth-api");
const OUT = join(ROOT, ".openbot-build", "d1-split-state-cache");
const ENTRY = join(APP, "scripts", "d1-split-state-cache-worker.ts");
const WRANGLER = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");
const MEASURE_SECONDS = 120;
const SECOND_MS = 1_000;
const SETTLED_TTL_MS = 60_000;
const SHORT_TTL_MS = 2_000;
const CUTOVER_TICKS = 12;
const SEED_ROWS = 5;

interface StateRow {
  truth: string;
  closed: number;
  reverse: number;
  hold: string | null;
  updated_at: number;
  synced_at: number | null;
}

interface ReadResult {
  row: { rows: number; total: number };
  stateReads: number;
  reads: StateRead[];
  now: number;
}

interface Measurement {
  stateReads: number;
  seconds: number;
  perMinute: number;
  clockMs: number;
  reads: (StateRead & { second: number })[];
  ticks: (TickResult & { second: number })[];
}

interface TickResult {
  ok: boolean;
  result?: { step: string; truth: string; busy: boolean } | null;
  error?: string;
  startedAt: number;
  endedAt: number;
}

const steps: { name: string; passed: boolean; detail?: unknown }[] = [];
const measurements: Record<string, Measurement> = {};

function check(name: string, passed: boolean, detail?: unknown) {
  steps.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

const keyOf = (label: string) => label.padEnd(64, "0").slice(0, 64);

function seedSql(): string {
  return Array.from(
    { length: SEED_ROWS },
    (_, index) =>
      `INSERT INTO credit_code_limits(key_hash, window_start, count) VALUES ('${keyOf(`seed${index}`)}', 1, 1);`,
  ).join("\n");
}

async function startProbe(): Promise<Unstable_DevWorker> {
  const work = join(OUT, "probe");
  await rm(work, { recursive: true, force: true });
  await mkdir(work, { recursive: true });
  const state = join(work, "state");
  const config = join(work, "wrangler.jsonc");
  await writeFile(
    config,
    JSON.stringify({
      name: "d1-split-state-cache",
      main: ENTRY,
      compatibility_date: "2026-08-18",
      compatibility_flags: ["nodejs_compat"],
      define: { "import.meta.env.PROD": "false", "import.meta.env.DEV": "true", "import.meta.env.SSR": "true" },
      d1_databases: [
        {
          binding: "DB",
          database_name: "openbot-auth",
          database_id: "d1-split-state-cache-main",
          migrations_dir: join(APP, "migrations"),
        },
        {
          binding: "BILLING_DB",
          database_name: "openbot-billing",
          database_id: "d1-split-state-cache-billing",
          migrations_dir: join(APP, "migrations-billing"),
        },
      ],
    }),
  );
  const env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
  const wrangler = (args: string[]) => run(WRANGLER, args, { cwd: work, env, maxBuffer: 64 * 1024 * 1024 });
  for (const database of ["openbot-auth", "openbot-billing"])
    await wrangler(["d1", "migrations", "apply", database, "--local", "--persist-to", state, "-c", config]);
  const seed = join(work, "seed.sql");
  await writeFile(seed, seedSql());
  await wrangler(["d1", "execute", "openbot-auth", "--local", "--persist-to", state, "-c", config, "--file", seed]);
  return unstable_dev(ENTRY, {
    config,
    persistTo: state,
    local: true,
    logLevel: "error",
    experimental: { disableExperimentalWarning: true },
  });
}

function caller(worker: Unstable_DevWorker) {
  return async <T>(request: ProbeRequest): Promise<T> => {
    const response = await worker.fetch("http://probe.test/", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
    });
    const text = await response.text();
    if (!response.ok) throw new Error(`Probe ${request.op} failed with ${response.status}: ${text.slice(0, 2_000)}`);
    return JSON.parse(text);
  };
}

const settled = (row: StateRow) =>
  row.truth === "billing" &&
  row.closed === 0 &&
  row.reverse === 1 &&
  row.hold === null &&
  row.synced_at !== null &&
  row.updated_at <= row.synced_at;

async function main() {
  await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  const worker = await startProbe();
  const probe = caller(worker);
  const advance = (milliseconds: number) => probe<{ now: number }>({ op: "advance", milliseconds });
  const read = (isolate: string, mode: D1SplitMode) => probe<ReadResult>({ op: "read", isolate, mode });
  const tick = (isolate: string, mode: D1SplitMode) => probe<TickResult>({ op: "tick", isolate, mode });
  const sql = <T>(database: "main" | "billing", query: string) =>
    probe<{ rows: T[]; now: number }>({ op: "sql", database, sql: query });
  const billingState = async () =>
    (
      await sql<StateRow>(
        "billing",
        "SELECT truth, closed, reverse, hold, updated_at, synced_at FROM billing_d1_state WHERE id = 1",
      )
    ).rows[0];
  const mainClosed = async () =>
    (await sql<{ closed: number }>("main", "SELECT closed FROM billing_d1_capture WHERE id = 1")).rows[0]?.closed;

  const measure = async (label: string, isolate: string, mode: D1SplitMode, tickEveryMinute = false) => {
    const reads: Measurement["reads"] = [];
    const ticks: Measurement["ticks"] = [];
    const startedAt = (await probe<{ now: number }>({ op: "measurementClock", enabled: true })).now;
    let endedAt = startedAt;
    for (let second = 0; second < MEASURE_SECONDS; second += 1) {
      if (tickEveryMinute && second > 0 && second % 60 === 0) ticks.push({ ...(await tick("cron", mode)), second });
      reads.push(...(await read(isolate, mode)).reads.map((entry) => ({ ...entry, second })));
      endedAt = (await advance(SECOND_MS)).now;
    }
    await probe({ op: "measurementClock", enabled: false });
    const stateReads = reads.length;
    const perMinute = (stateReads * 60) / MEASURE_SECONDS;
    measurements[label] = {
      stateReads,
      seconds: MEASURE_SECONDS,
      perMinute,
      clockMs: endedAt - startedAt,
      reads,
      ticks,
    };
    return perMinute;
  };

  try {
    for (const mode of ["shadow", "compare", "read"] as const) {
      await tick("cron", mode);
      const perMinute = await measure(mode, `${mode}-isolate`, mode);
      check(`${mode}: the state is read every 2 s (30 reads per minute)`, perMinute === 30, measurements[mode]);
    }

    const preCutover = await measure("write-before-cutover", "write-before-isolate", "write");
    check("write before cutover: the state is read every 2 s", preCutover === 30, measurements["write-before-cutover"]);

    let state = await billingState();
    for (let attempt = 0; attempt < CUTOVER_TICKS && state && !settled(state); attempt += 1) {
      const result = await tick("cron", "write");
      if (!result.ok) throw new Error(`Write tick failed: ${result.error}`);
      state = await billingState();
    }
    check("write: the cutover completes and the state is settled", state !== undefined && settled(state), state);

    await measure("write-completed", "write-completed-isolate", "write", true);
    const completed = measurements["write-completed"];
    const completedGaps =
      completed?.reads.slice(1).map((entry, index) => entry.at - (completed.reads[index]?.at ?? 0)) ?? [];
    check(
      "write after cutover: the state is read once per 60 s, cron ticks included",
      completed !== undefined &&
        completed.reads[0]?.second === 0 &&
        completed.ticks.length > 0 &&
        completed.ticks.every((entry) => entry.ok && entry.result?.step === "hold") &&
        completedGaps.length > 0 &&
        completedGaps.every((gap) => gap >= SETTLED_TTL_MS && gap <= SETTLED_TTL_MS + SECOND_MS),
      { gaps: completedGaps, measurement: completed },
    );

    const holdAt = (await advance(0)).now;
    await sql("billing", `UPDATE billing_d1_state SET hold = 'e2e:hold', updated_at = ${holdAt} WHERE id = 1`);
    const held = await measure("write-hold", "write-hold-isolate", "write");
    check("write with a hold: the state is read every 2 s", held === 30, measurements["write-hold"]);
    const clearAt = (await advance(0)).now;
    await sql("billing", `UPDATE billing_d1_state SET hold = NULL, updated_at = ${clearAt} WHERE id = 1`);
    const unsettled = await measure("write-unsynced", "write-unsynced-isolate", "write");
    check(
      "write after a hold clears but before the cron syncs: the state is read every 2 s",
      unsettled === 30,
      measurements["write-unsynced"],
    );
    await tick("cron", "write");
    state = await billingState();
    check("write: the next cron tick settles the state again", state !== undefined && settled(state), state);

    await probe({ op: "write", isolate: "old-write", mode: "write", key: keyOf("split"), count: 7 });
    await advance(SETTLED_TTL_MS + SECOND_MS);
    const primed = await read("old-write", "write");
    check(
      "rollback: an old write isolate caches the settled state just before the rollback tick",
      primed.stateReads === 1,
      primed,
    );

    const rollback = tick("cron", "read");
    const tickStartedAt = (await advance(0)).now;
    const oldWriteReads: number[] = [];
    let fenceClosedAt: number | null = null;
    let truthMainAt: number | null = null;
    let finished: TickResult | null = null;
    void rollback.then((result) => {
      finished = result;
    });
    while (finished === null) {
      const sample = await read("old-write", "write");
      if (sample.stateReads > 0) oldWriteReads.push(sample.now);
      const current = await billingState();
      const now = (await advance(0)).now;
      if (fenceClosedAt === null && current?.closed === 1) fenceClosedAt = now;
      if (truthMainAt === null && current?.truth === "main") truthMainAt = now;
      await new Promise((resolve) => setTimeout(resolve, SECOND_MS / 4));
    }
    const done = await rollback;
    const firstRefresh = oldWriteReads[0] ?? null;
    const gaps = oldWriteReads.slice(1).map((at, index) => at - (oldWriteReads[index] ?? at));
    const leasedAt = done.startedAt;
    const rollbackDetail = {
      done,
      tickStartedAt,
      fenceClosedAt,
      truthMainAt,
      primedAt: primed.now,
      oldWriteReads,
      leasedAt,
      fenceWaitMs: fenceClosedAt === null ? null : fenceClosedAt - leasedAt,
    };
    check(
      "rollback: the tick completes and makes main the truth",
      done.ok && done.result?.step === "rollback" && done.result.truth === "main",
      rollbackDetail,
    );
    check(
      "rollback: the split fence closes at least 60 s after the rollback tick starts",
      fenceClosedAt !== null && fenceClosedAt - leasedAt >= SETTLED_TTL_MS,
      rollbackDetail,
    );
    check(
      "rollback: the old write isolate reads the state again before the split fence closes",
      firstRefresh !== null &&
        fenceClosedAt !== null &&
        firstRefresh < fenceClosedAt &&
        firstRefresh - primed.now <= SETTLED_TTL_MS + SECOND_MS,
      rollbackDetail,
    );
    check(
      "rollback: after its refresh the old write isolate reads the state every 2 s until the rollback ends",
      gaps.length > 0 && gaps.every((gap) => gap <= SHORT_TTL_MS + SECOND_MS),
      { gaps },
    );
    state = await billingState();
    check(
      "rollback: the split state is main with no reverse capture and the main fence is open",
      state?.truth === "main" && state.reverse === 0 && (await mainClosed()) === 0,
      { state, mainClosed: await mainClosed() },
    );
    const mainRows = await sql<{ count: number }>(
      "main",
      `SELECT count FROM credit_code_limits WHERE key_hash = '${keyOf("split")}'`,
    );
    check("rollback: the row written to the split is on main", mainRows.rows[0]?.count === 7, mainRows.rows);

    await probe({ op: "write", isolate: "new-read", mode: "read", key: keyOf("main"), count: 11 });
    const afterOld = await read("old-write", "write");
    const afterNew = await read("new-read", "read");
    check(
      "rollback: right after the rollback the old write isolate reads the new main row",
      afterOld.row.total === afterNew.row.total && afterNew.row.total === SEED_ROWS + 7 + 11,
      { afterOld, afterNew },
    );
  } finally {
    await worker.stop();
  }
}

try {
  await main();
} catch (error) {
  check("e2e run", false, error instanceof Error ? error.message : String(error));
}

const report = {
  passed: steps.every((step) => step.passed),
  stateReadsPerMinute: Object.fromEntries(Object.entries(measurements).map(([key, value]) => [key, value.perMinute])),
  measurements,
  steps,
};
await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({ passed: report.passed, stateReadsPerMinute: report.stateReadsPerMinute }, null, 2));
for (const step of steps) if (!step.passed) console.error(`FAIL ${step.name}`);
if (!report.passed) process.exit(1);

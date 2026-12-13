import { Effect, Exit } from "effect";
import { billingD1 } from "../src/server/billing-d1";
import { tickBillingD1 } from "../src/server/billing-d1-copy";
import type { D1SplitMode } from "../src/server/d1-split-mode";

interface ProbeEnv {
  DB: D1Database;
  BILLING_DB: D1Database;
}

export type ProbeRequest =
  | { op: "read"; isolate: string; mode: D1SplitMode }
  | { op: "write"; isolate: string; mode: D1SplitMode; key: string; count: number }
  | { op: "tick"; isolate: string; mode: D1SplitMode }
  | { op: "advance"; milliseconds: number }
  | { op: "measurementClock"; enabled: boolean }
  | { op: "sql"; database: "main" | "billing"; sql: string };

const STATE_READ = /^\s*SELECT truth\b[^;]*\bFROM billing_d1_state\b/iu;
const realNow = Date.now.bind(Date);
let offset = 0;
let measurementTime: number | null = null;
Date.now = () => measurementTime ?? realNow() + offset;

export interface StateRead {
  at: number;
  row: unknown;
}

interface Isolate {
  target: D1Database;
  stateReads: StateRead[];
  readonly database: D1Database;
}

const isolates = new Map<string, Isolate>();

function isolateDatabase(name: string, target: D1Database): Isolate {
  const known = isolates.get(name);
  if (known) {
    known.target = target;
    return known;
  }
  const isolate: Isolate = {
    target,
    stateReads: [],
    database: {
      prepare: (sql) => {
        const statement = isolate.target.prepare(sql);
        if (!STATE_READ.test(sql)) return statement;
        const read: StateRead = { at: Date.now(), row: null };
        isolate.stateReads.push(read);
        const first = statement.first.bind(statement);
        return Object.assign(statement, {
          first: async () => {
            read.row = await first();
            return read.row;
          },
        });
      },
      batch: (statements) => isolate.target.batch(statements),
      exec: (query) => isolate.target.exec(query),
      withSession: (constraint) => isolate.target.withSession(constraint),
      dump: () => isolate.target.dump(),
    },
  };
  isolates.set(name, isolate);
  return isolate;
}

function bindings(env: ProbeEnv, name: string, mode: D1SplitMode) {
  const isolate = isolateDatabase(name, env.BILLING_DB);
  return { isolate, env: { DB: env.DB, BILLING_DB: isolate.database, BILLING_D1_MODE: mode } };
}

async function run(request: ProbeRequest, env: ProbeEnv) {
  switch (request.op) {
    case "read": {
      const { isolate, env: routed } = bindings(env, request.isolate, request.mode);
      const before = isolate.stateReads.length;
      const row = await billingD1(routed)
        .prepare("SELECT count(*) AS rows, coalesce(sum(count), 0) AS total FROM credit_code_limits")
        .first<{ rows: number; total: number }>();
      return {
        row,
        stateReads: isolate.stateReads.length - before,
        reads: isolate.stateReads.slice(before),
        now: Date.now(),
      };
    }
    case "write": {
      const { isolate, env: routed } = bindings(env, request.isolate, request.mode);
      const before = isolate.stateReads.length;
      await billingD1(routed)
        .prepare("INSERT INTO credit_code_limits(key_hash, window_start, count) VALUES (?1, ?2, ?3)")
        .bind(request.key, 1, request.count)
        .run();
      return { stateReads: isolate.stateReads.length - before, now: Date.now() };
    }
    case "tick": {
      const { env: routed } = bindings(env, request.isolate, request.mode);
      const startedAt = Date.now();
      const exit = await Effect.runPromiseExit(
        tickBillingD1({ ...routed, BILLING_D1_BACKFILL_ROWS: "400" }, Date.now()),
      );
      return Exit.isSuccess(exit)
        ? { ok: true, result: exit.value, startedAt, endedAt: Date.now() }
        : { ok: false, error: String(exit.cause), startedAt, endedAt: Date.now() };
    }
    case "advance":
      if (measurementTime === null) offset += request.milliseconds;
      else measurementTime += request.milliseconds;
      return { now: Date.now() };
    case "measurementClock": {
      const now = Date.now();
      measurementTime = request.enabled ? now : null;
      offset = now - realNow();
      return { now };
    }
    case "sql": {
      const database = request.database === "main" ? env.DB : env.BILLING_DB;
      const result = await database.prepare(request.sql).all();
      return { rows: result.results, now: Date.now() };
    }
  }
}

export default {
  async fetch(request: Request, env: ProbeEnv): Promise<Response> {
    try {
      return Response.json(await run(await request.json<ProbeRequest>(), env));
    } catch (error) {
      return Response.json({ failed: String(error) }, { status: 500 });
    }
  },
};

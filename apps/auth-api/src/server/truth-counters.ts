import { Effect } from "effect";
import type { TruthCounterSink } from "./truth-counter-sink-object";

export type TruthCounterTable = "session" | "host";

export type TruthCounts = Readonly<Record<string, number>>;

export interface TruthCounterBindings {
  readonly TRUTH_COUNTERS?: DurableObjectNamespace<TruthCounterSink> | undefined;
  readonly TRUTH_COUNTER_SINK?: string | undefined;
}

const TRUTH_COUNTER_SQL: Readonly<Record<TruthCounterTable, string>> = {
  session: `INSERT INTO session_truth_counters(day, kind, count)
SELECT ?, key, value FROM json_each(?) WHERE true
ON CONFLICT(day, kind) DO UPDATE SET count = session_truth_counters.count + excluded.count`,
  host: `INSERT INTO host_truth_differences(day, kind, count)
SELECT ?, key, value FROM json_each(?) WHERE true
ON CONFLICT(day, kind) DO UPDATE SET count = host_truth_differences.count + excluded.count`,
};

export const TRUTH_COUNTER_SINK_NAME = "truth-counters";
export const TRUTH_COUNTER_SINK_FLUSH_MS = 60_000;
export const TRUTH_COUNTER_SEND_MS = 300_000;
const TRUTH_COUNTER_SINK_CALL_LIMIT = "5 seconds";

export function truthCounterDay(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

export function truthCounterStatement(
  database: D1Database,
  table: TruthCounterTable,
  day: string,
  counts: TruthCounts,
): D1PreparedStatement {
  return database.prepare(TRUTH_COUNTER_SQL[table]).bind(day, JSON.stringify(counts));
}

export function truthCounterSink(bindings: TruthCounterBindings): DurableObjectNamespace<TruthCounterSink> | null {
  return bindings.TRUTH_COUNTER_SINK?.trim() === "object" && bindings.TRUTH_COUNTERS ? bindings.TRUTH_COUNTERS : null;
}

export function sendTruthCounts(
  bindings: TruthCounterBindings,
  database: D1Database,
  table: TruthCounterTable,
  now: number,
  counts: TruthCounts,
): Effect.Effect<boolean> {
  if (Object.keys(counts).length === 0) return Effect.succeed(true);
  const day = truthCounterDay(now);
  const direct = Effect.tryPromise(() => truthCounterStatement(database, table, day, counts).run()).pipe(
    Effect.as(true),
    Effect.catch(() => Effect.succeed(false)),
  );
  const sink = truthCounterSink(bindings);
  if (!sink) return direct;
  return Effect.tryPromise(() => sink.get(sink.idFromName(TRUTH_COUNTER_SINK_NAME)).add(table, day, counts)).pipe(
    Effect.timeoutOrElse({
      duration: TRUTH_COUNTER_SINK_CALL_LIMIT,
      orElse: () => Effect.fail("timeout" as const),
    }),
    Effect.as(true),
    Effect.catch(() => direct),
  );
}

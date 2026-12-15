import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync, type SQLInputValue, StatementSync } from "node:sqlite";
import { isMainThread, threadId } from "node:worker_threads";

type Binding = SQLInputValue | Record<string, SQLInputValue>;
interface Methods {
  get(...args: Binding[]): unknown;
  all(...args: Binding[]): unknown;
  run(...args: Binding[]): unknown;
  iterate(...args: Binding[]): ReturnType<StatementSync["iterate"]>;
}

export function distribution(values: number[]) {
  const sorted = values.toSorted((a, b) => a - b);
  const percentile = (fraction: number) => sorted[Math.ceil(sorted.length * fraction) - 1] ?? 0;
  return {
    samplesMs: values,
    calls: values.length,
    totalMs: values.reduce((sum, n) => sum + n, 0),
    medianMs: percentile(0.5),
    p95Ms: percentile(0.95),
    maxMs: percentile(1),
  };
}

interface Sample {
  id: string;
  source: string;
  operation: string;
  method: string;
  phase: string;
  times: number[];
  rows: number;
  failures: number;
  callers: Set<string>;
}

function sourceLocation() {
  for (const frame of new Error().stack?.split("\n") ?? []) {
    const location = frame.match(/\/(src\/(?:backend|main)\/[^:]+\.ts:\d+):/u)?.[1];
    if (location && !location.includes("statement-cache.ts") && !frame.includes("DatabaseCore.statement"))
      return location;
  }
  return "fixture";
}

export function installSqliteProfile() {
  const samples = new Map<string, Sample>();
  const statements = new WeakMap<StatementSync, { id: string; source: string; operation: string }>();
  let phase = "initialize";
  function identify(sql: string) {
    const source = sourceLocation();
    const id = createHash("sha256").update(sql.trim().replace(/\s+/gu, " ")).digest("hex").slice(0, 20);
    const operation =
      sql
        .trim()
        .match(/^[a-z]+/iu)?.[0]
        ?.toUpperCase() ?? "OTHER";
    return { id, source: source === "fixture" && !isMainThread ? "worker" : source, operation };
  }
  function sample(info: ReturnType<typeof identify>, method: string) {
    const key = [phase, info.source, info.id, method].join("|");
    let entry = samples.get(key);
    if (!entry) {
      entry = { ...info, phase, method, times: [], rows: 0, failures: 0, callers: new Set<string>() };
      samples.set(key, entry);
    }
    return entry;
  }
  function timed<T>(entry: Sample, call: () => T): T {
    const start = performance.now();
    try {
      return call();
    } catch (error) {
      entry.failures++;
      throw error;
    } finally {
      entry.times.push(performance.now() - start);
    }
  }
  const originalPrepare = DatabaseSync.prototype.prepare;
  DatabaseSync.prototype.prepare = function (this: DatabaseSync, sql: string) {
    const info = identify(sql);
    const statement = timed(sample(info, "prepare"), () => originalPrepare.call(this, sql));
    statements.set(statement, info);
    return statement;
  };
  const originalExec = DatabaseSync.prototype.exec;
  DatabaseSync.prototype.exec = function (this: DatabaseSync, sql: string) {
    return timed(sample(identify(sql), "exec"), () => originalExec.call(this, sql));
  };
  const methods: Methods = StatementSync.prototype;
  for (const method of ["run", "all", "get"] as const) {
    const original = methods[method];
    methods[method] = function (this: StatementSync, ...args: Binding[]) {
      const entry = sample(statements.get(this) ?? identify(this.sourceSQL), method);
      entry.callers.add(sourceLocation());
      const result = timed(entry, () => original.apply(this, args));
      if (Array.isArray(result)) entry.rows += result.length;
      else if (method === "get") entry.rows += Number(result !== undefined);
      else if (result && typeof result === "object" && "changes" in result) entry.rows += Number(result.changes);
      return result;
    };
  }
  const iterate = methods.iterate;
  StatementSync.prototype.iterate = function (this: StatementSync, ...args: Binding[]) {
    const entry = sample(statements.get(this) ?? identify(this.sourceSQL), "iterate");
    entry.callers.add(sourceLocation());
    const start = performance.now();
    const iterator = iterate.apply(this, args);
    let elapsed = performance.now() - start;
    function* measured() {
      try {
        for (;;) {
          const begin = performance.now();
          const row = iterator.next();
          elapsed += performance.now() - begin;
          if (row.done) return undefined;
          entry.rows++;
          yield row.value;
        }
      } catch (error) {
        entry.failures++;
        throw error;
      } finally {
        const closing = performance.now();
        iterator.return?.();
        entry.times.push(elapsed + (performance.now() - closing));
      }
    }
    return measured();
  };
  return {
    phase(name: string) {
      phase = name;
    },
    report() {
      return Array.from(samples.values(), ({ times, callers, ...entry }) => ({
        ...entry,
        callers: [...callers],
        ...distribution(times),
      }));
    },
  };
}

const directory = process.env.OPENBOT_SQLITE_PROFILE_ROOT;
if (!isMainThread && directory) {
  const profiler = installSqliteProfile();
  profiler.phase("worker");
  const close = DatabaseSync.prototype.close;
  DatabaseSync.prototype.close = function (this: DatabaseSync) {
    close.call(this);
    writeFileSync(join(directory, `worker-${threadId}.json`), JSON.stringify(profiler.report()));
  };
}

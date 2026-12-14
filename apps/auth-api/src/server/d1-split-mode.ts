import { type D1ReadSampler, sampledD1 } from "./observed-d1";

export type D1SplitMode = "off" | "shadow" | "compare" | "read" | "write";

const D1_SPLIT_MODES: ReadonlySet<string> = new Set<D1SplitMode>(["shadow", "compare", "read", "write"]);

function isD1SplitMode(mode: string | undefined): mode is D1SplitMode {
  return mode !== undefined && D1_SPLIT_MODES.has(mode);
}

export function d1SplitMode(database: D1Database | undefined, setting: string | undefined): D1SplitMode {
  if (!database) return "off";
  const mode = setting?.trim();
  return isD1SplitMode(mode) ? mode : "off";
}

export function positiveSetting(value: string | undefined, fallback: number): number {
  const parsed = Number(value?.trim());
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

let deferWork: (work: Promise<void>) => void = () => undefined;

export function setD1SplitDefer(defer: (work: Promise<void>) => void): void {
  deferWork = defer;
}

export function deferD1SplitWork(work: Promise<void>): void {
  deferWork(work);
}

const DEFAULT_COMPARE_SAMPLE = 100;
const MAX_PENDING_COMPARES = 500;

function enqueueCompareSql(prefix: string): string {
  return `INSERT OR IGNORE INTO ${prefix}_d1_compare_pending (query_key, sql, params, tables, created_at)
SELECT ?1, ?2, ?3, ?4, ?5
WHERE (SELECT count(*) FROM ${prefix}_d1_compare_pending) < ${MAX_PENDING_COMPARES}`;
}

function isComparableValue(value: unknown): boolean {
  return value === null || typeof value === "string" || (typeof value === "number" && Number.isFinite(value));
}

type QueryTables = (sql: string) => readonly string[] | null;

function compareSampler(prefix: string, queryTables: QueryTables, split: D1Database, sample: number): D1ReadSampler {
  return (sql, values) => {
    if (Math.floor(Math.random() * sample) !== 0) return;
    const tables = queryTables(sql);
    if (!tables || !values.every(isComparableValue)) return;
    const params = JSON.stringify(values);
    const enqueue = split
      .prepare(enqueueCompareSql(prefix))
      .bind(JSON.stringify([sql, values]), sql, params, JSON.stringify(tables), Date.now())
      .run()
      .then(
        () => undefined,
        () => undefined,
      );
    deferWork(enqueue);
  };
}

export function d1SplitMain(
  prefix: string,
  queryTables: QueryTables,
  mode: D1SplitMode,
  database: D1Database,
  split: D1Database,
  sample: string | undefined,
): D1Database {
  if (mode !== "compare" && mode !== "read") return database;
  return sampledD1(
    database,
    compareSampler(prefix, queryTables, split, positiveSetting(sample, DEFAULT_COMPARE_SAMPLE)),
  );
}

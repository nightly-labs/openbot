import { billingD1QueryTables } from "./billing-d1-tables";
import { type D1ReadSampler, sampledD1 } from "./observed-d1";
import type { WorkerBindings } from "./types";

export type BillingD1Mode = "off" | "shadow" | "compare";

export type BillingD1ModeBindings = Partial<
  Pick<WorkerBindings, "BILLING_DB" | "BILLING_D1_MODE" | "BILLING_D1_COMPARE_SAMPLE">
>;

let deferWork: (work: Promise<void>) => void = () => undefined;

export function setBillingD1Defer(defer: (work: Promise<void>) => void): void {
  deferWork = defer;
}

const DEFAULT_COMPARE_SAMPLE = 100;
const MAX_PENDING_COMPARES = 500;

const ENQUEUE_COMPARE_SQL = `INSERT OR IGNORE INTO billing_d1_compare_pending (query_key, sql, params, tables, created_at)
SELECT ?1, ?2, ?3, ?4, ?5
WHERE (SELECT count(*) FROM billing_d1_compare_pending) < ${MAX_PENDING_COMPARES}`;

export function billingD1Mode(bindings: BillingD1ModeBindings): BillingD1Mode {
  if (!bindings.BILLING_DB) return "off";
  const mode = bindings.BILLING_D1_MODE?.trim();
  return mode === "shadow" || mode === "compare" ? mode : "off";
}

export function positiveSetting(value: string | undefined, fallback: number): number {
  const parsed = Number(value?.trim());
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function isComparableValue(value: unknown): boolean {
  return value === null || typeof value === "string" || (typeof value === "number" && Number.isFinite(value));
}

function compareSampler(billing: D1Database, sample: number): D1ReadSampler {
  return (sql, values) => {
    if (Math.floor(Math.random() * sample) !== 0) return;
    const tables = billingD1QueryTables(sql);
    if (!tables || !values.every(isComparableValue)) return;
    const params = JSON.stringify(values);
    const enqueue = billing
      .prepare(ENQUEUE_COMPARE_SQL)
      .bind(JSON.stringify([sql, values]), sql, params, JSON.stringify(tables), Date.now())
      .run()
      .then(
        () => undefined,
        () => undefined,
      );
    deferWork(enqueue);
  };
}

export function billingD1(bindings: Pick<WorkerBindings, "DB"> & BillingD1ModeBindings): D1Database {
  if (billingD1Mode(bindings) !== "compare" || !bindings.BILLING_DB) return bindings.DB;
  const sample = positiveSetting(bindings.BILLING_D1_COMPARE_SAMPLE, DEFAULT_COMPARE_SAMPLE);
  return sampledD1(bindings.DB, compareSampler(bindings.BILLING_DB, sample));
}

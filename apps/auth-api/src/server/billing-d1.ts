import { billingD1ReadsDatabase } from "./billing-d1-reads";
import { routedBillingD1 } from "./billing-d1-route";
import { billingD1QueryTables } from "./billing-d1-tables";
import { type D1ReadSampler, sampledD1 } from "./observed-d1";
import type { WorkerBindings } from "./types";

export type BillingD1Mode = "off" | "shadow" | "compare" | "read" | "write";

const BILLING_D1_MODES: ReadonlySet<string> = new Set<BillingD1Mode>(["shadow", "compare", "read", "write"]);

function isBillingD1Mode(mode: string | undefined): mode is BillingD1Mode {
  return mode !== undefined && BILLING_D1_MODES.has(mode);
}

export type BillingD1ModeBindings = Partial<
  Pick<WorkerBindings, "BILLING_DB" | "BILLING_D1_MODE" | "BILLING_D1_COMPARE_SAMPLE" | "BILLING_D1_REPLICA_READS">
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
  return isBillingD1Mode(mode) ? mode : "off";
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

function billingD1Main(mode: BillingD1Mode, database: D1Database, billing: D1Database, sample: string | undefined) {
  if (mode !== "compare" && mode !== "read") return database;
  return sampledD1(database, compareSampler(billing, positiveSetting(sample, DEFAULT_COMPARE_SAMPLE)));
}

export function billingD1(bindings: Pick<WorkerBindings, "DB"> & BillingD1ModeBindings): D1Database {
  if (!bindings.BILLING_DB) return bindings.DB;
  const mode = billingD1Mode(bindings);
  const main = billingD1Main(mode, bindings.DB, bindings.BILLING_DB, bindings.BILLING_D1_COMPARE_SAMPLE);
  return routedBillingD1(main, bindings.BILLING_DB, mode === "write" ? null : "main");
}

export function billingD1Reads(bindings: Pick<WorkerBindings, "DB"> & BillingD1ModeBindings): D1Database | null {
  if (billingD1Mode(bindings) !== "read" || !bindings.BILLING_DB) return null;
  return billingD1ReadsDatabase(
    bindings.BILLING_DB,
    billingD1(bindings),
    bindings.BILLING_D1_REPLICA_READS?.trim() === "on",
  );
}

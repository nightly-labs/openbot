import { billingD1ReadsDatabase } from "./billing-d1-reads";
import { routedBillingD1 } from "./billing-d1-route";
import { billingD1QueryTables } from "./billing-d1-tables";
import { type D1SplitMode, d1SplitMain, d1SplitMode, positiveSetting, setD1SplitDefer } from "./d1-split-mode";
import type { WorkerBindings } from "./types";

export type BillingD1Mode = D1SplitMode;

export { positiveSetting };

export const setBillingD1Defer = setD1SplitDefer;

export type BillingD1ModeBindings = Partial<
  Pick<WorkerBindings, "BILLING_DB" | "BILLING_D1_MODE" | "BILLING_D1_COMPARE_SAMPLE" | "BILLING_D1_REPLICA_READS">
>;

export function billingD1Mode(bindings: BillingD1ModeBindings): BillingD1Mode {
  return d1SplitMode(bindings.BILLING_DB, bindings.BILLING_D1_MODE);
}

export function billingD1(bindings: Pick<WorkerBindings, "DB"> & BillingD1ModeBindings): D1Database {
  if (!bindings.BILLING_DB) return bindings.DB;
  const mode = billingD1Mode(bindings);
  const main = d1SplitMain(
    "billing",
    billingD1QueryTables,
    mode,
    bindings.DB,
    bindings.BILLING_DB,
    bindings.BILLING_D1_COMPARE_SAMPLE,
  );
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

import { Effect } from "effect";
import { billingD1Mode, positiveSetting } from "./billing-d1";
import { BILLING_D1 } from "./billing-d1-tables";
import { tickD1Split } from "./d1-split-copy";
import type { WorkerBindings } from "./types";

export type BillingD1CopyBindings = Pick<WorkerBindings, "DB"> &
  Partial<Pick<WorkerBindings, "BILLING_DB" | "BILLING_D1_MODE" | "BILLING_D1_BACKFILL_ROWS">>;

const DEFAULT_BACKFILL_ROWS = 400;

export const tickBillingD1 = Effect.fn("BillingD1.tick")(function* (bindings: BillingD1CopyBindings, now: number) {
  return yield* tickD1Split(
    BILLING_D1,
    {
      main: bindings.DB,
      split: bindings.BILLING_DB,
      mode: billingD1Mode(bindings),
      backfillRows: positiveSetting(bindings.BILLING_D1_BACKFILL_ROWS, DEFAULT_BACKFILL_ROWS),
    },
    now,
  );
});

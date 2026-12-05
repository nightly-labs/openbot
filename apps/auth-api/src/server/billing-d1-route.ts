import { D1_SPLIT_TRUTH_SETTLE_MS, forgetD1SplitTruth, routedD1Split } from "./d1-split-route";

export type BillingD1Truth = "main" | "billing";

export const BILLING_D1_TRUTH_SETTLE_MS = D1_SPLIT_TRUTH_SETTLE_MS;

export const forgetBillingD1Truth = forgetD1SplitTruth;

export function routedBillingD1(main: D1Database, billing: D1Database, fallback: BillingD1Truth | null): D1Database {
  return routedD1Split("billing", main, billing, fallback === null ? null : fallback === "billing" ? "split" : "main");
}

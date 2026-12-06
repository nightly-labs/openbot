import { routedD1Split } from "./d1-split-route";

export type BillingD1Truth = "main" | "billing";

export function routedBillingD1(main: D1Database, billing: D1Database, fallback: BillingD1Truth | null): D1Database {
  return routedD1Split("billing", main, billing, fallback === null ? null : fallback === "billing" ? "split" : "main");
}

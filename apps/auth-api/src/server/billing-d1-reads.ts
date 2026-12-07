import { BILLING_D1 } from "./billing-d1-tables";
import { d1SplitReadsDatabase } from "./d1-split-reads";

export function billingD1ReadsDatabase(billing: D1Database, main: D1Database, replicaReads: boolean): D1Database {
  return d1SplitReadsDatabase(BILLING_D1, billing, main, replicaReads);
}

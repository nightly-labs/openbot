import { BILLING_D1 } from "./billing-d1-tables";
import { type D1SplitAggregate, d1SplitAggregateDifferences, d1SplitAggregateStatements } from "./d1-split-verify";

export type BillingD1Aggregate = D1SplitAggregate;

export const BILLING_D1_AGGREGATE_STATEMENTS: readonly string[] = d1SplitAggregateStatements(BILLING_D1);

export interface BillingD1AggregateDifference {
  readonly table: string;
  readonly main: BillingD1Aggregate | null;
  readonly billing: BillingD1Aggregate | null;
}

export function billingD1AggregateDifferences(
  main: readonly BillingD1Aggregate[],
  billing: readonly BillingD1Aggregate[],
): BillingD1AggregateDifference[] {
  return d1SplitAggregateDifferences(BILLING_D1, main, billing).map((difference) => ({
    table: difference.table,
    main: difference.main,
    billing: difference.split,
  }));
}

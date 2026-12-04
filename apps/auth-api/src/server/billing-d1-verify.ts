import { BILLING_D1_TABLES, type BillingD1Table, billingD1RowJson } from "./billing-d1-tables";

const SUM_COLUMNS: Readonly<Record<string, readonly string[]>> = {
  credit_media_prices: ["credits", "silent_credits"],
  credit_codes: ["credits_tenths", "redemptions", "max_redemptions"],
  credit_code_limits: ["count"],
  credit_purchases: ["credits", "amount"],
  credit_grants: ["credits_tenths", "remaining_tenths"],
  credit_holds: ["credits_tenths", "charged_tenths"],
  credit_ledger: ["amount_tenths"],
  credit_audit: ["credits_tenths"],
  credit_balance_snapshot_state: ["through_at"],
  credit_balance_snapshots: ["ledger_tenths"],
};

export interface BillingD1Aggregate {
  readonly table_name: string;
  readonly row_count: number;
  readonly content_length: number;
  readonly sums: string;
}

function aggregateSql(entry: BillingD1Table): string {
  const sums = (SUM_COLUMNS[entry.name] ?? []).map((column) => `'${column}', total(${column})`).join(", ");
  return `SELECT '${entry.name}' AS table_name,
       count(*) AS row_count,
       total(length(${billingD1RowJson(entry)})) AS content_length,
       json_object(${sums}) AS sums
  FROM ${entry.name}`;
}

export const BILLING_D1_AGGREGATE_STATEMENTS: readonly string[] = BILLING_D1_TABLES.map(aggregateSql);

export interface BillingD1AggregateDifference {
  readonly table: string;
  readonly main: BillingD1Aggregate | null;
  readonly billing: BillingD1Aggregate | null;
}

function aggregateKey(row: BillingD1Aggregate): string {
  return JSON.stringify([Number(row.row_count), Number(row.content_length), row.sums]);
}

export function billingD1AggregateDifferences(
  main: readonly BillingD1Aggregate[],
  billing: readonly BillingD1Aggregate[],
): BillingD1AggregateDifference[] {
  const byName = (rows: readonly BillingD1Aggregate[]) => new Map(rows.map((row) => [row.table_name, row]));
  const mainRows = byName(main);
  const billingRows = byName(billing);
  return BILLING_D1_TABLES.flatMap((entry) => {
    const left = mainRows.get(entry.name) ?? null;
    const right = billingRows.get(entry.name) ?? null;
    if (left && right && aggregateKey(left) === aggregateKey(right)) return [];
    return [{ table: entry.name, main: left, billing: right }];
  });
}

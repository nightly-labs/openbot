import { type D1Split, type D1SplitTable, d1SplitMovedTables, d1SplitRowJson } from "./d1-split-tables";

export interface D1SplitAggregate {
  readonly table_name: string;
  readonly row_count: number;
  readonly content_length: number;
  readonly sums: string;
}

function aggregateSql(split: D1Split, entry: D1SplitTable): string {
  const sums = (split.sumColumns[entry.name] ?? []).map((column) => `'${column}', total(${column})`).join(", ");
  return `SELECT '${entry.name}' AS table_name,
       count(*) AS row_count,
       total(length(${d1SplitRowJson(entry)})) AS content_length,
       json_object(${sums}) AS sums
  FROM ${entry.name}`;
}

export function d1SplitAggregateStatements(split: D1Split): readonly string[] {
  return d1SplitMovedTables(split).map((entry) => aggregateSql(split, entry));
}

export interface D1SplitAggregateDifference {
  readonly table: string;
  readonly main: D1SplitAggregate | null;
  readonly split: D1SplitAggregate | null;
}

function aggregateKey(row: D1SplitAggregate): string {
  return JSON.stringify([Number(row.row_count), Number(row.content_length), row.sums]);
}

export function d1SplitAggregateDifferences(
  split: D1Split,
  main: readonly D1SplitAggregate[],
  other: readonly D1SplitAggregate[],
): D1SplitAggregateDifference[] {
  const byName = (rows: readonly D1SplitAggregate[]) => new Map(rows.map((row) => [row.table_name, row]));
  const mainRows = byName(main);
  const otherRows = byName(other);
  return d1SplitMovedTables(split).flatMap((entry) => {
    const left = mainRows.get(entry.name) ?? null;
    const right = otherRows.get(entry.name) ?? null;
    if (left && right && aggregateKey(left) === aggregateKey(right)) return [];
    return [{ table: entry.name, main: left, split: right }];
  });
}

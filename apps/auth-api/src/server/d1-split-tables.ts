export interface D1SplitTable {
  readonly name: string;
  readonly columns: readonly string[];
  readonly key: readonly string[];
  readonly keyMatch: string;
  readonly primaryKey: boolean;
  readonly mainPage?: string;
  readonly copyOnly?: boolean;
}

export interface D1Split {
  readonly prefix: string;
  readonly tables: readonly D1SplitTable[];
  readonly sumColumns: Readonly<Record<string, readonly string[]>>;
}

export function primaryKeyMatch(key: readonly string[]): string {
  if (key.length === 1) return `${key[0]} IN (SELECT value ->> 0 FROM json_each(?1))`;
  const values = key.map((_, index) => `value ->> ${index}`).join(", ");
  return `(${key.join(", ")}) IN (SELECT ${values} FROM json_each(?1))`;
}

export function d1SplitTable(name: string, key: readonly string[], columns: readonly string[]): D1SplitTable {
  return { name, columns, key, keyMatch: primaryKeyMatch(key), primaryKey: true };
}

export function d1SplitTableNamed(split: D1Split, name: string): D1SplitTable | undefined {
  return split.tables.find((entry) => entry.name === name);
}

export function d1SplitMovedTables(split: D1Split): readonly D1SplitTable[] {
  return split.tables.filter((entry) => !entry.copyOnly);
}

export function d1SplitKeptNames(split: D1Split): readonly string[] {
  return split.tables.filter((entry) => entry.copyOnly).map((entry) => entry.name);
}

export function d1SplitRowJson(entry: D1SplitTable): string {
  return `json_object(${entry.columns.map((column) => `'${column}', ${column}`).join(", ")})`;
}

export function d1SplitInsertRows(entry: D1SplitTable): string {
  const values = entry.columns.map((column) => `json_extract(value, '$.${column}')`).join(", ");
  return `INSERT OR REPLACE INTO ${entry.name} (${entry.columns.join(", ")}) SELECT ${values} FROM json_each(?1)`;
}

export function d1SplitRowKey(entry: D1SplitTable): string {
  return `json_array(${entry.key.join(", ")})`;
}

export function d1SplitUpsertRows(entry: D1SplitTable): string {
  const values = entry.columns.map((column) => `json_extract(value, '$.${column}')`).join(", ");
  const updates = entry.columns
    .filter((column) => !entry.key.includes(column))
    .map((column) => `${column} = excluded.${column}`)
    .join(", ");
  return `INSERT INTO ${entry.name} (${entry.columns.join(", ")}) SELECT ${values} FROM json_each(?1) WHERE true
ON CONFLICT (${entry.key.join(", ")}) DO UPDATE SET ${updates}`;
}

const QUERY_SOURCE = /\b(?:FROM|JOIN)\s+([A-Za-z_][A-Za-z0-9_]*)(\s*\()?/gi;
const COMMON_TABLE_NAME = /\b([A-Za-z_][A-Za-z0-9_]*)\s+AS\s*\(/gi;

export function d1SplitQueryTables(sql: string, names: ReadonlySet<string>): readonly string[] | null {
  const commonTables = new Set<string>();
  for (const match of sql.matchAll(COMMON_TABLE_NAME)) {
    const name = match[1];
    if (name) commonTables.add(name.toLowerCase());
  }
  const tables = new Set<string>();
  for (const match of sql.matchAll(QUERY_SOURCE)) {
    const name = match[1]?.toLowerCase();
    if (!name || match[2] !== undefined || commonTables.has(name)) continue;
    if (!names.has(name)) return null;
    tables.add(name);
  }
  return tables.size > 0 ? [...tables].sort() : null;
}

import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import { APPS_D1_TABLES } from "../src/server/apps-d1-tables";
import { BILLING_D1_TABLES } from "../src/server/billing-d1-tables";
import { HOST_D1_TABLES } from "../src/server/host-d1-tables";
import { HOST_D1_KEPT_STATEMENTS, HOST_D1_PENDING_STATEMENTS } from "./host-d1-statements";

const ROOT = resolve(import.meta.dirname, "../../..");
const AUTH_API = join(ROOT, "apps", "auth-api");
const OUT = join(ROOT, ".openbot-build", "host-d1-statements");
const RESOLVE_DEPTH = 6;
const SNIPPET_CHARS = 240;

type Database = "host" | "main" | "apps" | "billing";
type Kind = "statement" | "batch";

interface Literal {
  start: number;
  end: number;
  text: string;
}

interface Finding {
  readonly key: string;
  readonly file: string;
  readonly kind: Kind;
  readonly lines: number[];
  readonly host: string[];
  readonly other: Record<string, string[]>;
  readonly snippet: string;
  readonly write: boolean;
}

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

function tableDatabases(): Map<string, Database> {
  const tables = new Map<string, Database>();
  for (const file of readdirSync(join(AUTH_API, "migrations"))) {
    const sql = readFileSync(join(AUTH_API, "migrations", file), "utf8");
    for (const match of sql.matchAll(/CREATE\s+(?:TABLE|VIEW)\s+(?:IF\s+NOT\s+EXISTS\s+)?["`]?([a-z_0-9]+)/giu)) {
      const name = match[1];
      if (name) tables.set(name, "main");
    }
  }
  for (const table of APPS_D1_TABLES) tables.set(table.name, "apps");
  for (const table of BILLING_D1_TABLES) tables.set(table.name, "billing");
  for (const table of HOST_D1_TABLES) tables.set(table.name, "host");
  for (const file of readdirSync(join(AUTH_API, "migrations-hosts"))) {
    const sql = readFileSync(join(AUTH_API, "migrations-hosts", file), "utf8");
    for (const match of sql.matchAll(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?["`]?([a-z_0-9]+)/giu)) {
      const name = match[1];
      if (name && !tables.has(name)) tables.set(name, "host");
    }
  }
  return tables;
}

function sourceFiles(directory: string): string[] {
  return readdirSync(directory)
    .sort()
    .flatMap((entry) => {
      const path = join(directory, entry);
      if (entry === "vendor") return [];
      if (statSync(path).isDirectory()) return sourceFiles(path);
      return /\.tsx?$/u.test(entry) && !/\.test\.tsx?$/u.test(entry) ? [path] : [];
    });
}

function templateExpression(source: string, from: number): { expression: string; end: number } {
  let depth = 1;
  let index = from;
  let expression = "";
  while (depth > 0 && index < source.length) {
    const character = source[index];
    if (character === "{") depth += 1;
    else if (character === "}") depth -= 1;
    if (depth > 0) expression += character;
    index += 1;
  }
  return { expression, end: index };
}

function literals(source: string): Literal[] {
  const found: Literal[] = [];
  let index = 0;
  while (index < source.length) {
    const character = source[index];
    if (character === "/" && source[index + 1] === "/") {
      while (index < source.length && source[index] !== "\n") index += 1;
      continue;
    }
    if (character === "/" && source[index + 1] === "*") {
      index = source.indexOf("*/", index + 2) + 2;
      continue;
    }
    if (character !== '"' && character !== "'" && character !== "`") {
      index += 1;
      continue;
    }
    const start = index;
    let text = "";
    index += 1;
    while (index < source.length && source[index] !== character) {
      if (source[index] === "\\") {
        text += source[index + 1] ?? "";
        index += 2;
        continue;
      }
      if (character === "`" && source[index] === "$" && source[index + 1] === "{") {
        const part = templateExpression(source, index + 2);
        text += ` \${${part.expression}} `;
        index = part.end;
        continue;
      }
      text += source[index];
      index += 1;
    }
    index += 1;
    found.push({ start, end: index, text });
  }
  return found;
}

function joinedLiterals(source: string, found: readonly Literal[]): Literal[] {
  const groups: Literal[] = [];
  for (const literal of found) {
    const previous = groups.at(-1);
    if (previous && /^\s*\+\s*$/u.test(source.slice(previous.end, literal.start))) {
      previous.end = literal.end;
      previous.text += literal.text;
    } else {
      groups.push({ ...literal });
    }
  }
  return groups;
}

function closingParen(source: string, open: number): number {
  let depth = 0;
  for (let index = open; index < source.length; index += 1) {
    if (source[index] === "(") depth += 1;
    else if (source[index] === ")") {
      depth -= 1;
      if (depth === 0) return index;
    }
  }
  return source.length;
}

const tables = tableDatabases();
const files = sourceFiles(join(AUTH_API, "src"));
const parsed = new Map<string, { source: string; groups: Literal[] }>();
type Definition = { readonly file: string; readonly text: string };
const constants = new Map<string, Definition>();
const functions = new Map<string, Definition>();
const fileConstants = new Map<string, Map<string, Definition>>();
const fileFunctions = new Map<string, Map<string, Definition>>();

function define(
  shared: Map<string, Definition>,
  byFile: Map<string, Map<string, Definition>>,
  name: string,
  definition: Definition,
): void {
  if (!shared.has(name)) shared.set(name, definition);
  const local = byFile.get(definition.file) ?? new Map<string, Definition>();
  local.set(name, definition);
  byFile.set(definition.file, local);
}

function lookup(
  shared: Map<string, Definition>,
  byFile: Map<string, Map<string, Definition>>,
  name: string,
  file: string,
): Definition | undefined {
  return byFile.get(file)?.get(name) ?? shared.get(name);
}

for (const file of files) {
  const source = readFileSync(file, "utf8");
  const found = literals(source);
  const groups = joinedLiterals(source, found);
  parsed.set(file, { source, groups });
  for (const group of groups) {
    const name = source
      .slice(Math.max(0, group.start - 80), group.start)
      .match(/const\s+([A-Za-z_0-9]+)\s*=\s*$/u)?.[1];
    if (name) define(constants, fileConstants, name, { file, text: group.text });
  }
  for (const match of source.matchAll(/function\s+([A-Za-z_0-9]+)\s*\(/gu)) {
    const start = match.index;
    const end = source.indexOf("\n}", start);
    const name = match[1];
    if (!name) continue;
    define(functions, fileFunctions, name, {
      file,
      text: found
        .filter((literal) => literal.start > start && literal.end < end)
        .map((literal) => literal.text)
        .join(" "),
    });
  }
}

function resolved(text: string, file: string, depth = 0): string {
  if (depth > RESOLVE_DEPTH) return text;
  return text.replace(/\$\{([^}]*)\}/gu, (whole, expression: string) => {
    const trimmed = expression.trim();
    const name = trimmed.match(/^([A-Za-z_0-9]+)$/u)?.[1];
    const constant = name ? lookup(constants, fileConstants, name, file) : undefined;
    if (constant !== undefined) return resolved(constant.text, constant.file, depth + 1);
    const called = trimmed.match(/^([A-Za-z_0-9]+)\(/u)?.[1];
    const body = called ? lookup(functions, fileFunctions, called, file) : undefined;
    if (body !== undefined) return resolved(body.text, body.file, depth + 1);
    return whole;
  });
}

const SQL_VERB = /\b(SELECT|INSERT|UPDATE|DELETE|REPLACE)\b/u;
const TABLE_REFERENCE = /\b(?:FROM|JOIN|INTO|UPDATE)\s+([a-z_0-9]+)/giu;
const TABLE_WRITE = /\b(?:INSERT(?:\s+OR\s+[A-Z]+)?\s+INTO|REPLACE\s+INTO|DELETE\s+FROM|UPDATE)\s+([a-z_0-9]+)/gu;

function referenced(sql: string, pattern: RegExp): Map<Database, Set<string>> {
  const byDatabase = new Map<Database, Set<string>>();
  for (const match of sql.matchAll(pattern)) {
    const name = match[1];
    const database = name ? tables.get(name) : undefined;
    if (!name || !database) continue;
    const names = byDatabase.get(database) ?? new Set<string>();
    names.add(name);
    byDatabase.set(database, names);
  }
  return byDatabase;
}

function crossesHost(byDatabase: Map<Database, Set<string>>): boolean {
  return byDatabase.has("host") && [...byDatabase.keys()].some((database) => database !== "host");
}

function normalized(sql: string): string {
  return sql.replace(/\s+/gu, " ").trim();
}

function keyOf(file: string, kind: Kind, sql: string): string {
  return `${file}#${kind}:${createHash("sha256").update(normalized(sql)).digest("hex").slice(0, 12)}`;
}

const findings = new Map<string, Finding>();

function record(file: string, kind: Kind, sql: string, line: number, byDatabase: Map<Database, Set<string>>) {
  const key = keyOf(file, kind, sql);
  const known = findings.get(key);
  if (known) {
    known.lines.push(line);
    return;
  }
  const other: Record<string, string[]> = {};
  for (const [database, names] of byDatabase) if (database !== "host") other[database] = [...names].sort();
  findings.set(key, {
    key,
    file,
    kind,
    lines: [line],
    host: [...(byDatabase.get("host") ?? [])].sort(),
    other,
    snippet: normalized(sql).slice(0, SNIPPET_CHARS),
    write: kind === "batch" || /\b(INSERT|UPDATE|DELETE|REPLACE)\b/u.test(sql),
  });
}

function lineOf(source: string, index: number): number {
  return source.slice(0, index).split("\n").length;
}

for (const file of files) {
  const entry = parsed.get(file);
  if (!entry || !SQL_VERB.test(entry.source)) continue;
  const name = relative(AUTH_API, file);
  for (const group of entry.groups) {
    const sql = resolved(group.text, file);
    if (!SQL_VERB.test(sql)) continue;
    const byDatabase = referenced(sql, TABLE_REFERENCE);
    if (crossesHost(byDatabase)) record(name, "statement", sql, lineOf(entry.source, group.start), byDatabase);
  }
  for (const match of entry.source.matchAll(/\.batch(?:<[^>(]*>)?\(/gu)) {
    const open = match.index + match[0].length - 1;
    const close = closingParen(entry.source, open);
    const inside = entry.groups.filter((group) => group.start > open && group.end < close).map((group) => group.text);
    const called = [...entry.source.slice(open, close).matchAll(/\b([A-Za-z_0-9]+)\(/gu)].flatMap((call) => {
      const body = call[1] ? lookup(functions, fileFunctions, call[1], file) : undefined;
      return body === undefined ? [] : [body];
    });
    const sql = [
      ...inside.map((text) => resolved(text, file)),
      ...called.map((body) => resolved(body.text, body.file)),
    ].join(";\n");
    const writes = referenced(sql, TABLE_WRITE);
    if (crossesHost(writes)) record(name, "batch", sql, lineOf(entry.source, match.index), writes);
  }
}

const kept = new Map(HOST_D1_KEPT_STATEMENTS.map((entry) => [entry.key, entry]));
const pending = new Map(HOST_D1_PENDING_STATEMENTS.map((entry) => [entry.key, entry]));
const all = [...findings.values()].sort((left, right) => left.key.localeCompare(right.key));
const unlisted = all.filter((finding) => !kept.has(finding.key) && !pending.has(finding.key));
const staleKept = [...kept.keys()].filter((key) => !findings.has(key));
const stalePending = [...pending.keys()].filter((key) => !findings.has(key));
const doubleListed = [...kept.keys()].filter((key) => pending.has(key));
const keptStatements = all.filter((finding) => kept.has(finding.key));
const keptReads = keptStatements.filter((finding) => !finding.write);
const hostModes =
  /export type HostD1Mode = ([^;]+);/u.exec(readFileSync(join(AUTH_API, "src/server/host-d1.ts"), "utf8"))?.[1] ?? "";
const writeModeTests = [...kept.values()].flatMap((entry) => (entry.writeModeTest ? [entry.writeModeTest] : []));
const missingWriteModeTests = [...new Set(writeModeTests)].filter(
  (name) =>
    !existsSync(join(AUTH_API, "scripts", `${name}-e2e.ts`)) ||
    !readFileSync(join(ROOT, "package.json"), "utf8").includes(`"test:${name}"`),
);
const crossingLeft = [...kept.values()].filter((entry) => !entry.writeModeTest).length + pending.size;

check("the scan finds SQL in the account service", files.length > 0 && constants.size > 0);
check("each statement that joins a host table with another database is listed", unlisted.length === 0, unlisted);
check("each kept entry still matches a statement", staleKept.length === 0, staleKept);
check("each pending entry still matches a statement", stalePending.length === 0, stalePending);
check("no entry is both kept and pending", doubleListed.length === 0, doubleListed);
check("kept entries are writes, not reads", keptReads.length === 0, keptReads);
check("host modes are known", hostModes.includes('"off"'), hostModes);
check(
  "each kept entry with a write mode path names an E2E script and its package script",
  missingWriteModeTests.length === 0,
  missingWriteModeTests,
);
check(
  "no host write mode while a listed statement still joins the two databases",
  crossingLeft === 0 || !hostModes.includes('"write"'),
  { hostModes, crossingLeft },
);

const report = {
  checks,
  counts: {
    files: files.length,
    crossing: all.length,
    kept: all.filter((finding) => kept.has(finding.key)).length,
    keptWithWriteModePath: writeModeTests.length,
    pending: all.filter((finding) => pending.has(finding.key)).length,
    unlisted: unlisted.length,
  },
  findings: all.map((finding) => ({
    ...finding,
    status: kept.has(finding.key) ? "kept" : pending.has(finding.key) ? "pending" : "unlisted",
    reason: kept.get(finding.key)?.reason ?? pending.get(finding.key)?.area ?? null,
  })),
};

await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
const failed = checks.filter((entry) => !entry.passed);
for (const entry of checks) console.log(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}`);
console.log(JSON.stringify(report.counts));
if (failed.length > 0) {
  for (const finding of unlisted) console.log(`${finding.key} ${finding.lines.join(",")} ${finding.snippet}`);
  process.exit(1);
}

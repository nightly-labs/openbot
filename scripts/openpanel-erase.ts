import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { text as readText } from "node:stream/consumers";
import { fileURLToPath } from "node:url";
import { redactText } from "@openbot/logging";
import { Schema } from "effect";
import { readScriptArguments } from "./script-arguments";

const USAGE = `Usage:
  bun scripts/openpanel-erase.ts --emails-file <path> [--apply] [options]
  bun scripts/openpanel-erase.ts --emails-file - [--apply] [options]   read the emails from stdin

Removes the identity of the given people from OpenPanel project openbot. It deletes their profiles,
the backup copies of the profiles and the per-profile summaries, and makes their events and sessions
anonymous (profile_id = device_id). Counts and charts stay the same. A table with profile_id in its
sorting key (an old backup) cannot be changed, so it loses these rows. Without --apply it only counts.
Give one email in each line. The output has counts only, no email or ID.

Load apps/auth-api/.env.production first: CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID read the
account IDs from D1. See .agents/skills/openpanel/SKILL.md.

Options:
  --apply                 change the data (default: dry run)
  --delete-events         delete the events and sessions instead of making them anonymous
  --no-d1                 find the profiles by email only, without the D1 account IDs
  --timeout-minutes <n>   how long to wait for the ClickHouse mutations (default 180)`;

const PROJECT_ID = "openbot";
const DATABASE = "openpanel";
const SSH_HOST = process.env.OPENPANEL_SSH_HOST || "sui-alexandria";
const API_CONTAINER = "self-hosting-op-api-1";
const REDIS_CONTAINER = "self-hosting-op-kv-1";
const D1_DATABASE_NAME = "openbot-auth";
const D1_CHUNK = 90;
const REMOTE_TIMEOUT_MS = 300_000;
const POLL_MS = 10_000;
const VERIFY_RETRY_MS = 15_000;
const VERIFY_ATTEMPTS = 40;
const MUTATION_LOOKUP_MS = 120_000;
const MUTATION_FAIL_GRACE_MS = 600_000;
const MAX_QUERY_BYTES = 16 * 1024 * 1024;
const MARKER_PREFIX = "openpanel-erase-";
const REDIS_KEY_PREFIXES = [`profile-cache:${PROJECT_ID}:`, `session:profile:${PROJECT_ID}:`];

const EMAIL_LINE = /^[^\s@'"\\]+@[^\s@'"\\]+\.[^\s@'"\\]+$/u;
const EMAIL_TEXT = /[^\s@"'<>,;]+@[^\s@"'<>,;]+\.[a-z]{2,}/giu;
const UUID_TEXT = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/giu;
const REDIS_SAFE_ID = /^[A-Za-z0-9._:-]+$/u;
const STRING_TYPE = /^(LowCardinality\()?(Nullable\()?String\)?\)?$/u;

const ClickHouseNumber = Schema.Union([Schema.Number, Schema.NumberFromString]);
const IdRow = Schema.Struct({ id: Schema.String });
const TableRow = Schema.Struct({ name: Schema.String, sorting_key: Schema.String });
const ColumnRow = Schema.Struct({ table: Schema.String, name: Schema.String, type: Schema.String });
const ViewRow = Schema.Struct({ name: Schema.String, uuid: Schema.String });
const CountRow = Schema.Struct({ t: Schema.String, n: ClickHouseNumber });
const MutationRow = Schema.Struct({
  table: Schema.String,
  is_done: ClickHouseNumber,
  parts_to_do: ClickHouseNumber,
  latest_fail_reason: Schema.String,
});

const D1Response = Schema.Struct({
  success: Schema.Boolean,
  result: Schema.Array(Schema.Struct({ results: Schema.Array(Schema.Struct({ id: Schema.String })) })),
});

type Action = "delete-profiles" | "anonymize" | "delete";

interface TablePlan {
  readonly table: string;
  readonly label: string;
  readonly action: Action;
  readonly where: string;
}

interface Subjects {
  readonly emails: readonly string[];
  readonly ids: readonly string[];
}

function redact(text: string, subjects?: Subjects): string {
  let result = text.replace(EMAIL_TEXT, "<email>").replace(UUID_TEXT, "<id>");
  for (const value of subjects ? [...subjects.ids, ...subjects.emails] : []) {
    result = result.split(value).join("<redacted>");
  }
  return redactText(result);
}

function literal(value: string): string {
  return `'${value.replace(/\\/gu, "\\\\").replace(/'/gu, "\\'")}'`;
}

function arrayLiteral(values: readonly string[]): string {
  return `[${values.map(literal).join(", ")}]`;
}

const EMAIL_HASH_SQL = "hex(SHA256(lowerUTF8(email)))";

function emailHashes(emails: readonly string[]): string {
  return arrayLiteral(emails.map((email) => createHash("sha256").update(email).digest("hex").toUpperCase()));
}

function identifier(name: string): string {
  return `\`${name.replace(/\\/gu, "\\\\").replace(/`/gu, "\\`")}\``;
}

function runRemote(command: string, input: string, subjects?: Subjects): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn("ssh", ["-o", "BatchMode=yes", SSH_HOST, command], {
      stdio: ["pipe", "pipe", "pipe"],
      timeout: REMOTE_TIMEOUT_MS,
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    child.once("error", reject);
    child.once("close", (code) => {
      if (code === 0) resolve(stdout);
      else
        reject(
          new Error(
            `The command on ${SSH_HOST} failed (${code}). ${redact(`${stdout} ${stderr}`.trim(), subjects).slice(0, 600)}`,
          ),
        );
    });
    child.stdin.end(input);
  });
}

const CLICKHOUSE_COMMAND = `docker exec -i ${API_CONTAINER} sh -c 'curl -sS --fail-with-body "\${CLICKHOUSE_URL%/openpanel}/?database=${DATABASE}&use_query_cache=0&max_query_size=${MAX_QUERY_BYTES}" --data-binary @-'`;

async function clickHouseRows<Row>(
  row: Schema.Decoder<Row>,
  sql: string,
  subjects?: Subjects,
): Promise<readonly Row[]> {
  const output = await runRemote(CLICKHOUSE_COMMAND, `${sql}\nFORMAT JSON`, subjects);
  try {
    return Schema.decodeUnknownSync(Schema.fromJsonString(Schema.Struct({ data: Schema.Array(row) })))(output).data;
  } catch {
    throw new Error(`ClickHouse did not return JSON. ${redact(output, subjects).slice(0, 600)}`);
  }
}

async function clickHouseCommand(sql: string, subjects: Subjects): Promise<void> {
  await runRemote(CLICKHOUSE_COMMAND, sql, subjects);
}

async function readEmails(path: string): Promise<string[]> {
  const content = path === "-" ? await readText(process.stdin) : await readFile(path, "utf8");
  const lines = content
    .split(/\r?\n/u)
    .map((line) => line.trim().toLowerCase())
    .filter(Boolean);
  const invalid = lines.map((line, index) => (EMAIL_LINE.test(line) ? 0 : index + 1)).filter(Boolean);
  if (invalid.length > 0) throw new Error(`These lines are not one email: ${invalid.join(", ")}.`);
  return [...new Set(lines)];
}

async function d1DatabaseId(): Promise<string> {
  const root = dirname(dirname(fileURLToPath(import.meta.url)));
  const config = await readFile(join(root, "apps/auth-api/wrangler.jsonc"), "utf8");
  const match = new RegExp(`"database_name":\\s*"${D1_DATABASE_NAME}",\\s*"database_id":\\s*"([0-9a-f-]+)"`, "u").exec(
    config,
  );
  if (!match?.[1]) throw new Error(`Cannot find the D1 database ${D1_DATABASE_NAME} in apps/auth-api/wrangler.jsonc.`);
  return match[1];
}

function decodeD1Body(value: unknown): typeof D1Response.Type {
  try {
    return Schema.decodeUnknownSync(D1Response)(value);
  } catch {
    throw new Error("D1 did not return the expected JSON.");
  }
}

async function d1AccountIds(emails: readonly string[]): Promise<string[]> {
  const token = process.env.CLOUDFLARE_API_TOKEN;
  const account = process.env.CLOUDFLARE_ACCOUNT_ID;
  if (!token || !account) {
    throw new Error(
      "CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID are not set. Load apps/auth-api/.env.production, or pass --no-d1.",
    );
  }
  const database = await d1DatabaseId();
  const ids: string[] = [];
  for (let start = 0; start < emails.length; start += D1_CHUNK) {
    const chunk = emails.slice(start, start + D1_CHUNK);
    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${account}/d1/database/${database}/query`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          sql: `SELECT id FROM users WHERE email IN (${chunk.map(() => "?").join(", ")})`,
          params: chunk,
        }),
      },
    );
    if (!response.ok) throw new Error(`D1 returned HTTP ${response.status}.`);
    const body = decodeD1Body(await response.json().catch(() => null));
    if (!body.success) throw new Error("D1 did not run the query.");
    for (const statement of body.result) ids.push(...statement.results.map((row) => row.id));
  }
  return ids;
}

async function profileIdsByEmail(emails: readonly string[], subjects: Subjects): Promise<string[]> {
  const rows = await clickHouseRows(
    IdRow,
    `SELECT DISTINCT id FROM ${DATABASE}.profiles WHERE project_id = ${literal(PROJECT_ID)} AND ${EMAIL_HASH_SQL} IN ${emailHashes(emails)}`,
    subjects,
  );
  return rows.map((row) => row.id);
}

async function planTables(
  subjects: Subjects,
  deleteEvents: boolean,
): Promise<{ plans: TablePlan[]; skipped: string[] }> {
  const tables = await clickHouseRows(
    TableRow,
    `SELECT name, sorting_key FROM system.tables WHERE database = ${literal(DATABASE)} AND engine LIKE '%MergeTree'`,
  );
  const columns = await clickHouseRows(
    ColumnRow,
    `SELECT table, name, type FROM system.columns WHERE database = ${literal(DATABASE)}`,
  );
  const views = await clickHouseRows(
    ViewRow,
    `SELECT name, toString(uuid) AS uuid FROM system.tables WHERE database = ${literal(DATABASE)} AND engine = 'MaterializedView'`,
  );
  const labels = new Map(views.map((view) => [`.inner_id.${view.uuid}`, `${view.name} (inner)`]));
  const columnTypes = new Map<string, Map<string, string>>();
  for (const column of columns) {
    const table = column.table;
    const types = columnTypes.get(table) ?? new Map<string, string>();
    types.set(column.name, column.type);
    columnTypes.set(table, types);
  }
  const ids = arrayLiteral(subjects.ids);
  const hashes = emailHashes(subjects.emails);
  const plans: TablePlan[] = [];
  const skipped: string[] = [];
  for (const row of tables) {
    const table = row.name;
    const label = labels.get(table) ?? table;
    const types = columnTypes.get(table) ?? new Map<string, string>();
    const isString = (name: string) => STRING_TYPE.test(types.get(name) ?? "");
    const project = types.has("project_id") ? `project_id = ${literal(PROJECT_ID)} AND ` : "";
    if (isString("id") && isString("email")) {
      const byId = subjects.ids.length > 0 ? `id IN ${ids} OR ` : "";
      plans.push({
        table,
        label,
        action: "delete-profiles",
        where: `${project}(${byId}${EMAIL_HASH_SQL} IN ${hashes})`,
      });
      continue;
    }
    if (types.has("email")) skipped.push(`${label} (email ${types.get("email")})`);
    if (!types.has("profile_id")) continue;
    if (!isString("profile_id")) {
      skipped.push(`${label} (profile_id ${types.get("profile_id")})`);
      continue;
    }
    if (subjects.ids.length === 0) continue;
    const where = `${project}profile_id IN ${ids}`;
    const profileIdIsKey = /\bprofile_id\b/u.test(row.sorting_key);
    if (isString("device_id") && !deleteEvents && !profileIdIsKey) {
      plans.push({ table, label, action: "anonymize", where });
    } else {
      plans.push({ table, label, action: "delete", where });
    }
  }
  return { plans: plans.sort((a, b) => a.label.localeCompare(b.label)), skipped: skipped.sort() };
}

async function countRows(plans: readonly TablePlan[], subjects: Subjects): Promise<Map<string, number>> {
  if (plans.length === 0) return new Map();
  const sql = plans
    .map(
      (plan) =>
        `SELECT ${literal(plan.table)} AS t, count() AS n FROM ${DATABASE}.${identifier(plan.table)} WHERE ${plan.where}`,
    )
    .join("\nUNION ALL ");
  const rows = await clickHouseRows(CountRow, sql, subjects);
  return new Map(rows.map((row) => [row.t, row.n]));
}

function redisKeys(ids: readonly string[]): string[] {
  return ids
    .filter((id) => REDIS_SAFE_ID.test(id))
    .flatMap((id) => REDIS_KEY_PREFIXES.map((prefix) => `${prefix}${id}`));
}

async function redis(command: "EXISTS" | "DEL", keys: readonly string[], subjects: Subjects): Promise<number> {
  if (keys.length === 0) return 0;
  const output = await runRemote(
    `docker exec -i ${REDIS_CONTAINER} redis-cli`,
    `${command} ${keys.join(" ")}\n`,
    subjects,
  );
  const count = Number(output.trim());
  if (!Number.isInteger(count))
    throw new Error(`Redis did not return a count. ${redact(output, subjects).slice(0, 200)}`);
  return count;
}

function printPlan(plans: readonly TablePlan[], before: Map<string, number>, after?: Map<string, number>): void {
  const rows = plans.map((plan) => [
    plan.label,
    plan.action,
    String(before.get(plan.table) ?? 0),
    ...(after ? [String(after.get(plan.table) ?? 0)] : []),
  ]);
  const header = ["table", "action", "rows", ...(after ? ["left"] : [])];
  const widths = header.map((name, index) => Math.max(name.length, ...rows.map((row) => row[index]?.length ?? 0)));
  const line = (values: readonly string[]) =>
    values
      .map((value, index) => (index >= 2 ? value.padStart(widths[index] ?? 0) : value.padEnd(widths[index] ?? 0)))
      .join("  ")
      .trimEnd();
  process.stdout.write(`${line(header)}\n${line(widths.map((width) => "-".repeat(width)))}\n`);
  for (const row of rows) process.stdout.write(`${line(row)}\n`);
}

function mutationSql(plan: TablePlan, marker: string): string {
  const where = `${plan.where} AND ${literal(marker)} != ''`;
  const table = `${DATABASE}.${identifier(plan.table)}`;
  return plan.action === "anonymize"
    ? `ALTER TABLE ${table} UPDATE profile_id = device_id WHERE ${where}`
    : `ALTER TABLE ${table} DELETE WHERE ${where}`;
}

function mutations(
  marker: string,
  subjects: Subjects,
  pendingOnly = false,
): Promise<readonly (typeof MutationRow.Type)[]> {
  return clickHouseRows(
    MutationRow,
    `SELECT table, is_done, parts_to_do, latest_fail_reason FROM system.mutations WHERE database = ${literal(DATABASE)} AND position(command, ${literal(marker)}) > 0${pendingOnly ? " AND is_done = 0" : ""}`,
    subjects,
  );
}

async function waitForMutations(
  marker: string,
  expected: number,
  timeoutMs: number,
  subjects: Subjects,
): Promise<void> {
  const started = Date.now();
  const deadline = started + timeoutMs;
  let lastReport = 0;
  const failingSince = new Map<string, number>();
  for (;;) {
    const rows = await mutations(marker, subjects);
    for (const row of rows) {
      if (row.is_done === 1 || row.latest_fail_reason === "") failingSince.delete(row.table);
      else if (!failingSince.has(row.table)) failingSince.set(row.table, Date.now());
    }
    const failed = rows.find(
      (row) => Date.now() - (failingSince.get(row.table) ?? Number.POSITIVE_INFINITY) > MUTATION_FAIL_GRACE_MS,
    );
    if (failed) {
      throw new Error(
        `A mutation of ${failed.table} has failed for ${MUTATION_FAIL_GRACE_MS / 60_000} minutes: ${redact(failed.latest_fail_reason, subjects).slice(0, 400)}`,
      );
    }
    const done = rows.filter((row) => row.is_done === 1).length;
    if (rows.length >= expected && done === rows.length) return;
    if (rows.length < expected && Date.now() - started > MUTATION_LOOKUP_MS) {
      throw new Error(
        `Only ${rows.length} of ${expected} mutations are in system.mutations. Check them on the server.`,
      );
    }
    if (Date.now() - lastReport >= 60_000) {
      const parts = rows.reduce((sum, row) => sum + row.parts_to_do, 0);
      process.stdout.write(`${done} of ${expected} mutations done, ${parts} parts left.\n`);
      lastReport = Date.now();
    }
    if (Date.now() > deadline) {
      throw new Error(
        "The mutations did not finish in time. They continue on the server. Run this command again without --apply later to check.",
      );
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}

async function verify(plans: readonly TablePlan[], subjects: Subjects): Promise<Map<string, number>> {
  let counts = await countRows(plans, subjects);
  for (let attempt = 1; attempt < VERIFY_ATTEMPTS && [...counts.values()].some((n) => n > 0); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, VERIFY_RETRY_MS));
    counts = await countRows(plans, subjects);
  }
  return counts;
}

async function main(): Promise<void> {
  const parsed = readScriptArguments({
    usage: USAGE,
    options: {
      "emails-file": { type: "string" },
      apply: { type: "boolean" },
      "delete-events": { type: "boolean" },
      "no-d1": { type: "boolean" },
      "timeout-minutes": { type: "string" },
    },
  });
  if (!parsed) return;
  const { values } = parsed;
  const path = values["emails-file"];
  if (!path) {
    process.stderr.write(`${USAGE}\n`);
    process.exitCode = 2;
    return;
  }
  const timeoutMinutes = Number(values["timeout-minutes"] ?? "180");
  if (!Number.isInteger(timeoutMinutes) || timeoutMinutes < 1)
    throw new Error("--timeout-minutes takes a whole number of 1 or more.");

  const emails = await readEmails(path);
  if (emails.length === 0) throw new Error("The file has no email.");
  const accountIds = values["no-d1"] ? [] : await d1AccountIds(emails);
  const byEmail = await profileIdsByEmail(emails, { emails, ids: accountIds });
  const subjects: Subjects = { emails, ids: [...new Set([...accountIds, ...byEmail])] };

  process.stdout.write(
    `${emails.length} emails: ${values["no-d1"] ? "D1 not read" : `${accountIds.length} accounts in D1`}, ${byEmail.length} OpenPanel profiles with these emails, ${subjects.ids.length} profile IDs in all.\n\n`,
  );

  const { plans, skipped } = await planTables(subjects, values["delete-events"] === true);
  const before = await countRows(plans, subjects);
  const keys = redisKeys(subjects.ids);
  const cached = await redis("EXISTS", keys, subjects);
  printPlan(plans, before);
  process.stdout.write(`\nRedis profile cache keys: ${cached}\n`);
  if (skipped.length > 0) {
    process.stdout.write(`Not changed (no text ID or email to match): ${skipped.join(", ")}\n`);
  }
  const pending = await mutations(MARKER_PREFIX, subjects, true);
  if (pending.length > 0) {
    process.stdout.write(
      `\n${pending.length} mutations of an earlier erase still run. The counts go down when they finish.\n`,
    );
  }

  const targets = plans.filter((plan) => (before.get(plan.table) ?? 0) > 0);
  if (values.apply && pending.length > 0) {
    throw new Error("Wait for the earlier mutations to finish, then run this command again.");
  }
  if (!values.apply) {
    process.stdout.write(
      targets.length + cached > 0
        ? "\nDry run: nothing changed. Run again with --apply to change the data.\n"
        : "\nNothing to change.\n",
    );
    return;
  }
  if (targets.length + cached === 0) {
    process.stdout.write("\nNothing to change.\n");
    return;
  }

  const marker = `${MARKER_PREFIX}${randomUUID()}`;
  let deleted = 0;
  try {
    for (const plan of targets) await clickHouseCommand(mutationSql(plan, marker), subjects);
    process.stdout.write(`\nStarted ${targets.length} mutations. Waiting for them to finish.\n`);
    await waitForMutations(marker, targets.length, timeoutMinutes * 60_000, subjects);
  } finally {
    deleted = await redis("DEL", keys, subjects);
  }
  const after = await verify(plans, subjects);
  process.stdout.write("\n");
  printPlan(plans, before, after);
  process.stdout.write(`\nRedis profile cache keys deleted: ${deleted}\n`);
  const left = [...after.values()].reduce((sum, n) => sum + n, 0);
  if (left > 0) {
    process.stdout.write(
      `\n${left} rows still match. Run the command again without --apply in a few minutes to check.\n`,
    );
    process.exitCode = 1;
    return;
  }
  process.stdout.write("\nDone. No row in OpenPanel matches these people.\n");
}

if (import.meta.main) {
  main().catch((error: unknown) => {
    process.stderr.write(`${redact(error instanceof Error ? error.message : String(error))}\n`);
    process.exitCode = 1;
  });
}

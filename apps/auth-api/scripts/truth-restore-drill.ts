import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build/truth-restore-drill");
const CLOUDFLARE = "https://api.cloudflare.com/client/v4";
const TEST_WORKER = "openbot-auth-api-test";
const TEST_API = "https://openbot-auth-api-test.internal9671.workers.dev";
const TEST_DATABASE = "openbot-auth-test";
const TEST_BILLING_DATABASE = "openbot-billing-test";
const PRODUCTION_DATABASES = new Set(["0cf7e5c1-63ad-4089-810a-e9eb67dd863d", "8c184820-1d86-43e4-9a6d-72b416465d85"]);
const ADMIN_SECRET = "SITE_OPERATIONS_ADMIN_TOKEN";
const HOST_STATE_VAR = "HOST_STATE_MODE";
const BILLING_MODE_VAR = "BILLING_D1_MODE";
const POLL_MS = 5_000;
const QUIET_MS = 70_000;
const ROLLOUT_LIMIT_MS = 120_000;
const SETTLE_LIMIT_MS = ROLLOUT_LIMIT_MS + QUIET_MS;
const TIME_INDEX_LIMIT_MS = 240_000;
const BEFORE_TIME_INDEX_MS = 29 * 24 * 60 * 60_000;
const BILLING_BASELINE_TABLES = ["credit_ledger", "credit_grants", "d1_migrations"];

interface Step {
  part: "setup" | "account-live" | "host-state" | "billing-d1" | "cleanup";
  name: string;
  ok: boolean;
  ms: number;
  at: string;
  detail: DynamicRecord;
}

interface Cloudflare {
  token: string;
  account: string;
}

interface ObjectState {
  tables: DynamicRecord;
  tableDigests: Record<string, string>;
  digest: string;
}

interface Inspect {
  bookmark: string;
  state: ObjectState;
}

interface Settled extends Inspect {
  stableFrom: number;
  stableTo: number;
  moves: DynamicRecord[];
}

interface Restore {
  target: string;
  undo: string;
  before: ObjectState;
  after: ObjectState;
}

interface Drill {
  run: string;
  userId: string;
  sessionToken: string;
  hostId: string;
  adminToken: string;
  billingTable: string;
}

const steps: Step[] = [];

function record(value: unknown): DynamicRecord {
  return isDynamicRecord(value) ? value : {};
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function log(line: string): void {
  process.stdout.write(`${line}\n`);
}

function cloudflareEnvironment(): Cloudflare {
  const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
  const account = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  if (!token || !account)
    throw new Error("Load CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID with dotenvx from .env.production.");
  if (token.startsWith("encrypted:")) throw new Error("CLOUDFLARE_API_TOKEN is not decrypted.");
  return { token, account };
}

async function cloudflare(environment: Cloudflare, path: string, init: RequestInit = {}): Promise<DynamicRecord> {
  const response = await fetch(`${CLOUDFLARE}/accounts/${environment.account}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${environment.token}`, ...init.headers },
  });
  const body = record(await response.json());
  if (body.success !== true) {
    const errors = list(body.errors).map((error) => `${record(error).code} ${text(record(error).message)}`);
    throw new Error(`Cloudflare ${path.split("?")[0]} failed with ${response.status}: ${errors.join("; ")}`);
  }
  return body;
}

async function databaseId(environment: Cloudflare, name: string): Promise<string> {
  const { result } = await cloudflare(environment, `/d1/database?name=${encodeURIComponent(name)}`);
  const id = text(record(list(result).find((entry) => record(entry).name === name)).uuid);
  if (!id) throw new Error(`The D1 database ${name} was not found.`);
  if (PRODUCTION_DATABASES.has(id)) throw new Error(`${name} has a production ID. Refusing.`);
  return id;
}

async function d1(environment: Cloudflare, database: string, sql: string): Promise<DynamicRecord[]> {
  const { result } = await cloudflare(environment, `/d1/database/${database}/query`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ sql }),
  });
  return list(result).flatMap((statement) => list(record(statement).results).map(record));
}

async function currentBookmark(environment: Cloudflare, database: string, at?: string): Promise<string> {
  const query = at ? `?timestamp=${encodeURIComponent(at)}` : "";
  return text(
    record((await cloudflare(environment, `/d1/database/${database}/time_travel/bookmark${query}`)).result).bookmark,
  );
}

async function timeTravelRestore(
  environment: Cloudflare,
  database: string,
  bookmark: string,
): Promise<{ bookmark: string; previous: string }> {
  const { result: value } = await cloudflare(
    environment,
    `/d1/database/${database}/time_travel/restore?bookmark=${encodeURIComponent(bookmark)}`,
    { method: "POST" },
  );
  const result = record(value);
  return { bookmark: text(result.bookmark), previous: text(result.previous_bookmark) };
}

function settingsPath(): string {
  return `/workers/scripts/${TEST_WORKER}/settings`;
}

async function workerBindings(environment: Cloudflare): Promise<DynamicRecord[]> {
  return list(record((await cloudflare(environment, settingsPath())).result).bindings).map(record);
}

function bindingText(bindings: DynamicRecord[], name: string): string {
  return text(bindings.find((binding) => binding.name === name)?.text);
}

function assertTestWorker(bindings: DynamicRecord[], main: string, billing: string): void {
  const id = (name: string) => text(bindings.find((binding) => binding.name === name)?.id);
  if (id("DB") !== main) throw new Error(`${TEST_WORKER} does not bind ${TEST_DATABASE}. Refusing.`);
  if (id("BILLING_DB") !== billing) throw new Error(`${TEST_WORKER} does not bind ${TEST_BILLING_DATABASE}. Refusing.`);
  if (bindingText(bindings, "TRUTH_OBJECT_RESTORE") !== "on")
    throw new Error(`${TEST_WORKER} does not have TRUTH_OBJECT_RESTORE=on. Deploy the test Worker first.`);
  if (bindingText(bindings, BILLING_MODE_VAR) !== "off")
    throw new Error(`${TEST_WORKER} has ${BILLING_MODE_VAR} on. A billing restore can lose its copy writes. Refusing.`);
  if (bindings.some((binding) => binding.name === ADMIN_SECRET))
    throw new Error(`${TEST_WORKER} already has ${ADMIN_SECRET}. Another drill can be running. Refusing.`);
}

async function setWorkerVar(environment: Cloudflare, name: string, value: string): Promise<void> {
  const before = await workerBindings(environment);
  const bindings = before.map((binding) =>
    binding.name === name ? { type: "plain_text", name, text: value } : { type: "inherit", name: text(binding.name) },
  );
  const form = new FormData();
  form.set("settings", new Blob([JSON.stringify({ bindings })], { type: "application/json" }));
  await cloudflare(environment, settingsPath(), { method: "PATCH", body: form });
  const after = await workerBindings(environment);
  const others = (list: DynamicRecord[]) => list.filter((binding) => binding.name !== ADMIN_SECRET).length;
  if (others(after) !== others(before) || bindingText(after, name) !== value)
    throw new Error(`The ${name} change did not apply cleanly.`);
}

async function putAdminSecret(environment: Cloudflare, value: string): Promise<void> {
  await cloudflare(environment, `/workers/scripts/${TEST_WORKER}/secrets`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: ADMIN_SECRET, text: value, type: "secret_text" }),
  });
}

async function deleteAdminSecret(environment: Cloudflare): Promise<void> {
  await cloudflare(environment, `/workers/scripts/${TEST_WORKER}/secrets/${ADMIN_SECRET}`, { method: "DELETE" });
}

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}

function secretToken(): string {
  return randomBytes(32).toString("base64url");
}

async function restoreRoute(drill: Drill, body: DynamicRecord): Promise<{ status: number; body: DynamicRecord }> {
  const response = await fetch(`${TEST_API}/v2/admin/truth-objects`, {
    method: "POST",
    headers: { authorization: `Bearer ${drill.adminToken}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: response.status, body: record(await response.json().catch(() => ({}))) };
}

function objectState(value: unknown): ObjectState {
  const state = record(value);
  const tableDigests = Object.fromEntries(
    Object.entries(record(state.tableDigests)).map(([name, digest]) => [name, text(digest)]),
  );
  return { tables: record(state.tables), tableDigests, digest: text(state.digest) };
}

function changedTables(before: ObjectState, after: ObjectState): string[] {
  const names = new Set([...Object.keys(before.tableDigests), ...Object.keys(after.tableDigests)]);
  return [...names].filter((name) => before.tableDigests[name] !== after.tableDigests[name]).sort();
}

async function inspect(drill: Drill, object: string, name: string, at?: string): Promise<Inspect | null> {
  const result = await restoreRoute(drill, { object, name, action: "inspect", ...(at ? { at } : {}) });
  if (result.status !== 200) return null;
  return { bookmark: text(result.body.bookmark), state: objectState(result.body.state) };
}

async function restore(drill: Drill, object: string, name: string, target: DynamicRecord): Promise<Restore> {
  const result = await restoreRoute(drill, { object, name, action: "restore", ...target });
  if (result.status !== 200)
    throw new Error(`Restore failed with ${result.status} ${text(record(result.body.error).code)}`);
  return {
    target: text(result.body.target),
    undo: text(result.body.undo),
    before: objectState(result.body.before),
    after: objectState(result.body.after),
  };
}

async function step<A>(
  part: Step["part"],
  name: string,
  action: () => Promise<{ ok: boolean; value: A; detail: DynamicRecord }>,
): Promise<A> {
  const started = performance.now();
  const at = new Date().toISOString();
  try {
    const { ok, value, detail } = await action();
    steps.push({ part, name, ok, ms: Math.round(performance.now() - started), at, detail });
    log(`${ok ? "PASS" : "FAIL"} ${part} ${name} ${Math.round(performance.now() - started)} ms`);
    return value;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    steps.push({ part, name, ok: false, ms: Math.round(performance.now() - started), at, detail: { error: message } });
    log(`FAIL ${part} ${name}: ${message}`);
    throw error;
  }
}

async function poll<A>(limitMs: number, read: () => Promise<A | null>): Promise<A | null> {
  const deadline = Date.now() + limitMs;
  for (;;) {
    const value = await read();
    if (value !== null || Date.now() > deadline) return value;
    await new Promise((done) => setTimeout(done, POLL_MS));
  }
}

async function apiStatus(drill: Drill, method: string, path: string, body?: DynamicRecord): Promise<number> {
  const response = await fetch(`${TEST_API}${path}`, {
    method,
    headers: { authorization: `Bearer ${drill.sessionToken}`, "content-type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  await response.body?.cancel();
  return response.status;
}

function short(bookmark: string): string {
  return bookmark.slice(0, 26);
}

function sameBookmark(bookmark: string, expected: string): boolean {
  return bookmark === expected;
}

function sameD1Lineage(bookmark: string, expected: string): boolean {
  const [lineage, frame] = bookmark.split("-");
  const [expectedLineage, expectedFrame] = expected.split("-");
  if (!lineage || !frame || !expectedFrame || lineage !== expectedLineage) return false;
  return Number.parseInt(frame, 16) >= Number.parseInt(expectedFrame, 16);
}

async function settle(read: () => Promise<Inspect | null>, first: Inspect): Promise<Settled> {
  const moves: DynamicRecord[] = [];
  let current = first;
  let stableFrom = Date.now();
  const deadline = stableFrom + SETTLE_LIMIT_MS;
  for (;;) {
    await new Promise((done) => setTimeout(done, POLL_MS));
    const next = await read();
    const now = Date.now();
    if (now > deadline)
      throw new Error(
        `The object did not stay unchanged for ${QUIET_MS / 1000} s within ${SETTLE_LIMIT_MS / 1000} s (${moves.length} changes).`,
      );
    if (next === null) continue;
    if (next.bookmark !== current.bookmark || next.state.digest !== current.state.digest) {
      moves.push({
        at: new Date(now).toISOString(),
        bookmark: short(next.bookmark),
        tables: changedTables(current.state, next.state),
      });
      current = next;
      stableFrom = now;
    } else if (now - stableFrom >= QUIET_MS) {
      return { ...current, stableFrom, stableTo: now, moves };
    }
  }
}

function settledDetail(value: Settled): DynamicRecord {
  return {
    bookmark: short(value.bookmark),
    digest: value.state.digest,
    tables: value.state.tables,
    quietMs: value.stableTo - value.stableFrom,
    movesAfterFirstChange: value.moves,
  };
}

async function inspectSettled(part: Step["part"], name: string, read: () => Promise<Inspect | null>): Promise<Settled> {
  return step(part, name, async () => {
    const first = await poll(ROLLOUT_LIMIT_MS, read);
    if (first === null) throw new Error("inspect failed");
    const value = await settle(read, first);
    return { ok: true, value, detail: settledDetail(value) };
  });
}

async function writeAndInspect(
  part: Step["part"],
  name: string,
  write: () => Promise<number>,
  read: () => Promise<Inspect | null>,
  previous: Inspect,
): Promise<Settled> {
  return step(part, name, async () => {
    const statuses: number[] = [];
    const changed = await poll(ROLLOUT_LIMIT_MS, async () => {
      statuses.push(await write());
      const current = await read();
      return current && current.state.digest !== previous.state.digest ? current : null;
    });
    if (changed === null) throw new Error(`the write did not change the object: ${statuses.join()}`);
    const value = await settle(read, changed);
    return {
      ok: statuses.every((status) => status >= 200 && status < 300),
      value,
      detail: { statuses, firstChange: changedTables(previous.state, changed.state), ...settledDetail(value) },
    };
  });
}

async function waitForTimeIndex(
  part: Step["part"],
  times: () => string[],
  read: (at: string) => Promise<string | null>,
  expected: string,
  same: (bookmark: string, expected: string) => boolean,
): Promise<string> {
  return step(part, "time index covers the last write", async () => {
    let tried: DynamicRecord[] = [];
    const at = await poll(TIME_INDEX_LIMIT_MS, async () => {
      tried = [];
      for (const time of times()) {
        const bookmark = await read(time);
        tried.push({ at: time, bookmark: short(bookmark ?? "") });
        if (bookmark !== null && same(bookmark, expected)) return time;
      }
      return null;
    });
    return { ok: at !== null, value: at ?? "", detail: { at, bookmark: short(expected), tried } };
  });
}

function insideStableSpan(value: Settled): () => string[] {
  const iso = (time: number) => new Date(time).toISOString();
  return () => [
    iso(Math.round((value.stableFrom + value.stableTo) / 2)),
    iso(value.stableTo - 1_000),
    iso(Date.now() - 1_000),
  ];
}

function secondAgo(): string[] {
  return [new Date(Date.now() - 1_000).toISOString()];
}

async function timeBeforeIndex(drill: Drill, part: "account-live" | "host-state", name: string): Promise<void> {
  await step(part, "time before the time index gives invalid_time", async () => {
    const at = new Date(Date.now() - BEFORE_TIME_INDEX_MS).toISOString();
    const previous = await inspect(drill, part, name);
    const answers = await Promise.all(
      (["inspect", "restore"] as const).map(async (action) => {
        const result = await restoreRoute(drill, { object: part, name, action, at });
        return { action, status: result.status, code: text(record(result.body.error).code) };
      }),
    );
    const current = await inspect(drill, part, name);
    const unchanged =
      current !== null &&
      previous !== null &&
      current.bookmark === previous.bookmark &&
      current.state.digest === previous.state.digest &&
      JSON.stringify(current.state.tables) === JSON.stringify(previous.state.tables);
    return {
      ok: unchanged && answers.every((answer) => answer.status === 400 && answer.code === "invalid_time"),
      value: null,
      detail: { at, answers, unchanged, digest: current?.state.digest ?? null },
    };
  });
}

async function objectDrill(
  drill: Drill,
  part: "account-live" | "host-state",
  name: string,
  write: (index: number) => Promise<number>,
): Promise<void> {
  const read = () => inspect(drill, part, name);
  const s0 = await inspectSettled(part, "inspect S0", read);
  const s1 = await writeAndInspect(part, "write 1 and inspect S1", () => write(1), read, s0);
  await timeBeforeIndex(drill, part, name);
  const s2 = await writeAndInspect(part, "write 2 and inspect S2", () => write(2), read, s1);
  const at = await waitForTimeIndex(
    part,
    insideStableSpan(s2),
    async (time) => (await inspect(drill, part, name, time))?.bookmark ?? null,
    s2.bookmark,
    sameBookmark,
  );
  const s3 = await writeAndInspect(part, "write 3 and inspect S3", () => write(3), read, s2);
  const byTime = await step(part, "restore by time to S2", async () => {
    const value = await restore(drill, part, name, { at });
    return {
      ok: value.target === s2.bookmark && value.after.digest === s2.state.digest,
      value,
      detail: {
        at,
        target: short(value.target),
        undo: short(value.undo),
        before: value.before.digest,
        beforeIsS3: value.before.digest === s3.state.digest,
        after: value.after.digest,
      },
    };
  });
  await step(part, "restore by bookmark to S1", async () => {
    const value = await restore(drill, part, name, { bookmark: s1.bookmark });
    return {
      ok: value.after.digest === s1.state.digest,
      value,
      detail: { target: short(value.target), undo: short(value.undo), after: value.after.digest },
    };
  });
  await step(part, "restore the first undo to the state before it", async () => {
    const value = await restore(drill, part, name, { bookmark: byTime.undo });
    return {
      ok: value.after.digest === byTime.before.digest,
      value,
      detail: {
        target: short(value.target),
        undo: short(value.undo),
        after: value.after.digest,
        isS3: value.after.digest === s3.state.digest,
      },
    };
  });
  await step(part, "write after the restores", async () => {
    const status = await write(4);
    return { ok: status >= 200 && status < 300, value: status, detail: { status } };
  });
}

async function billingCounts(environment: Cloudflare, database: string): Promise<DynamicRecord> {
  const sql = `SELECT ${BILLING_BASELINE_TABLES.map((table) => `(SELECT count(*) FROM ${table}) AS ${table}`).join(", ")}`;
  return (await d1(environment, database, sql))[0] ?? {};
}

async function drillSteps(environment: Cloudflare, database: string, table: string): Promise<number[]> {
  const exists = await d1(environment, database, `SELECT count(*) AS n FROM sqlite_master WHERE name = '${table}'`);
  if (exists[0]?.n !== 1) return [];
  return (await d1(environment, database, `SELECT step FROM ${table} ORDER BY step`)).map((row) => Number(row.step));
}

async function billingDrill(environment: Cloudflare, database: string, drill: Drill): Promise<void> {
  const part = "billing-d1";
  const table = drill.billingTable;
  const b0 = await step(part, "record B0 and baseline counts", async () => {
    const bookmark = await currentBookmark(environment, database);
    const counts = await billingCounts(environment, database);
    return { ok: bookmark !== "", value: { bookmark, counts }, detail: { bookmark: short(bookmark), counts } };
  });
  const b1 = await step(part, "make the drill table, write step 1, record B1", async () => {
    await d1(environment, database, `CREATE TABLE ${table} (step INTEGER PRIMARY KEY, at INTEGER NOT NULL)`);
    await d1(environment, database, `INSERT INTO ${table} VALUES (1, ${Date.now()})`);
    const bookmark = await currentBookmark(environment, database);
    return { ok: bookmark !== b0.bookmark, value: bookmark, detail: { bookmark: short(bookmark) } };
  });
  const at = await waitForTimeIndex(
    part,
    secondAgo,
    (time) => currentBookmark(environment, database, time),
    b1,
    sameD1Lineage,
  );
  await step(part, "write step 2, record B2", async () => {
    await d1(environment, database, `INSERT INTO ${table} VALUES (2, ${Date.now()})`);
    const bookmark = await currentBookmark(environment, database);
    const rows = await drillSteps(environment, database, table);
    return { ok: rows.join() === "1,2", value: bookmark, detail: { bookmark: short(bookmark), rows } };
  });
  const undo = await step(part, "restore by time to B1", async () => {
    const target = await currentBookmark(environment, database, at);
    const value = await timeTravelRestore(environment, database, target);
    const rows = await drillSteps(environment, database, table);
    return {
      ok: sameD1Lineage(target, b1) && rows.join() === "1",
      value: value.previous,
      detail: { at, target: short(target), previous: short(value.previous), rows },
    };
  });
  const lastOwn = await step(part, "restore the previous_bookmark", async () => {
    const value = await timeTravelRestore(environment, database, undo);
    const rows = await drillSteps(environment, database, table);
    const bookmark = await currentBookmark(environment, database);
    return { ok: rows.join() === "1,2", value: bookmark, detail: { previous: short(value.previous), rows } };
  });
  await step(part, "time index after a restore", async () => {
    const time = new Date(Date.now() - 1_000).toISOString();
    const bookmark = await currentBookmark(environment, database, time);
    return {
      ok: true,
      value: bookmark,
      detail: { at: time, bookmark: short(bookmark), current: short(lastOwn), same: bookmark === lastOwn },
    };
  });
  await step(part, "restore to B0", async () => {
    const now = await currentBookmark(environment, database);
    if (now !== lastOwn) {
      await d1(environment, database, `DROP TABLE IF EXISTS ${table}`);
      return {
        ok: false,
        value: null,
        detail: { reason: "another write came after the drill; dropped the table only" },
      };
    }
    const value = await timeTravelRestore(environment, database, b0.bookmark);
    const rows = await drillSteps(environment, database, table);
    const counts = await billingCounts(environment, database);
    const same = JSON.stringify(counts) === JSON.stringify(b0.counts);
    return {
      ok: rows.length === 0 && same,
      value: null,
      detail: { previous: short(value.previous), tableGone: rows.length === 0, counts },
    };
  });
}

interface Touched {
  seeded: boolean;
  secret: boolean;
  hostMode: string | null;
}

function newDrill(): Drill {
  const run = randomBytes(4).toString("hex");
  return {
    run,
    userId: `restore-drill-${run}`,
    sessionToken: secretToken(),
    hostId: randomUUID(),
    adminToken: secretToken(),
    billingTable: `truth_restore_drill_${run}`,
  };
}

async function seed(environment: Cloudflare, main: string, drill: Drill): Promise<void> {
  const now = Date.now();
  const user = drill.userId;
  await d1(
    environment,
    main,
    `INSERT INTO users (id, identity_key, email, name, created_at, updated_at) VALUES ('${user}', 'email:${user}@example.test', '${user}@example.test', 'Drill 0', ${now}, ${now})`,
  );
  await d1(
    environment,
    main,
    `INSERT INTO auth_sessions (id, user_id, token_hash, expires_at, created_at, last_used_at) VALUES ('${user}-a', '${user}', '${tokenHash(drill.sessionToken)}', ${now + 86_400_000}, ${now}, ${now})`,
  );
  await d1(
    environment,
    main,
    `INSERT INTO remote_hosts (host_id, owner_user_id, name, machine_token_hash, created_at, updated_at) VALUES ('${drill.hostId}', '${user}', 'Restore drill', '${tokenHash(secretToken())}', ${now}, ${now})`,
  );
  await d1(
    environment,
    main,
    `INSERT INTO remote_memberships (membership_id, host_id, user_id, role, status, created_at, updated_at) VALUES ('${user}-m', '${drill.hostId}', '${user}', 'owner', 'active', ${now}, ${now})`,
  );
}

async function setup(environment: Cloudflare, main: string, billing: string, drill: Drill, touched: Touched) {
  await step("setup", "guard, seed and enable", async () => {
    const bindings = await workerBindings(environment);
    assertTestWorker(bindings, main, billing);
    touched.seeded = true;
    await seed(environment, main, drill);
    touched.secret = true;
    await putAdminSecret(environment, drill.adminToken);
    const hostMode = bindingText(bindings, HOST_STATE_VAR);
    touched.hostMode = hostMode;
    await setWorkerVar(environment, HOST_STATE_VAR, "write");
    const ready = await poll(ROLLOUT_LIMIT_MS, async () =>
      (await restoreRoute(drill, { object: "account-live", name: drill.userId, action: "inspect" })).status === 200
        ? true
        : null,
    );
    return {
      ok: ready === true,
      value: null,
      detail: { userId: drill.userId, hostId: drill.hostId, previousHostStateMode: hostMode },
    };
  });
}

async function cleanup(environment: Cloudflare, main: string, billing: string, drill: Drill, touched: Touched) {
  await step("cleanup", "remove drill data and settings", async () => {
    if (touched.seeded) {
      await d1(environment, main, `DELETE FROM users WHERE id = '${drill.userId}'`);
      await d1(environment, billing, `DROP TABLE IF EXISTS ${drill.billingTable}`);
    }
    if (touched.secret) await deleteAdminSecret(environment);
    if (touched.hostMode !== null) await setWorkerVar(environment, HOST_STATE_VAR, touched.hostMode);
    const left = await d1(
      environment,
      main,
      `SELECT (SELECT count(*) FROM users WHERE id = '${drill.userId}') AS users, (SELECT count(*) FROM remote_hosts WHERE host_id = '${drill.hostId}') AS hosts`,
    );
    const bindings = await workerBindings(environment);
    const clean =
      left[0]?.users === 0 &&
      left[0]?.hosts === 0 &&
      (!touched.secret || !bindings.some((binding) => binding.name === ADMIN_SECRET)) &&
      (touched.hostMode === null || bindingText(bindings, HOST_STATE_VAR) === touched.hostMode);
    return { ok: clean, value: null, detail: { left: left[0] ?? {}, hostStateMode: touched.hostMode } };
  });
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function main(): Promise<void> {
  const environment = cloudflareEnvironment();
  const main = await databaseId(environment, TEST_DATABASE);
  const billing = await databaseId(environment, TEST_BILLING_DATABASE);
  const started = new Date().toISOString();
  const drill = newDrill();
  const touched: Touched = { seeded: false, secret: false, hostMode: null };
  let failure: string | null = null;
  try {
    await setup(environment, main, billing, drill, touched);
    await objectDrill(drill, "account-live", drill.userId, (index) =>
      apiStatus(drill, "PATCH", "/v1/me/profile", { name: `Drill ${index}` }),
    );
    await objectDrill(drill, "host-state", drill.hostId, () =>
      apiStatus(drill, "DELETE", `/v2/remote/hosts/${drill.hostId}/logo`),
    );
    await billingDrill(environment, billing, drill);
  } catch (error) {
    failure = message(error);
  } finally {
    await cleanup(environment, main, billing, drill, touched).catch((error: unknown) => {
      failure ??= message(error);
    });
  }
  const parts = ["account-live", "host-state", "billing-d1"].map((part) => {
    const partSteps = steps.filter((entry) => entry.part === part);
    return {
      part,
      ok: partSteps.length > 0 && partSteps.every((entry) => entry.ok),
      restoreMs: Object.fromEntries(
        partSteps.filter((entry) => entry.name.startsWith("restore")).map((entry) => [entry.name, entry.ms]),
      ),
    };
  });
  const ok = failure === null && steps.every((entry) => entry.ok);
  const report = {
    startedAt: started,
    finishedAt: new Date().toISOString(),
    worker: TEST_WORKER,
    databases: { main: TEST_DATABASE, billing: TEST_BILLING_DATABASE },
    run: drill.run,
    ok,
    failure,
    parts,
    steps,
  };
  await mkdir(OUT, { recursive: true });
  const out = join(OUT, "report.json");
  await writeFile(out, `${JSON.stringify(report, null, 2)}\n`);
  log(`Report: ${out}`);
  if (!ok) process.exitCode = 1;
}

await main();

import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import WebSocket from "ws";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = resolve(ROOT, ".openbot-build/session-truth-load");
const STATE = resolve(OUT, "state.json");
const REPORT = resolve(OUT, "report.json");
const TEST_WORKER = "openbot-auth-api-test";
const TEST_OBJECTS_WORKER = "openbot-auth-api-test-objects";
const TEST_DATABASE = "openbot-auth-test";
const API = "https://openbot-auth-api-test.internal9671.workers.dev";
const CLOUDFLARE = "https://api.cloudflare.com/client/v4";
const MODE_VAR = "SESSION_TRUTH_MODE";
const RESTORED_MODE = "off";
const IN_FLIGHT_LIMIT = 800;
const LIVE_HOLD_MS = 2_000;
const STOP_ERROR_RATE = 0.05;
const SINGLE_ROUTE_RATE = 3_000;
const LIVE_ROUTE_RATE = 600;
const WARM_RATE = 1_000;
const DEFAULT_STEPS = [6_000, 12_000, 24_000, 36_000, 48_000];
const DEFAULT_USERS = 300;
const DEFAULT_COLD_USERS = 2_000;
const COLD_LAST_USED_AGE_MS = 2 * 86_400_000;
const HOSTS_PER_USER = 3;
const CLEANUP_SYNC_TIMEOUT_MS = 5 * 60_000;
const CHANGE_LIST_REFRESH_MS = 75_000;
const ANALYTICS_LAG_MS = 4 * 60_000;
const ANALYTICS_ATTEMPTS = 3;
const ANALYTICS_RETRY_MS = 30_000;
const PRODUCTION_PEAK_D1_PER_MINUTE = 24_000;
const PRODUCTION_SCALE = 10;
const MAXIMUM_RUN_MS = 15 * 60_000;

const SEEDED_KEYS = {
  users: "id",
  auth_sessions: "id",
  remote_hosts: "host_id",
  remote_memberships: "membership_id",
  remote_sessions: "session_id",
};

const logger = createOpenBotLogger("session-truth-load-e2e");

type Route = "issue" | "me" | "hosts" | "sessionTicket" | "hostTicket" | "live";
type Mode = "compare" | "read";

const ROUTES: Route[] = ["issue", "me", "hosts", "sessionTicket", "hostTicket", "live"];
const PRODUCTION_MIX: Record<Route, number> = {
  issue: 32,
  sessionTicket: 30,
  hosts: 17,
  me: 9,
  hostTicket: 4,
  live: 3,
};

interface LoadUser {
  id: string;
  sessionToken: string;
  sessionId: string;
  accessToken: string | null;
}

interface LoadHost {
  id: string;
  machineToken: string;
}

interface LoadState {
  run: string;
  createdAt: number;
  users: LoadUser[];
  cold: Partial<Record<Mode, LoadUser[]>>;
  hosts: LoadHost[];
  progressBefore: string[];
}

type Pool = "seeded" | "cold";

interface Phase {
  name: string;
  mode: Mode;
  rate: number;
  weights: Partial<Record<Route, number>>;
  pool: Pool;
  startedAt: number;
  endedAt: number;
}

interface PhaseResult {
  name: string;
  mode: Mode;
  targetPerMinute: number;
  startedAt: string;
  sent: number;
  skipped: number;
  statuses: Record<string, number>;
  failures: Record<string, number>;
  routes: Partial<Record<Route, { sent: number; ok: number; p50: number; p99: number }>>;
  stopReason: string | null;
}

interface CloudflareEnvironment {
  token: string;
  account: string;
}

function cloudflareEnvironment(): CloudflareEnvironment {
  const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
  const account = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  if (!token || !account)
    throw new Error("Load CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID with dotenvx from .env.production.");
  if (token.startsWith("encrypted:")) throw new Error("CLOUDFLARE_API_TOKEN is not decrypted.");
  return { token, account };
}

function record(value: unknown): DynamicRecord {
  return isDynamicRecord(value) ? value : {};
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function number(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

async function cloudflare(
  environment: CloudflareEnvironment,
  path: string,
  init: RequestInit = {},
): Promise<DynamicRecord> {
  const response = await fetch(`${CLOUDFLARE}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${environment.token}`, ...init.headers },
  });
  const body = record(await response.json());
  if (body.success !== true) {
    const errors = list(body.errors).map((error) => `${number(record(error).code)} ${text(record(error).message)}`);
    throw new Error(`Cloudflare ${path.split("?")[0]} failed with ${response.status}: ${errors.join("; ")}`);
  }
  return body;
}

async function databaseId(environment: CloudflareEnvironment): Promise<string> {
  const { result } = await cloudflare(
    environment,
    `/accounts/${environment.account}/d1/database?name=${encodeURIComponent(TEST_DATABASE)}`,
  );
  const match = list(result).find((entry) => record(entry).name === TEST_DATABASE);
  const id = text(record(match).uuid);
  if (!id) throw new Error(`The D1 database ${TEST_DATABASE} was not found.`);
  return id;
}

async function d1(environment: CloudflareEnvironment, database: string, sql: string): Promise<DynamicRecord[]> {
  const { result } = await cloudflare(environment, `/accounts/${environment.account}/d1/database/${database}/query`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ sql }),
  });
  return list(result).flatMap((statement) => list(record(statement).results).map(record));
}

function settingsPath(environment: CloudflareEnvironment): string {
  return `/accounts/${environment.account}/workers/scripts/${TEST_WORKER}/settings`;
}

async function workerBindings(environment: CloudflareEnvironment): Promise<DynamicRecord[]> {
  return list(record((await cloudflare(environment, settingsPath(environment))).result).bindings).map(record);
}

function assertTestWorker(bindings: DynamicRecord[], database: string): void {
  const db = bindings.find((binding) => binding.name === "DB");
  if (text(db?.id) !== database)
    throw new Error(`${TEST_WORKER} does not bind ${TEST_DATABASE}. Refusing to continue.`);
  const environment = bindings.find((binding) => binding.name === "OPENBOT_ENVIRONMENT");
  if (environment && text(environment.text) === "production") throw new Error("The Worker is production. Refusing.");
}

function bindingSignature(bindings: DynamicRecord[]): string[] {
  return bindings
    .map((binding) => `${text(binding.type)}:${text(binding.name)}:${text(binding.script_name)}:${text(binding.id)}`)
    .toSorted();
}

async function setSessionTruthMode(environment: CloudflareEnvironment, database: string, mode: string): Promise<void> {
  const before = await workerBindings(environment);
  assertTestWorker(before, database);
  const bindings = before.map((binding) =>
    binding.name === MODE_VAR
      ? { type: "plain_text", name: MODE_VAR, text: mode }
      : { type: "inherit", name: text(binding.name) },
  );
  const form = new FormData();
  form.set("settings", new Blob([JSON.stringify({ bindings })], { type: "application/json" }));
  await cloudflare(environment, settingsPath(environment), { method: "PATCH", body: form });
  const after = await workerBindings(environment);
  const lost = bindingSignature(before).filter((entry) => !bindingSignature(after).includes(entry));
  const value = text(after.find((binding) => binding.name === MODE_VAR)?.text);
  if (lost.length > 0 || value !== mode) throw new Error(`The ${MODE_VAR} change did not apply cleanly.`);
  logger.info("Session truth mode set", { worker: TEST_WORKER, mode });
}

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}

function secretToken(): string {
  return randomBytes(32).toString("base64url");
}

function quote(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

function chunks<T>(values: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(values.length / size) }, (_, index) =>
    values.slice(index * size, index * size + size),
  );
}

async function insertRows(
  environment: CloudflareEnvironment,
  database: string,
  table: string,
  columns: string[],
  rows: (string | number | null)[][],
): Promise<void> {
  for (const part of chunks(rows, 100)) {
    const values = part
      .map(
        (row) =>
          `(${row.map((cell) => (cell === null ? "NULL" : typeof cell === "number" ? String(cell) : quote(cell))).join(", ")})`,
      )
      .join(", ");
    await d1(environment, database, `INSERT INTO ${table} (${columns.join(", ")}) VALUES ${values}`);
  }
}

function writeState(state: LoadState): void {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(STATE, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600 });
}

function readState(): LoadState | null {
  if (!existsSync(STATE)) return null;
  const value = record(JSON.parse(readFileSync(STATE, "utf8")));
  const run = text(value.run);
  if (!/^[a-z0-9]+$/u.test(run)) throw new Error("The saved load state has no valid run ID.");
  return {
    run,
    createdAt: number(value.createdAt),
    users: [],
    cold: {},
    hosts: [],
    progressBefore: list(value.progressBefore).map(text),
  };
}

async function seedColdPool(
  environment: CloudflareEnvironment,
  database: string,
  prefix: string,
  mode: Mode,
  count: number,
  now: number,
): Promise<LoadUser[]> {
  const users: LoadUser[] = Array.from({ length: count }, (_, index) => ({
    id: `${prefix}-c${mode}-${index}`,
    sessionToken: secretToken(),
    sessionId: "",
    accessToken: null,
  }));
  if (users.length === 0) return users;
  await insertRows(
    environment,
    database,
    "users",
    ["id", "identity_key", "email", "name", "created_at", "updated_at"],
    users.map((user) => [user.id, `email:${user.id}@example.test`, `${user.id}@example.test`, user.id, now, now]),
  );
  const lastUsedAt = now - COLD_LAST_USED_AGE_MS;
  await insertRows(
    environment,
    database,
    "auth_sessions",
    ["id", "user_id", "token_hash", "expires_at", "created_at", "last_used_at"],
    users.map((user) => [
      `${user.id}-a`,
      user.id,
      tokenHash(user.sessionToken),
      now + 30 * 86_400_000,
      lastUsedAt,
      lastUsedAt,
    ]),
  );
  return users;
}

async function seed(
  environment: CloudflareEnvironment,
  database: string,
  userCount: number,
  coldCount: number,
  modes: Mode[],
): Promise<LoadState> {
  const run = randomBytes(4).toString("hex");
  const prefix = `load-${run}`;
  const now = Date.now();
  const progressBefore = (await d1(environment, database, "SELECT name FROM session_truth_progress")).map((row) =>
    text(row.name),
  );
  const users: LoadUser[] = Array.from({ length: userCount }, (_, index) => ({
    id: `${prefix}-u${index}`,
    sessionToken: secretToken(),
    sessionId: `${prefix}-s${index}`,
    accessToken: null,
  }));
  const hostCount = Math.max(1, Math.floor(userCount / 5));
  const hosts: LoadHost[] = Array.from({ length: hostCount }, (_, index) => ({
    id: `${prefix}-h${index}`,
    machineToken: secretToken(),
  }));
  const state: LoadState = { run, createdAt: now, users, cold: {}, hosts, progressBefore };
  writeState(state);
  await insertRows(
    environment,
    database,
    "users",
    ["id", "identity_key", "email", "name", "created_at", "updated_at"],
    users.map((user) => [user.id, `email:${user.id}@example.test`, `${user.id}@example.test`, user.id, now, now]),
  );
  await insertRows(
    environment,
    database,
    "auth_sessions",
    ["id", "user_id", "token_hash", "expires_at", "created_at", "last_used_at"],
    users.map((user) => [`${user.id}-a`, user.id, tokenHash(user.sessionToken), now + 30 * 86_400_000, now, now]),
  );
  await insertRows(
    environment,
    database,
    "remote_hosts",
    ["host_id", "owner_user_id", "name", "machine_token_hash", "created_at", "updated_at"],
    hosts.map((host, index) => [host.id, users[index]?.id ?? "", host.id, tokenHash(host.machineToken), now, now]),
  );
  const memberships = new Map<string, { id: string; hostIndex: number; userIndex: number }>();
  for (const userIndex of users.keys())
    for (const slot of Array.from({ length: HOSTS_PER_USER }, (_, index) => index)) {
      const hostIndex = userIndex < hostCount && slot === 0 ? userIndex : (userIndex + slot * 7) % hostCount;
      const id = `${prefix}-m${hostIndex}-${userIndex}`;
      if (!memberships.has(id)) memberships.set(id, { id, hostIndex, userIndex });
    }
  for (const hostIndex of hosts.keys()) {
    const id = `${prefix}-m${hostIndex}-${hostIndex}`;
    memberships.set(id, { id, hostIndex, userIndex: hostIndex });
  }
  const rows = [...memberships.values()];
  await insertRows(
    environment,
    database,
    "remote_memberships",
    ["membership_id", "host_id", "user_id", "role", "status", "created_at", "updated_at"],
    rows.map((row) => [
      row.id,
      `${prefix}-h${row.hostIndex}`,
      `${prefix}-u${row.userIndex}`,
      row.hostIndex === row.userIndex ? "owner" : "member",
      "active",
      now,
      now,
    ]),
  );
  const sessionMembership = new Map<number, { id: string; hostIndex: number }>();
  for (const row of rows) if (!sessionMembership.has(row.userIndex)) sessionMembership.set(row.userIndex, row);
  await insertRows(
    environment,
    database,
    "remote_sessions",
    ["session_id", "host_id", "user_id", "membership_id", "started_at", "expires_at", "auth_session_hash"],
    users.map((user, userIndex) => {
      const membership = sessionMembership.get(userIndex) ?? { id: "", hostIndex: 0 };
      return [
        user.sessionId,
        `${prefix}-h${membership.hostIndex}`,
        user.id,
        membership.id,
        now,
        now + 7 * 86_400_000,
        tokenHash(user.sessionToken),
      ];
    }),
  );
  for (const mode of modes) state.cold[mode] = await seedColdPool(environment, database, prefix, mode, coldCount, now);
  logger.info("Seeded load accounts", {
    run,
    users: users.length,
    coldUsersPerMode: coldCount,
    hosts: hosts.length,
    memberships: rows.length,
  });
  return state;
}

function percentile(values: number[], fraction: number): number {
  if (values.length === 0) return 0;
  const sorted = values.toSorted((left, right) => left - right);
  return Math.round(sorted[Math.min(sorted.length - 1, Math.floor(fraction * sorted.length))] ?? 0);
}

function pickRoute(weights: Partial<Record<Route, number>>): Route {
  const entries = ROUTES.map((route) => [route, weights[route] ?? 0] as const).filter(([, weight]) => weight > 0);
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = Math.random() * total;
  for (const [route, weight] of entries) {
    roll -= weight;
    if (roll < 0) return route;
  }
  return entries.at(-1)?.[0] ?? "me";
}

function randomItem<T>(values: T[]): T {
  const value = values[Math.floor(Math.random() * values.length)];
  if (value === undefined) throw new Error("The list is empty.");
  return value;
}

class PhaseRecorder {
  readonly latencies = new Map<Route, number[]>();
  readonly okCounts = new Map<Route, number>();
  readonly statuses = new Map<string, number>();
  readonly failures = new Map<string, number>();
  sent = 0;
  skipped = 0;
  bad = 0;
  blocked = 0;

  add(route: Route, status: number | string, startedAt: number, ok: boolean): void {
    const key = `${route}:${status}`;
    this.statuses.set(key, (this.statuses.get(key) ?? 0) + 1);
    const latencies = this.latencies.get(route) ?? [];
    latencies.push(performance.now() - startedAt);
    this.latencies.set(route, latencies);
    if (ok) this.okCounts.set(route, (this.okCounts.get(route) ?? 0) + 1);
    else this.bad += 1;
    if (status === 429 || status === "challenge") this.blocked += 1;
  }

  fail(route: Route, reason: string): void {
    const key = `${route}:${reason}`;
    this.failures.set(key, (this.failures.get(key) ?? 0) + 1);
    this.bad += 1;
  }

  result(phase: Phase, stopReason: string | null): PhaseResult {
    const routes: PhaseResult["routes"] = {};
    for (const [route, values] of this.latencies)
      routes[route] = {
        sent: values.length,
        ok: this.okCounts.get(route) ?? 0,
        p50: percentile(values, 0.5),
        p99: percentile(values, 0.99),
      };
    return {
      name: phase.name,
      mode: phase.mode,
      targetPerMinute: phase.rate,
      startedAt: new Date(phase.startedAt).toISOString(),
      sent: this.sent,
      skipped: this.skipped,
      statuses: Object.fromEntries(this.statuses),
      failures: Object.fromEntries(this.failures),
      routes,
      stopReason,
    };
  }
}

async function responseStatus(response: Response): Promise<number | "challenge"> {
  const type = response.headers.get("content-type") ?? "";
  const body = await response.text();
  if ((response.status === 403 || response.status === 503) && type.includes("text/html")) return "challenge";
  if (response.status === 429 && body.includes("1015")) return "challenge";
  return response.status;
}

async function httpRequest(
  route: Route,
  path: string,
  init: RequestInit,
  recorder: PhaseRecorder,
  onBody?: (body: DynamicRecord) => void,
): Promise<void> {
  const startedAt = performance.now();
  try {
    const response = await fetch(`${API}${path}`, init);
    if (onBody && response.ok) {
      onBody(record(await response.json()));
      recorder.add(route, response.status, startedAt, true);
      return;
    }
    const status = await responseStatus(response);
    recorder.add(route, status, startedAt, response.ok);
  } catch (error) {
    recorder.fail(route, error instanceof Error ? error.name : "error");
  }
}

function liveRequest(user: LoadUser, recorder: PhaseRecorder): Promise<void> {
  const startedAt = performance.now();
  return new Promise((resolveSocket) => {
    const socket = new WebSocket(`${API.replace("https://", "wss://")}/v1/live`, {
      headers: { authorization: `Bearer ${user.accessToken ?? ""}` },
      handshakeTimeout: 15_000,
    });
    let settled = false;
    const settle = () => {
      if (settled) return;
      settled = true;
      resolveSocket();
    };
    socket.once("open", () => {
      recorder.add("live", 101, startedAt, true);
      setTimeout(() => {
        socket.close(1000);
        settle();
      }, LIVE_HOLD_MS);
    });
    socket.once("unexpected-response", (_request, response) => {
      recorder.add("live", response.statusCode ?? 0, startedAt, false);
      socket.terminate();
      settle();
    });
    socket.once("error", (error) => {
      if (!settled) recorder.fail("live", error.name);
      settle();
    });
  });
}

function sendRequest(route: Route, user: LoadUser, state: LoadState, recorder: PhaseRecorder): Promise<void> {
  const bearer = { authorization: `Bearer ${user.accessToken ?? ""}` };
  switch (route) {
    case "issue":
      return httpRequest(
        route,
        "/v1/auth/access-token",
        { method: "POST", headers: { authorization: `Bearer ${user.sessionToken}` } },
        recorder,
        (body) => {
          const token = text(body.accessToken);
          if (token) user.accessToken = token;
        },
      );
    case "me":
      return httpRequest(route, "/v1/me", { headers: bearer }, recorder);
    case "hosts":
      return httpRequest(route, "/v2/remote/hosts/", { headers: bearer }, recorder);
    case "sessionTicket":
      return httpRequest(
        route,
        `/v2/remote/sessions/${encodeURIComponent(user.sessionId)}/ticket`,
        {
          method: "POST",
          headers: { ...bearer, "content-type": "application/json" },
          body: JSON.stringify({ clientPublicKey: randomBytes(32).toString("base64url") }),
        },
        recorder,
      );
    case "hostTicket": {
      const host = randomItem(state.hosts);
      return httpRequest(
        route,
        `/v2/remote/hosts/${encodeURIComponent(host.id)}/ticket`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ machineToken: host.machineToken }),
        },
        recorder,
      );
    }
    case "live":
      return liveRequest(user, recorder);
  }
}

async function issueAllAccessTokens(users: LoadUser[]): Promise<void> {
  const recorder = new PhaseRecorder();
  for (const part of chunks(users, 50)) {
    await Promise.all(
      part.map((user) =>
        httpRequest(
          "issue",
          "/v1/auth/access-token",
          { method: "POST", headers: { authorization: `Bearer ${user.sessionToken}` } },
          recorder,
          (body) => {
            const token = text(body.accessToken);
            if (token) user.accessToken = token;
          },
        ),
      ),
    );
  }
  const missing = users.filter((user) => !user.accessToken).length;
  if (missing > 0)
    throw new Error(
      `${missing} load accounts got no access token: ${JSON.stringify(Object.fromEntries(recorder.statuses))}`,
    );
}

function nextMinute(): number {
  return Math.ceil((Date.now() + 1_000) / 60_000) * 60_000;
}

async function waitUntil(time: number): Promise<void> {
  while (Date.now() < time)
    await new Promise((resolveWait) => setTimeout(resolveWait, Math.min(250, time - Date.now())));
}

function phaseUser(phase: Phase, state: LoadState, launched: number): LoadUser | undefined {
  if (phase.pool === "seeded") return randomItem(state.users);
  return state.cold[phase.mode]?.[launched - 1];
}

async function runPhase(phase: Phase, state: LoadState, stopOnErrors: boolean): Promise<PhaseResult> {
  const recorder = new PhaseRecorder();
  const pending = new Set<Promise<void>>();
  await waitUntil(phase.startedAt);
  let launched = 0;
  let stopReason: string | null = null;
  while (Date.now() < phase.endedAt && phase.rate > 0) {
    const due = Math.floor(((Date.now() - phase.startedAt) / 60_000) * phase.rate);
    while (launched < due) {
      launched += 1;
      const user = phaseUser(phase, state, launched);
      if (!user) continue;
      if (pending.size >= IN_FLIGHT_LIMIT) {
        recorder.skipped += 1;
        continue;
      }
      recorder.sent += 1;
      const request = sendRequest(pickRoute(phase.weights), user, state, recorder).finally(() =>
        pending.delete(request),
      );
      pending.add(request);
    }
    if (stopOnErrors && recorder.sent >= 200) {
      if (recorder.blocked > 0) stopReason = "cloudflare_block";
      else if (recorder.bad / recorder.sent > STOP_ERROR_RATE) stopReason = "error_rate";
      if (stopReason) break;
    }
    await new Promise((resolveTick) => setTimeout(resolveTick, 10));
  }
  await Promise.all(pending);
  const result = recorder.result(phase, stopReason);
  logger.info("Load phase finished", {
    phase: phase.name,
    mode: phase.mode,
    sent: result.sent,
    skipped: result.skipped,
    bad: recorder.bad,
    stopReason,
  });
  return result;
}

type PlannedPhase = Omit<Phase, "startedAt" | "endedAt">;

function modePhases(mode: Mode, options: LoadOptions): PlannedPhase[] {
  const single = (route: Route): PlannedPhase => ({
    name: `single:${route}`,
    mode,
    rate: route === "live" ? LIVE_ROUTE_RATE : SINGLE_ROUTE_RATE,
    weights: { [route]: 1 },
    pool: "seeded",
  });
  const cold = (route: Route): PlannedPhase => ({
    name: `cold:${route}`,
    mode,
    rate: options.cold,
    weights: { [route]: 1 },
    pool: "cold",
  });
  const idle = (name: string): PlannedPhase => ({ name, mode, rate: 0, weights: {}, pool: "seeded" });
  if (options.onlyCold) return [idle("idle"), cold("issue"), idle("settle"), cold("me")];
  const coldPhases = options.cold > 0;
  return [
    idle("idle"),
    ...(coldPhases ? [cold("issue")] : []),
    { name: "warm", mode, rate: WARM_RATE, weights: PRODUCTION_MIX, pool: "seeded" },
    ...(coldPhases ? [cold("me")] : []),
    single("issue"),
    single("me"),
    single("hosts"),
    single("sessionTicket"),
    single("hostTicket"),
    single("live"),
    ...options.steps.map(
      (rate): PlannedPhase => ({ name: `mix:${rate}`, mode, rate, weights: PRODUCTION_MIX, pool: "seeded" }),
    ),
  ];
}

async function runMode(mode: Mode, state: LoadState, options: LoadOptions): Promise<PhaseResult[]> {
  const plan = modePhases(mode, options);
  if (plan.length * 60_000 > MAXIMUM_RUN_MS) throw new Error("One mode run must stay under 15 minutes.");
  if (plan.some((phase) => phase.pool === "seeded" && phase.rate > 0)) await issueAllAccessTokens(state.users);
  const start = nextMinute();
  const results: PhaseResult[] = [];
  let rampStopped = false;
  for (const [index, entry] of plan.entries()) {
    const startedAt = start + index * 60_000;
    const phase: Phase = { ...entry, startedAt, endedAt: startedAt + 60_000 };
    if (rampStopped) break;
    const result = await runPhase(phase, state, entry.name.startsWith("mix:"));
    results.push(result);
    if (result.stopReason) rampStopped = true;
  }
  return results;
}

async function sessionTruthCounters(
  environment: CloudflareEnvironment,
  database: string,
): Promise<Record<string, number>> {
  const rows = await d1(
    environment,
    database,
    "SELECT day, kind, count FROM session_truth_counters WHERE day >= strftime('%Y-%m-%d', 'now', '-1 day')",
  );
  return Object.fromEntries(rows.map((row) => [`${text(row.day)}:${text(row.kind)}`, number(row.count)]));
}

function counterDelta(before: Record<string, number>, after: Record<string, number>): Record<string, number> {
  const delta: Record<string, number> = {};
  for (const [key, value] of Object.entries(after)) {
    const kind = key.slice(key.indexOf(":") + 1);
    const change = value - (before[key] ?? 0);
    if (change !== 0) delta[kind] = (delta[kind] ?? 0) + change;
  }
  return delta;
}

async function readDeletedSessions(users: LoadUser[]): Promise<Record<string, number>> {
  const recorder = new PhaseRecorder();
  for (const part of chunks(
    users.filter((user) => user.accessToken),
    100,
  ))
    await Promise.all(
      part.map((user) =>
        httpRequest("me", "/v1/me", { headers: { authorization: `Bearer ${user.accessToken ?? ""}` } }, recorder),
      ),
    );
  return { ...Object.fromEntries(recorder.statuses), ...Object.fromEntries(recorder.failures) };
}

async function waitForChangeFollow(
  environment: CloudflareEnvironment,
  database: string,
  target: number,
): Promise<"reached" | "late" | "not_running"> {
  const deadline = Date.now() + CLEANUP_SYNC_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const progress = await d1(environment, database, "SELECT cursor FROM session_truth_progress WHERE name = 'users'");
    if (progress.length === 0) return "not_running";
    if (Number(text(progress[0]?.cursor) || "0") >= target) return "reached";
    await new Promise((resolveWait) => setTimeout(resolveWait, 15_000));
  }
  return "late";
}

async function cleanup(
  environment: CloudflareEnvironment,
  database: string,
  state: Pick<LoadState, "run" | "progressBefore">,
  readModeUsers: LoadUser[],
): Promise<{ counts: Record<string, number>; changeFollow: string; deletedSessionReads: Record<string, number> }> {
  const prefix = `load-${state.run}-%`;
  const sequence = "SELECT COALESCE((SELECT seq FROM sqlite_sequence WHERE name = 'auth_session_changes'), 0) AS id";
  const before = number((await d1(environment, database, sequence))[0]?.id);
  await d1(environment, database, `DELETE FROM users WHERE id LIKE ${quote(prefix)}`);
  const target = number((await d1(environment, database, sequence))[0]?.id);
  logger.info("Deleted load accounts", { run: state.run, changeRowsAdded: target - before });
  let deletedSessionReads: Record<string, number> = {};
  if (readModeUsers.length > 0) {
    await new Promise((resolveWait) => setTimeout(resolveWait, CHANGE_LIST_REFRESH_MS));
    deletedSessionReads = await readDeletedSessions(readModeUsers);
    logger.info("Read deleted sessions in read mode", deletedSessionReads);
  }
  const changeFollow = await waitForChangeFollow(environment, database, target);
  if (changeFollow !== "reached") logger.warn("The user change follow did not reach the delete rows", { changeFollow });
  const counts: Record<string, number> = {};
  for (const [table, column] of Object.entries(SEEDED_KEYS)) {
    const rows = await d1(
      environment,
      database,
      `SELECT COUNT(*) AS n FROM ${table} WHERE ${column} LIKE ${quote(prefix)}`,
    );
    counts[table] = number(rows[0]?.n);
  }
  return { counts, changeFollow, deletedSessionReads };
}

async function removeNewProgressRows(
  environment: CloudflareEnvironment,
  database: string,
  progressBefore: string[],
): Promise<string[]> {
  const rows = await d1(environment, database, "SELECT name FROM session_truth_progress");
  const added = rows.map((row) => text(row.name)).filter((name) => name && !progressBefore.includes(name));
  for (const name of added)
    await d1(environment, database, `DELETE FROM session_truth_progress WHERE name = ${quote(name)}`);
  return added;
}

interface MinuteMetrics {
  d1Read: number;
  d1Write: number;
  workerRequests: number;
  workerErrors: number;
  cpuP50: number;
  cpuP99: number;
  objectRequests: number;
  objectErrors: number;
}

async function analytics(
  environment: CloudflareEnvironment,
  database: string,
  from: number,
  to: number,
): Promise<Map<number, MinuteMetrics>> {
  const query = `query($account:String!,$from:Time!,$to:Time!,$database:String!,$worker:String!,$objects:String!){viewer{accounts(filter:{accountTag:$account}){
d1:d1AnalyticsAdaptiveGroups(limit:500,filter:{databaseId:$database,datetimeMinute_geq:$from,datetimeMinute_lt:$to}){sum{readQueries writeQueries}dimensions{datetimeMinute}}
worker:workersInvocationsAdaptive(limit:500,filter:{scriptName:$worker,datetimeMinute_geq:$from,datetimeMinute_lt:$to}){sum{requests errors}quantiles{cpuTimeP50 cpuTimeP99}dimensions{datetimeMinute}}
objects:durableObjectsInvocationsAdaptiveGroups(limit:500,filter:{scriptName:$objects,datetimeMinute_geq:$from,datetimeMinute_lt:$to}){sum{requests errors}dimensions{datetimeMinute}}
}}}`;
  const response = await fetch(`${CLOUDFLARE}/graphql`, {
    method: "POST",
    headers: { authorization: `Bearer ${environment.token}`, "content-type": "application/json" },
    body: JSON.stringify({
      query,
      variables: {
        account: environment.account,
        from: new Date(from).toISOString(),
        to: new Date(to).toISOString(),
        database,
        worker: TEST_WORKER,
        objects: TEST_OBJECTS_WORKER,
      },
    }),
  });
  const body = record(await response.json());
  if (list(body.errors).length > 0)
    throw new Error(`Cloudflare analytics failed: ${JSON.stringify(body.errors).slice(0, 400)}`);
  const account = record(list(record(record(body.data).viewer).accounts)[0]);
  const minutes = new Map<number, MinuteMetrics>();
  const minute = (group: DynamicRecord) => {
    const time = Date.parse(text(record(group.dimensions).datetimeMinute));
    const existing = minutes.get(time) ?? {
      d1Read: 0,
      d1Write: 0,
      workerRequests: 0,
      workerErrors: 0,
      cpuP50: 0,
      cpuP99: 0,
      objectRequests: 0,
      objectErrors: 0,
    };
    minutes.set(time, existing);
    return existing;
  };
  for (const group of list(account.d1).map(record)) {
    const entry = minute(group);
    entry.d1Read += number(record(group.sum).readQueries);
    entry.d1Write += number(record(group.sum).writeQueries);
  }
  for (const group of list(account.worker).map(record)) {
    const entry = minute(group);
    entry.workerRequests += number(record(group.sum).requests);
    entry.workerErrors += number(record(group.sum).errors);
    entry.cpuP50 = Math.max(entry.cpuP50, number(record(group.quantiles).cpuTimeP50));
    entry.cpuP99 = Math.max(entry.cpuP99, number(record(group.quantiles).cpuTimeP99));
  }
  for (const group of list(account.objects).map(record)) {
    const entry = minute(group);
    entry.objectRequests += number(record(group.sum).requests);
    entry.objectErrors += number(record(group.sum).errors);
  }
  return minutes;
}

async function analyticsAfterLag(
  environment: CloudflareEnvironment,
  database: string,
  from: number,
  to: number,
): Promise<{ minutes: Map<number, MinuteMetrics>; error: string | null }> {
  let error = "";
  for (let attempt = 1; attempt <= ANALYTICS_ATTEMPTS; attempt += 1) {
    try {
      return { minutes: await analytics(environment, database, from, to), error: null };
    } catch (cause) {
      error = cause instanceof Error ? cause.message : String(cause);
      logger.warn("Cloudflare analytics read failed", { attempt, error });
      if (attempt < ANALYTICS_ATTEMPTS) await waitUntil(Date.now() + ANALYTICS_RETRY_MS);
    }
  }
  return { minutes: new Map(), error };
}

function summarize(results: PhaseResult[], minutes: Map<number, MinuteMetrics>) {
  const empty: MinuteMetrics = {
    d1Read: 0,
    d1Write: 0,
    workerRequests: 0,
    workerErrors: 0,
    cpuP50: 0,
    cpuP99: 0,
    objectRequests: 0,
    objectErrors: 0,
  };
  const idle = new Map<Mode, MinuteMetrics>();
  for (const result of results)
    if (result.name === "idle") idle.set(result.mode, minutes.get(Date.parse(result.startedAt)) ?? empty);
  return results.map((result) => {
    const metrics = minutes.get(Date.parse(result.startedAt)) ?? empty;
    const baseline = idle.get(result.mode) ?? empty;
    const d1 = metrics.d1Read + metrics.d1Write;
    const loadD1 = Math.max(0, d1 - baseline.d1Read - baseline.d1Write);
    const loadRequests = Math.max(0, metrics.workerRequests - baseline.workerRequests);
    const okCount = Object.values(result.routes).reduce((sum, route) => sum + (route?.ok ?? 0), 0);
    const finished = Object.values(result.routes).reduce((sum, route) => sum + (route?.sent ?? 0), 0);
    const failures = Object.values(result.failures).reduce((sum, count) => sum + count, 0);
    return {
      ...result,
      cloudflare: metrics,
      d1QueriesPerMinute: d1,
      d1QueriesPerThousandRequests: loadRequests > 0 ? Math.round((loadD1 / loadRequests) * 10_000) / 10 : null,
      objectRequestsPerThousandRequests:
        loadRequests > 0
          ? Math.round((Math.max(0, metrics.objectRequests - baseline.objectRequests) / loadRequests) * 10_000) / 10
          : null,
      errorRate: result.sent > 0 ? Math.round(((finished + failures - okCount) / result.sent) * 10_000) / 10_000 : 0,
    };
  });
}

function mixAverage(rows: ReturnType<typeof summarize>, mode: Mode): number | null {
  const mixRows = rows.filter(
    (row) => row.mode === mode && row.name.startsWith("mix:") && row.d1QueriesPerThousandRequests !== null,
  );
  const requests = mixRows.reduce((sum, row) => sum + row.cloudflare.workerRequests, 0);
  if (requests === 0) return null;
  return (
    Math.round(
      (mixRows.reduce((sum, row) => sum + (row.d1QueriesPerThousandRequests ?? 0) * row.cloudflare.workerRequests, 0) /
        requests) *
        10,
    ) / 10
  );
}

function routeCost(
  rows: ReturnType<typeof summarize>,
  mode: Mode,
  kind: "single" | "cold",
): Partial<Record<Route, number | null>> {
  return Object.fromEntries(
    ROUTES.map((route) => [
      route,
      rows.find((row) => row.mode === mode && row.name === `${kind}:${route}`)?.d1QueriesPerThousandRequests ?? null,
    ]),
  );
}

interface LoadOptions {
  steps: number[];
  users: number;
  cold: number;
  onlyCold: boolean;
  modes: Mode[];
}

function readOptions(): LoadOptions {
  const value = (name: string) =>
    process.argv.find((argument) => argument.startsWith(`--${name}=`))?.slice(name.length + 3);
  const steps =
    value("steps")
      ?.split(",")
      .map((step) => Number.parseInt(step, 10)) ?? DEFAULT_STEPS;
  if (steps.some((step) => !Number.isInteger(step) || step < 100 || step > 60_000))
    throw new Error("Each step must be from 100 to 60000 requests per minute.");
  const users = Number.parseInt(value("users") ?? String(DEFAULT_USERS), 10);
  if (!Number.isInteger(users) || users < 10 || users > 1_000) throw new Error("--users must be from 10 to 1000.");
  const modes = (value("modes") ?? "compare,read")
    .split(",")
    .filter((mode): mode is Mode => mode === "compare" || mode === "read");
  if (modes.length === 0) throw new Error("--modes must name compare, read or both.");
  const cold = Number.parseInt(value("cold") ?? String(DEFAULT_COLD_USERS), 10);
  if (!Number.isInteger(cold) || cold < 0 || cold > 6_000) throw new Error("--cold must be from 0 to 6000.");
  const onlyCold = process.argv.includes("--only-cold");
  if (onlyCold && cold === 0) throw new Error("--only-cold needs --cold above 0.");
  return { steps, users, cold, onlyCold, modes };
}

async function runLoad(): Promise<void> {
  const environment = cloudflareEnvironment();
  const database = await databaseId(environment);
  assertTestWorker(await workerBindings(environment), database);
  if (readState()) throw new Error(`A load state exists at ${STATE}. Run the cleanup command first.`);
  const options = readOptions();
  const startedAt = Date.now();
  const countersBefore = await sessionTruthCounters(environment, database);
  const state = await seed(environment, database, options.users, options.cold, options.modes);
  const results: PhaseResult[] = [];
  const modeCounters: Partial<Record<Mode, Record<string, number>>> = {};
  let cleanupResult: Awaited<ReturnType<typeof cleanup>> = {
    counts: {},
    changeFollow: "not_started",
    deletedSessionReads: {},
  };
  let removedProgress: string[] = [];
  let failure: unknown = null;
  try {
    for (const mode of options.modes) {
      await setSessionTruthMode(environment, database, mode);
      const before = await sessionTruthCounters(environment, database);
      results.push(...(await runMode(mode, state, options)));
      modeCounters[mode] = counterDelta(before, await sessionTruthCounters(environment, database));
    }
  } catch (error) {
    failure = error;
    logger.error("The load run failed; cleaning up", toLogValue(error));
  } finally {
    try {
      const readModeUsers =
        options.modes.at(-1) === "read" ? [...state.users, ...Object.values(state.cold).flat()] : [];
      cleanupResult = await cleanup(environment, database, state, readModeUsers);
    } finally {
      await setSessionTruthMode(environment, database, RESTORED_MODE);
      removedProgress = await removeNewProgressRows(environment, database, state.progressBefore);
      rmSync(STATE, { force: true });
    }
  }
  const finishedAt = Date.now();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(
    REPORT,
    `${JSON.stringify({ run: state.run, analytics: "pending", cleanup: cleanupResult, phases: results }, null, 2)}\n`,
  );
  logger.info("Waiting for Cloudflare analytics", { minutes: ANALYTICS_LAG_MS / 60_000 });
  await waitUntil(finishedAt + ANALYTICS_LAG_MS);
  const { minutes, error: analyticsError } = await analyticsAfterLag(
    environment,
    database,
    Math.floor(startedAt / 60_000) * 60_000,
    finishedAt + 60_000,
  );
  const rows = summarize(results, minutes);
  const compare = mixAverage(rows, "compare");
  const read = mixAverage(rows, "read");
  const ratio = compare && read !== null ? read / compare : null;
  const reached = rows.reduce(
    (best, row) => (row.name.startsWith("mix:") && row.errorRate <= STOP_ERROR_RATE ? Math.max(best, row.sent) : best),
    0,
  );
  const report = {
    run: state.run,
    worker: TEST_WORKER,
    database: TEST_DATABASE,
    startedAt: new Date(startedAt).toISOString(),
    finishedAt: new Date(finishedAt).toISOString(),
    users: options.users,
    coldUsersPerMode: options.cold,
    onlyCold: options.onlyCold,
    hosts: state.hosts.length,
    totalRequestsSent: rows.reduce((sum, row) => sum + row.sent, 0),
    highestMixRequestsPerMinute: reached,
    d1QueriesPerThousandMixRequests: { compare, read, readToCompare: ratio },
    d1QueriesPerThousandByRoute: {
      compare: routeCost(rows, "compare", "single"),
      read: routeCost(rows, "read", "single"),
    },
    d1QueriesPerThousandColdCache: {
      compare: routeCost(rows, "compare", "cold"),
      read: routeCost(rows, "read", "cold"),
    },
    projectedD1QueriesPerMinuteAt10x: {
      compare: PRODUCTION_PEAK_D1_PER_MINUTE * PRODUCTION_SCALE,
      read: ratio === null ? null : Math.round(PRODUCTION_PEAK_D1_PER_MINUTE * PRODUCTION_SCALE * ratio),
    },
    sessionTruthCounters: modeCounters,
    countersOverRun: counterDelta(countersBefore, await sessionTruthCounters(environment, database)),
    cleanup: cleanupResult,
    removedProgressRows: removedProgress,
    restoredMode: RESTORED_MODE,
    failure: failure === null ? null : String(failure instanceof Error ? failure.message : failure),
    analyticsError,
    phases: rows,
  };
  mkdirSync(OUT, { recursive: true });
  writeFileSync(REPORT, `${JSON.stringify(report, null, 2)}\n`);
  logger.info("Load report written", {
    report: REPORT,
    compare,
    read,
    projectedRead: report.projectedD1QueriesPerMinuteAt10x.read,
  });
  if (failure) throw failure;
  const left = Object.entries(cleanupResult.counts).filter(([, count]) => count > 0);
  if (left.length > 0) throw new Error(`Load rows remain after cleanup: ${JSON.stringify(Object.fromEntries(left))}`);
}

async function runCleanup(): Promise<void> {
  const environment = cloudflareEnvironment();
  const database = await databaseId(environment);
  assertTestWorker(await workerBindings(environment), database);
  const state = readState();
  if (!state) throw new Error(`No load state exists at ${STATE}.`);
  await setSessionTruthMode(environment, database, "compare");
  try {
    logger.info("Cleanup finished", await cleanup(environment, database, state, []));
  } finally {
    await setSessionTruthMode(environment, database, RESTORED_MODE);
    await removeNewProgressRows(environment, database, state.progressBefore);
    rmSync(STATE, { force: true });
  }
}

const command = process.argv[2];
const work = command === "run" ? runLoad : command === "cleanup" ? runCleanup : null;
if (!work) {
  logger.error("Use run or cleanup.", { command });
  process.exitCode = 1;
} else {
  await work().catch((error: unknown) => {
    logger.error("Session truth load test failed.", toLogValue(error));
    process.exitCode = 1;
  });
}

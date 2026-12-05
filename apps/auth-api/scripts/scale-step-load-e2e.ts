import { execFile } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { build } from "esbuild";
import { type Unstable_DevWorker, unstable_dev } from "wrangler";
import WebSocket from "ws";
import type { D1CountRow, D1Name, ObjectCountRow, OutboundCountRow, ScaleCounts } from "./scale-step-worker";

const execute = promisify(execFile);
const ROOT = resolve(import.meta.dirname, "../../..");
const APP = join(ROOT, "apps", "auth-api");
const OUT = join(ROOT, ".openbot-build", "scale-step-load");
const WORK = join(OUT, "work");
const REPORT = join(OUT, "report.json");
const ENTRY = join(APP, "scripts", "scale-step-worker.ts");
const FILE_ROUTE_SHIM = join(APP, "scripts", "file-route-shim.ts");
const WRANGLER = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");
const ROUTE_HEADER = "X-Scale-Step-Route";
const OBJECTS_BUCKET = "objects";
const DAY_MS = 86_400_000;
const LIVE_HOLD_MS = 2_000;
const IN_FLIGHT_LIMIT = 400;
const HOSTS_PER_USER = 3;
const SETTLE_POLL_MS = 250;
const SETTLE_LIMIT_MS = 15_000;
const SCALE = 10;
const P99_LIMIT_MS = 1_000;
const NEUTRAL_HOST = "scale-step.invalid";
const HOST_VAR = /_(?:HOST|DOMAIN)$/u;
const TAIL_EVENTS = 10_355;
const PRODUCTION_PEAK = { requestsPerMinute: 13_200, mainPrimary: 14_350, mainAll: 23_200 };
const PEAK_VARS: Record<string, string> = {
  ACCOUNT_LIVE_MODE: "on",
  ACTIVITY_TRUTH_MODE: "off",
  AUTH_EVENT_PUSH: "off",
  BILLING_D1_COMPARE_SAMPLE: "4",
  BILLING_D1_MODE: "compare",
  BILLING_D1_REPLICA_READS: "off",
  BILLING_OBJECT_MODE: "off",
  HOST_TRUTH_MODE: "compare",
  HOST_TRUTH_SAMPLE: "1",
  HOST_TRUTH_SOURCE: "d1",
  SESSION_DIRECTORY_FILL: "off",
  SESSION_TRUTH_COMPARE_SAMPLE: "10",
  SESSION_TRUTH_MODE: "compare",
  SESSION_TRUTH_SOURCE: "d1",
  TICKET_TRUTH_MODE: "off",
  TRUTH_COUNTER_SINK: "d1",
  TRUTH_LOCAL_CACHE: "off",
};
const HALF_PLATEAU = { primary: 11_500, all: 22_000 };
const DEFAULT_REPLICA_PRIMARY_SHARE = 0.4;
const DEFAULT_STEPS = [10, 20, 40];
const LOCAL_SECRET_VARS = new Set([
  "REMOTE_TICKET_PRIVATE_JWK",
  "REMOTE_TICKET_PUBLIC_JWKS",
  "SITE_REPORT_HASH_SECRET",
  "EMAIL_SMTP_PASSWORD",
  "SKILLS_ADMIN_TOKEN",
  "REMOTE_AUTH_WEBHOOK_SECRET",
  "STRIPE_SECRET_KEY",
]);
const DEFAULT_STEP_SECONDS = 15;
const DEFAULT_USERS = 200;

type RouteName = "issue" | "sessionTicket" | "hosts" | "live" | "credits" | "hostTicket" | "me" | "creditsActivity";
type Role = "primary" | "replica" | "bookmark";

interface RouteWeight {
  readonly name: RouteName;
  readonly request: string;
  readonly tailEvents: number;
  readonly d1LogWeight: number | null;
}

const WEIGHTS: readonly RouteWeight[] = [
  { name: "issue", request: "POST /v1/auth/access-token", tailEvents: 1_353, d1LogWeight: 32 },
  { name: "sessionTicket", request: "POST /v2/remote/sessions/<id>/ticket", tailEvents: 1_332, d1LogWeight: 30 },
  { name: "hosts", request: "GET /v2/remote/hosts/", tailEvents: 845, d1LogWeight: 17 },
  { name: "credits", request: "GET /v1/me/credits", tailEvents: 300, d1LogWeight: null },
  { name: "live", request: "GET /v1/live (WebSocket, held 2 s)", tailEvents: 293, d1LogWeight: 3 },
  { name: "hostTicket", request: "POST /v2/remote/hosts/<id>/ticket", tailEvents: 200, d1LogWeight: 4 },
  { name: "me", request: "GET /v1/me", tailEvents: 171, d1LogWeight: 9 },
  { name: "creditsActivity", request: "GET /v1/me/credits/activity", tailEvents: 8, d1LogWeight: null },
];

const COVERED_EVENTS = WEIGHTS.reduce((sum, route) => sum + route.tailEvents, 0);

interface Options {
  readonly command: "run" | "cleanup";
  readonly overrides: Record<string, string>;
  readonly steps: number[];
  readonly stepSeconds: number;
  readonly users: number;
  readonly replicaPrimaryShare: number;
}

interface LoadUser {
  readonly id: string;
  readonly sessionToken: string;
  readonly sessionId: string;
  accessToken: string | null;
}

interface LoadHost {
  readonly id: string;
  readonly machineToken: string;
}

interface Seed {
  readonly prefix: string;
  readonly users: LoadUser[];
  readonly hosts: LoadHost[];
  readonly memberships: number;
}

interface Sample {
  readonly route: RouteName;
  readonly status: number;
  readonly ms: number;
  readonly overloaded: boolean;
}

type PerRole = Record<Role, number>;
type PerDatabase = Record<D1Name, PerRole>;

interface StepResult {
  readonly rps: number;
  readonly seconds: number;
  readonly requests: number;
  readonly errors: number;
  readonly overloaded: number;
  readonly statuses: Record<string, number>;
  readonly latencyMs: { p50: number; p99: number };
  readonly latencyByRouteMs: Record<string, { p50: number; p99: number; requests: number }>;
  readonly counts: ScaleCounts;
}

interface ProfileRun {
  readonly profile: string;
  readonly vars: Record<string, string>;
  readonly seed: { users: number; hosts: number; memberships: number };
  readonly steps: StepResult[];
}

function readOptions(argv: string[]): Options {
  const [command = "run", ...rest] = argv;
  if (command !== "run" && command !== "cleanup") throw new Error(`Unknown command ${command}. Use run or cleanup.`);
  const overrides: Record<string, string> = {};
  let steps = DEFAULT_STEPS;
  let stepSeconds = DEFAULT_STEP_SECONDS;
  let users = DEFAULT_USERS;
  let replicaPrimaryShare = DEFAULT_REPLICA_PRIMARY_SHARE;
  for (let index = 0; index < rest.length; index += 1) {
    const argument = rest[index] ?? "";
    if (argument === "--set" || argument.startsWith("--set=")) {
      const pair = argument === "--set" ? (rest[++index] ?? "") : argument.slice("--set=".length);
      const split = pair.indexOf("=");
      const key = pair.slice(0, split);
      if (split <= 0 || !/^[A-Z][A-Z0-9_]*$/u.test(key)) throw new Error(`--set needs KEY=VALUE, not ${pair}.`);
      overrides[key] = pair.slice(split + 1);
      continue;
    }
    if (argument.startsWith("--steps=")) {
      steps = argument
        .slice("--steps=".length)
        .split(",")
        .map((value) => Number(value));
      if (steps.length === 0 || steps.some((value) => !Number.isFinite(value) || value <= 0))
        throw new Error("--steps needs positive request rates, such as --steps=10,20,40.");
      continue;
    }
    if (argument.startsWith("--step-seconds=")) {
      stepSeconds = Number(argument.slice("--step-seconds=".length));
      if (!Number.isFinite(stepSeconds) || stepSeconds <= 0) throw new Error("--step-seconds needs a positive number.");
      continue;
    }
    if (argument.startsWith("--users=")) {
      users = Number(argument.slice("--users=".length));
      if (!Number.isInteger(users) || users < 10) throw new Error("--users needs an integer of 10 or more.");
      continue;
    }
    if (argument.startsWith("--replica-primary-share=")) {
      replicaPrimaryShare = Number(argument.slice("--replica-primary-share=".length));
      if (!Number.isFinite(replicaPrimaryShare) || replicaPrimaryShare < 0 || replicaPrimaryShare > 1)
        throw new Error("--replica-primary-share needs a number from 0 to 1.");
      continue;
    }
    throw new Error(`Unknown option ${argument}.`);
  }
  return { command, overrides, steps, stepSeconds, users, replicaPrimaryShare };
}

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}

function secretToken(): string {
  return randomBytes(32).toString("base64url");
}

function quote(value: string | number): string {
  return typeof value === "number" ? String(value) : `'${value.replaceAll("'", "''")}'`;
}

function insert(table: string, columns: string[], rows: (string | number)[][]): string {
  return rows
    .map((row) => `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${row.map(quote).join(", ")});`)
    .join("\n");
}

function makeSeed(userCount: number): { seed: Seed; sql: string } {
  const prefix = `scale-${randomBytes(4).toString("hex")}`;
  const now = Date.now();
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
  const memberships = new Map<string, { id: string; hostIndex: number; userIndex: number }>();
  for (const hostIndex of hosts.keys()) {
    const id = `${prefix}-m${hostIndex}-${hostIndex}`;
    memberships.set(id, { id, hostIndex, userIndex: hostIndex });
  }
  for (const userIndex of users.keys()) {
    for (let slot = 0; slot < HOSTS_PER_USER; slot += 1) {
      const hostIndex = userIndex < hostCount && slot === 0 ? userIndex : (userIndex + slot * 7) % hostCount;
      const id = `${prefix}-m${hostIndex}-${userIndex}`;
      if (!memberships.has(id)) memberships.set(id, { id, hostIndex, userIndex });
    }
  }
  const rows = [...memberships.values()];
  const sessionMembership = new Map<number, { id: string; hostIndex: number }>();
  for (const row of rows) if (!sessionMembership.has(row.userIndex)) sessionMembership.set(row.userIndex, row);
  const sql = [
    insert(
      "users",
      ["id", "identity_key", "email", "name", "created_at", "updated_at"],
      users.map((user) => [user.id, `email:${user.id}@example.test`, `${user.id}@example.test`, user.id, now, now]),
    ),
    insert(
      "auth_sessions",
      ["id", "user_id", "token_hash", "expires_at", "created_at", "last_used_at"],
      users.map((user) => [`${user.id}-a`, user.id, tokenHash(user.sessionToken), now + 30 * DAY_MS, now, now]),
    ),
    insert(
      "remote_hosts",
      ["host_id", "owner_user_id", "name", "machine_token_hash", "created_at", "updated_at"],
      hosts.map((host, index) => [host.id, users[index]?.id ?? "", host.id, tokenHash(host.machineToken), now, now]),
    ),
    insert(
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
    ),
    insert(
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
          now + 7 * DAY_MS,
          tokenHash(user.sessionToken),
        ];
      }),
    ),
  ].join("\n");
  return { seed: { prefix, users, hosts, memberships: rows.length }, sql };
}

interface WranglerConfig {
  readonly vars: Record<string, string>;
  readonly ratelimits: { name: string }[];
}

function isWranglerConfig(value: unknown): value is WranglerConfig {
  if (typeof value !== "object" || value === null || !("vars" in value) || !("ratelimits" in value)) return false;
  return typeof value.vars === "object" && value.vars !== null && Array.isArray(value.ratelimits);
}

async function productionConfig(): Promise<WranglerConfig> {
  const parsed = JSON.parse(await readFile(join(APP, "wrangler.jsonc"), "utf8"));
  if (!isWranglerConfig(parsed)) throw new Error("apps/auth-api/wrangler.jsonc has no production vars.");
  return parsed;
}

function neutralVars(vars: Record<string, string>): { vars: Record<string, string>; neutralized: string[] } {
  const neutralized: string[] = [];
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(vars)) {
    const local = HOST_VAR.test(key)
      ? NEUTRAL_HOST
      : String(value).replace(/\b(https?|wss?):\/\/[^/"\s,;]+/gu, `$1://${NEUTRAL_HOST}`);
    if (local !== String(value)) neutralized.push(key);
    result[key] = local;
  }
  return { vars: result, neutralized };
}

async function ticketVars(): Promise<Record<string, string>> {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const privateJwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  const publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  return {
    REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({ ...privateJwk, kid: "scale-step" }),
    REMOTE_TICKET_PUBLIC_JWKS: JSON.stringify({ keys: [{ ...publicJwk, kid: "scale-step" }] }),
    REMOTE_TICKET_KEY_ID: "scale-step",
  };
}

async function bundle(work: string): Promise<string> {
  const outfile = join(work, "bundle", "worker.js");
  await build({
    entryPoints: [ENTRY],
    bundle: true,
    format: "esm",
    platform: "neutral",
    target: "es2024",
    conditions: ["workerd", "worker"],
    mainFields: ["module", "main"],
    external: ["node:*", "cloudflare:*"],
    alias: { "@tanstack/solid-router": FILE_ROUTE_SHIM },
    define: { "import.meta.env.PROD": "false", "import.meta.env.DEV": "true", "import.meta.env.SSR": "true" },
    loader: { ".webp": "dataurl", ".png": "dataurl", ".jpg": "dataurl", ".svg": "dataurl" },
    plugins: [
      {
        name: "raw-text",
        setup(builder) {
          builder.onResolve({ filter: /\?raw$/ }, (args) => ({
            path: resolve(args.resolveDir, args.path.replace(/\?raw$/u, "")),
            namespace: "raw-text",
          }));
          builder.onLoad({ filter: /.*/, namespace: "raw-text" }, async (args) => ({
            contents: await readFile(args.path, "utf8"),
            loader: "text",
          }));
        },
      },
    ],
    outfile,
    logLevel: "silent",
  });
  return outfile;
}

interface Stack {
  readonly origin: string;
  readonly worker: Unstable_DevWorker;
  readonly work: string;
}

async function startStack(label: string, vars: Record<string, string>, ratelimits: string[], seedSql: string) {
  const work = join(WORK, label);
  await rm(work, { recursive: true, force: true });
  await mkdir(work, { recursive: true });
  const state = join(work, "state");
  const config = join(work, "wrangler.jsonc");
  const main = await bundle(work);
  await writeFile(
    config,
    JSON.stringify({
      name: `scale-step-${label}`,
      main,
      no_bundle: true,
      rules: [{ type: "ESModule", globs: ["**/*.js"] }],
      compatibility_date: "2026-08-18",
      compatibility_flags: ["nodejs_compat"],
      d1_databases: [
        {
          binding: "DB",
          database_name: "openbot-auth",
          database_id: "scale-step-main",
          migrations_dir: join(APP, "migrations"),
        },
        {
          binding: "BILLING_DB",
          database_name: "openbot-billing",
          database_id: "scale-step-billing",
          migrations_dir: join(APP, "migrations-billing"),
        },
      ],
      durable_objects: {
        bindings: [
          { name: "HOST_STATE", class_name: "ScaleHostState" },
          { name: "ACCOUNT_LIVE", class_name: "ScaleAccountLive" },
          { name: "APNS_PROVIDER_TOKEN", class_name: "ScaleApnsProviderToken" },
          { name: "TRUTH_COUNTERS", class_name: "ScaleTruthCounterSink" },
        ],
      },
      migrations: [
        {
          tag: "scale-step-v1",
          new_sqlite_classes: ["ScaleHostState", "ScaleAccountLive", "ScaleApnsProviderToken", "ScaleTruthCounterSink"],
        },
      ],
      r2_buckets: ["AVATARS", "SKILLS", "SITES"].map((binding) => ({
        binding,
        bucket_name: `scale-step-${binding.toLowerCase()}`,
      })),
      ratelimits: ratelimits.map((name, index) => ({
        name,
        namespace_id: String(9_700 + index),
        simple: { limit: 1_000_000, period: 60 },
      })),
      vars,
    }),
  );
  const environment = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false", NO_D1_WARNING: "true" };
  const wrangler = (args: string[]) =>
    execute(WRANGLER, args, { cwd: work, env: environment, maxBuffer: 64 * 1024 * 1024 });
  for (const database of ["openbot-auth", "openbot-billing"]) {
    await wrangler(["d1", "migrations", "apply", database, "--local", "--persist-to", state, "-c", config]);
  }
  const seedFile = join(work, "seed.sql");
  await writeFile(seedFile, seedSql);
  await wrangler(["d1", "execute", "openbot-auth", "--local", "--persist-to", state, "-c", config, "--file", seedFile]);
  const worker = await unstable_dev(main, {
    config,
    persistTo: state,
    local: true,
    logLevel: "error",
    experimental: { disableExperimentalWarning: true },
  });
  return { origin: `http://${worker.address}:${worker.port}`, worker, work } satisfies Stack;
}

async function control(stack: Stack, path: "counts" | "reset"): Promise<ScaleCounts> {
  const response = await fetch(`${stack.origin}/__scale/${path}`, { method: path === "reset" ? "POST" : "GET" });
  if (!response.ok) throw new Error(`The probe answered ${response.status} to ${path}.`);
  return response.json();
}

function countsKey(counts: ScaleCounts): string {
  return JSON.stringify([counts.requests, counts.d1, counts.objects, counts.outbound, counts.loggedErrors]);
}

async function settledCounts(stack: Stack): Promise<ScaleCounts> {
  const deadline = Date.now() + SETTLE_LIMIT_MS;
  let last = await control(stack, "counts");
  while (Date.now() < deadline) {
    await new Promise((resolveWait) => setTimeout(resolveWait, SETTLE_POLL_MS));
    const next = await control(stack, "counts");
    if (countsKey(next) === countsKey(last)) return next;
    last = next;
  }
  return last;
}

function pickRoute(): RouteName {
  let ticket = Math.random() * COVERED_EVENTS;
  for (const route of WEIGHTS) {
    ticket -= route.tailEvents;
    if (ticket < 0) return route.name;
  }
  return "issue";
}

function randomItem<T>(items: readonly T[]): T {
  const item = items[Math.floor(Math.random() * items.length)];
  if (item === undefined) throw new Error("The list is empty.");
  return item;
}

function readAccessToken(body: string): string | null {
  try {
    const parsed = JSON.parse(body);
    if (typeof parsed === "object" && parsed !== null && "accessToken" in parsed) {
      return typeof parsed.accessToken === "string" ? parsed.accessToken : null;
    }
  } catch {
    return null;
  }
  return null;
}

async function httpRequest(
  stack: Stack,
  route: RouteName,
  path: string,
  init: RequestInit,
  onBody?: (body: string) => void,
): Promise<Sample> {
  const startedAt = performance.now();
  try {
    const headers = new Headers(init.headers);
    headers.set(ROUTE_HEADER, route);
    const response = await fetch(`${stack.origin}${path}`, { ...init, headers });
    const body = await response.text();
    if (response.ok) onBody?.(body);
    return {
      route,
      status: response.status,
      ms: performance.now() - startedAt,
      overloaded: !response.ok && /overloaded/iu.test(body),
    };
  } catch {
    return { route, status: 0, ms: performance.now() - startedAt, overloaded: false };
  }
}

function liveRequest(stack: Stack, user: LoadUser): Promise<Sample> {
  const startedAt = performance.now();
  return new Promise((resolveSample) => {
    let settled = false;
    const finish = (status: number) => {
      if (settled) return;
      settled = true;
      resolveSample({ route: "live", status, ms: performance.now() - startedAt, overloaded: false });
    };
    const socket = new WebSocket(`${stack.origin.replace(/^http/u, "ws")}/v1/live`, {
      headers: { Authorization: `Bearer ${user.accessToken ?? ""}`, [ROUTE_HEADER]: "live" },
    });
    socket.once("open", () => {
      const openedMs = performance.now() - startedAt;
      setTimeout(() => {
        socket.close(1000);
        if (!settled) {
          settled = true;
          resolveSample({ route: "live", status: 101, ms: openedMs, overloaded: false });
        }
      }, LIVE_HOLD_MS);
    });
    socket.once("unexpected-response", (_request, response) => {
      finish(response.statusCode ?? 0);
      socket.terminate();
    });
    socket.once("error", () => finish(0));
  });
}

function sendRequest(stack: Stack, route: RouteName, seed: Seed): Promise<Sample> {
  const user = randomItem(seed.users);
  const bearer = { authorization: `Bearer ${user.accessToken ?? ""}` };
  const json = { ...bearer, "content-type": "application/json" };
  switch (route) {
    case "issue":
      return httpRequest(
        stack,
        route,
        "/v1/auth/access-token",
        { method: "POST", headers: { authorization: `Bearer ${user.sessionToken}` } },
        (body) => {
          user.accessToken = readAccessToken(body) ?? user.accessToken;
        },
      );
    case "me":
      return httpRequest(stack, route, "/v1/me", { headers: bearer });
    case "hosts":
      return httpRequest(stack, route, "/v2/remote/hosts/", { headers: bearer });
    case "credits":
      return httpRequest(stack, route, "/v1/me/credits", { headers: bearer });
    case "creditsActivity":
      return httpRequest(stack, route, "/v1/me/credits/activity", { headers: bearer });
    case "sessionTicket":
      return httpRequest(stack, route, `/v2/remote/sessions/${encodeURIComponent(user.sessionId)}/ticket`, {
        method: "POST",
        headers: json,
        body: JSON.stringify({ clientPublicKey: randomBytes(32).toString("base64url") }),
      });
    case "hostTicket": {
      const host = randomItem(seed.hosts);
      return httpRequest(stack, route, `/v2/remote/hosts/${encodeURIComponent(host.id)}/ticket`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ machineToken: host.machineToken }),
      });
    }
    case "live":
      return liveRequest(stack, user);
  }
}

async function issueAccessTokens(stack: Stack, seed: Seed): Promise<void> {
  const statuses: Record<string, number> = {};
  for (let start = 0; start < seed.users.length; start += 50) {
    const samples = await Promise.all(
      seed.users.slice(start, start + 50).map((user) =>
        httpRequest(
          stack,
          "issue",
          "/v1/auth/access-token",
          { method: "POST", headers: { authorization: `Bearer ${user.sessionToken}` } },
          (body) => {
            user.accessToken = readAccessToken(body);
          },
        ),
      ),
    );
    for (const sample of samples) statuses[String(sample.status)] = (statuses[String(sample.status)] ?? 0) + 1;
  }
  const missing = seed.users.filter((user) => !user.accessToken).length;
  if (missing > 0)
    throw new Error(`${missing} synthetic users got no access token. Statuses: ${JSON.stringify(statuses)}.`);
}

async function warmSessionState(stack: Stack, seed: Seed): Promise<void> {
  const statuses: Record<string, number> = {};
  for (let start = 0; start < seed.users.length; start += 50) {
    const samples = await Promise.all(
      seed.users.slice(start, start + 50).flatMap((user) => {
        const headers = { authorization: `Bearer ${user.accessToken ?? ""}` };
        return [
          httpRequest(stack, "me", "/v1/me", { headers }),
          httpRequest(stack, "hosts", "/v2/remote/hosts/", { headers }),
        ];
      }),
    );
    for (const sample of samples) statuses[String(sample.status)] = (statuses[String(sample.status)] ?? 0) + 1;
  }
  const failed = Object.entries(statuses).filter(([status]) => status !== "200");
  if (failed.length > 0) throw new Error(`The warm-up got error responses. Statuses: ${JSON.stringify(statuses)}.`);
  await settledCounts(stack);
}

function percentile(values: number[], fraction: number): number {
  if (values.length === 0) return 0;
  const sorted = values.toSorted((left, right) => left - right);
  return Math.round(sorted[Math.min(sorted.length - 1, Math.floor(fraction * sorted.length))] ?? 0);
}

async function runStep(stack: Stack, seed: Seed, rps: number, seconds: number): Promise<StepResult> {
  await control(stack, "reset");
  const samples: Sample[] = [];
  const pending = new Set<Promise<void>>();
  const total = Math.round(rps * seconds);
  const startedAt = performance.now();
  for (let index = 0; index < total; index += 1) {
    const due = startedAt + (index * 1_000) / rps;
    const wait = due - performance.now();
    if (wait > 0) await new Promise((resolveWait) => setTimeout(resolveWait, wait));
    if (pending.size >= IN_FLIGHT_LIMIT) await Promise.race(pending);
    const request = sendRequest(stack, pickRoute(), seed).then((sample) => {
      samples.push(sample);
    });
    pending.add(request);
    void request.finally(() => pending.delete(request));
  }
  await Promise.all(pending);
  const counts = await settledCounts(stack);
  const statuses: Record<string, number> = {};
  for (const sample of samples) statuses[String(sample.status)] = (statuses[String(sample.status)] ?? 0) + 1;
  const latencyByRouteMs: StepResult["latencyByRouteMs"] = {};
  for (const route of WEIGHTS) {
    const times = samples.filter((sample) => sample.route === route.name).map((sample) => sample.ms);
    latencyByRouteMs[route.name] = {
      p50: percentile(times, 0.5),
      p99: percentile(times, 0.99),
      requests: times.length,
    };
  }
  const times = samples.map((sample) => sample.ms);
  return {
    rps,
    seconds,
    requests: samples.length,
    errors: samples.filter((sample) => sample.status === 0 || sample.status >= 400).length,
    overloaded: samples.filter((sample) => sample.overloaded).length,
    statuses,
    latencyMs: { p50: percentile(times, 0.5), p99: percentile(times, 0.99) },
    latencyByRouteMs,
    counts,
  };
}

async function runProfile(
  label: string,
  vars: Record<string, string>,
  ratelimits: string[],
  options: Options,
): Promise<ProfileRun> {
  const { seed, sql } = makeSeed(options.users);
  const stack = await startStack(label, vars, ratelimits, sql);
  try {
    await issueAccessTokens(stack, seed);
    await warmSessionState(stack, seed);
    const steps: StepResult[] = [];
    for (const rps of options.steps) {
      const step = await runStep(stack, seed, rps, options.stepSeconds);
      console.log(
        `${label} ${rps} rps: ${step.requests} requests, ${step.errors} errors, p50 ${step.latencyMs.p50} ms, p99 ${step.latencyMs.p99} ms`,
      );
      steps.push(step);
    }
    return {
      profile: label,
      vars: Object.fromEntries(Object.entries(vars).filter(([key]) => !LOCAL_SECRET_VARS.has(key))),
      seed: { users: seed.users.length, hosts: seed.hosts.length, memberships: seed.memberships },
      steps,
    };
  } finally {
    await stack.worker.stop();
    await rm(stack.work, { recursive: true, force: true });
  }
}

function emptyDatabase() {
  return { main: { primary: 0, replica: 0, bookmark: 0 }, billing: { primary: 0, replica: 0, bookmark: 0 } };
}

function roleOf(row: D1CountRow): Role {
  if (row.access === "write" || row.session === "raw" || row.session === "first-primary") return "primary";
  return row.session === "bookmark" ? "bookmark" : "replica";
}

function mergeCounts(steps: StepResult[]): ScaleCounts {
  const requests: Record<string, number> = {};
  const d1 = new Map<string, D1CountRow>();
  const objects = new Map<string, ObjectCountRow>();
  const outbound = new Map<string, OutboundCountRow>();
  const loggedErrors: Record<string, number> = {};
  for (const step of steps) {
    for (const [route, count] of Object.entries(step.counts.loggedErrors))
      loggedErrors[route] = (loggedErrors[route] ?? 0) + count;
    for (const [route, count] of Object.entries(step.counts.requests)) requests[route] = (requests[route] ?? 0) + count;
    for (const row of step.counts.d1) {
      const key = `${row.route}|${row.db}|${row.session}|${row.access}|${row.origin}`;
      d1.set(key, { ...row, count: (d1.get(key)?.count ?? 0) + row.count });
    }
    for (const row of step.counts.objects) {
      const key = `${row.route}|${row.call}`;
      objects.set(key, { ...row, count: (objects.get(key)?.count ?? 0) + row.count });
    }
    for (const row of step.counts.outbound) {
      const key = `${row.route}|${row.host}`;
      outbound.set(key, { ...row, count: (outbound.get(key)?.count ?? 0) + row.count });
    }
  }
  return {
    requests,
    d1: [...d1.values()],
    objects: [...objects.values()],
    outbound: [...outbound.values()],
    loggedErrors,
    objectInstances: Math.max(0, ...steps.map((step) => step.counts.objectInstances)),
  };
}

function d1ByRoute(counts: ScaleCounts): Map<string, PerDatabase> {
  const result = new Map<string, PerDatabase>();
  for (const row of counts.d1) {
    const known = result.get(row.route) ?? emptyDatabase();
    known[row.db][roleOf(row)] += row.count;
    result.set(row.route, known);
  }
  return result;
}

function objectsByRoute(counts: ScaleCounts): Map<string, number> {
  const result = new Map<string, number>();
  for (const row of counts.objects) result.set(row.route, (result.get(row.route) ?? 0) + row.count);
  return result;
}

function round(value: number, digits = 1): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function objectQueries(counts: ScaleCounts, route: string, db: D1Name): number {
  return counts.d1
    .filter((row) => row.route === route && row.db === db && row.origin === "object")
    .reduce((sum, row) => sum + row.count, 0);
}

function perThousand(counts: ScaleCounts) {
  const d1 = d1ByRoute(counts);
  const objects = objectsByRoute(counts);
  const total = Object.values(counts.requests).reduce((sum, value) => sum + value, 0);
  const table = WEIGHTS.map((route) => {
    const requests = counts.requests[route.name] ?? 0;
    const per = (value: number) => (requests === 0 ? 0 : round((value * 1_000) / requests));
    const db = d1.get(route.name) ?? emptyDatabase();
    return {
      route: route.name,
      requests,
      main: { primary: per(db.main.primary), replica: per(db.main.replica), bookmark: per(db.main.bookmark) },
      billing: {
        primary: per(db.billing.primary),
        replica: per(db.billing.replica),
        bookmark: per(db.billing.bookmark),
      },
      objectCalls: per(objects.get(route.name) ?? 0),
      insideObjects: {
        main: per(objectQueries(counts, route.name, "main")),
        billing: per(objectQueries(counts, route.name, "billing")),
      },
    };
  });
  const background = d1.get(OBJECTS_BUCKET) ?? emptyDatabase();
  const perRequest = (value: number) => (total === 0 ? 0 : round((value * 1_000) / total));
  return {
    routes: table,
    insideObjectsPerThousandRequests: {
      main: {
        primary: perRequest(background.main.primary),
        replica: perRequest(background.main.replica),
        bookmark: perRequest(background.main.bookmark),
      },
      billing: {
        primary: perRequest(background.billing.primary),
        replica: perRequest(background.billing.replica),
        bookmark: perRequest(background.billing.bookmark),
      },
      objectCalls: perRequest(objects.get(OBJECTS_BUCKET) ?? 0),
    },
  };
}

function productionRatePerMinute(route: RouteWeight): number {
  return (PRODUCTION_PEAK.requestsPerMinute * route.tailEvents) / TAIL_EVENTS;
}

function coveredPerMinute(counts: ScaleCounts): { d1: PerDatabase; objectCalls: number } {
  const d1 = d1ByRoute(counts);
  const objects = objectsByRoute(counts);
  const result = emptyDatabase();
  let objectCalls = 0;
  const total = Object.values(counts.requests).reduce((sum, value) => sum + value, 0);
  const coveredRate = WEIGHTS.reduce((sum, route) => sum + productionRatePerMinute(route), 0);
  for (const route of WEIGHTS) {
    const requests = counts.requests[route.name] ?? 0;
    if (requests === 0) continue;
    const rate = productionRatePerMinute(route) / requests;
    const db = d1.get(route.name) ?? emptyDatabase();
    for (const name of ["main", "billing"] as const) {
      for (const role of ["primary", "replica", "bookmark"] as const) result[name][role] += db[name][role] * rate;
    }
    objectCalls += (objects.get(route.name) ?? 0) * rate;
  }
  const background = d1.get(OBJECTS_BUCKET) ?? emptyDatabase();
  if (total > 0) {
    for (const name of ["main", "billing"] as const) {
      for (const role of ["primary", "replica", "bookmark"] as const) {
        result[name][role] += (background[name][role] * coveredRate) / total;
      }
    }
  }
  return { d1: result, objectCalls };
}

interface Criterion {
  readonly name: string;
  readonly value: number;
  readonly limit: number;
  readonly passed: boolean;
}

function sameVars(left: Record<string, string>, right: Record<string, string>) {
  const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
  return [...keys].every((key) => left[key] === right[key]);
}

function modeVars(vars: Record<string, string>) {
  return Object.fromEntries(Object.keys(PEAK_VARS).map((key) => [key, vars[key] ?? ""]));
}

function project(peak: ProfileRun, candidate: ProfileRun, replicaPrimaryShare: number) {
  const peakCovered = coveredPerMinute(mergeCounts(peak.steps));
  const candidateCovered = coveredPerMinute(mergeCounts(candidate.steps));
  const all = (roles: PerRole) => roles.primary + roles.replica + roles.bookmark;
  const onPrimary = (roles: PerRole, share: number) => roles.primary + share * roles.replica;
  const primaryAt = (share: number) => {
    const remainder = Math.max(0, PRODUCTION_PEAK.mainPrimary - onPrimary(peakCovered.d1.main, share));
    return {
      remainder,
      peakCovered: onPrimary(peakCovered.d1.main, share),
      candidateCovered: onPrimary(candidateCovered.d1.main, share),
      main: SCALE * (onPrimary(candidateCovered.d1.main, share) + remainder),
      billing: SCALE * onPrimary(candidateCovered.d1.billing, share),
    };
  };
  const sessionLabel = primaryAt(0);
  const withShare = primaryAt(replicaPrimaryShare);
  const remainderAll = Math.max(0, PRODUCTION_PEAK.mainAll - all(peakCovered.d1.main));
  const projected = {
    mainPrimary: withShare.main,
    mainPrimarySessionLabel: sessionLabel.main,
    mainAll: SCALE * (all(candidateCovered.d1.main) + remainderAll),
    mainBookmark: SCALE * candidateCovered.d1.main.bookmark,
    billingPrimary: withShare.billing,
    billingPrimarySessionLabel: sessionLabel.billing,
    billingAll: SCALE * all(candidateCovered.d1.billing),
    objectCalls: SCALE * candidateCovered.objectCalls,
  };
  const criterion = (name: string, value: number, limit: number): Criterion => ({
    name,
    value: Math.round(value),
    limit,
    passed: value < limit,
  });
  const shareLabel = `replica share ${replicaPrimaryShare}`;
  return {
    replicaPrimaryShare,
    coveredRequestsPerMinute: Math.round(WEIGHTS.reduce((sum, route) => sum + productionRatePerMinute(route), 0)),
    coveredShare: round(COVERED_EVENTS / TAIL_EVENTS, 3),
    peakCoveredPerMinute: {
      mainPrimary: Math.round(withShare.peakCovered),
      mainPrimarySessionLabel: Math.round(sessionLabel.peakCovered),
      mainAll: Math.round(all(peakCovered.d1.main)),
      billingPrimary: Math.round(onPrimary(peakCovered.d1.billing, replicaPrimaryShare)),
      billingPrimarySessionLabel: Math.round(peakCovered.d1.billing.primary),
      billingAll: Math.round(all(peakCovered.d1.billing)),
    },
    candidateCoveredPerMinute: {
      mainPrimary: Math.round(withShare.candidateCovered),
      mainPrimarySessionLabel: Math.round(sessionLabel.candidateCovered),
      mainAll: Math.round(all(candidateCovered.d1.main)),
      billingPrimary: Math.round(onPrimary(candidateCovered.d1.billing, replicaPrimaryShare)),
      billingPrimarySessionLabel: Math.round(candidateCovered.d1.billing.primary),
      billingAll: Math.round(all(candidateCovered.d1.billing)),
      objectCalls: Math.round(candidateCovered.objectCalls),
    },
    remainderPerMinute: {
      mainPrimary: Math.round(withShare.remainder),
      mainPrimarySessionLabel: Math.round(sessionLabel.remainder),
      mainAll: Math.round(remainderAll),
    },
    projected10xPerMinute: Object.fromEntries(
      Object.entries(projected).map(([key, value]) => [key, Math.round(value)]),
    ),
    criteria: [
      criterion(
        `main D1 primary q/min at 10x, ${shareLabel} < 50% of plateau`,
        projected.mainPrimary,
        HALF_PLATEAU.primary,
      ),
      criterion("main D1 all roles q/min at 10x < 50% of plateau", projected.mainAll, HALF_PLATEAU.all),
      criterion(
        `billing D1 primary q/min at 10x, ${shareLabel} < 50% of plateau`,
        projected.billingPrimary,
        HALF_PLATEAU.primary,
      ),
      criterion("billing D1 all roles q/min at 10x < 50% of plateau", projected.billingAll, HALF_PLATEAU.all),
    ],
    sessionLabelCriteria: [
      criterion(
        "main D1 primary q/min at 10x, session label only < 50% of plateau (info)",
        projected.mainPrimarySessionLabel,
        HALF_PLATEAU.primary,
      ),
      criterion(
        "billing D1 primary q/min at 10x, session label only < 50% of plateau (info)",
        projected.billingPrimarySessionLabel,
        HALF_PLATEAU.primary,
      ),
    ],
  };
}

function signals(run: ProfileRun) {
  const steps = run.steps;
  const worstP99 = Math.max(...steps.map((step) => step.latencyMs.p99));
  const overloaded = steps.reduce((sum, step) => sum + step.overloaded, 0);
  return [
    {
      name: "local p99 < 1 s (regression signal only)",
      value: worstP99,
      limit: P99_LIMIT_MS,
      passed: worstP99 < P99_LIMIT_MS,
    },
    { name: "local overloaded = 0 (regression signal only)", value: overloaded, limit: 0, passed: overloaded === 0 },
  ];
}

function validity(run: ProfileRun, label: string) {
  const errors = run.steps.reduce((sum, step) => sum + step.errors, 0);
  const logged = Object.values(mergeCounts(run.steps).loggedErrors).reduce((sum, count) => sum + count, 0);
  return [
    { name: `${label} error responses = 0 (counts are valid)`, value: errors, limit: 0, passed: errors === 0 },
    { name: `${label} Worker error logs = 0 (counts are valid)`, value: logged, limit: 0, passed: logged === 0 },
  ];
}

const LIMITS = [
  "Local workerd and local D1 (SQLite) only. Real D1 latency, overload, replica lag, and placement are not measured.",
  "Local p50 and p99 are a regression signal only. They are not production latency.",
  "One isolate serves all requests, so per-isolate caches and counter flushes hit more often than in production.",
  "Crons do not run. Their D1 queries are in the remainder, which comes from the production peak and the peak profile.",
  "D1 queries made inside Durable Objects go to the 'objects' bucket and are spread over the covered requests.",
  "The load clients send no D1 bookmark header, so all GET reads start with first-unconstrained.",
  "Local D1 has no replica and marks each query as served by the primary. The primary criteria count each first-unconstrained read as replicaPrimaryShare of a primary query, from the 2026-12-02 production role data. sessionLabelCriteria count by the session label only and do not gate.",
  "The billing D1 has no production peak in the plan, so its remainder is 0.",
  "The probe Worker blocks all outbound fetch and counts it in blockedOutboundFetches. A route that calls Stripe sees a network error.",
  "Vars that hold URLs, SMTP hosts or domains point to scale-step.invalid, and secrets are random local values, so the local Worker sends nothing to production services.",
];

function summaryTable(run: ProfileRun) {
  const merged = mergeCounts(run.steps);
  return {
    total: perThousand(merged),
    blockedOutboundFetches: merged.outbound,
    loggedErrors: merged.loggedErrors,
    objectInstancesSeenByProbe: merged.objectInstances,
    steps: run.steps.map((step) => ({ rps: step.rps, ...perThousand(step.counts) })),
  };
}

async function writeReport(report: unknown): Promise<void> {
  await mkdir(OUT, { recursive: true });
  await writeFile(REPORT, `${JSON.stringify(report, null, 2)}\n`);
}

async function main(): Promise<void> {
  const options = readOptions(process.argv.slice(2));
  if (options.command === "cleanup") {
    await rm(WORK, { recursive: true, force: true });
    console.log(`Removed the local state in ${WORK}.`);
    return;
  }
  const config = await productionConfig();
  const ratelimits = config.ratelimits.map((limit) => limit.name);
  const local = {
    ...(await ticketVars()),
    SITE_REPORT_HASH_SECRET: `scale-step-${secretToken()}`,
    EMAIL_SMTP_PASSWORD: `scale-step-${secretToken()}`,
    SKILLS_ADMIN_TOKEN: `scale-step-${secretToken()}`,
    REMOTE_AUTH_WEBHOOK_SECRET: `scale-step-${secretToken()}`,
    STRIPE_SECRET_KEY: "sk_test_scale_step",
  };
  const production = neutralVars(config.vars);
  const peakVars = { ...production.vars, ...PEAK_VARS, ...local };
  const candidateVars = { ...production.vars, ...local, ...options.overrides };
  const startedAt = new Date().toISOString();
  const peakRun = await runProfile("peak", peakVars, ratelimits, options);
  const candidateRun = sameVars(peakVars, candidateVars)
    ? peakRun
    : await runProfile("candidate", candidateVars, ratelimits, options);
  const projection = project(peakRun, candidateRun, options.replicaPrimaryShare);
  const localSignals = signals(candidateRun);
  const validityChecks = [
    ...validity(peakRun, "peak"),
    ...(candidateRun === peakRun ? [] : validity(candidateRun, "candidate")),
  ];
  const passed = [...projection.criteria, ...validityChecks].every((criterion) => criterion.passed);
  await writeReport({
    mode: "local",
    startedAt,
    finishedAt: new Date().toISOString(),
    profile: {
      peakVars: PEAK_VARS,
      candidateModeVars: modeVars(candidateVars),
      overrides: options.overrides,
      neutralizedUrlVars: production.neutralized,
    },
    ramp: { stepsRps: options.steps, stepSeconds: options.stepSeconds, users: options.users },
    replicaPrimaryShare: options.replicaPrimaryShare,
    weights: WEIGHTS.map((route) => ({
      ...route,
      share: round(route.tailEvents / TAIL_EVENTS, 4),
      productionPerMinute: Math.round(productionRatePerMinute(route)),
    })),
    productionPeak: PRODUCTION_PEAK,
    halfPlateau: HALF_PLATEAU,
    passed,
    criteria: projection.criteria,
    sessionLabelCriteria: projection.sessionLabelCriteria,
    validityChecks,
    localSignals,
    projection,
    perThousand: {
      peak: summaryTable(peakRun),
      ...(candidateRun === peakRun ? {} : { candidate: summaryTable(candidateRun) }),
    },
    runs: [peakRun, ...(candidateRun === peakRun ? [] : [candidateRun])].map((run) => ({
      ...run,
      steps: run.steps.map(({ counts, ...step }) => ({ ...step, counts })),
    })),
    limits: LIMITS,
  });
  for (const criterion of [...projection.criteria, ...validityChecks, ...localSignals]) {
    console.log(
      `${criterion.passed ? "pass" : "FAIL"} ${criterion.name}: ${criterion.value} (limit ${criterion.limit})`,
    );
  }
  for (const criterion of projection.sessionLabelCriteria) {
    console.log(
      `${criterion.passed ? "pass" : "fail"} ${criterion.name}: ${criterion.value} (limit ${criterion.limit})`,
    );
  }
  console.log(`Report: ${REPORT}`);
  if (!passed) process.exitCode = 1;
}

await main();

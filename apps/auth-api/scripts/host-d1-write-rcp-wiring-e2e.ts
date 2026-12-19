import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { plugin } from "bun";
import { Effect, Exit, Schema } from "effect";
import type { HostTruthOutboxRow, HostTruthSnapshot, HostTruthStartInput } from "../src/server/host-truth-object";
import { sqliteD1 } from "./sqlite-d1";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "host-d1-write-rcp-wiring");
const BASELINE = join(ROOT, "apps", "auth-api", "scripts", "host-d1-write-rcp-wiring.unset.json");
const MAIN_MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations");
const HOST_MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations-hosts");
const SRC = join(ROOT, "apps", "auth-api", "src");
const WRITE_BASELINE = process.argv.includes("--write-baseline");
const MODES = ["unset", "on"] as const;
type Mode = (typeof MODES)[number];
const MODE_VARIABLE = "HOST_D1_RCP_WIRING_MODE";
const DAY_MS = 86_400_000;
const HOST = "host-1";
const MACHINE_TOKEN = "rcp-wiring-machine-token";
const SESSION_TOKEN = "rcp-wiring-session-token";
const WEBHOOK_URL = "https://signal.test/internal/auth-events";
const MAIN_RANGE = "000000f0";
const HOST_RANGE = "0000000a";
const HOST_TABLE_PATTERN =
  /\b(remote_hosts|remote_memberships|remote_sessions|company_sign_in_connections|company_sign_in_domains|company_sign_in_users|hosted_servers|custom_server_offers|host_auth_events|host_account_revoke_sweep)\b/u;

const Part = Schema.Struct({
  checks: Schema.Array(
    Schema.Struct({ name: Schema.String, passed: Schema.Boolean, detail: Schema.optional(Schema.Unknown) }),
  ),
  results: Schema.Record(Schema.String, Schema.String),
});
const decodePart = Schema.decodeUnknownSync(Schema.fromJsonString(Part));
const decodeBaseline = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Record(Schema.String, Schema.Array(Schema.String))),
);

interface Check {
  name: string;
  passed: boolean;
  detail?: unknown;
}

const childMode = MODES.find((mode) => mode === process.env[MODE_VARIABLE]);

if (!childMode) {
  await mkdir(OUT, { recursive: true });
  const checks: Check[] = [];
  const results: Partial<Record<Mode, Record<string, string>>> = {};
  for (const mode of WRITE_BASELINE ? (["unset"] as const) : MODES) {
    const child = Bun.spawn([process.execPath, import.meta.path, ...process.argv.slice(2)], {
      env: { ...process.env, [MODE_VARIABLE]: mode },
      stdout: "inherit",
      stderr: "inherit",
    });
    const exitCode = await child.exited;
    if (WRITE_BASELINE) process.exit(exitCode);
    const part = decodePart(
      await readFile(join(OUT, `${mode}.json`), "utf8").catch(() => JSON.stringify({ checks: [], results: {} })),
    );
    checks.push(...part.checks, { name: `${mode}: the scenario process ends with code 0`, passed: exitCode === 0 });
    results[mode] = part.results;
  }
  const unset = results.unset ?? {};
  const on = results.on ?? {};
  for (const name of Object.keys(unset)) {
    check(`the gate on gives the same ${name} result as the gate off`, unset[name] === on[name], {
      unset: unset[name],
      on: on[name],
    });
  }
  function check(name: string, passed: boolean, detail?: unknown) {
    checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
  }
  const passed = checks.length > 0 && checks.every((entry) => entry.passed);
  await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, checks, results }, null, 2)}\n`);
  for (const entry of checks) console.log(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}`);
  if (!passed)
    console.error(
      JSON.stringify(
        checks.filter((entry) => !entry.passed),
        null,
        2,
      ),
    );
  console.log(`Report: ${join(OUT, "report.json")}`);
  process.exit(passed ? 0 : 1);
}

const MODE: Mode = childMode;
const GATE_ON = MODE === "on";
const NOW = Date.now();
const checks: Check[] = [];
const results: Record<string, string> = {};
function keepResult(name: string, value: unknown) {
  results[name] = String(JSON.stringify(value));
}
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name: `${MODE}: ${name}`, passed, ...(detail === undefined ? {} : { detail }) });
}

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}

function migrate(database: DatabaseSync, directory: string) {
  for (const name of readdirSync(directory).sort()) database.exec(readFileSync(join(directory, name), "utf8"));
}

const main = new DatabaseSync(":memory:");
main.exec("PRAGMA foreign_keys = ON");
migrate(main, MAIN_MIGRATIONS);
const host = new DatabaseSync(":memory:");
migrate(host, HOST_MIGRATIONS);

const insertUser = main.prepare(
  "INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 1)",
);
insertUser.run("owner", "email:owner@owner.test", "owner@owner.test", "Owner");
insertUser.run("member", "email:member@example.test", "member@example.test", "Member");
main
  .prepare(
    "INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at) VALUES ('auth-1', 'member', ?, ?, ?, ?)",
  )
  .run(tokenHash(SESSION_TOKEN), NOW + DAY_MS, NOW, NOW);

const hostRows = GATE_ON ? host : main;
hostRows
  .prepare(
    "INSERT INTO remote_hosts(host_id, owner_user_id, name, machine_token_hash, created_at, updated_at) VALUES (?, 'owner', 'Studio', ?, 1, 1)",
  )
  .run(HOST, tokenHash(MACHINE_TOKEN));
const insertMembership = hostRows.prepare(
  "INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at) VALUES (?, ?, ?, ?, 'active', 1, 1)",
);
insertMembership.run("membership-owner", HOST, "owner", "owner");
insertMembership.run("membership-member", HOST, "member", "member");

const log: string[] = [];
const violations: string[] = [];

function bookmarkKind(value: unknown): "main" | "host" | "none" | "other" {
  if (value === null || value === undefined) return "none";
  if (typeof value !== "string") return "other";
  if (value.startsWith(`${MAIN_RANGE}-`)) return "main";
  if (value.startsWith(`${HOST_RANGE}-`)) return "host";
  return "other";
}

function recordedD1(database: DatabaseSync, label: "main" | "host", range: string): D1Database {
  const base = sqliteD1(database);
  let version = 0;
  const sources = new WeakMap<D1PreparedStatement, { readonly query: string; readonly source: D1PreparedStatement }>();
  const record = (route: string, query: string, seen: (bookmark: string) => void) => {
    version += 1;
    seen(`${range}-${version.toString(16).padStart(8, "0")}`);
    log.push(`${label} ${route}: ${query.replace(/\s+/gu, " ").trim()}`);
  };
  const wrap = (
    route: string,
    query: string,
    source: D1PreparedStatement,
    seen: (bookmark: string) => void,
  ): D1PreparedStatement => {
    const wrapped: D1PreparedStatement = {
      bind: (...values: unknown[]) => wrap(route, query, source.bind(...values), seen),
      async first<T>(column?: string): Promise<T | null> {
        record(route, query, seen);
        return column === undefined ? source.first<T>() : source.first<T>(column);
      },
      async all<T>(): Promise<D1Result<T>> {
        record(route, query, seen);
        return source.all<T>();
      },
      async run<T>(): Promise<D1Result<T>> {
        record(route, query, seen);
        return source.run<T>();
      },
      raw: () => {
        throw new Error("Unused raw");
      },
    };
    sources.set(wrapped, { query, source });
    return wrapped;
  };
  const routed = (route: string, seen: (bookmark: string) => void) => ({
    prepare: (query: string) => wrap(route, query, base.prepare(query), seen),
    batch: <T>(statements: D1PreparedStatement[]) =>
      base.batch<T>(
        statements.map((statement) => {
          const entry = sources.get(statement);
          if (!entry) throw new Error("A batch statement is not from this database.");
          record(`${route} batch`, entry.query, seen);
          return entry.source;
        }),
      ),
  });
  const primary = routed("primary", () => undefined);
  return {
    prepare: primary.prepare,
    batch: primary.batch,
    exec: (query) => base.exec(query),
    dump: () => base.dump(),
    withSession: (constraint) => {
      const kind = bookmarkKind(constraint);
      if ((kind === "main" || kind === "host") && kind !== label)
        violations.push(`${label} withSession got a ${kind} bookmark`);
      let last: string | null = kind === label && typeof constraint === "string" ? constraint : null;
      const route = kind === "main" || kind === "host" ? `session bookmark:${kind}` : `session ${String(constraint)}`;
      return {
        ...routed(route, (bookmark) => {
          last = bookmark;
        }),
        getBookmark: () => last,
      };
    },
  };
}

const DB = recordedD1(main, "main", MAIN_RANGE);
if (GATE_ON) {
  host.prepare("UPDATE host_d1_state SET truth = 'host', reverse = 1, synced_at = ? WHERE id = 1").run(NOW);
}
const HOST_DB = recordedD1(host, "host", HOST_RANGE);
const scheduled: Promise<unknown>[] = [];
const webhooks: string[] = [];
const originalFetch = globalThis.fetch;
const recordingFetch = async (input: string | URL | Request) => {
  const url = input instanceof Request ? input.url : String(input);
  if (url === WEBHOOK_URL) {
    webhooks.push(url);
    return new Response(null, { status: 204 });
  }
  return new Response(null, { status: 503 });
};
globalThis.fetch = Object.assign(recordingFetch, { preconnect: originalFetch.preconnect });

interface LiveChange {
  readonly userId: string;
  readonly topics: readonly string[];
  readonly bookmark: string;
}
const liveChanges: LiveChange[] = [];
const ACCOUNT_LIVE = {
  idFromName: (name: string) => name,
  get: (userId: string) => ({
    changed: async (topics: readonly string[], bookmark: string | null) => {
      const kind = bookmarkKind(bookmark);
      if (kind === "host") violations.push("AccountLive got a HOST_DB bookmark");
      liveChanges.push({ userId, topics: [...topics], bookmark: kind });
    },
  }),
};

const objectStatements: string[] = [];
const objectWrites: Record<string, number> = {};

function objectState(name: string) {
  const database = new DatabaseSync(":memory:");
  let alarm: number | null = null;
  let savepoints = 0;
  const tableExists = (table: string) =>
    database.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(table) !== undefined;
  const totalChanges = () => Number(database.prepare("SELECT total_changes() AS changes").get()?.changes ?? 0);
  const sql = {
    exec(query: string, ...values: SQLInputValue[]) {
      objectStatements.push(`${name}: ${query.replace(/\s+/gu, " ").trim()}`);
      const created = /^\s*CREATE TABLE (?:IF NOT EXISTS )?(\w+)/iu.exec(query)?.[1];
      const newTable = created !== undefined && !tableExists(created);
      const before = totalChanges();
      const rows = database.prepare(query).all(...values);
      const written = totalChanges() - before + (newTable ? 2 : 0);
      objectWrites[name] = (objectWrites[name] ?? 0) + written;
      return {
        toArray: () => rows,
        one: () => rows[0],
        rowsWritten: written,
        rowsRead: rows.length,
        [Symbol.iterator]: () => rows[Symbol.iterator](),
      };
    },
  };
  const storage = {
    sql,
    transactionSync<T>(run: () => T): T {
      savepoints += 1;
      const savepoint = `object_transaction_${savepoints}`;
      database.exec(`SAVEPOINT ${savepoint}`);
      try {
        const result = run();
        database.exec(`RELEASE ${savepoint}`);
        return result;
      } catch (error) {
        database.exec(`ROLLBACK TO ${savepoint}`);
        database.exec(`RELEASE ${savepoint}`);
        throw error;
      }
    },
    getAlarm: async () => alarm,
    setAlarm: async (at: number | Date) => {
      alarm = typeof at === "number" ? at : at.getTime();
    },
    deleteAlarm: async () => {
      alarm = null;
    },
  };
  return {
    storage,
    id: { name, toString: () => name },
    setWebSocketAutoResponse: () => undefined,
    getWebSockets: () => [],
    acceptWebSocket: () => undefined,
    waitUntil: (promise: Promise<unknown>) => {
      scheduled.push(promise.catch(() => undefined));
    },
    abort: () => undefined,
  };
}

class FakeDurableObject {
  readonly ctx: unknown;
  readonly env: unknown;
  constructor(ctx: unknown, env: unknown) {
    this.ctx = ctx;
    this.env = env;
  }
}

class FakeResponsePair {
  readonly request: string;
  readonly response: string;
  constructor(request: string, response: string) {
    this.request = request;
    this.response = response;
  }
}
Object.assign(globalThis, { WebSocketRequestResponsePair: FakeResponsePair });

const ticketKeys = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const gate = GATE_ON ? { TRUTH_ADD_BACK_CUTS: "host-d1-write" } : {};
const env = {
  DB,
  HOST_DB,
  ...gate,
  REMOTE_AUTH_WEBHOOK_URL: WEBHOOK_URL,
  REMOTE_AUTH_WEBHOOK_SECRET: "rcp-wiring-webhook-secret",
  REMOTE_SIGNAL_URL: "wss://signal.test/v1/signal",
  REMOTE_TICKET_KEY_ID: "ticket-1",
  REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({
    ...(await crypto.subtle.exportKey("jwk", ticketKeys.privateKey)),
    kid: "ticket-1",
  }),
  REMOTE_TICKET_PUBLIC_JWKS: JSON.stringify({
    keys: [{ ...(await crypto.subtle.exportKey("jwk", ticketKeys.publicKey)), kid: "ticket-1" }],
  }),
};

plugin({
  name: "host-d1-rcp-wiring-modules",
  setup(build) {
    build.module("cloudflare:workers", () => ({
      exports: {
        env,
        waitUntil: (promise: Promise<unknown>) => {
          scheduled.push(promise.catch(() => undefined));
        },
        DurableObject: FakeDurableObject,
        WorkerEntrypoint: FakeDurableObject,
      },
      loader: "object",
    }));
  },
});

interface Plane {
  setHostHidden(userId: string, hostId: string, hidden: boolean): Effect.Effect<unknown, unknown>;
  planChanged(hostId: string): Effect.Effect<unknown, unknown>;
  licenseChanged(ownerUserId: string): Effect.Effect<unknown, unknown>;
  listHosts(userId: string): Effect.Effect<readonly { readonly hostId: string }[], unknown>;
  listHostsWithTransfers(user: {
    id: string;
    email: string;
    name: string;
    avatarUrl: null;
    analyticsEnabled: null;
    chatColor: null;
  }): Effect.Effect<{ readonly hosts: readonly { readonly hostId: string }[] }, unknown>;
}

interface PlaneModule {
  RemoteControlPlane: new (
    bindings: object,
    options: { schedule: (work: Effect.Effect<void, unknown>) => void },
  ) => Plane;
  withRequestAuthEventLeases<T>(run: () => T): T;
}

interface SessionModule {
  withD1RequestSession(
    request: Request,
    source: D1Database,
    handle: () => Promise<Response>,
    host?: D1Database,
  ): Promise<Response>;
}

interface TruthApplied {
  readonly applied: boolean;
  readonly changes: readonly string[];
}

interface HostStateObject {
  syncTruth(snapshot: HostTruthSnapshot): TruthApplied;
  readTruthMembers(): { readonly state: string; readonly user_ids?: readonly string[]; readonly bookmark?: unknown };
  readTruthSession(sessionId: string, now: number): Promise<{ readonly state: string }>;
  startTruthSession(input: HostTruthStartInput): Promise<{ readonly state: string }>;
  flushTruth(): Promise<{ readonly count: number }>;
  webSocketMessage(socket: object, message: string): Promise<void>;
}

interface HostStateModule {
  HostState: new (ctx: object, env: object) => HostStateObject;
}

interface CopySinkObject {
  copy(rows: readonly HostTruthOutboxRow[]): Promise<{ readonly copied: boolean }>;
}

interface CopySinkModule {
  HostCopySink: new (ctx: object, env: object) => CopySinkObject;
}

interface HostTruthModule {
  hostTruthStore(
    bindings: object,
    database?: D1Database,
    random?: () => number,
  ): {
    sync(hostIds: readonly string[], now: number, inline?: boolean): Effect.Effect<unknown>;
    readHost(
      hostId: string,
      now: number,
    ): Effect.Effect<{
      readonly host: { readonly owner_user_id: string } | null;
      readonly background: Effect.Effect<void>;
    }>;
  } | null;
  sweepPendingHostTruth(bindings: object, now: number): Effect.Effect<void>;
}

const planes: PlaneModule = await import(join(SRC, "server/remote-control-plane.ts"));
const sessions: SessionModule = await import(join(SRC, "server/d1-request-session.ts"));
const hostStates: HostStateModule = await import(join(SRC, "server/host-state-object.ts"));
const copySinks: CopySinkModule = await import(join(SRC, "server/host-copy-sink-object.ts"));
const { forgetHostD1Truth }: typeof import("../src/server/host-d1") = await import(join(SRC, "server/host-d1.ts"));
const truth: HostTruthModule = await import(join(SRC, "server/host-truth.ts"));

type Outcome = { readonly ok: true; readonly value: unknown } | { readonly ok: false; readonly error: string };

function failureOf(cause: unknown): string {
  const text = JSON.stringify(cause);
  const code = /"code":"([^"]+)"/u.exec(text);
  return code?.[1] ?? text.slice(0, 300);
}

const flowLogs: Record<string, string[]> = {};
const flowObjectStatements: Record<string, string[]> = {};
const flowLiveChanges: Record<string, LiveChange[]> = {};

async function drain() {
  while (scheduled.length > 0) await Promise.all(scheduled.splice(0));
}

async function requestFlow(name: string, operation: () => Effect.Effect<unknown, unknown>): Promise<Outcome> {
  return await flow(name, async () => {
    let outcome: Outcome = { ok: false, error: "not run" };
    await planes.withRequestAuthEventLeases(() =>
      sessions.withD1RequestSession(
        new Request("https://account.openbot.test/flow", { method: "POST" }),
        DB,
        async () => {
          const exit = await Effect.runPromiseExit(operation());
          outcome = Exit.isSuccess(exit)
            ? { ok: true, value: exit.value }
            : { ok: false, error: failureOf(exit.cause) };
          return new Response(null, { status: 204 });
        },
        HOST_DB,
      ),
    );
    return outcome;
  });
}

async function flow<T>(name: string, run: () => Promise<T>): Promise<T> {
  const start = log.length;
  const objectStart = objectStatements.length;
  const liveStart = liveChanges.length;
  const value = await run();
  await drain();
  flowLogs[name] = log.slice(start);
  flowObjectStatements[name] = objectStatements.slice(objectStart);
  flowLiveChanges[name] = liveChanges.slice(liveStart);
  return value;
}

const schedule = (work: Effect.Effect<void, unknown>) => {
  scheduled.push(Effect.runPromiseExit(work));
};
const plane = new planes.RemoteControlPlane(env, { schedule });
const pushPlane = new planes.RemoteControlPlane(
  {
    ...env,
    AUTH_EVENT_PUSH: "on",
    TRUTH_ADD_BACK_CUTS: GATE_ON ? "notices,host-d1-write" : "notices",
    ACCOUNT_LIVE,
  },
  { schedule },
);

const outbox = GATE_ON ? "host_auth_events" : "remote_auth_events";
const outboxRows = GATE_ON ? host : main;

function serverEvents(): { readonly users: string[]; readonly delivered: boolean } {
  const rows = outboxRows
    .prepare(
      `SELECT json_extract(payload, '$.userId') AS user_id, pending_targets IS NULL AND attempted_at IS NOT NULL AS delivered
         FROM ${outbox} WHERE json_extract(payload, '$.type') = 'account-servers-changed'`,
    )
    .all();
  outboxRows.prepare(`DELETE FROM ${outbox} WHERE json_extract(payload, '$.type') = 'account-servers-changed'`).run();
  return {
    users: rows.map((row) => String(row.user_id)).sort(),
    delivered: rows.length > 0 && rows.every((row) => row.delivered === 1),
  };
}

const hidden = await requestFlow("host hidden", () => plane.setHostHidden("member", HOST, true));
keepResult("host hidden", { outcome: hidden, events: serverEvents() });

const plan = await requestFlow("plan changed", () => plane.planChanged(HOST));
keepResult("plan changed", { outcome: plan, events: serverEvents() });

const license = await requestFlow("license changed", () => plane.licenseChanged("owner"));
keepResult("license changed", { outcome: license, events: serverEvents() });

const webhooksBeforePush = webhooks.length;
const pushed = await requestFlow("pushed servers change", () => pushPlane.planChanged(HOST));
keepResult("pushed servers change", {
  outcome: pushed,
  users: (flowLiveChanges["pushed servers change"] ?? []).map((change) => change.userId).sort(),
  webhook: webhooks.length > webhooksBeforePush,
});

const owner = {
  id: "owner",
  email: "owner@owner.test",
  name: "Owner",
  avatarUrl: null,
  analyticsEnabled: null,
  chatColor: null,
};
const memberHosts = await requestFlow("member host list", () => plane.listHosts("member"));
keepResult(
  "member host list",
  memberHosts.ok && Array.isArray(memberHosts.value)
    ? memberHosts.value.map((entry: { hostId: string }) => entry.hostId)
    : memberHosts,
);
const ownerHosts = await requestFlow("owner host list", () => plane.listHostsWithTransfers(owner));
keepResult(
  "owner host list",
  ownerHosts.ok ? JSON.stringify(ownerHosts.value).includes(`"hostId":"${HOST}"`) : ownerHosts,
);

const states = new Map<string, HostStateObject>();
const HOST_STATE = {
  idFromName: (name: string) => name,
  get: (id: string) => {
    const known = states.get(id);
    if (known) return known;
    const created = new hostStates.HostState(objectState(`host-state:${id}`), objectEnv);
    states.set(id, created);
    return created;
  },
};
const objectEnv = {
  ...env,
  HOST_TRUTH_MODE: "shadow",
  HOST_LIVE_PUSH: "on",
  HOST_STATE,
};
const stub = HOST_STATE.get(HOST);

const seedHost = {
  owner_user_id: "owner",
  auth_epoch: 0,
  machine_token_hash: tokenHash(MACHINE_TOKEN),
  device_public_key: null,
  signal_home: null,
};
const seeded = stub.syncTruth({
  bookmark: `${MAIN_RANGE}-00000000`,
  read_at: NOW - 60_000,
  host: seedHost,
  memberships: [{ membership_id: "membership-owner", user_id: "owner", role: "owner", status: "active" }],
  sessions: [],
});
check("the main truth seed applies to the object", seeded.applied, seeded);

const shadowTruth = truth.hostTruthStore(objectEnv);
const synced = await flow("truth sync", async () =>
  shadowTruth ? await Effect.runPromise(shadowTruth.sync([HOST], NOW, true)) : "no truth store",
);
const members = stub.readTruthMembers();
keepResult("truth sync", { members: [...(members.user_ids ?? [])].sort(), state: members.state });
check(
  `truth sync: the members answer has a ${GATE_ON ? "null" : "main D1"} bookmark`,
  bookmarkKind(members.bookmark) === (GATE_ON ? "none" : "main"),
  { bookmark: bookmarkKind(members.bookmark), synced },
);

const started = await flow("truth start", () =>
  stub.startTruthSession({
    host_id: HOST,
    session_id: "remote-session-2",
    user_id: "member",
    auth_session_hash: tokenHash(SESSION_TOKEN),
    expires_at: NOW + DAY_MS,
    roles: ["owner", "admin", "member"],
    now: NOW,
  }),
);
keepResult("truth start", started.state);
const flushed = await flow("truth flush", () => stub.flushTruth());
keepResult("truth flush", {
  pending: flushed.count,
  copied: hostRows.prepare("SELECT COUNT(*) AS count FROM remote_sessions WHERE session_id = 'remote-session-2'").get()
    ?.count,
});

const swept = await flow("truth sweep", async () => {
  await Effect.runPromise(truth.sweepPendingHostTruth(objectEnv, NOW));
  return main.prepare("SELECT passes FROM host_truth_sweep WHERE slot = 1").get()?.passes ?? null;
});
keepResult("truth sweep", swept);

const readTruth = truth.hostTruthStore(
  { ...objectEnv, HOST_TRUTH_MODE: "read", HOST_TRUTH_SAMPLE: "1" },
  undefined,
  () => 0,
);
const read = await flow("truth read verify", async () => {
  if (!readTruth) return "no truth store";
  const lookup = await Effect.runPromise(readTruth.readHost(HOST, NOW));
  await Effect.runPromise(lookup.background);
  return lookup.host?.owner_user_id ?? null;
});
keepResult("truth read verify", read);

class PromptCopySink extends copySinks.HostCopySink {
  protected windowMs(): number {
    return 0;
  }
}
const sink = new PromptCopySink(objectState("host-copy-sink"), objectEnv);
const copyRow: HostTruthOutboxRow = {
  session_id: "remote-session-3",
  host_id: HOST,
  user_id: "member",
  membership_id: "membership-member",
  auth_session_hash: tokenHash(SESSION_TOKEN),
  started_at: NOW,
  expires_at: NOW + DAY_MS,
  ended_at: null,
  queued_at: NOW,
  version: 1,
};
const sinkCopy = await flow("copy sink", () => sink.copy([copyRow]));
keepResult("copy sink", {
  copied: sinkCopy.copied,
  rows: hostRows.prepare("SELECT COUNT(*) AS count FROM remote_sessions WHERE session_id = 'remote-session-3'").get()
    ?.count,
});
check(
  `copy sink: the copy result names ${GATE_ON ? "HOST_DB" : "no database"}`,
  GATE_ON ? JSON.stringify(sinkCopy).includes('"database":"host"') : !JSON.stringify(sinkCopy).includes("database"),
  sinkCopy,
);

let windowDone = Promise.withResolvers<void>();
let failLookup = true;
let failBatch = false;
let lookups = 0;
async function copyFaults(query: string) {
  if (query.includes("host_d1_state")) {
    lookups += 1;
    if (failLookup) {
      failLookup = false;
      throw new Error("Host database unavailable");
    }
  }
  if (query.includes("host_d1_capture")) throw new Error("Main fence unavailable");
  if (failBatch && query.includes("INSERT INTO remote_sessions")) {
    failBatch = false;
    forgetHostD1Truth(recoveryHost);
    failLookup = true;
    throw new Error("Shared session copy failed");
  }
}
const recoveryHost = sqliteD1(host, copyFaults);
const failedSinkName = "copy-sink-recovery";
const recoveringSink = new PromptCopySink(
  { ...objectState(failedSinkName), waitUntil: (work: Promise<void>) => windowDone.resolve(work) },
  {
    ...objectEnv,
    HOST_D1_MODE: GATE_ON ? "write" : "read",
    HOST_DB: recoveryHost,
    DB: sqliteD1(main, copyFaults),
  },
);
async function copyWindow() {
  const calls = ["copy-a", "copy-b"].map((session_id) =>
    recoveringSink.copy([{ ...copyRow, session_id, ended_at: NOW }]),
  );
  const completed = await windowDone.promise.then(
    () => true,
    () => false,
  );
  windowDone = Promise.withResolvers<void>();
  const answers = await Promise.all(calls.map((call) => Promise.race([call, null])));
  const copiedRows = (database: DatabaseSync) =>
    database.prepare("SELECT count(*) AS n FROM remote_sessions WHERE session_id IN ('copy-a', 'copy-b')").get()?.n;
  return {
    completed,
    lookups,
    answers,
    rows: copiedRows(hostRows),
    otherRows: copiedRows(GATE_ON ? main : host),
    objectRows: objectWrites[failedSinkName] ?? 0,
  };
}
const unavailable = await copyWindow();
check(
  "copy sink: a failed database lookup returns a failure to both callers without a write",
  unavailable.completed &&
    unavailable.lookups === 1 &&
    unavailable.answers.every((answer) => answer?.copied === false) &&
    unavailable.rows === 0 &&
    unavailable.otherRows === 0 &&
    unavailable.objectRows === 0,
  unavailable,
);
failBatch = true;
const isolated = await copyWindow();
check(
  "copy sink: a lookup failure on the first separate copy does not stop the next copy",
  isolated.completed &&
    isolated.answers[0]?.copied === false &&
    isolated.answers[1]?.copied === true &&
    isolated.rows === 1 &&
    isolated.otherRows === 0 &&
    isolated.objectRows === 0,
  isolated,
);
const retried = await copyWindow();
check(
  "copy sink: both callers can retry on the same object after recovery",
  retried.completed &&
    retried.answers.every((answer) => answer?.copied) &&
    retried.rows === 2 &&
    retried.otherRows === 0 &&
    retried.objectRows === 0,
  retried,
);

const sent: string[] = [];
function liveSocket(credential: string) {
  return {
    deserializeAttachment: () => ({ connectedAt: 1, hostId: HOST, credential }),
    send: (text: string) => {
      sent.push(text);
    },
  };
}
const liveRequest = JSON.stringify({
  type: "live-activity",
  id: "push-1",
  token: "ab".repeat(8),
  environment: "production",
  event: "end",
  sealed: null,
  timestamp: Math.floor(NOW / 1000),
  staleAt: null,
  priority: 10,
});
const credentialObject = new hostStates.HostState(objectState(`host-state:${HOST}:credential`), objectEnv);
await flow("stored credential", () =>
  credentialObject.webSocketMessage(liveSocket(tokenHash(MACHINE_TOKEN)), liveRequest),
);
await flow("wrong credential", () => credentialObject.webSocketMessage(liveSocket(tokenHash("wrong")), liveRequest));
keepResult(
  "stored credential",
  sent.map((text) => JSON.parse(text).status ?? null),
);

if (GATE_ON) {
  const olderHost = stub.syncTruth({
    bookmark: `${HOST_RANGE}-00000000`,
    database: "host",
    read_at: Date.now(),
    host: seedHost,
    memberships: [],
    sessions: [],
  });
  check("an older HOST_DB snapshot after the switch to HOST_DB is refused", !olderHost.applied, { olderHost });
  const mainAgain = stub.syncTruth({
    bookmark: `${MAIN_RANGE}-7fffffff`,
    read_at: Date.now(),
    host: seedHost,
    memberships: [
      { membership_id: "membership-owner", user_id: "owner", role: "owner", status: "active" },
      { membership_id: "membership-member", user_id: "member", role: "member", status: "active" },
    ],
    sessions: [],
  });
  const kept = await stub.readTruthSession("remote-session-2", NOW);
  check(
    "a main D1 snapshot after a HOST_DB copy keeps the copied session, because the main D1 does not show the copy",
    mainAgain.applied && kept.state === "valid",
    { mainAgain, kept },
  );
  const switchStatements = (flowObjectStatements["truth sync"] ?? []).filter((entry) => /truth_source/u.test(entry));
  check("truth sync: the object stores the source database of the truth", switchStatements.length > 0, {
    switchStatements,
    rowsWritten: objectWrites,
  });
} else {
  const sourceStatements = objectStatements.filter(
    (entry) => /truth_source/u.test(entry) && !/sqlite_master/u.test(entry),
  );
  check("no object statement uses the truth source table", sourceStatements.length === 0, {
    statements: sourceStatements,
  });
}

check("no D1 bookmark goes to the other database, and AccountLive gets no HOST_DB bookmark", violations.length === 0, {
  violations,
});

if (!GATE_ON) {
  check("no flow sends a statement to HOST_DB", !log.some((entry) => entry.startsWith("host ")), {
    hostStatements: log.filter((entry) => entry.startsWith("host ")),
  });
  check(
    "pushed servers change: AccountLive gets the main D1 bookmark",
    (flowLiveChanges["pushed servers change"] ?? []).every((change) => change.bookmark === "main") &&
      (flowLiveChanges["pushed servers change"] ?? []).length > 0,
    flowLiveChanges["pushed servers change"],
  );
  if (WRITE_BASELINE) {
    await writeFile(BASELINE, `${JSON.stringify(flowLogs, null, 2)}\n`);
    console.log(`Wrote ${Object.keys(flowLogs).length} flow statement logs to ${BASELINE}`);
    globalThis.fetch = originalFetch;
    process.exit(0);
  }
  const expected = decodeBaseline(readFileSync(BASELINE, "utf8"));
  for (const [name, baseline] of Object.entries(expected)) {
    const actual = flowLogs[name] ?? [];
    const firstDifference = actual.findIndex((statement, index) => statement !== baseline[index]);
    check(
      `${name}: the main D1 gets the same SQL, in the same order, on the same route as the code before this change`,
      actual.length === baseline.length && firstDifference === -1,
      {
        statements: actual.length,
        baseline: baseline.length,
        ...(firstDifference === -1
          ? {}
          : { index: firstDifference, actual: actual[firstDifference], expected: baseline[firstDifference] }),
      },
    );
  }
  check(
    "the baseline has the same flows as this run",
    JSON.stringify(Object.keys(expected)) === JSON.stringify(Object.keys(flowLogs)),
    { baseline: Object.keys(expected), run: Object.keys(flowLogs) },
  );
} else {
  const hostOnly: [string, RegExp][] = [
    ["host hidden", /host_auth_events/u],
    ["plan changed", /remote_memberships/u],
    ["license changed", /remote_memberships/u],
    ["pushed servers change", /remote_memberships/u],
    ["member host list", /remote_hosts/u],
    ["owner host list", /remote_hosts/u],
    ["truth sync", /remote_hosts/u],
    ["truth flush", /remote_sessions/u],
    ["truth sweep", /remote_hosts/u],
    ["truth read verify", /remote_hosts/u],
    ["copy sink", /remote_sessions/u],
    ["stored credential", /remote_hosts/u],
    ["wrong credential", /remote_hosts/u],
  ];
  for (const [name, table] of hostOnly) {
    const entries = flowLogs[name] ?? [];
    const hostEntries = entries.filter((entry) => entry.startsWith("host ") && HOST_TABLE_PATTERN.test(entry));
    const onHost = hostEntries.filter((entry) => table.test(entry));
    const onMain = entries.filter((entry) => entry.startsWith("main ") && HOST_TABLE_PATTERN.test(entry));
    const offPrimary = hostEntries.filter(
      (entry) => !entry.startsWith("host primary") && !entry.startsWith("host session first-primary"),
    );
    check(
      `${name}: the host rows come from the HOST_DB primary, and the main D1 gets no host table statement`,
      onHost.length > 0 && onMain.length === 0 && offPrimary.length === 0,
      { onHost, onMain, offPrimary },
    );
  }
  for (const name of ["host hidden", "plan changed", "license changed"]) {
    const entries = flowLogs[name] ?? [];
    check(
      `${name}: the server change goes into the HOST_DB outbox, not into the main outbox`,
      entries.some((entry) => entry.startsWith("host primary: INSERT INTO host_auth_events")) &&
        !entries.some((entry) => entry.startsWith("main ") && entry.includes("INSERT INTO remote_auth_events")),
      { entries },
    );
  }
  check(
    "pushed servers change: AccountLive gets no bookmark, because the users come from HOST_DB",
    (flowLiveChanges["pushed servers change"] ?? []).every((change) => change.bookmark === "none") &&
      (flowLiveChanges["pushed servers change"] ?? []).length > 0,
    flowLiveChanges["pushed servers change"],
  );
}

globalThis.fetch = originalFetch;
await mkdir(OUT, { recursive: true });
await writeFile(
  join(OUT, `${MODE}.json`),
  `${JSON.stringify({ checks, results, flowLogs, flowObjectStatements, objectWrites }, null, 2)}\n`,
);
process.exit(0);

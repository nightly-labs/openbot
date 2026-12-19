import { readdirSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { plugin } from "bun";
import { Effect, Schema } from "effect";
import {
  forgetHostD1Truth,
  hostD1DisplayReads,
  hostD1Mode,
  hostD1Rows,
  hostD1WriteTruth,
  resolveHostD1Truth,
  tickHostD1,
  withHostD1Truth,
} from "../src/server/host-d1";
import { d1Source, observedD1 } from "../src/server/observed-d1";
import { createWorkerHandler } from "../src/server/worker-handler";
import { sqliteD1 } from "./sqlite-d1";

const ROOT = resolve(import.meta.dirname, "../../..");
const MAIN_MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations");
const HOST_MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations-hosts");
const OUT = join(ROOT, ".openbot-build", "host-d1-dual-write");
const NOW = Date.UTC(2026, 11, 18, 12, 0, 0);

interface Check {
  name: string;
  passed: boolean;
  detail?: unknown;
}

const checks: Check[] = [];

function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
  console.log(`${passed ? "PASS" : "FAIL"} ${name}`);
  if (!passed && detail !== undefined) console.error(JSON.stringify(detail, null, 2));
}

function migratedDatabase(directory: string, foreignKeys: boolean): DatabaseSync {
  const database = new DatabaseSync(":memory:");
  database.exec(`PRAGMA foreign_keys = ${foreignKeys ? "ON" : "OFF"}`);
  for (const file of readdirSync(directory)
    .filter((name) => name.endsWith(".sql"))
    .sort()) {
    database.exec(readFileSync(join(directory, file), "utf8"));
  }
  return database;
}

const ScalarValue = Schema.Union([Schema.String, Schema.Number, Schema.Null]);

function scalar(database: DatabaseSync, sql: string): string | number | null {
  const row = database.prepare(sql).get();
  if (!row || typeof row !== "object") return null;
  const first = Object.values(row)[0];
  return first === undefined ? null : Schema.decodeUnknownSync(ScalarValue)(first);
}

function countingD1(base: D1Database, log: { stateReads: number; hostWrites: number }): D1Database {
  const sources = new WeakMap<D1PreparedStatement, { sql: string; source: D1PreparedStatement }>();
  const record = (sql: string) => {
    if (/FROM\s+host_d1_state\b/i.test(sql)) log.stateReads += 1;
    if (/^\s*(INSERT|UPDATE|DELETE)\b/i.test(sql) && /\bremote_hosts\b/i.test(sql)) log.hostWrites += 1;
  };
  const wrapStatement = (sql: string, stmt: D1PreparedStatement): D1PreparedStatement => {
    function raw<T = unknown[]>(options: { columnNames: true }): Promise<[string[], ...T[]]>;
    function raw<T = unknown[]>(options?: { columnNames?: false }): Promise<T[]>;
    function raw<T = unknown[]>(options?: { columnNames?: boolean }): Promise<[string[], ...T[]] | T[]> {
      record(sql);
      return options?.columnNames ? stmt.raw<T>({ columnNames: true }) : stmt.raw<T>();
    }
    const wrapped: D1PreparedStatement = {
      bind: (...values) => wrapStatement(sql, stmt.bind(...values)),
      first: <T>(column?: string) => {
        record(sql);
        return column === undefined ? stmt.first<T>() : stmt.first<T>(column);
      },
      run: <T>() => {
        record(sql);
        return stmt.run<T>();
      },
      all: <T>() => {
        record(sql);
        return stmt.all<T>();
      },
      raw,
    };
    sources.set(wrapped, { sql, source: stmt });
    return wrapped;
  };
  const batch = <T>(target: D1Database | D1DatabaseSession, statements: D1PreparedStatement[]) =>
    target.batch<T>(
      statements.map((statement) => {
        const entry = sources.get(statement);
        if (!entry) return statement;
        record(entry.sql);
        return entry.source;
      }),
    );
  return {
    prepare: (query) => wrapStatement(query, base.prepare(query)),
    batch: <T>(statements: D1PreparedStatement[]) => batch<T>(base, statements),
    exec: (query) => {
      record(query);
      return base.exec(query);
    },
    dump: () => base.dump(),
    withSession: (constraint) => {
      const session = base.withSession(constraint);
      return {
        prepare: (query) => wrapStatement(query, session.prepare(query)),
        batch: <T>(statements: D1PreparedStatement[]) => batch<T>(session, statements),
        getBookmark: () => session.getBookmark(),
      };
    },
  };
}

function failingD1(message: string): D1Database {
  const fail = () => Promise.reject(new Error(message));
  const stmt: D1PreparedStatement = {
    bind: () => stmt,
    first: fail,
    run: fail,
    all: fail,
    raw: fail,
  };
  const session: D1DatabaseSession = {
    prepare: () => stmt,
    batch: fail,
    getBookmark: () => null,
  };
  return {
    prepare: () => stmt,
    batch: fail,
    exec: fail,
    dump: fail,
    withSession: () => session,
  };
}

const main = migratedDatabase(MAIN_MIGRATIONS, true);
const host = migratedDatabase(HOST_MIGRATIONS, false);

main
  .prepare(
    "INSERT INTO users(id, email, identity_key, created_at, updated_at) VALUES ('owner', 'owner@example.test', 'owner', ?, ?)",
  )
  .run(NOW, NOW);
main
  .prepare(
    `INSERT INTO remote_hosts(host_id, owner_user_id, name, auth_epoch, created_at, updated_at)
     VALUES ('host-1', 'owner', 'Initial Host', 1, ?, ?)`,
  )
  .run(NOW, NOW);
main
  .prepare(
    `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at)
     VALUES ('mem-1', 'host-1', 'owner', 'owner', 'active', ?, ?)`,
  )
  .run(NOW, NOW);

const mainCounts = { stateReads: 0, hostWrites: 0 };
const hostCounts = { stateReads: 0, hostWrites: 0 };
const mainD1 = countingD1(sqliteD1(main), mainCounts);
const hostD1 = countingD1(sqliteD1(host), hostCounts);

const limiter = { limit: async () => ({ success: true }) };

const RenamePayload = Schema.Struct({ name: Schema.String, swallowError: Schema.optional(Schema.Boolean) });
const RenameResponse = Schema.Struct({ ok: Schema.Boolean, target: Schema.String, attempts: Schema.Number });
const ReadResponse = Schema.Struct({
  name: Schema.NullOr(Schema.String),
  target: Schema.String,
  displayIsHost: Schema.Boolean,
});

let activeMode: "read" | "write" = "write";
let requestAttempts = 0;

const worker = createWorkerHandler(async (request, bindings) => {
  if (!bindings.DB) return new Response(null, { status: 500 });
  const dbBindings = { ...bindings, DB: bindings.DB };
  const url = new URL(request.url);
  if (request.method === "GET" && url.pathname === "/__test/upgrade") {
    requestAttempts += 1;
    try {
      await hostD1Rows(dbBindings).prepare("UPDATE remote_hosts SET name = name WHERE host_id = 'host-1'").run();
      return new Response(null, { status: 204 });
    } catch (error) {
      if (!(error instanceof Error) || !error.message.includes("host_d1_moved")) throw error;
      return new Response(null, { status: 503 });
    }
  }
  if (request.method === "POST" && url.pathname === "/__test/rename-host") {
    requestAttempts += 1;
    const payload = Schema.decodeUnknownSync(RenamePayload)(await request.json());
    const db = hostD1Rows(dbBindings);
    try {
      await db.prepare("UPDATE remote_hosts SET name = ? WHERE host_id = 'host-1'").bind(payload.name).run();
      return Response.json({
        ok: true,
        target: hostD1WriteTruth(dbBindings) ? "host" : "main",
        attempts: requestAttempts,
      });
    } catch (error) {
      if (payload.swallowError) {
        return Response.json({ error: { code: "internal", message: "caught" } }, { status: 500 });
      }
      throw error;
    }
  }
  if (request.method === "GET" && url.pathname === "/__test/read-host") {
    const row = await hostD1Rows(dbBindings)
      .prepare("SELECT name FROM remote_hosts WHERE host_id = 'host-1'")
      .first<{ name: string }>();
    const display = hostD1DisplayReads(dbBindings);
    return Response.json({
      name: row?.name ?? null,
      target: hostD1WriteTruth(dbBindings) ? "host" : "main",
      displayIsHost: d1Source(display) === d1Source(hostD1),
    });
  }
  if (request.method === "GET" && url.pathname === "/health/live") {
    return Response.json({ service: "openbot-auth-api", status: "ok" });
  }
  return new Response(null, { status: 404 });
});

function workerBindings() {
  return {
    DB: mainD1,
    HOST_DB: hostD1,
    TRUTH_ADD_BACK_CUTS: activeMode === "write" ? "list,host-d1-write" : "list,host-d1-read",
    MARKETPLACE_INGRESS_RATE_LIMITER: limiter,
  };
}

let time = NOW + 1_000;
let settled = false;
for (let step = 0; step < 30; step += 1) {
  const result = await Effect.runPromise(
    tickHostD1({ DB: mainD1, HOST_DB: hostD1, HOST_D1_MODE: "shadow", HOST_D1_BACKFILL_ROWS: "100" }, time),
  );
  time += 1_000;
  if (result && !result.busy && result.drained === 0 && result.backfilled === 0) {
    settled = true;
    break;
  }
}
check("shadow backfill settles before write mode deploy", settled, {
  hostName: scalar(host, "SELECT name FROM remote_hosts WHERE host_id = 'host-1'"),
});

activeMode = "write";
requestAttempts = 0;
const preCutoverResponse = await worker.fetch(
  new Request("https://api.openbot.run/__test/rename-host", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Pre-Cutover Main" }),
  }),
  workerBindings(),
);
const preCutoverBody = Schema.decodeUnknownSync(RenameResponse)(await preCutoverResponse.json());
check(
  "pre-cutover write mode: when host_d1_state.truth is still main, requests stay on main and do not write HOST_DB",
  preCutoverResponse.status === 200 &&
    hostD1Mode(workerBindings()) === "write" &&
    preCutoverBody.target === "main" &&
    scalar(main, "SELECT name FROM remote_hosts WHERE host_id = 'host-1'") === "Pre-Cutover Main" &&
    scalar(host, "SELECT name FROM remote_hosts WHERE host_id = 'host-1'") === "Initial Host",
  {
    status: preCutoverResponse.status,
    body: preCutoverBody,
    mainName: scalar(main, "SELECT name FROM remote_hosts WHERE host_id = 'host-1'"),
    hostName: scalar(host, "SELECT name FROM remote_hosts WHERE host_id = 'host-1'"),
  },
);

const cutover = await Effect.runPromise(
  tickHostD1(
    { DB: mainD1, HOST_DB: hostD1, TRUTH_ADD_BACK_CUTS: "list,host-d1-write", HOST_D1_BACKFILL_ROWS: "100" },
    time,
  ),
);
time += 1_000;
check(
  "cutover: tickHostD1 closes main fence, drains pre-cutover write, and flips host_d1_state.truth to host",
  cutover?.step === "cutover" &&
    cutover.truth === "split" &&
    scalar(main, "SELECT closed FROM host_d1_capture WHERE id = 1") === 1 &&
    scalar(host, "SELECT truth FROM host_d1_state WHERE id = 1") === "host" &&
    scalar(host, "SELECT reverse FROM host_d1_state WHERE id = 1") === 1 &&
    scalar(host, "SELECT name FROM remote_hosts WHERE host_id = 'host-1'") === "Pre-Cutover Main",
  {
    cutover,
    mainClosed: scalar(main, "SELECT closed FROM host_d1_capture WHERE id = 1"),
    hostName: scalar(host, "SELECT name FROM remote_hosts WHERE host_id = 'host-1'"),
  },
);

async function primeStaleMain() {
  host.prepare("UPDATE host_d1_state SET truth = 'main' WHERE id = 1").run();
  forgetHostD1Truth(hostD1);
  const truth = await resolveHostD1Truth(workerBindings());
  host.prepare("UPDATE host_d1_state SET truth = 'host' WHERE id = 1").run();
  return truth;
}

await primeStaleMain();
requestAttempts = 0;
const upgrade = await worker.fetch(
  new Request("https://api.openbot.run/__test/upgrade", { headers: { Upgrade: "WebSocket" } }),
  workerBindings(),
);
check("A database move cannot replay a WebSocket upgrade.", upgrade.status === 503 && requestAttempts === 1, {
  status: upgrade.status,
  requestAttempts,
});

const stalePrimed = await primeStaleMain();
requestAttempts = 0;
const cutoverRetryResponse = await worker.fetch(
  new Request("https://api.openbot.run/__test/rename-host", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Retried Cutover Host", swallowError: true }),
  }),
  workerBindings(),
);
const cutoverRetryBody = Schema.decodeUnknownSync(RenameResponse)(await cutoverRetryResponse.json());
check(
  "in-flight cutover retry: stale main cache hitting host_d1_moved (even when caught into 500) replays POST JSON body onto HOST_DB",
  stalePrimed === "main" &&
    cutoverRetryResponse.status === 200 &&
    cutoverRetryBody.target === "host" &&
    cutoverRetryBody.attempts === 2 &&
    scalar(host, "SELECT name FROM remote_hosts WHERE host_id = 'host-1'") === "Retried Cutover Host" &&
    scalar(main, "SELECT name FROM remote_hosts WHERE host_id = 'host-1'") === "Pre-Cutover Main",
  {
    stalePrimed,
    status: cutoverRetryResponse.status,
    body: cutoverRetryBody,
    mainName: scalar(main, "SELECT name FROM remote_hosts WHERE host_id = 'host-1'"),
    hostName: scalar(host, "SELECT name FROM remote_hosts WHERE host_id = 'host-1'"),
  },
);

host.prepare("UPDATE host_d1_state SET updated_at = ?, synced_at = ? WHERE id = 1").run(time, time);
forgetHostD1Truth(hostD1);
const stateReadsBefore = hostCounts.stateReads;
const mainWritesBefore = mainCounts.hostWrites;
const settledRead1 = await worker.fetch(new Request("https://api.openbot.run/__test/read-host"), workerBindings());
const settledRead2 = await worker.fetch(new Request("https://api.openbot.run/__test/read-host"), workerBindings());
const settledWrite = await worker.fetch(
  new Request("https://api.openbot.run/__test/rename-host", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Settled Host Write" }),
  }),
  workerBindings(),
);
const settledRead1Body = Schema.decodeUnknownSync(ReadResponse)(await settledRead1.json());
const settledRead2Body = Schema.decodeUnknownSync(ReadResponse)(await settledRead2.json());
check(
  "settled write mode: 3 requests share 1 cached host_d1_state read, display reads use HOST_DB, and main gets 0 host writes",
  hostCounts.stateReads - stateReadsBefore === 1 &&
    mainCounts.hostWrites === mainWritesBefore &&
    settledRead1Body.target === "host" &&
    settledRead1Body.displayIsHost === true &&
    settledRead2Body.name === "Retried Cutover Host" &&
    settledWrite.status === 200 &&
    scalar(host, "SELECT name FROM remote_hosts WHERE host_id = 'host-1'") === "Settled Host Write",
  {
    stateReadsDelta: hostCounts.stateReads - stateReadsBefore,
    mainWritesDelta: mainCounts.hostWrites - mainWritesBefore,
    settledRead1Body,
    settledRead2Body,
    hostName: scalar(host, "SELECT name FROM remote_hosts WHERE host_id = 'host-1'"),
  },
);

class FakeDurableObject {
  readonly ctx: unknown;
  readonly env: unknown;
  constructor(ctx: unknown, env: unknown) {
    this.ctx = ctx;
    this.env = env;
  }
}

const bucket = {
  get: async () => null,
  put: async () => null,
  delete: async () => undefined,
  list: async () => ({ objects: [], truncated: false, delimitedPrefixes: [] }),
};
const ticketKeys = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const doEnv = {
  DB: mainD1,
  HOST_DB: hostD1,
  TRUTH_ADD_BACK_CUTS: "list,host-d1-write",
  AVATARS: bucket,
  SKILLS: bucket,
  SITES: bucket,
  MARKETPLACE_INGRESS_RATE_LIMITER: limiter,
  MARKETPLACE_MUTATION_RATE_LIMITER: limiter,
  MARKETPLACE_UPLOAD_RATE_LIMITER: limiter,
  SITE_REPORT_RATE_LIMITER: limiter,
  GITHUB_TOKEN_RATE_LIMITER: limiter,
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
  name: "host-d1-dual-write-do",
  setup(build) {
    build.module("cloudflare:workers", () => ({
      exports: {
        env: doEnv,
        waitUntil: () => undefined,
        DurableObject: FakeDurableObject,
        WorkerEntrypoint: FakeDurableObject,
      },
      loader: "object",
    }));
  },
});

const HostListJson = Schema.Struct({ hosts: Schema.Array(Schema.Struct({ name: Schema.String })) });

interface AccountLiveInstance {
  hostList(
    user: {
      id: string;
      email: string;
      name: string;
      avatarUrl: null;
      analyticsEnabled: null;
      chatColor: null;
    },
    bookmark: string | null,
  ): Promise<{ readonly kind: string; readonly text?: string }>;
  changed(topics: readonly string[], bookmark: string | null): number;
}

interface FakeDoCtx {
  readonly storage: {
    readonly sql: {
      exec(sql: string, ...bindings: (string | number | null)[]): { toArray(): unknown[] };
    };
  };
  setWebSocketAutoResponse(pair: unknown): void;
  getWebSockets(): unknown[];
  waitUntil(promise: Promise<unknown>): void;
  readonly id: { equals(other: unknown): boolean };
}

interface FakeDoEnv {
  readonly DB: D1Database;
  readonly HOST_DB: D1Database;
  readonly TRUTH_ADD_BACK_CUTS: string;
}

interface AccountLiveModule {
  AccountLive: new (ctx: FakeDoCtx, env: FakeDoEnv) => AccountLiveInstance;
}

const accountLiveMod: AccountLiveModule = await import(
  join(ROOT, "apps", "auth-api", "src", "server", "account-live-object.ts")
);
const doSqlite = new DatabaseSync(":memory:");
const fakeCtx: FakeDoCtx = {
  storage: {
    sql: {
      exec: (sql: string, ...bindings: (string | number | null)[]) => {
        const stmt = doSqlite.prepare(sql);
        if (/^\s*SELECT\b|RETURNING\b/i.test(sql)) {
          const rows = stmt.all(...bindings);
          return { toArray: () => rows };
        }
        stmt.run(...bindings);
        return { toArray: () => [] };
      },
    },
  },
  setWebSocketAutoResponse: () => undefined,
  getWebSockets: () => [],
  waitUntil: () => undefined,
  id: { equals: () => false },
};
Object.assign(globalThis, {
  WebSocketRequestResponsePair: class {
    constructor(
      readonly request: string,
      readonly response: string,
    ) {}
  },
});

const accountLive = new accountLiveMod.AccountLive(fakeCtx, doEnv);
const user = {
  id: "owner",
  email: "owner@example.test",
  name: "Owner",
  avatarUrl: null,
  analyticsEnabled: null,
  chatColor: null,
};
const doListOnHost = await accountLive.hostList(user, null);
host.prepare("UPDATE host_d1_state SET truth = 'main' WHERE id = 1").run();
forgetHostD1Truth(hostD1);
accountLive.changed(["servers"], null);
const doListOnMain = await accountLive.hostList(user, null);
host.prepare("UPDATE host_d1_state SET truth = 'host' WHERE id = 1").run();
forgetHostD1Truth(hostD1);
const doHostName =
  doListOnHost.kind === "list" && doListOnHost.text
    ? Schema.decodeUnknownSync(HostListJson)(JSON.parse(doListOnHost.text)).hosts[0]?.name
    : null;
const doMainName =
  doListOnMain.kind === "list" && doListOnMain.text
    ? Schema.decodeUnknownSync(HostListJson)(JSON.parse(doListOnMain.text)).hosts[0]?.name
    : null;
check(
  "AccountLive DO dynamically rebuilds RemoteControlPlane when host_d1_state.truth flips between host and main",
  doHostName === "Settled Host Write" && doMainName === "Pre-Cutover Main",
  { doListOnHost, doListOnMain, doHostName, doMainName },
);

activeMode = "read";
forgetHostD1Truth(hostD1);
const preRollbackResponse = await worker.fetch(
  new Request("https://api.openbot.run/__test/rename-host", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Pre-Rollback Host Write" }),
  }),
  workerBindings(),
);
const preRollbackBody = Schema.decodeUnknownSync(RenameResponse)(await preRollbackResponse.json());
check(
  "pre-rollback read mode: when host_d1_state.truth is still host, requests keep writing HOST_DB instead of failing on fenced main",
  preRollbackResponse.status === 200 &&
    hostD1Mode(workerBindings()) === "read" &&
    preRollbackBody.target === "host" &&
    scalar(host, "SELECT name FROM remote_hosts WHERE host_id = 'host-1'") === "Pre-Rollback Host Write",
  {
    status: preRollbackResponse.status,
    body: preRollbackBody,
    hostName: scalar(host, "SELECT name FROM remote_hosts WHERE host_id = 'host-1'"),
  },
);

const rollback = await Effect.runPromise(
  tickHostD1(
    { DB: mainD1, HOST_DB: hostD1, TRUTH_ADD_BACK_CUTS: "list,host-d1-read", HOST_D1_BACKFILL_ROWS: "100" },
    time + 65_000,
  ),
);
check(
  "rollback: tickHostD1 drains all post-cutover HOST_DB writes back to main, flips truth to main, and re-opens main fence",
  rollback?.step === "rollback" &&
    rollback.truth === "main" &&
    scalar(main, "SELECT closed FROM host_d1_capture WHERE id = 1") === 0 &&
    scalar(host, "SELECT truth FROM host_d1_state WHERE id = 1") === "main" &&
    scalar(host, "SELECT reverse FROM host_d1_state WHERE id = 1") === 0 &&
    scalar(main, "SELECT name FROM remote_hosts WHERE host_id = 'host-1'") === "Pre-Rollback Host Write",
  {
    rollback,
    mainName: scalar(main, "SELECT name FROM remote_hosts WHERE host_id = 'host-1'"),
    mainClosed: scalar(main, "SELECT closed FROM host_d1_capture WHERE id = 1"),
  },
);

host.prepare("UPDATE host_d1_state SET truth = 'host', closed = 1 WHERE id = 1").run();
forgetHostD1Truth(hostD1);
const staleHostPrimed = await resolveHostD1Truth(workerBindings());
setTimeout(() => {
  host.prepare("UPDATE host_d1_state SET truth = 'main', closed = 0 WHERE id = 1").run();
}, 40);

requestAttempts = 0;
const rollbackRetryResponse = await worker.fetch(
  new Request("https://api.openbot.run/__test/rename-host", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Retried Rollback Main", swallowError: true }),
  }),
  workerBindings(),
);
const rollbackRetryBody = Schema.decodeUnknownSync(RenameResponse)(await rollbackRetryResponse.json());
check(
  "in-flight rollback retry: stale host cache hitting host_d1_moved replays POST JSON body onto re-opened main",
  staleHostPrimed === "host" &&
    rollbackRetryResponse.status === 200 &&
    rollbackRetryBody.target === "main" &&
    rollbackRetryBody.attempts === 2 &&
    scalar(main, "SELECT name FROM remote_hosts WHERE host_id = 'host-1'") === "Retried Rollback Main",
  {
    staleHostPrimed,
    status: rollbackRetryResponse.status,
    body: rollbackRetryBody,
    mainName: scalar(main, "SELECT name FROM remote_hosts WHERE host_id = 'host-1'"),
  },
);

const brokenHost = failingD1("D1_ERROR: host unavailable");
const readFallbackOpen = await resolveHostD1Truth({ DB: mainD1, HOST_DB: brokenHost, HOST_D1_MODE: "read" });
forgetHostD1Truth(brokenHost);
main.prepare("UPDATE host_d1_capture SET closed = 1 WHERE id = 1").run();
let readFallbackClosedThrew = false;
try {
  await resolveHostD1Truth({ DB: mainD1, HOST_DB: brokenHost, HOST_D1_MODE: "read" });
} catch {
  readFallbackClosedThrew = true;
}
main.prepare("UPDATE host_d1_capture SET closed = 0 WHERE id = 1").run();
forgetHostD1Truth(brokenHost);
let writeModeFailureThrew = false;
try {
  await resolveHostD1Truth({ DB: mainD1, HOST_DB: brokenHost, HOST_D1_MODE: "write" });
} catch {
  writeModeFailureThrew = true;
}
const directMovedScopeCheck = await withHostD1Truth(workerBindings(), async () => hostD1WriteTruth(workerBindings()));
const emptyMain = sqliteD1(new DatabaseSync(":memory:"));
const unmigratedHost = sqliteD1(new DatabaseSync(":memory:"));
const readFallbackUnmigrated = await resolveHostD1Truth({
  DB: emptyMain,
  HOST_DB: unmigratedHost,
  HOST_D1_MODE: "read",
});
const healthLiveResponse = await worker.fetch(new Request("https://api.openbot.run/health/live"), {
  DB: mainD1,
  HOST_DB: brokenHost,
  HOST_D1_MODE: "write",
  MARKETPLACE_INGRESS_RATE_LIMITER: limiter,
});
check(
  "fallback safety: read falls back to main when open or unmigrated, read with closed main and write mode fail closed, and /health/live bypasses HOST_DB",
  readFallbackOpen === "main" &&
    readFallbackUnmigrated === "main" &&
    readFallbackClosedThrew &&
    writeModeFailureThrew &&
    directMovedScopeCheck === null &&
    healthLiveResponse.status === 200,
  {
    readFallbackOpen,
    readFallbackUnmigrated,
    readFallbackClosedThrew,
    writeModeFailureThrew,
    directMovedScopeCheck,
    healthLiveStatus: healthLiveResponse.status,
  },
);

main.prepare("UPDATE host_d1_capture SET closed = 1 WHERE id = 1").run();
host.prepare("UPDATE host_d1_state SET truth = 'main', closed = 0 WHERE id = 1").run();
forgetHostD1Truth(hostD1);
await resolveHostD1Truth({ DB: mainD1, HOST_DB: hostD1, HOST_D1_MODE: "write" });
host.prepare("UPDATE host_d1_state SET truth = 'host', closed = 0 WHERE id = 1").run();
let sessionAttempts = 0;
const sessionRetryTarget = await withHostD1Truth({ DB: mainD1, HOST_DB: hostD1, HOST_D1_MODE: "write" }, async () => {
  sessionAttempts += 1;
  const targetDb = hostD1WriteTruth({ HOST_DB: hostD1, HOST_D1_MODE: "write" }) ?? observedD1(mainD1);
  try {
    await targetDb
      .withSession("first-primary")
      .prepare("UPDATE remote_hosts SET name = 'Session Retried' WHERE host_id = 'host-1'")
      .run();
    return hostD1WriteTruth({ HOST_DB: hostD1, HOST_D1_MODE: "write" }) ? "host" : "main";
  } catch {
    return "caught";
  }
});
main.prepare("UPDATE host_d1_capture SET closed = 0 WHERE id = 1").run();
host.prepare("UPDATE host_d1_state SET truth = 'main', closed = 0 WHERE id = 1").run();
forgetHostD1Truth(hostD1);
check(
  "ObservedDatabase.withSession forwards host_d1_moved to withHostD1Truth retry even when caught",
  sessionAttempts === 2 &&
    sessionRetryTarget === "host" &&
    scalar(host, "SELECT name FROM remote_hosts WHERE host_id = 'host-1'") === "Session Retried",
  {
    sessionAttempts,
    sessionRetryTarget,
    hostName: scalar(host, "SELECT name FROM remote_hosts WHERE host_id = 'host-1'"),
  },
);

let orphanedCalls = 0;
const hangFirst = (base: D1Database): D1Database => {
  const wrap = (stmt: D1PreparedStatement): D1PreparedStatement => ({
    bind: (...values) => wrap(stmt.bind(...values)),
    first: <T>(column?: string) => {
      orphanedCalls += 1;
      if (orphanedCalls === 1) return new Promise<T | null>(() => undefined);
      return column === undefined ? stmt.first<T>() : stmt.first<T>(column);
    },
    run: <T>() => stmt.run<T>(),
    all: <T>() => stmt.all<T>(),
    raw: stmt.raw.bind(stmt),
  });
  return {
    prepare: (query) => wrap(base.prepare(query)),
    batch: <T>(statements: D1PreparedStatement[]) => base.batch<T>(statements),
    exec: (query) => base.exec(query),
    dump: () => base.dump(),
    withSession: (constraint) => base.withSession(constraint),
  };
};
const orphanedFirstHost = hangFirst(hostD1);
void resolveHostD1Truth({ DB: mainD1, HOST_DB: orphanedFirstHost, HOST_D1_MODE: "read" });
const secondCallerResult = await Promise.race([
  resolveHostD1Truth({ DB: mainD1, HOST_DB: orphanedFirstHost, HOST_D1_MODE: "read" }),
  new Promise<"timed_out">((resolve) => setTimeout(() => resolve("timed_out"), 200)),
]);
check(
  "resolveHostD1Truth does not share an in-flight Promise across requests when an earlier caller never settles",
  orphanedCalls === 2 && secondCallerResult === "main",
  { orphanedCalls, secondCallerResult },
);

const doOneLog = { stateReads: 0, hostWrites: 0 };
const doTwoLog = { stateReads: 0, hostWrites: 0 };
const doOneHost = countingD1(hostD1, doOneLog);
const doTwoHost = countingD1(hostD1, doTwoLog);
const versionMeta = { id: "worker-version-shared-test", tag: "", timestamp: "" };
const doOneTruth = await resolveHostD1Truth({
  DB: mainD1,
  HOST_DB: doOneHost,
  HOST_D1_MODE: "read",
  CF_VERSION_METADATA: versionMeta,
});
const doTwoTruth = await resolveHostD1Truth({
  DB: mainD1,
  HOST_DB: doTwoHost,
  HOST_D1_MODE: "read",
  CF_VERSION_METADATA: versionMeta,
});
const doTwoReadsBeforeForget = doTwoLog.stateReads;
host.prepare("UPDATE host_d1_state SET truth = 'host', closed = 0, reverse = 1 WHERE id = 1").run();
forgetHostD1Truth(doOneHost);
const doTwoTruthAfterForget = await resolveHostD1Truth({
  DB: mainD1,
  HOST_DB: doTwoHost,
  HOST_D1_MODE: "read",
  CF_VERSION_METADATA: versionMeta,
});
const doTwoWriteHandle = hostD1WriteTruth({
  HOST_DB: doTwoHost,
  HOST_D1_MODE: "read",
  CF_VERSION_METADATA: versionMeta,
});
host.prepare("UPDATE host_d1_state SET truth = 'main', closed = 0, reverse = 0 WHERE id = 1").run();
forgetHostD1Truth(doOneHost);
check(
  "CF_VERSION_METADATA shares cached host_d1_state truth across distinct DO HOST_DB handles, keeps each caller's own handle, and invalidates together on forget",
  doOneTruth === "main" &&
    doTwoTruth === "main" &&
    doOneLog.stateReads === 1 &&
    doTwoReadsBeforeForget === 0 &&
    doTwoTruthAfterForget === "host" &&
    doTwoLog.stateReads === 1 &&
    doTwoWriteHandle !== null &&
    d1Source(doTwoWriteHandle) === doTwoHost,
  {
    doOneTruth,
    doTwoTruth,
    doOneReads: doOneLog.stateReads,
    doTwoReadsBeforeForget,
    doTwoTruthAfterForget,
    doTwoReadsAfterForget: doTwoLog.stateReads,
    sameDoTwoHandle: doTwoWriteHandle !== null && d1Source(doTwoWriteHandle) === doTwoHost,
  },
);

const popEntries = new Map<string, string>();
const popDeletes: string[] = [];
const cacheKeyOf = (request: RequestInfo | URL): string =>
  typeof request === "string" ? request : request instanceof URL ? request.href : request.url;
const mockCache = {
  async match(request: RequestInfo | URL) {
    const raw = popEntries.get(cacheKeyOf(request));
    return raw === undefined ? undefined : new Response(raw, { headers: { "Content-Type": "application/json" } });
  },
  async put(request: RequestInfo | URL, response: Response) {
    popEntries.set(cacheKeyOf(request), await response.clone().text());
  },
  async delete(request: RequestInfo | URL) {
    const url = cacheKeyOf(request);
    popDeletes.push(url);
    return popEntries.delete(url);
  },
};
const originalCaches = Object.getOwnPropertyDescriptor(globalThis, "caches");
Object.defineProperty(globalThis, "caches", {
  configurable: true,
  writable: true,
  value: { open: async () => mockCache },
});
try {
  const popVer = { id: "worker-version-pop-test", tag: "", timestamp: "" };
  const iso1Log = { stateReads: 0, hostWrites: 0 };
  const iso2Log = { stateReads: 0, hostWrites: 0 };
  const iso3Log = { stateReads: 0, hostWrites: 0 };
  const iso1Host = countingD1(hostD1, iso1Log);
  const iso2Host = countingD1(hostD1, iso2Log);
  const iso3Host = countingD1(hostD1, iso3Log);
  const pop1 = await resolveHostD1Truth({
    DB: mainD1,
    HOST_DB: iso1Host,
    HOST_D1_MODE: "read",
    CF_VERSION_METADATA: popVer,
  });
  forgetHostD1Truth(iso1Host);
  const pop2 = await resolveHostD1Truth({
    DB: mainD1,
    HOST_DB: iso2Host,
    HOST_D1_MODE: "read",
    CF_VERSION_METADATA: popVer,
  });
  const iso2ReadsAfterPopHit = iso2Log.stateReads;
  host.prepare("UPDATE host_d1_state SET truth = 'host', closed = 0, reverse = 1 WHERE id = 1").run();
  let popRetryAttempts = 0;
  const popMovedResult = await withHostD1Truth(
    { DB: mainD1, HOST_DB: iso2Host, HOST_D1_MODE: "read", CF_VERSION_METADATA: popVer },
    async (attempt) => {
      popRetryAttempts = attempt;
      if (attempt === 1) throw new Error("D1_ERROR: host_d1_moved");
      return hostD1WriteTruth({ HOST_DB: iso2Host, HOST_D1_MODE: "read", CF_VERSION_METADATA: popVer })
        ? "host"
        : "main";
    },
  );
  forgetHostD1Truth(iso2Host);
  const pop3 = await resolveHostD1Truth({
    DB: mainD1,
    HOST_DB: iso3Host,
    HOST_D1_MODE: "read",
    CF_VERSION_METADATA: popVer,
  });
  host.prepare("UPDATE host_d1_state SET truth = 'main', closed = 0, reverse = 0 WHERE id = 1").run();
  forgetHostD1Truth(iso3Host);
  check(
    "PoP Cache API shares host_d1_state across cold isolates and invalidates + refreshes on host_d1_moved",
    pop1 === "main" &&
      pop2 === "main" &&
      iso1Log.stateReads === 1 &&
      iso2ReadsAfterPopHit === 0 &&
      iso2Log.stateReads === 1 &&
      popRetryAttempts === 2 &&
      popMovedResult === "host" &&
      pop3 === "host" &&
      iso3Log.stateReads === 0 &&
      popDeletes.length >= 1,
    {
      pop1,
      pop2,
      pop3,
      iso1Reads: iso1Log.stateReads,
      iso2ReadsAfterPopHit,
      iso2ReadsAfterRetry: iso2Log.stateReads,
      iso3Reads: iso3Log.stateReads,
      popRetryAttempts,
      popMovedResult,
      popDeletes: popDeletes.length,
    },
  );
} finally {
  if (originalCaches) Object.defineProperty(globalThis, "caches", originalCaches);
  else Object.defineProperty(globalThis, "caches", { configurable: true, writable: true, value: undefined });
}

await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, "report.json"), `${JSON.stringify({ checks }, null, 2)}\n`);
console.log(`Report: ${join(OUT, "report.json")}`);

const failed = checks.filter((item) => !item.passed);
if (failed.length > 0) {
  console.error(`${failed.length} check(s) failed.`);
  process.exit(1);
}

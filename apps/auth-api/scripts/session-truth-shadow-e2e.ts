import { type ChildProcess, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { watchTicketProofMessage } from "@openbot/contracts/signal-protocol/watch-relay";
import { Schema } from "effect";
import { freePort } from "./local-ports";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "session-truth-shadow");
const KEY_ID = "session-truth-1";
const PROBE_MODULE = "session-truth-probe.js";
const PROBE_PREFIX = "/__session-truth";
const MINUTE_CRON = "*/1 * * * *";
const FIVE_MINUTE_CRON = "*/5 * * * *";
const DAY_MS = 24 * 60 * 60_000;
const HOUR_MS = 60 * 60_000;

const PROBE_SOURCE = `import worker, { AccountLive } from "./index.js";
export * from "./index.js";

const emptyCounts = () => ({ d1Reads: 0, d1Writes: 0, objectCalls: 0, objectErrors: [], sql: [] });
let counts = emptyCounts();
const pending = new Set();
const statements = new WeakMap();
const cursors = new Map();
const broken = new Set();
const unmarkable = new Set();
const delays = new Map();
const down = new Set();
let failChanges = false;
let depth = 0;
let patched = false;
let rawAll = null;
const directFetch = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (url.hostname === "127.0.0.1" || url.hostname === "localhost") return directFetch(input, init);
  return Promise.resolve(Response.json({ error: { code: "blocked", message: "blocked" } }, { status: 503 }));
};

function track(value) {
  if (!value || typeof value.then !== "function") return value;
  const settled = Promise.resolve(value).then(() => undefined, () => undefined);
  pending.add(settled);
  settled.then(() => pending.delete(settled));
  return value;
}

function countStatement(statement) {
  const sql = statements.get(statement) ?? "";
  if (failChanges && sql.includes("auth_session_changes")) throw new Error("The probe breaks the change list.");
  counts.sql.push(sql.replace(/\\s+/g, " ").slice(0, 600));
  if (/^\\s*(select|with|pragma)\\b/i.test(sql) && !/\\b(insert|update|delete|replace)\\b/i.test(sql)) counts.d1Reads += 1;
  else counts.d1Writes += 1;
}

function guarded(original, before) {
  return function (...args) {
    if (depth > 0) return original.apply(this, args);
    before(this, args);
    depth += 1;
    try {
      return track(original.apply(this, args));
    } finally {
      depth -= 1;
    }
  };
}

function trackedStub(stub) {
  return new Proxy(stub, {
    get(target, property) {
      const value = target[property];
      if (typeof value !== "function" || typeof property !== "string" || !property.startsWith("sessionTruth")) return value;
      return (...args) => {
        counts.objectCalls += 1;
        const result = target[property](...args);
        Promise.resolve(result).catch((error) => counts.objectErrors.push(property + ": " + String(error)));
        return track(result);
      };
    },
  });
}

function patch(env) {
  if (patched) return;
  patched = true;
  const database = env.DB;
  const databaseProto = Object.getPrototypeOf(database);
  const sessionProto = Object.getPrototypeOf(database.withSession("first-unconstrained"));
  const statementProto = Object.getPrototypeOf(database.prepare("SELECT 1"));
  for (const proto of [databaseProto, sessionProto]) {
    const prepare = proto.prepare;
    proto.prepare = function (sql) {
      const statement = prepare.call(this, sql);
      statements.set(statement, sql);
      return statement;
    };
    proto.batch = guarded(proto.batch, (_, [list]) => {
      for (const statement of list) countStatement(statement);
    });
  }
  const bind = statementProto.bind;
  statementProto.bind = function (...values) {
    const bound = bind.apply(this, values);
    statements.set(bound, statements.get(this));
    return bound;
  };
  rawAll = statementProto.all;
  for (const method of ["first", "all", "run", "raw"]) {
    statementProto[method] = guarded(statementProto[method], (self) => countStatement(self));
  }
  const namespaceProto = Object.getPrototypeOf(env.ACCOUNT_LIVE);
  const get = namespaceProto.get;
  namespaceProto.get = function (...args) {
    return trackedStub(get.apply(this, args));
  };
}

async function settle() {
  let quiet = 0;
  const deadline = Date.now() + 6000;
  while (quiet < 3) {
    if (pending.size > 0 && Date.now() < deadline) {
      quiet = 0;
      await Promise.race([Promise.all([...pending]), new Promise((done) => setTimeout(done, 100))]);
      continue;
    }
    pending.clear();
    quiet += 1;
    await new Promise((done) => setTimeout(done, 0));
  }
}

export class ProbeAccountLive extends AccountLive {
  constructor(ctx, env) {
    const sql = ctx.storage.sql;
    const exec = sql.exec.bind(sql);
    const key = ctx.id.toString();
    const opened = cursors.get(key) ?? [];
    cursors.set(key, opened);
    sql.exec = (query, ...bindings) => {
      const cursor = exec(query, ...bindings);
      if (query.includes("truth_")) opened.push(cursor);
      return cursor;
    };
    super(ctx, env);
    this.probeKey = key;
    this.probeExec = exec;
  }

  sessionTruthSync(snapshot) {
    if (down.has(this.probeKey)) throw new Error("The probe stops this object.");
    if (broken.has(this.probeKey)) throw new Error("The probe breaks this object.");
    return super.sessionTruthSync(snapshot);
  }

  sessionTruthStale(at) {
    if (unmarkable.has(this.probeKey)) throw new Error("The probe breaks the stale mark.");
    return super.sessionTruthStale(at);
  }

  sessionTruthRead(sessionId, now) {
    if (down.has(this.probeKey)) throw new Error("The probe stops this object.");
    const delay = delays.get(this.probeKey) ?? 0;
    if (delay === 0) return super.sessionTruthRead(sessionId, now);
    return new Promise((done) => setTimeout(() => done(super.sessionTruthRead(sessionId, now)), delay));
  }

  probeState() {
    const tables = this.probeExec(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('truth_sessions', 'truth_differences') ORDER BY name",
    ).toArray().map((row) => row.name);
    const sessions = tables.includes("truth_sessions")
      ? this.probeExec(
          "SELECT kind, id, created_at, expires_at, used_at, revoked_at, device_id FROM truth_sessions ORDER BY kind, id",
        ).toArray()
      : [];
    const differences = tables.includes("truth_differences")
      ? this.probeExec("SELECT kind, count FROM truth_differences ORDER BY kind").toArray()
      : [];
    const rowsWritten = (cursors.get(this.probeKey) ?? []).reduce((sum, cursor) => sum + cursor.rowsWritten, 0);
    const profiles = this.probeExec(
      "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'truth_profile'",
    ).toArray().length > 0
      ? this.probeExec("SELECT name, read_at, stale_at FROM truth_profile").toArray()
      : [];
    return { tables, sessions, differences, rowsWritten, profile: profiles[0] ?? null };
  }

  sessionTruthWatchRead(tokenHash, now) {
    if (down.has(this.probeKey)) throw new Error("The probe stops this object.");
    return super.sessionTruthWatchRead(tokenHash, now);
  }

  probeAlarm() {
    return this.alarm();
  }

  probeDown(on) {
    if (on) down.add(this.probeKey);
    else down.delete(this.probeKey);
  }

  probeBreak(on) {
    if (on) broken.add(this.probeKey);
    else broken.delete(this.probeKey);
  }

  probeUnmarkable(on) {
    if (on) unmarkable.add(this.probeKey);
    else unmarkable.delete(this.probeKey);
  }

  probeDelay(ms) {
    if (ms > 0) delays.set(this.probeKey, ms);
    else delays.delete(this.probeKey);
  }

  probeInject(query, values) {
    this.probeExec(query, ...values);
  }
}

const CACHE_ORIGIN = "https://openbot.run";

function base64Url(bytes) {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/, "");
}

async function entryRequest(key) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("openbot-auth-session-cache:v1:" + key));
  return new Request(CACHE_ORIGIN + "/__openbot/auth-session/v1/" + base64Url(new Uint8Array(digest)));
}

async function ageEntry(key, ms) {
  const cache = await caches.open("auth-sessions");
  const request = await entryRequest(key);
  const response = await cache.match(request);
  if (!response) return false;
  const entry = await response.json();
  entry.readAt -= ms;
  await cache.put(
    request,
    new Response(JSON.stringify(entry), {
      headers: { "Content-Type": "application/json", "Cache-Control": response.headers.get("Cache-Control") ?? "max-age=600" },
    }),
  );
  return true;
}

async function breakChanges(on) {
  failChanges = on;
  const cache = await caches.open("auth-sessions");
  await cache.delete(new Request(CACHE_ORIGIN + "/__openbot/auth-session-changes/v2"));
}

function objectOf(env, userId) {
  return env.ACCOUNT_LIVE.get(env.ACCOUNT_LIVE.idFromName(userId));
}

export default {
  ...worker,
  async fetch(request, env, ctx) {
    patch(env);
    const url = new URL(request.url);
    if (url.pathname === "${PROBE_PREFIX}/settle") {
      await settle();
      const result = counts;
      counts = emptyCounts();
      return Response.json(result);
    }
    if (url.pathname === "${PROBE_PREFIX}/sql") {
      const { sql } = await request.json();
      try {
        if (sql.includes(";")) {
          await env.DB.exec(sql);
          return Response.json([{ results: [] }]);
        }
        const { results } = await rawAll.call(env.DB.prepare(sql));
        return Response.json([{ results }]);
      } catch (error) {
        return new Response(String(error?.stack ?? error), { status: 500 });
      }
    }
    if (url.pathname === "${PROBE_PREFIX}/changes") {
      const body = await request.json();
      await breakChanges(body.on);
      return new Response(null, { status: 204 });
    }
    if (url.pathname === "${PROBE_PREFIX}/age") {
      const body = await request.json();
      return Response.json({ found: await ageEntry(body.key, body.ms) });
    }
    if (url.pathname === "${PROBE_PREFIX}/object") {
      const body = await request.json();
      const object = objectOf(env, body.userId);
      if (body.op === "break") await object.probeBreak(body.on);
      if (body.op === "down") await object.probeDown(body.on);
      if (body.op === "alarm") await object.probeAlarm();
      if (body.op === "unmarkable") await object.probeUnmarkable(body.on);
      if (body.op === "delay") await object.probeDelay(body.ms);
      if (body.op === "inject") await object.probeInject(body.query, body.values);
      return Response.json(await object.probeState());
    }
    if (url.pathname === "${PROBE_PREFIX}/scheduled") {
      const cron = url.searchParams.get("cron") ?? "";
      const time = Number(url.searchParams.get("time") ?? Date.now());
      const waits = [];
      try {
        await worker.scheduled(
          { cron, scheduledTime: time, noRetry() {} },
          env,
          { waitUntil: (promise) => waits.push(track(promise)), passThroughOnException() {}, props: ctx.props },
        );
      } catch (error) {
        return new Response(String(error?.stack ?? error), { status: 500 });
      }
      await Promise.allSettled(waits);
      await settle();
      return new Response(null, { status: 204 });
    }
    const continent = request.headers.get("x-probe-continent") ?? "EU";
    return worker.fetch(new Request(request, { cf: { ...(request.cf ?? {}), continent } }), env, ctx);
  },
};
`;

type Mode = "off" | "shadow" | "compare" | "read";
type Stage = Mode | "object" | "rollback";

function stageVars(stage: Stage): Record<string, string> {
  if (stage === "object")
    return { SESSION_TRUTH_MODE: "read", SESSION_TRUTH_SOURCE: "object", SESSION_DIRECTORY_FILL: "on" };
  if (stage === "rollback")
    return { SESSION_TRUTH_MODE: "read", SESSION_TRUTH_SOURCE: "d1", SESSION_DIRECTORY_FILL: "on" };
  return { SESSION_TRUTH_MODE: stage, SESSION_TRUTH_SOURCE: "d1", SESSION_DIRECTORY_FILL: "on" };
}

interface Worker {
  process: ChildProcess;
  origin: string;
  config: string;
  state: string;
  app: string;
  mode: Stage;
  output: () => string;
}

const SettleSchema = Schema.Struct({
  d1Reads: Schema.Number,
  d1Writes: Schema.Number,
  objectCalls: Schema.Number,
  objectErrors: Schema.Array(Schema.String),
  sql: Schema.Array(Schema.String),
});
type Settle = typeof SettleSchema.Type;
const TruthRowSchema = Schema.Struct({
  kind: Schema.String,
  id: Schema.String,
  created_at: Schema.Number,
  expires_at: Schema.Number,
  used_at: Schema.NullOr(Schema.Number),
  revoked_at: Schema.NullOr(Schema.Number),
  device_id: Schema.NullOr(Schema.String),
});
type TruthRow = typeof TruthRowSchema.Type;
const ObjectStateSchema = Schema.Struct({
  tables: Schema.Array(Schema.String),
  sessions: Schema.Array(TruthRowSchema),
  differences: Schema.Array(Schema.Struct({ kind: Schema.String, count: Schema.Number })),
  rowsWritten: Schema.Number,
  profile: Schema.NullOr(
    Schema.Struct({
      name: Schema.NullOr(Schema.String),
      read_at: Schema.Number,
      stale_at: Schema.NullOr(Schema.Number),
    }),
  ),
});
type ObjectState = typeof ObjectStateSchema.Type;
const decodeSettle = Schema.decodeUnknownSync(Schema.fromJsonString(SettleSchema));
const decodeObjectState = Schema.decodeUnknownSync(Schema.fromJsonString(ObjectStateSchema));
const decodeEmailStarted = Schema.decodeUnknownSync(
  Schema.Struct({ challengeId: Schema.NonEmptyString, developmentCode: Schema.NonEmptyString }),
);
const decodeSessionToken = Schema.decodeUnknownSync(Schema.Struct({ sessionToken: Schema.NonEmptyString }));
const decodeMe = Schema.decodeUnknownSync(Schema.Struct({ id: Schema.NonEmptyString }));
const decodeAccessToken = Schema.decodeUnknownSync(Schema.Struct({ accessToken: Schema.NonEmptyString }));
const decodeWatch = Schema.decodeUnknownSync(
  Schema.Struct({ watchSessionId: Schema.NonEmptyString, token: Schema.NonEmptyString }),
);
const decodeRows = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Array(Schema.Struct({ results: Schema.Array(Schema.Record(Schema.String, Schema.Json)) })),
  ),
);
const decodeJson = Schema.decodeUnknownSync(Schema.fromJsonString(Schema.Json));
const decodeFound = Schema.decodeUnknownSync(Schema.fromJsonString(Schema.Struct({ found: Schema.Boolean })));
const decodeIds = Schema.decodeUnknownSync(Schema.Array(Schema.Struct({ id: Schema.String })));
const decodeCounters = Schema.decodeUnknownSync(
  Schema.Array(Schema.Struct({ kind: Schema.String, count: Schema.Number })),
);
const decodeOutbox = Schema.decodeUnknownSync(
  Schema.Array(Schema.Struct({ user_id: Schema.String, attempts: Schema.Number })),
);
type Json = Schema.Json;

async function run(command: string, args: readonly string[], cwd: string): Promise<string> {
  const child = spawn(command, args, {
    cwd,
    env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  child.stdout.on("data", (chunk) => {
    output += chunk;
  });
  child.stderr.on("data", (chunk) => {
    output += chunk;
  });
  const code = await new Promise<number | null>((done) => child.once("exit", done));
  if (code !== 0) throw new Error(`${command} ${args.join(" ")} failed:\n${output.slice(-4_000)}`);
  return output;
}

async function testVars(): Promise<Record<string, string>> {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const privateJwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  const publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  return {
    AUTH_EXPOSE_DEVELOPMENT_CODE: "true",
    CF_ACCESS_TEAM_DOMAIN: "",
    CF_ACCESS_ADMIN_AUD: "",
    EMAIL_SMTP_HOST: "",
    EMAIL_SMTP_PORT: "",
    EMAIL_SMTP_USERNAME: "",
    EMAIL_SMTP_PASSWORD: "",
    EMAIL_FROM: "",
    OPENPANEL_CLIENT_ID: "",
    OPENPANEL_CLIENT_SECRET: "",
    STRIPE_SECRET_KEY: "sk_test_session_truth_offline",
    STRIPE_WEBHOOK_SECRET: "whsec_session_truth_offline",
    SKILLS_ADMIN_TOKEN: crypto.randomUUID(),
    SITE_REPORT_HASH_SECRET: crypto.randomUUID(),
    REMOTE_TICKET_KEY_ID: KEY_ID,
    REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({ ...privateJwk, kid: KEY_ID, alg: "ES256" }),
    REMOTE_TICKET_PUBLIC_JWKS: JSON.stringify({ keys: [{ ...publicJwk, kid: KEY_ID, alg: "ES256", use: "sig" }] }),
    REMOTE_AUTH_WEBHOOK_SECRET: crypto.randomUUID(),
    REMOTE_AUTH_WEBHOOK_URL: "",
    REMOTE_AUTH_WEBHOOK_URLS: "",
    SESSION_TRUTH_COMPARE_SAMPLE: "1",
    SESSION_TRUTH_SWEEP_USERS: "1",
    SESSION_TRUTH_FAR_READ_WAIT_MS: "3000",
    SIGNIN_D1_MODE: "off",
    SIGNIN_D1_MAIN_READS: "on",
  };
}

async function prepareConfig(app: string, directory: string, mode: Stage, vars: Record<string, string>) {
  const server = join(app, "dist", "server");
  const built = JSON.parse(await readFile(join(server, "wrangler.json"), "utf8"));
  if (built.main !== "index.js") throw new Error(`Unexpected Worker entry: ${built.main}`);
  const config = join(directory, `worker-${mode}.json`);
  const allVars = { ...vars, ...stageVars(mode) };
  const required: string[] = built.secrets?.required ?? [];
  await writeFile(
    config,
    JSON.stringify({
      ...built,
      main: join(server, PROBE_MODULE),
      assets: { ...built.assets, directory: resolve(server, built.assets.directory) },
      d1_databases: built.d1_databases.map((database: { migrations_dir: string }) => ({
        ...database,
        migrations_dir: resolve(server, database.migrations_dir),
      })),
      durable_objects: { bindings: [{ name: "ACCOUNT_LIVE", class_name: "ProbeAccountLive" }] },
      migrations: [{ tag: "session-truth-probe-v1", new_sqlite_classes: ["ProbeAccountLive"] }],
      vars: { ...built.vars, ...allVars },
      secrets: { ...built.secrets, required: required.filter((name) => !(name in allVars)) },
    }),
  );
  return config;
}

async function startWorker(app: string, config: string, state: string, mode: Stage): Promise<Worker> {
  const port = await freePort();
  const inspectorPort = await freePort([port]);
  const child = spawn(
    "bunx",
    [
      "wrangler",
      "dev",
      "--config",
      config,
      "--local",
      "--persist-to",
      state,
      "--ip",
      "127.0.0.1",
      "--port",
      String(port),
      "--inspector-port",
      String(inspectorPort),
      "--local-upstream",
      `127.0.0.1:${port}`,
      "--show-interactive-dev-session=false",
      "--log-level",
      "log",
    ],
    { cwd: app, env: { ...process.env, WRANGLER_SEND_METRICS: "false" }, stdio: ["ignore", "pipe", "pipe"] },
  );
  let output = "";
  child.stdout?.on("data", (chunk) => {
    output += chunk;
  });
  child.stderr?.on("data", (chunk) => {
    output += chunk;
  });
  const origin = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`wrangler dev stopped:\n${output.slice(-4_000)}`);
    const ready = await fetch(`${origin}/v1/me`).then(
      (response) => response.status === 401,
      () => false,
    );
    if (ready) return { process: child, origin, config, state, app, mode, output: () => output };
    await new Promise((done) => setTimeout(done, 250));
  }
  child.kill("SIGTERM");
  throw new Error(`wrangler dev did not answer:\n${output.slice(-4_000)}`);
}

async function stopWorker(worker: Worker): Promise<void> {
  await writeFile(join(OUT, `worker-${worker.mode}.log`), worker.output());
  if (worker.process.exitCode !== null) return;
  const exited = new Promise((done) => worker.process.once("exit", done));
  worker.process.kill("SIGTERM");
  await exited;
}

async function d1(worker: Worker, sql: string): Promise<readonly Record<string, Json>[]> {
  const response = await fetch(`${worker.origin}${PROBE_PREFIX}/sql`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sql }),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`SQL through the probe failed with ${response.status}: ${text.slice(0, 4_000)}`);
  return decodeRows(text).flatMap((entry) => entry.results);
}

async function request(
  worker: Worker,
  path: string,
  init: { method?: string; token?: string; json?: Json; continent?: string } = {},
): Promise<{ status: number; body: Json }> {
  const headers = new Headers();
  if (init.token) headers.set("Authorization", `Bearer ${init.token}`);
  if (init.continent) headers.set("x-probe-continent", init.continent);
  if (init.json !== undefined) headers.set("Content-Type", "application/json");
  const response = await fetch(`${worker.origin}${path}`, {
    method: init.method ?? "GET",
    headers,
    ...(init.json !== undefined ? { body: JSON.stringify(init.json) } : {}),
  });
  const text = await response.text();
  return { status: response.status, body: parsedBody(text) };
}

function parsedBody(text: string): Json {
  if (text === "") return null;
  try {
    return decodeJson(text);
  } catch {
    return text.slice(0, 200);
  }
}

async function settle(worker: Worker): Promise<Settle> {
  return decodeSettle(await (await fetch(`${worker.origin}${PROBE_PREFIX}/settle`)).text());
}

async function objectState(
  worker: Worker,
  userId: string,
  extra: {
    op?: "break" | "inject" | "unmarkable" | "delay" | "down" | "alarm";
    on?: boolean;
    ms?: number;
    query?: string;
    values?: Json[];
  } = {},
): Promise<ObjectState> {
  const response = await fetch(`${worker.origin}${PROBE_PREFIX}/object`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, ...extra }),
  });
  return decodeObjectState(await response.text());
}

async function scheduled(worker: Worker, cron: string, time = Date.now()): Promise<void> {
  const response = await fetch(
    `${worker.origin}${PROBE_PREFIX}/scheduled?cron=${encodeURIComponent(cron)}&time=${time}`,
  );
  if (response.status !== 204) {
    throw new Error(`The scheduled run failed: ${response.status} ${(await response.text()).slice(0, 2000)}`);
  }
}

async function startEmail(worker: Worker, email: string) {
  await d1(worker, "UPDATE email_login_challenges SET created_at = created_at - 120000; DELETE FROM auth_rate_limits");
  const response = await request(worker, "/v1/auth/email/start", { method: "POST", json: { email } });
  if (response.status !== 200) throw new Error(`The email sign-in did not start: ${JSON.stringify(response)}`);
  return decodeEmailStarted(response.body);
}

async function signIn(worker: Worker, email: string): Promise<{ token: string; userId: string }> {
  const started = await startEmail(worker, email);
  const verified = decodeSessionToken(
    (
      await request(worker, "/v1/auth/email/verify", {
        method: "POST",
        json: { challengeId: started.challengeId, code: started.developmentCode },
      })
    ).body,
  );
  const me = decodeMe((await request(worker, "/v1/me", { token: verified.sessionToken })).body);
  return { token: verified.sessionToken, userId: me.id };
}

async function signInMobile(worker: Worker, email: string, deviceName: string): Promise<string> {
  const started = await startEmail(worker, email);
  return decodeSessionToken(
    (
      await request(worker, "/v1/mobile-auth/email/verify", {
        method: "POST",
        json: {
          challengeId: started.challengeId,
          code: started.developmentCode,
          deviceId: crypto.randomUUID(),
          deviceName,
          platform: "ios",
        },
      })
    ).body,
  ).sessionToken;
}

interface WatchKey {
  publicKey: string;
  privateKey: CryptoKey;
}

function base64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64url");
}

async function watchKey(): Promise<WatchKey> {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  return { publicKey: base64Url(raw), privateKey: pair.privateKey };
}

async function pairWatch(worker: Worker, mobileToken: string, key: WatchKey) {
  const response = await request(worker, "/v2/remote/watch/sessions/", {
    method: "POST",
    token: mobileToken,
    json: { publicKey: key.publicKey },
  });
  if (response.status !== 201) throw new Error(`The watch did not pair: ${JSON.stringify(response)}`);
  return decodeWatch(response.body);
}

async function watchTicket(worker: Worker, watch: { watchSessionId: string; token: string }, key: WatchKey) {
  const hostId = "session-truth-host";
  const ts = Date.now();
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    key.privateKey,
    new TextEncoder().encode(watchTicketProofMessage(watch.watchSessionId, hostId, ts)),
  );
  return await request(worker, "/v2/remote/watch/ticket", {
    method: "POST",
    token: watch.token,
    json: { hostId, ts, proof: base64Url(new Uint8Array(signature)) },
  });
}

async function sessionIds(worker: Worker, userId: string, mobile: boolean): Promise<string[]> {
  const rows = await d1(
    worker,
    mobile
      ? `SELECT session_id AS id FROM mobile_auth_sessions WHERE user_id = '${userId}' ORDER BY created_at`
      : `SELECT a.id FROM auth_sessions a LEFT JOIN mobile_auth_sessions m ON m.session_id = a.id
         WHERE a.user_id = '${userId}' AND m.session_id IS NULL ORDER BY a.created_at`,
  );
  return decodeIds(rows).map((row) => row.id);
}

async function flushedCounters(worker: Worker): Promise<Record<string, number>> {
  await scheduled(worker, MINUTE_CRON);
  return await counters(worker);
}

async function counters(worker: Worker): Promise<Record<string, number>> {
  const rows = decodeCounters(await d1(worker, "SELECT kind, count FROM session_truth_counters ORDER BY kind"));
  return Object.fromEntries(rows.map((row) => [row.kind, row.count]));
}

interface Check {
  name: string;
  passed: boolean;
  detail?: Json;
}

interface Action {
  mode: Stage;
  action: string;
  objectRowsWritten: number;
  d1Writes: number;
  d1Reads: number;
  objectCalls: number;
  objectErrors: readonly string[];
}

const checks: Check[] = [];
const actions: Action[] = [];

function check(name: string, passed: boolean, detail?: Json) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

function truthRow(state: ObjectState, kind: string, id: string): TruthRow | undefined {
  return state.sessions.find((row) => row.kind === kind && row.id === id);
}

function rowsJson(state: ObjectState): Json {
  return state.sessions.map((row) => ({ ...row }));
}

async function measure<A>(
  worker: Worker,
  action: string,
  userIds: readonly string[],
  work: () => Promise<A>,
): Promise<{ value: A; action: Action; sql: readonly string[] }> {
  await settle(worker);
  const before = await Promise.all(userIds.map((userId) => objectState(worker, userId)));
  const value = await work();
  const { sql, ...counts } = await settle(worker);
  const after = await Promise.all(userIds.map((userId) => objectState(worker, userId)));
  const objectRowsWritten = after.reduce(
    (sum, state, index) => sum + state.rowsWritten - (before[index]?.rowsWritten ?? 0),
    0,
  );
  const entry: Action = { mode: worker.mode, action, objectRowsWritten, ...counts };
  actions.push(entry);
  return { value, action: entry, sql };
}

async function phaseOff(worker: Worker) {
  const a = await measure(worker, "web sign-in (new user)", [], () => signIn(worker, "truth-a@example.test"));
  const o = await signIn(worker, "truth-o@example.test");
  const o2 = await signIn(worker, "truth-o@example.test");
  const oMobile = await signInMobile(worker, "truth-o@example.test", "Old iPhone");
  const oKey = await watchKey();
  const oWatch = await pairWatch(worker, oMobile, oKey);
  const p = await signIn(worker, "truth-p@example.test");
  const read = await measure(worker, "read /v1/me", [a.value.userId], () =>
    request(worker, "/v1/me", { token: a.value.token }),
  );
  const extra = await signIn(worker, "truth-a@example.test");
  const logout = await measure(worker, "web sign-out", [a.value.userId], () =>
    request(worker, "/v1/auth/logout", { method: "POST", token: extra.token }),
  );
  const states = await Promise.all([a.value.userId, o.userId, p.userId].map((userId) => objectState(worker, userId)));
  const tables = decodeCounters(
    await d1(
      worker,
      `SELECT 'outbox' AS kind, COUNT(*) AS count FROM session_truth_outbox
       UNION ALL SELECT 'counters', COUNT(*) FROM session_truth_counters
       UNION ALL SELECT 'progress', COUNT(*) FROM session_truth_progress`,
    ),
  );
  check(
    "off: no object call and no object row for any action",
    states.every((state) => state.tables.length === 0 && state.rowsWritten === 0) &&
      actions.filter((entry) => entry.mode === "off").every((entry) => entry.objectCalls === 0),
    { objects: states.map((state) => ({ tables: [...state.tables], rowsWritten: state.rowsWritten })) },
  );
  check(
    "off: no row in session_truth_outbox, session_truth_counters or session_truth_progress",
    tables.every((row) => row.count === 0),
    tables.map((row) => ({ ...row })),
  );
  check("off: sign-out answers 204", logout.value.status === 204, logout.value.status);
  check("off: a read answers 200", read.value.status === 200, read.value.status);
  const now = Date.now();
  await d1(
    worker,
    `UPDATE auth_sessions SET created_at = ${now - 3 * DAY_MS}, last_used_at = ${now - 2 * DAY_MS}
     WHERE user_id IN ('${o.userId}', '${p.userId}')`,
  );
  await d1(
    worker,
    `UPDATE watch_sessions SET created_at = ${now - 3 * DAY_MS}, last_used_at = ${now - 2 * DAY_MS}
     WHERE user_id = '${o.userId}'`,
  );
  return {
    a: a.value,
    o,
    o2,
    oMobile,
    oKey,
    oWatch,
    p,
    offSignIn: a.action,
    offRead: read.action,
    offLogout: logout.action,
  };
}

type Users = Awaited<ReturnType<typeof phaseOff>>;

async function sessionIdOf(worker: Worker, token: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)));
  const [row] = decodeIds(await d1(worker, `SELECT id FROM auth_sessions WHERE token_hash = '${base64Url(digest)}'`));
  if (!row) throw new Error("The session of a token is missing.");
  return row.id;
}

async function phaseLazy(worker: Worker, users: Users) {
  const paused = Date.now();
  await d1(
    worker,
    `INSERT OR REPLACE INTO session_truth_progress(name, cursor, started_at, completed_at, updated_at) VALUES ('sweep', '', ${paused}, ${paused}, ${paused})`,
  );
  const before = await objectState(worker, users.p.userId);
  const read = await measure(worker, "first read of an old user (lazy backfill)", [users.p.userId], () =>
    request(worker, "/v1/me", { token: users.p.token }),
  );
  await scheduled(worker, MINUTE_CRON);
  const after = await objectState(worker, users.p.userId);
  const d1Ids = [...(await sessionIds(worker, users.p.userId, false))];
  const found = await counters(worker);
  check(
    "lazy backfill: the first sampled read of an old user fills its object",
    before.tables.length === 0 &&
      read.value.status === 200 &&
      d1Ids.length > 0 &&
      d1Ids.every((id) => truthRow(after, "auth", id) !== undefined),
    { before: [...before.tables], after: rowsJson(after), d1: d1Ids },
  );
  check("lazy backfill: the unsynced read is counted", (found["compare.unsynced"] ?? 0) >= 1, found);
}

async function phaseShadow(worker: Worker, users: Users) {
  await scheduled(worker, MINUTE_CRON);
  const oBefore = await objectState(worker, users.o.userId);
  await d1(worker, "DELETE FROM session_truth_progress WHERE name = 'sweep'");
  const sweepRuns: number[] = [];
  for (let run = 0; run < 6; run += 1) {
    await scheduled(worker, MINUTE_CRON);
    const [progress] = await d1(worker, "SELECT cursor, completed_at FROM session_truth_progress WHERE name = 'sweep'");
    sweepRuns.push(run);
    if (progress?.completed_at !== null && progress?.completed_at !== undefined) break;
  }
  const oAfter = await objectState(worker, users.o.userId);
  const aAfter = await objectState(worker, users.a.userId);
  const oWeb = await sessionIds(worker, users.o.userId, false);
  const oPhone = await sessionIds(worker, users.o.userId, true);
  const aWeb = await sessionIds(worker, users.a.userId, false);
  check(
    "backfill: the cron sweep fills old users in bounded runs (1 user per run here)",
    oBefore.tables.length === 0 &&
      sweepRuns.length >= 3 &&
      [...oWeb, ...oPhone].every((id) => truthRow(oAfter, "auth", id) !== undefined) &&
      truthRow(oAfter, "watch", users.oWatch.watchSessionId) !== undefined &&
      aWeb.every((id) => truthRow(aAfter, "auth", id) !== undefined) &&
      oPhone.every((id) => truthRow(oAfter, "auth", id)?.device_id !== null),
    { runs: sweepRuns.length, o: rowsJson(oAfter), a: rowsJson(aAfter) },
  );
  const oSessionId = await sessionIdOf(worker, users.o.token);
  const oldRow = truthRow(oAfter, "auth", oSessionId);
  const refresh = await measure(worker, "refresh: first read on a new UTC day", [users.o.userId], () =>
    request(worker, "/v1/me", { token: users.o.token }),
  );
  const refreshed = truthRow(await objectState(worker, users.o.userId), "auth", oSessionId);
  check(
    "refresh: the day change of last_used_at is copied and writes 1 object row",
    refresh.value.status === 200 &&
      refresh.action.objectRowsWritten === 1 &&
      (oldRow?.used_at ?? Date.now()) < Date.now() - DAY_MS &&
      (refreshed?.used_at ?? 0) > Date.now() - HOUR_MS,
    {
      action: { ...refresh.action },
      before: oldRow ? { ...oldRow } : null,
      after: refreshed ? { ...refreshed } : null,
    },
  );
  const reread = await measure(worker, "read /v1/me again on the same day", [users.o.userId], () =>
    request(worker, "/v1/me", { token: users.o.token }),
  );
  check("read: a read on the same day writes 0 object rows", reread.action.objectRowsWritten === 0, {
    ...reread.action,
  });

  const b = await measure(worker, "web sign-in (new user)", [], () => signIn(worker, "truth-b@example.test"));
  const bState = await objectState(worker, b.value.userId);
  const bWeb = await sessionIds(worker, b.value.userId, false);
  b.action.objectRowsWritten = bState.rowsWritten;
  check(
    "web create: a new user gets its session (2 lazy CREATE TABLE = 4 rows + 1 session row + 1 profile row)",
    bWeb.every((id) => truthRow(bState, "auth", id) !== undefined) && bState.rowsWritten === 6,
    { rowsWritten: bState.rowsWritten, rows: rowsJson(bState) },
  );
  const second = await measure(worker, "web sign-in (second session)", [b.value.userId], () =>
    signIn(worker, "truth-b@example.test"),
  );
  check("web create: a second session writes 1 session row and 1 profile row", second.action.objectRowsWritten === 2, {
    ...second.action,
  });
  const ping = await measure(worker, "read /v1/me", [b.value.userId], () =>
    request(worker, "/v1/me", { token: second.value.token }),
  );
  check("read: a read writes 0 object rows", ping.action.objectRowsWritten === 0, { ...ping.action });

  const logout = await measure(worker, "web sign-out", [b.value.userId], () =>
    request(worker, "/v1/auth/logout", { method: "POST", token: second.value.token }),
  );
  const secondId = await sessionIdOf(worker, second.value.token);
  const afterLogout = await objectState(worker, b.value.userId);
  check(
    "web revoke: sign-out copies revoked_at and writes 1 session row and 1 profile row",
    logout.value.status === 204 &&
      truthRow(afterLogout, "auth", secondId)?.revoked_at !== null &&
      logout.action.objectRowsWritten === 2,
    { action: { ...logout.action }, row: { ...truthRow(afterLogout, "auth", secondId) } },
  );

  const mobile = await measure(worker, "mobile sign-in", [b.value.userId], () =>
    signInMobile(worker, "truth-b@example.test", "Test iPhone"),
  );
  const bPhone = await sessionIds(worker, b.value.userId, true);
  const afterMobile = await objectState(worker, b.value.userId);
  check(
    "mobile create: the phone session is copied with its device and writes 1 session row and 1 profile row",
    bPhone.length === 1 &&
      truthRow(afterMobile, "auth", bPhone[0] ?? "")?.device_id !== null &&
      mobile.action.objectRowsWritten === 2,
    { action: { ...mobile.action }, rows: rowsJson(afterMobile) },
  );

  const key = await watchKey();
  const watch = await measure(worker, "watch pairing", [b.value.userId], () => pairWatch(worker, mobile.value, key));
  const afterWatch = await objectState(worker, b.value.userId);
  check(
    "watch create: the watch session is copied and writes 1 session row and 1 profile row",
    truthRow(afterWatch, "watch", watch.value.watchSessionId)?.revoked_at === null &&
      watch.action.objectRowsWritten === 2,
    { action: { ...watch.action }, rows: rowsJson(afterWatch) },
  );
  const watchRevoke = await measure(worker, "watch revoke", [b.value.userId], () =>
    request(worker, `/v2/remote/watch/sessions/${watch.value.watchSessionId}`, {
      method: "DELETE",
      token: mobile.value,
    }),
  );
  const afterWatchRevoke = await objectState(worker, b.value.userId);
  check(
    "watch revoke: revoked_at is copied at once and writes 1 session row and 1 profile row",
    watchRevoke.value.status === 204 &&
      truthRow(afterWatchRevoke, "watch", watch.value.watchSessionId)?.revoked_at !== null &&
      watchRevoke.action.objectRowsWritten === 2,
    { action: { ...watchRevoke.action }, rows: rowsJson(afterWatchRevoke) },
  );
  const mobileRevoke = await measure(worker, "mobile sign-out", [b.value.userId], () =>
    request(worker, "/v1/mobile-auth/session", { method: "DELETE", token: mobile.value }),
  );
  const afterMobileRevoke = await objectState(worker, b.value.userId);
  check(
    "mobile revoke: revoked_at is copied and writes 1 session row and 1 profile row",
    mobileRevoke.value.status === 204 &&
      truthRow(afterMobileRevoke, "auth", bPhone[0] ?? "")?.revoked_at !== null &&
      mobileRevoke.action.objectRowsWritten === 2,
    { action: { ...mobileRevoke.action }, rows: rowsJson(afterMobileRevoke) },
  );

  const expiredId = await sessionIdOf(worker, b.value.token);
  const now = Date.now();
  await d1(
    worker,
    `UPDATE auth_sessions SET created_at = ${now - 40 * DAY_MS}, last_used_at = ${now - 3 * DAY_MS},
       expires_at = ${now - 2 * HOUR_MS}
     WHERE id = '${expiredId}'`,
  );
  await objectState(worker, b.value.userId, {
    op: "inject",
    query: "UPDATE truth_sessions SET created_at = ?, expires_at = ? WHERE kind = 'auth' AND id = ?",
    values: [now - 40 * DAY_MS, now - 2 * HOUR_MS, expiredId],
  });
  const expiredDirectory = `SELECT token_hash FROM session_token_directory WHERE token_hash = '${await tokenHashOf(b.value.token)}'`;
  const directoryBeforePrune = await d1(worker, expiredDirectory);
  const retentionTime = Math.floor(now / HOUR_MS) * HOUR_MS + 35 * 60_000;
  const prune = await measure(worker, "hourly retention prune", [b.value.userId], () =>
    scheduled(worker, FIVE_MINUTE_CRON, retentionTime),
  );
  const prunedD1 = await d1(worker, `SELECT id FROM auth_sessions WHERE id = '${expiredId}'`);
  const afterPrune = await objectState(worker, b.value.userId);
  check(
    "expiry prune: the D1 prune removes the expired session and its directory row, and the object row",
    prunedD1.length === 0 &&
      directoryBeforePrune.length === 1 &&
      (await d1(worker, expiredDirectory)).length === 0 &&
      truthRow(afterMobileRevoke, "auth", expiredId) !== undefined &&
      truthRow(afterPrune, "auth", expiredId) === undefined,
    { action: { ...prune.action }, rows: rowsJson(afterPrune) },
  );

  const last = await signIn(worker, "truth-b@example.test");
  await settle(worker);
  const beforeDelete = await objectState(worker, b.value.userId);
  const lastId = await sessionIdOf(worker, last.token);
  await d1(worker, `DELETE FROM users WHERE id = '${b.value.userId}'`);
  const deleted = await measure(worker, "user delete (next */1 cron)", [b.value.userId], () =>
    scheduled(worker, MINUTE_CRON),
  );
  const afterDelete = await objectState(worker, b.value.userId);
  check(
    "user delete: the */1 cron finds the deleted user and empties its object",
    truthRow(beforeDelete, "auth", lastId) !== undefined && afterDelete.sessions.length === 0,
    { action: { ...deleted.action }, before: beforeDelete.sessions.length, after: afterDelete.sessions.length },
  );

  await objectState(worker, users.a.userId, { op: "break", on: true });
  const failed = await measure(worker, "web sign-in while the object call fails", [], () =>
    signIn(worker, "truth-a@example.test"),
  );
  const newestA = await sessionIdOf(worker, failed.value.token);
  const outbox = decodeOutbox(await d1(worker, "SELECT user_id, attempts FROM session_truth_outbox"));
  const aBroken = await objectState(worker, users.a.userId, { op: "break", on: false });
  const repair = await measure(worker, "outbox delivery (*/1 cron)", [users.a.userId], () =>
    scheduled(worker, MINUTE_CRON),
  );
  const aRepaired = await objectState(worker, users.a.userId);
  const outboxAfter = await d1(worker, "SELECT user_id FROM session_truth_outbox");
  const found = await counters(worker);
  const settledRemovals = aBroken.sessions.filter(
    (row) => row.revoked_at !== null && truthRow(aRepaired, row.kind, row.id) === undefined,
  ).length;
  check(
    "outbox: a failed object call writes 1 outbox row, and the */1 cron repairs the object",
    truthRow(aBroken, "auth", newestA) === undefined &&
      outbox.length === 1 &&
      outbox[0]?.user_id === users.a.userId &&
      truthRow(aRepaired, "auth", newestA) !== undefined &&
      outboxAfter.length === 0 &&
      aRepaired.sessions.length === aBroken.sessions.length + 1 - settledRemovals &&
      repair.action.objectRowsWritten === 2 + settledRemovals &&
      (found["sync.failed"] ?? 0) === 1 &&
      (found["sync.failed.object"] ?? 0) === 1 &&
      (found["sync.queued"] ?? 0) === 1 &&
      (found["outbox.delivered"] ?? 0) === 1,
    {
      failed: { ...failed.action },
      repair: { ...repair.action },
      outbox: outbox.map((row) => ({ ...row })),
      counters: found,
      settledRemovals,
      broken: rowsJson(aBroken),
      repaired: rowsJson(aRepaired),
    },
  );

  await objectState(worker, users.a.userId, { op: "break", on: true });
  await signIn(worker, "truth-a@example.test");
  await d1(
    worker,
    `UPDATE session_truth_outbox SET attempts = 7, next_attempt_at = 0 WHERE user_id = '${users.a.userId}'`,
  );
  await scheduled(worker, MINUTE_CRON);
  const stuck = decodeOutbox(await d1(worker, "SELECT user_id, attempts FROM session_truth_outbox"));
  const stuckCounters = await counters(worker);
  await objectState(worker, users.a.userId, { op: "break", on: false });
  await d1(worker, "UPDATE session_truth_outbox SET next_attempt_at = 0");
  await scheduled(worker, MINUTE_CRON);
  const unstuck = await d1(worker, "SELECT user_id FROM session_truth_outbox");
  check(
    "outbox: a row that failed 8 times stays in the outbox, and a later cron delivers it",
    stuck.length === 1 &&
      stuck[0]?.user_id === users.a.userId &&
      unstuck.length === 0 &&
      (stuckCounters["outbox.stuck"] ?? 0) === 1 &&
      (stuckCounters["outbox.retry.object"] ?? 0) >= 1 &&
      (stuckCounters["outbox.dropped"] ?? 0) === 0,
    { stuck: stuck.map((row) => ({ ...row })), unstuck: unstuck.length, counters: stuckCounters },
  );
  return { shadowSignIn: b.action, shadowRead: ping.action, shadowLogout: logout.action };
}

async function phaseCompare(worker: Worker, users: Users) {
  await scheduled(worker, MINUTE_CRON);
  const before = await counters(worker);
  const reads = await measure(
    worker,
    "sampled compare reads (normal flow)",
    [users.o.userId, users.a.userId],
    async () => {
      const statuses = [
        (await request(worker, "/v1/me", { token: users.o.token })).status,
        (await request(worker, "/v1/me", { token: users.a.token })).status,
        (await request(worker, "/v1/mobile-auth/devices", { token: users.oMobile })).status,
        (await request(worker, "/v1/mobile-auth/devices?includeDesktop=true", { token: users.oMobile })).status,
        (await watchTicket(worker, users.oWatch, users.oKey)).status,
        (await request(worker, "/v1/me", { token: "not-a-session-token" })).status,
      ];
      const c = await signIn(worker, "truth-c@example.test");
      statuses.push((await request(worker, "/v1/me", { token: c.token })).status);
      return statuses;
    },
  );
  await scheduled(worker, MINUTE_CRON);
  const normal = await counters(worker);
  const compared = (kind: string) => (normal[kind] ?? 0) - (before[kind] ?? 0);
  const differences = Object.entries(normal).filter(([kind]) => kind.startsWith("diff."));
  const timed = Object.keys(normal)
    .filter((kind) => kind.startsWith("compare.ms."))
    .reduce((total, kind) => total + compared(kind), 0);
  const checked = ["compare.auth", "compare.list", "compare.watch", "compare.unsynced"].reduce(
    (total, kind) => total + compared(kind),
    0,
  );
  const oObject = await objectState(worker, users.o.userId);
  check(
    "compare: the normal flow has 0 differences, and each compare call is counted in one latency bucket",
    differences.length === 0 &&
      timed === checked &&
      compared("compare.ms.ge2000") === 0 &&
      compared("compare.auth") >= 3 &&
      compared("compare.list") >= 2 &&
      compared("compare.watch") >= 1 &&
      oObject.differences.length === 0 &&
      (normal["compare.failed"] ?? 0) === 0 &&
      (normal["compare.slow"] ?? 0) === 0,
    { statuses: reads.value, counters: normal, action: { ...reads.action } },
  );
  const phoneId = await sessionIdOf(worker, users.oMobile);
  const phoneRow = truthRow(oObject, "auth", phoneId);
  check(
    "compare: the sampled reads write no object row; the 1 row is the daily refresh of the old phone session",
    reads.action.objectRowsWritten === 1 && (phoneRow?.used_at ?? 0) > Date.now() - HOUR_MS,
    { action: { ...reads.action }, phone: phoneRow ? { ...phoneRow } : null },
  );

  const target = await sessionIdOf(worker, users.o2.token);
  await objectState(worker, users.o.userId, {
    op: "inject",
    query: "UPDATE truth_sessions SET revoked_at = ? WHERE kind = 'auth' AND id = ?",
    values: [Date.now() - DAY_MS, target],
  });
  await d1(worker, `UPDATE auth_sessions SET last_used_at = ${Date.now()} WHERE id = '${target}'`);
  const injected = await measure(worker, "sampled compare read with an injected difference", [users.o.userId], () =>
    request(worker, "/v1/me", { token: users.o2.token }),
  );
  await scheduled(worker, MINUTE_CRON);
  const after = await counters(worker);
  const oAfter = await objectState(worker, users.o.userId);
  check(
    "compare: an injected difference is counted in the object and in the daily D1 counter",
    injected.value.status === 200 &&
      (after["diff.auth.missing"] ?? 0) === 1 &&
      Object.keys(after).filter((kind) => kind.startsWith("diff.")).length === 1 &&
      oAfter.differences.some((row) => row.kind === "auth.missing" && row.count === 1),
    { counters: after, object: oAfter.differences.map((row) => ({ ...row })), action: { ...injected.action } },
  );
  check(
    "compare: counting the first difference writes the lazy table (2) + 1 row",
    injected.action.objectRowsWritten === 3,
    { ...injected.action },
  );
  return { counters: after };
}

const SESSION_ID_SELECT = "JOIN users ON users.id = auth_sessions.user_id WHERE auth_sessions.id = ?";
const READ_CHECK = "FROM auth_sessions a JOIN users u";

async function accessToken(worker: Worker, sessionToken: string): Promise<string> {
  const response = await request(worker, "/v1/auth/access-token", { method: "POST", token: sessionToken });
  if (response.status !== 200) throw new Error(`No access token: ${JSON.stringify(response)}`);
  return decodeAccessToken(response.body).accessToken;
}

async function rename(worker: Worker, token: string, name: string) {
  const response = await request(worker, "/v1/me/profile", { method: "PATCH", token, json: { name } });
  if (response.status !== 200) throw new Error(`The rename failed: ${JSON.stringify(response)}`);
}

async function phaseRead(worker: Worker, users: Users) {
  await scheduled(worker, MINUTE_CRON);
  const base = await flushedCounters(worker);
  const added = (found: Record<string, number>, kind: string) => (found[kind] ?? 0) - (base[kind] ?? 0);

  const c = await signIn(worker, "truth-c@example.test");
  const parity = await measure(
    worker,
    "read mode: access-token reads of 3 users",
    [users.a.userId, users.o.userId, c.userId],
    async () => {
      const pairs: { truth: Json; d1: Json; status: number }[] = [];
      for (const token of [users.a.token, users.o.token, c.token]) {
        const access = await accessToken(worker, token);
        const truth = await request(worker, "/v1/me", { token: access });
        const d1Answer = await request(worker, "/v1/me", { token });
        pairs.push({ truth: truth.body, d1: d1Answer.body, status: truth.status });
      }
      return pairs;
    },
  );
  const afterParity = await flushedCounters(worker);
  check(
    "read: each access-token read answers 200 with the same user as the D1 read",
    parity.value.every((pair) => pair.status === 200 && JSON.stringify(pair.truth) === JSON.stringify(pair.d1)),
    parity.value.map((pair) => ({ ...pair })),
  );
  check(
    "read: the object answers each access-token read, and the sampled D1 check finds no difference",
    added(afterParity, "read.valid") === 3 &&
      added(afterParity, "read.verified") === 3 &&
      Object.keys(afterParity).every((kind) => !kind.startsWith("diff.read.")),
    afterParity,
  );
  const sessionIdSelects = parity.sql.filter((sql) => sql.includes(SESSION_ID_SELECT)).length;
  const readChecks = parity.sql.filter((sql) => sql.includes(READ_CHECK)).length;
  check(
    "read: an access-token read sends no session-ID SELECT to D1; only the sampled check reads the primary",
    sessionIdSelects === 0 && readChecks === 3,
    { sessionIdSelects, readChecks, statements: [...parity.sql] },
  );

  await objectState(worker, users.p.userId, { op: "inject", query: "DELETE FROM truth_profile", values: [] });
  const pAccess = await accessToken(worker, users.p.token);
  const unsynced = await measure(worker, "read mode: read of an object with no profile", [users.p.userId], () =>
    request(worker, "/v1/me", { token: pAccess }),
  );
  const pState = await objectState(worker, users.p.userId);
  const afterUnsynced = await flushedCounters(worker);
  check(
    "read: an object with no profile falls back to D1 and the repair sync fills the profile",
    unsynced.value.status === 200 && added(afterUnsynced, "read.fallback.unsynced") === 1 && pState.profile !== null,
    { status: unsynced.value.status, counters: afterUnsynced, profile: pState.profile ? { ...pState.profile } : null },
  );

  const oSecond = await signIn(worker, "truth-o@example.test");
  const oSecondAccess = await accessToken(worker, oSecond.token);
  const before = await request(worker, "/v1/me", { token: oSecondAccess });
  const revoke = await measure(
    worker,
    "read mode: sign-out, then a read with the old access token",
    [users.o.userId],
    async () => {
      await request(worker, "/v1/auth/logout", { method: "POST", token: oSecond.token });
      return (await request(worker, "/v1/me", { token: oSecondAccess })).status;
    },
  );
  check(
    "read: an access token stops at once after its session signs out",
    before.status === 200 && revoke.value === 401,
    {
      before: before.status,
      after: revoke.value,
    },
  );

  await objectState(worker, users.o.userId, { op: "break", on: true });
  const oThird = await signIn(worker, "truth-o@example.test");
  await objectState(worker, users.o.userId, { op: "break", on: false });
  const oThirdAccess = await accessToken(worker, oThird.token);
  await objectState(worker, users.o.userId, { op: "break", on: true });
  await rename(worker, users.o.token, "Truth O stale");
  const stale = await measure(worker, "read mode: read after a failed sync", [users.o.userId], () =>
    request(worker, "/v1/me", { token: oThirdAccess }),
  );
  const oStale = await objectState(worker, users.o.userId);
  const afterStale = await flushedCounters(worker);
  check(
    "read: a failed sync marks the object stale, and the read uses D1 with the new name",
    stale.value.status === 200 &&
      JSON.stringify(stale.value.body).includes("Truth O stale") &&
      (oStale.profile?.stale_at ?? null) !== null &&
      added(afterStale, "read.fallback.stale") >= 1,
    { status: stale.value.status, profile: oStale.profile ? { ...oStale.profile } : null, counters: afterStale },
  );
  await objectState(worker, users.o.userId, { op: "break", on: false });
  await d1(worker, "UPDATE session_truth_outbox SET next_attempt_at = 0");
  await scheduled(worker, MINUTE_CRON);
  const oRepaired = await objectState(worker, users.o.userId);
  check(
    "read: the next good sync clears the stale mark and stores the new name",
    oRepaired.profile?.stale_at === null && oRepaired.profile?.name === "Truth O stale",
    oRepaired.profile ? { ...oRepaired.profile } : null,
  );

  await objectState(worker, users.a.userId, { op: "break", on: true });
  await objectState(worker, users.a.userId, { op: "unmarkable", on: true });
  const aFresh = await signIn(worker, "truth-a@example.test");
  await objectState(worker, users.a.userId, { op: "break", on: false });
  await objectState(worker, users.a.userId, { op: "unmarkable", on: false });
  await scheduled(worker, MINUTE_CRON);
  const aAccess = await accessToken(worker, aFresh.token);
  await objectState(worker, users.a.userId, { op: "break", on: true });
  await objectState(worker, users.a.userId, { op: "unmarkable", on: true });
  await rename(worker, users.a.token, "Truth A changed");
  const changed = await measure(worker, "read mode: read after a change the object did not get", [users.a.userId], () =>
    request(worker, "/v1/me", { token: aAccess }),
  );
  await objectState(worker, users.a.userId, { op: "break", on: false });
  await objectState(worker, users.a.userId, { op: "unmarkable", on: false });
  const afterChanged = await flushedCounters(worker);
  check(
    "read: a change after the object's sync time sends the read to D1, also when the stale mark fails",
    changed.value.status === 200 &&
      JSON.stringify(changed.value.body).includes("Truth A changed") &&
      added(afterChanged, "read.fallback.changed") >= 1,
    { status: changed.value.status, counters: afterChanged },
  );

  const cSecond = await signIn(worker, "truth-c@example.test");
  const cAccess = await accessToken(worker, cSecond.token);
  await objectState(worker, c.userId, { op: "delay", ms: 3_000 });
  let slowMs = 0;
  const slow = await measure(worker, "read mode: read with a slow object", [c.userId], async () => {
    const started = Date.now();
    const answer = await request(worker, "/v1/me", { token: cAccess });
    slowMs = Date.now() - started;
    return answer;
  });
  await objectState(worker, c.userId, { op: "delay", ms: 0 });
  const afterSlow = await flushedCounters(worker);
  check(
    "read: a slow object does not hold the read; D1 answers after the short wait",
    slow.value.status === 200 && slowMs < 1_500 && added(afterSlow, "read.slow") >= 1,
    { status: slow.value.status, ms: slowMs, counters: afterSlow },
  );

  const cNear = await accessToken(worker, (await signIn(worker, "truth-c@example.test")).token);
  const cFar = await accessToken(worker, (await signIn(worker, "truth-c@example.test")).token);
  await scheduled(worker, MINUTE_CRON);
  const beforeRegions = await flushedCounters(worker);
  await objectState(worker, c.userId, { op: "delay", ms: 600 });
  const near = await request(worker, "/v1/me", { token: cNear, continent: "EU" });
  const afterNear = await flushedCounters(worker);
  const far = await request(worker, "/v1/me", { token: cFar, continent: "SA" });
  await objectState(worker, c.userId, { op: "delay", ms: 0 });
  const afterFar = await flushedCounters(worker);
  const step = (from: Record<string, number>, to: Record<string, number>, kind: string) =>
    (to[kind] ?? 0) - (from[kind] ?? 0);
  check(
    "read: a read from South America waits longer for the object, which cannot run there",
    near.status === 200 &&
      far.status === 200 &&
      step(beforeRegions, afterNear, "read.slow") >= 1 &&
      step(beforeRegions, afterNear, "read.far") === 0 &&
      step(afterNear, afterFar, "read.far") >= 1 &&
      step(afterNear, afterFar, "read.slow") === 0 &&
      step(afterNear, afterFar, "read.slow.far") === 0 &&
      step(afterNear, afterFar, "read.valid") >= 1,
    { near: near.status, far: far.status, beforeRegions, afterNear, afterFar },
  );
  const farReadMs = Object.keys(afterFar)
    .filter((kind) => kind.startsWith("read.ms.SA."))
    .reduce((sum, kind) => sum + step(afterNear, afterFar, kind), 0);
  check(
    "read: the counters show the continent of each read, of each slow read and the time of each object answer",
    step(beforeRegions, afterNear, "read.at.EU") >= 1 &&
      step(beforeRegions, afterNear, "read.slow.at.EU") >= 1 &&
      step(afterNear, afterFar, "read.at.SA") >= 1 &&
      step(afterNear, afterFar, "read.slow.at.SA") === 0 &&
      farReadMs >= 1,
    { beforeRegions, afterNear, afterFar },
  );

  const cThird = await signIn(worker, "truth-c@example.test");
  const cThirdId = await sessionIdOf(worker, cThird.token);
  await scheduled(worker, MINUTE_CRON);
  await objectState(worker, c.userId, { op: "break", on: true });
  await d1(worker, `UPDATE auth_sessions SET revoked_at = ${Date.now()} WHERE id = '${cThirdId}'`);
  await objectState(worker, c.userId, { op: "break", on: false });
  await scheduled(worker, MINUTE_CRON);
  const cState = await objectState(worker, c.userId);
  check(
    "read: the minute job syncs the owner of a session that changed outside this Worker",
    (truthRow(cState, "auth", cThirdId)?.revoked_at ?? null) !== null,
    rowsJson(cState),
  );
  const final = await flushedCounters(worker);
  check(
    "read: no read difference in the whole phase",
    Object.keys(final).every((kind) => !kind.startsWith("diff.read.")),
    final,
  );
}

async function tokenHashOf(token: string): Promise<string> {
  return base64Url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))));
}

async function breakChangeList(worker: Worker, on: boolean): Promise<void> {
  const response = await fetch(`${worker.origin}${PROBE_PREFIX}/changes`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ on }),
  });
  if (response.status !== 204) throw new Error(`The change-list probe failed: ${response.status}`);
}

async function ageCachedAnswer(worker: Worker, key: string, ms: number): Promise<boolean> {
  const response = await fetch(`${worker.origin}${PROBE_PREFIX}/age`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key, ms }),
  });
  return decodeFound(await response.text()).found;
}

function busy(answer: { status: number; body: Json }): boolean {
  return answer.status === 503 && JSON.stringify(answer.body).includes("session_check_unavailable");
}

async function directoryCount(worker: Worker, userId: string): Promise<number> {
  const [row] = decodeCounters(
    await d1(
      worker,
      `SELECT 'rows' AS kind, COUNT(*) AS count FROM session_token_directory WHERE user_id = '${userId}'`,
    ),
  );
  return row?.count ?? 0;
}

async function sessionTokenCount(worker: Worker, userId: string): Promise<number> {
  const [row] = decodeCounters(
    await d1(
      worker,
      `SELECT 'rows' AS kind, (SELECT COUNT(*) FROM auth_sessions WHERE user_id = '${userId}')
         + (SELECT COUNT(*) FROM watch_sessions WHERE user_id = '${userId}') AS count`,
    ),
  );
  return row?.count ?? 0;
}

async function phaseObject(start: (stage: Stage, keepCache?: boolean) => Promise<Worker>, users: Users) {
  const worker = await start("object");
  await scheduled(worker, MINUTE_CRON);
  const base = await flushedCounters(worker);
  const added = (found: Record<string, number>, kind: string) => (found[kind] ?? 0) - (base[kind] ?? 0);

  const earlier = [];
  for (const token of [users.a.token, users.o.token, users.oMobile, users.p.token]) {
    earlier.push((await request(worker, "/v1/me", { token })).status);
  }
  check(
    "object: each session from before the switch still answers 200",
    earlier.every((status) => status === 200),
    earlier,
  );

  const signedIn = await measure(worker, "object mode: web sign-in (new user)", [], () =>
    signIn(worker, "truth-d@example.test"),
  );
  const d = signedIn.value;
  const dHash = await tokenHashOf(d.token);
  const dDirectory = await d1(
    worker,
    `SELECT user_id, kind FROM session_token_directory WHERE token_hash = '${dHash}'`,
  );
  const dMe = await request(worker, "/v1/me", { token: d.token });
  check(
    "object: a new sign-in writes one directory row, and the object answers the next read",
    dMe.status === 200 &&
      dDirectory.length === 1 &&
      dDirectory[0]?.user_id === d.userId &&
      dDirectory[0]?.kind === "auth",
    { status: dMe.status, directory: [...dDirectory] },
  );

  const dAccess = await accessToken(worker, d.token);
  const refreshed = await measure(worker, "object mode: access-token read", [d.userId], () =>
    request(worker, "/v1/me", { token: dAccess }),
  );
  check(
    "object: an access-token read answers 200 and writes no object row and no D1 row",
    refreshed.value.status === 200 && refreshed.action.objectRowsWritten === 0 && refreshed.action.d1Writes === 0,
    { status: refreshed.value.status, action: { ...refreshed.action } },
  );

  const dMobile = await signInMobile(worker, "truth-d@example.test", "Truth iPhone");
  const dMobileMe = await request(worker, "/v1/me", { token: dMobile });
  check("object: a mobile sign-in answers 200", dMobileMe.status === 200, dMobileMe.status);

  const d2 = await signIn(worker, "truth-d@example.test");
  const d2Access = await accessToken(worker, d2.token);
  const d2Before = [
    (await request(worker, "/v1/me", { token: d2.token })).status,
    (await request(worker, "/v1/me", { token: d2Access })).status,
  ];
  const signedOut = await request(worker, "/v1/auth/logout", { method: "POST", token: d2.token });
  const d2After = [
    (await request(worker, "/v1/me", { token: d2.token })).status,
    (await request(worker, "/v1/me", { token: d2Access })).status,
  ];
  check(
    "object: after a sign-out, the session token and its access token stop at once",
    d2Before.every((status) => status === 200) && signedOut.status === 204 && d2After.every((status) => status === 401),
    { before: d2Before, signOut: signedOut.status, after: d2After },
  );

  const dMobile2 = await signInMobile(worker, "truth-d@example.test", "Old Truth iPhone");
  const dMobile2Id = await sessionIdOf(worker, dMobile2);
  const mobileBefore = (await request(worker, "/v1/me", { token: dMobile2 })).status;
  const removed = await request(worker, `/v1/mobile-auth/devices/${dMobile2Id}?includeDesktop=true`, {
    method: "DELETE",
    token: d.token,
  });
  const mobileAfter = (await request(worker, "/v1/me", { token: dMobile2 })).status;
  check(
    "object: a session removed from another device stops at once",
    mobileBefore === 200 && removed.status < 300 && mobileAfter === 401,
    { before: mobileBefore, remove: removed.status, after: mobileAfter },
  );

  const d2Id = await sessionIdOf(worker, d2.token);
  await objectState(worker, d.userId, {
    op: "inject",
    query: "UPDATE truth_sessions SET revoked_at = revoked_at - ? WHERE kind = 'auth' AND id = ?",
    values: [3 * DAY_MS, d2Id],
  });
  const beforePrune = await objectState(worker, d.userId);
  const pruned = await objectState(worker, d.userId, { op: "alarm" });
  const dLive = await sessionIdOf(worker, d.token);
  check(
    "object: the alarm deletes a session that ended more than 2 days ago and keeps the open sessions",
    truthRow(beforePrune, "auth", d2Id) !== undefined &&
      truthRow(pruned, "auth", d2Id) === undefined &&
      truthRow(pruned, "auth", dLive) !== undefined &&
      (await request(worker, "/v1/me", { token: d.token })).status === 200,
    { before: rowsJson(beforePrune), after: rowsJson(pruned) },
  );

  const dKey = await watchKey();
  const dWatch = await pairWatch(worker, dMobile, dKey);
  const watchHealthy = await watchTicket(worker, dWatch, dKey);
  const oldKey = await watchKey();
  const oldWatch = await pairWatch(worker, dMobile, oldKey);
  const oldBefore = await watchTicket(worker, oldWatch, oldKey);
  const unpaired = await request(worker, `/v2/remote/watch/sessions/${oldWatch.watchSessionId}`, {
    method: "DELETE",
    token: dMobile,
  });
  const oldAfter = await watchTicket(worker, oldWatch, oldKey);
  check(
    "object: a paired watch passes the session check, and an unpaired watch stops at once",
    ![401, 503].includes(watchHealthy.status) &&
      oldBefore.status === watchHealthy.status &&
      unpaired.status < 300 &&
      oldAfter.status === 401,
    {
      watch: { status: watchHealthy.status, body: watchHealthy.body },
      before: oldBefore.status,
      unpair: unpaired.status,
      after: oldAfter.status,
    },
  );

  const pAccess = await accessToken(worker, users.p.token);
  await rename(worker, users.p.token, "Truth P");
  await objectState(worker, users.p.userId, { op: "inject", query: "DELETE FROM truth_profile", values: [] });
  const pRepaired = await request(worker, "/v1/me", { token: pAccess });
  const pState = await objectState(worker, users.p.userId);
  check(
    "object: an object with no profile is filled from D1 and answers 200",
    pRepaired.status === 200 && pState.profile !== null,
    { status: pRepaired.status, profile: pState.profile ? { ...pState.profile } : null },
  );

  const pRows = await directoryCount(worker, users.p.userId);
  await d1(worker, `DELETE FROM session_token_directory WHERE user_id = '${users.p.userId}'`);
  const pWithoutDirectory = (await request(worker, "/v1/me", { token: users.p.token })).status;
  await d1(worker, "DELETE FROM session_truth_progress WHERE name IN ('directory-auth', 'directory-watch')");
  await scheduled(worker, MINUTE_CRON);
  const filled = await flushedCounters(worker);
  const pRefilled = await directoryCount(worker, users.p.userId);
  const pTokens = await sessionTokenCount(worker, users.p.userId);
  check(
    "object: a session with no directory row still answers 200, and the directory walk fills the row again",
    pWithoutDirectory === 200 &&
      pRows > 0 &&
      pRefilled === pTokens &&
      added(filled, "directory.auth.filled") >= pRows &&
      added(filled, "directory.auth.walked") >= 1 &&
      added(filled, "directory.watch.walked") >= 1,
    { pRows, pWithoutDirectory, pRefilled, pTokens, counters: filled },
  );

  const healthy = await flushedCounters(worker);
  check(
    "object: the object answered the reads, with no failed object call",
    added(healthy, "object.valid") >= 4 && Object.keys(healthy).every((kind) => !kind.startsWith("object.failed")),
    healthy,
  );

  const d3 = await signIn(worker, "truth-d@example.test");
  const d3Access = await accessToken(worker, d3.token);
  await rename(worker, d.token, "Truth D");
  const primed = await request(worker, "/v1/me", { token: d.token });
  if (primed.status !== 200) throw new Error(`The cached answer was not stored: ${JSON.stringify(primed)}`);

  const outage = await start("object", true);
  await breakChangeList(outage, true);
  await objectState(outage, d.userId, { op: "down", on: true });
  const cachedAnswer = await request(outage, "/v1/me", { token: d.token });
  const d3Aged = await ageCachedAnswer(outage, `session:${await sessionIdOf(outage, d3.token)}`, 61_000);
  const uncached = await request(outage, "/v1/me", { token: d3Access });
  const watchDown = await watchTicket(outage, dWatch, dKey);
  const aged = await ageCachedAnswer(outage, `token:${dHash}`, 61_000);
  const agedAnswer = await request(outage, "/v1/me", { token: d.token });
  check(
    "object down: a cached answer that is at most 60 s old answers 200",
    cachedAnswer.status === 200 && JSON.stringify(cachedAnswer.body).includes("Truth D"),
    { status: cachedAnswer.status },
  );
  check(
    "object down: with no cached answer, or one older than 60 s, the read gets a retryable 503, never a 401",
    d3Aged && busy(uncached) && busy(watchDown) && aged && busy(agedAnswer),
    {
      d3Aged,
      uncached: { status: uncached.status, body: uncached.body },
      watch: { status: watchDown.status, body: watchDown.body },
      aged,
      agedAnswer: { status: agedAnswer.status, body: agedAnswer.body },
    },
  );
  await objectState(outage, d.userId, { op: "down", on: false });
  await breakChangeList(outage, false);
  const recovered = [
    (await request(outage, "/v1/me", { token: d.token })).status,
    (await request(outage, "/v1/me", { token: d3Access })).status,
    (await request(outage, "/v1/me", { token: dMobile })).status,
    (await watchTicket(outage, dWatch, dKey)).status,
  ];
  const watchStatus = recovered.pop();
  const afterOutage = await flushedCounters(outage);
  check(
    "object down: when the object answers again, each session answers 200; no session was signed out",
    recovered.every((status) => status === 200) &&
      watchStatus === watchHealthy.status &&
      Object.keys(afterOutage).some((kind) => kind.startsWith("object.failed")),
    { statuses: recovered, watch: watchStatus ?? null, counters: afterOutage },
  );

  const rollback = await start("rollback");
  const rolledBack = [
    (await request(rollback, "/v1/me", { token: d.token })).status,
    (await request(rollback, "/v1/me", { token: dMobile })).status,
    (await request(rollback, "/v1/me", { token: users.a.token })).status,
  ];
  const rollbackWatch = (await watchTicket(rollback, dWatch, dKey)).status;
  const endedStayEnded = [
    (await request(rollback, "/v1/me", { token: d2.token })).status,
    (await request(rollback, "/v1/me", { token: dMobile2 })).status,
    (await watchTicket(rollback, oldWatch, oldKey)).status,
  ];
  const rollbackLogout = await request(rollback, "/v1/auth/logout", { method: "POST", token: d3.token });
  const d3AfterRollback = (await request(rollback, "/v1/me", { token: d3.token })).status;
  check(
    "rollback: with SESSION_TRUTH_SOURCE d1, the open sessions answer 200 and the ended sessions stay ended",
    rolledBack.every((status) => status === 200) &&
      rollbackWatch === watchHealthy.status &&
      endedStayEnded.every((status) => status === 401) &&
      rollbackLogout.status === 204 &&
      d3AfterRollback === 401,
    {
      open: rolledBack,
      watch: rollbackWatch,
      ended: endedStayEnded,
      signOut: rollbackLogout.status,
      afterSignOut: d3AfterRollback,
    },
  );
}

async function main() {
  const build = !process.argv.includes("--no-build");
  await mkdir(OUT, { recursive: true });
  const app = join(ROOT, "apps", "auth-api");
  if (build) await run("bun", ["run", "build"], app);
  if (!existsSync(join(app, "dist", "server", "wrangler.json"))) {
    throw new Error("Build the Worker first: bun run api:build, or leave out --no-build.");
  }
  const probe = join(app, "dist", "server", PROBE_MODULE);
  await writeFile(probe, PROBE_SOURCE);
  const directory = await mkdtemp(join(OUT, "run-"));
  const state = join(directory, "state");
  const vars = await testVars();
  let current: Worker | null = null;
  let migrated = false;
  const start = async (mode: Stage, keepCache = false) => {
    if (current) await stopWorker(current);
    if (!keepCache) await rm(join(state, "v3", "cache"), { recursive: true, force: true });
    const config = await prepareConfig(app, directory, mode, vars);
    if (!migrated) {
      const databases: { binding: string }[] = JSON.parse(await readFile(config, "utf8")).d1_databases;
      for (const { binding } of databases) {
        await run(
          "bunx",
          ["wrangler", "d1", "migrations", "apply", binding, "--local", "--persist-to", state, "--config", config],
          app,
        );
      }
      migrated = true;
    }
    current = await startWorker(app, config, state, mode);
    return current;
  };
  let failure: string | null = null;
  let summary: Json = null;
  try {
    const off = await start("off");
    const users = await phaseOff(off);
    await phaseLazy(await start("compare"), users);
    const shadow = await phaseShadow(await start("shadow"), users);
    const compare = await phaseCompare(await start("compare"), users);
    await phaseRead(await start("read"), users);
    await phaseObject(start, users);
    check(
      "budget: shadow adds no D1 write to sign-in, read and sign-out",
      shadow.shadowSignIn.d1Writes === users.offSignIn.d1Writes &&
        shadow.shadowRead.d1Writes === users.offRead.d1Writes &&
        shadow.shadowLogout.d1Writes === users.offLogout.d1Writes,
      {
        off: { signIn: users.offSignIn.d1Writes, read: users.offRead.d1Writes, logout: users.offLogout.d1Writes },
        shadow: {
          signIn: shadow.shadowSignIn.d1Writes,
          read: shadow.shadowRead.d1Writes,
          logout: shadow.shadowLogout.d1Writes,
        },
      },
    );
    summary = { counters: compare.counters };
  } catch (error) {
    failure =
      error instanceof Error ? `${error.name}: ${error.message}\n${error.stack ?? ""}` : `thrown: ${String(error)}`;
  } finally {
    if (current) await stopWorker(current);
    await rm(probe, { force: true });
    await rm(directory, { recursive: true, force: true });
  }
  if (failure !== null) check("the scenario ran to the end", false, failure);
  const passed = checks.every((entry) => entry.passed);
  const report = { generatedAt: new Date().toISOString(), passed, checks, actions, summary };
  const reportPath = join(OUT, "report.json");
  await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  for (const entry of checks) console.log(`${entry.passed ? "ok" : "FAIL"} ${entry.name}`);
  console.table(actions);
  console.log(`Report: ${reportPath}`);
  if (!passed) process.exitCode = 1;
}

await main();

import { type ChildProcess, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { join, resolve } from "node:path";
import { watchTicketProofMessage } from "@openbot/contracts/signal-protocol/watch-relay";
import { Schema } from "effect";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "activity-truth");
const KEY_ID = "activity-truth-1";
const PROBE_MODULE = "activity-truth-probe.js";
const PROBE_PREFIX = "/__activity-truth";
const DAY_MS = 24 * 60 * 60_000;
const COPY_GAP_MS = 5 * 60_000;
const ROUNDS = 5;
const CLIENT_KEY = "client-public-key-0001";
const LAST_USED_WRITE = /^\s*update\s+(auth_sessions|watch_sessions)\s+set\s+last_used_at\b/i;

const PROBE_SOURCE = `import worker, { AccountLive } from "./index.js";
export * from "./index.js";

const emptyCounts = () => ({ d1Reads: 0, d1Writes: 0, objectCalls: {}, objectErrors: [], sql: [] });
let counts = emptyCounts();
const pending = new Set();
const statements = new WeakMap();
const cursors = new Map();
const down = new Set();
let depth = 0;
let patched = false;
let failChanges = false;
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
  counts.sql.push(sql.replace(/\\s+/g, " ").trim().slice(0, 300));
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
        counts.objectCalls[property] = (counts.objectCalls[property] ?? 0) + 1;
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
    await new Promise((done) => setTimeout(done, 20));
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

  #stopped() {
    if (down.has(this.probeKey)) throw new Error("The probe stops this object.");
  }

  sessionTruthSync(snapshot) {
    this.#stopped();
    return super.sessionTruthSync(snapshot);
  }

  sessionTruthRead(sessionId, now) {
    this.#stopped();
    return super.sessionTruthRead(sessionId, now);
  }

  sessionTruthWatchRead(tokenHash, now) {
    this.#stopped();
    return super.sessionTruthWatchRead(tokenHash, now);
  }

  sessionTruthUse(kind, id, usedAt) {
    this.#stopped();
    return super.sessionTruthUse(kind, id, usedAt);
  }

  #table(name) {
    return this.probeExec("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?", name).toArray().length > 0;
  }

  async probeState() {
    const sessions = this.#table("truth_sessions")
      ? this.probeExec("SELECT kind, id, used_at, revoked_at FROM truth_sessions ORDER BY kind, id").toArray()
      : [];
    const activity = this.#table("truth_activity")
      ? this.probeExec("SELECT kind, id, used_at, queued_at FROM truth_activity ORDER BY kind, id").toArray()
      : [];
    const rowsWritten = (cursors.get(this.probeKey) ?? []).reduce((sum, cursor) => sum + cursor.rowsWritten, 0);
    return { sessions, activity, rowsWritten, alarm: await this.ctx.storage.getAlarm() };
  }

  probeAlarm() {
    return this.alarm();
  }

  probeDown(on) {
    if (on) down.add(this.probeKey);
    else down.delete(this.probeKey);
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
      if (body.op === "down") await object.probeDown(body.on);
      if (body.op === "alarm") await object.probeAlarm();
      if (body.op === "inject") await object.probeInject(body.query, body.values);
      return Response.json(await object.probeState());
    }
    return worker.fetch(request, env, ctx);
  },
};
`;

type Stage = "off" | "object" | "test-env" | "object-source" | "rollback";

function stageVars(stage: Stage): Record<string, string> {
  if (stage === "off" || stage === "rollback")
    return { SESSION_TRUTH_MODE: "read", SESSION_TRUTH_SOURCE: "d1", ACTIVITY_TRUTH_MODE: "off" };
  if (stage === "test-env")
    return { SESSION_TRUTH_MODE: "off", SESSION_TRUTH_SOURCE: "d1", ACTIVITY_TRUTH_MODE: "object" };
  if (stage === "object-source")
    return {
      SESSION_TRUTH_MODE: "read",
      SESSION_TRUTH_SOURCE: "object",
      SESSION_DIRECTORY_FILL: "on",
      ACTIVITY_TRUTH_MODE: "object",
    };
  return { SESSION_TRUTH_MODE: "read", SESSION_TRUTH_SOURCE: "d1", ACTIVITY_TRUTH_MODE: "object" };
}

interface Worker {
  process: ChildProcess;
  origin: string;
  config: string;
  state: string;
  app: string;
  stage: Stage;
  output: () => string;
}

const SettleSchema = Schema.Struct({
  d1Reads: Schema.Number,
  d1Writes: Schema.Number,
  objectCalls: Schema.Record(Schema.String, Schema.Number),
  objectErrors: Schema.Array(Schema.String),
  sql: Schema.Array(Schema.String),
});
type Settle = typeof SettleSchema.Type;
const TruthRowSchema = Schema.Struct({
  kind: Schema.String,
  id: Schema.String,
  used_at: Schema.NullOr(Schema.Number),
  revoked_at: Schema.NullOr(Schema.Number),
});
const ActivityRowSchema = Schema.Struct({
  kind: Schema.String,
  id: Schema.String,
  used_at: Schema.Number,
  queued_at: Schema.Number,
});
const ObjectStateSchema = Schema.Struct({
  sessions: Schema.Array(TruthRowSchema),
  activity: Schema.Array(ActivityRowSchema),
  rowsWritten: Schema.Number,
  alarm: Schema.NullOr(Schema.Number),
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
const decodeLastUsed = Schema.decodeUnknownSync(
  Schema.Array(Schema.Struct({ id: Schema.String, last_used_at: Schema.Number })),
);
const decodeAccountSessions = Schema.decodeUnknownSync(
  Schema.Struct({
    sessions: Schema.Array(Schema.Struct({ sessionId: Schema.String, lastActiveAt: Schema.Number })),
  }),
);
const decodeDevices = Schema.decodeUnknownSync(
  Schema.Struct({
    devices: Schema.Array(Schema.Struct({ sessionId: Schema.String, lastActiveAt: Schema.Number })),
  }),
);
type Json = Schema.Json;

const PORTS_BELOW_EPHEMERAL = { first: 20_000, count: 10_000, tries: 50 };

async function canListen(port: number): Promise<boolean> {
  return await new Promise((resolveFree) => {
    const server = createServer();
    server.once("error", () => resolveFree(false));
    server.listen(port, "127.0.0.1", () => server.close(() => resolveFree(true)));
  });
}

async function freePort(taken: readonly number[] = []): Promise<number> {
  for (let attempt = 0; attempt < PORTS_BELOW_EPHEMERAL.tries; attempt += 1) {
    const port = PORTS_BELOW_EPHEMERAL.first + Math.floor(Math.random() * PORTS_BELOW_EPHEMERAL.count);
    if (!taken.includes(port) && (await canListen(port))) return port;
  }
  throw new Error("No free port below the ephemeral port range.");
}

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
    STRIPE_SECRET_KEY: "sk_test_activity_truth_offline",
    STRIPE_WEBHOOK_SECRET: "whsec_activity_truth_offline",
    SKILLS_ADMIN_TOKEN: crypto.randomUUID(),
    SITE_REPORT_HASH_SECRET: crypto.randomUUID(),
    REMOTE_TICKET_KEY_ID: KEY_ID,
    REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({ ...privateJwk, kid: KEY_ID, alg: "ES256" }),
    REMOTE_TICKET_PUBLIC_JWKS: JSON.stringify({ keys: [{ ...publicJwk, kid: KEY_ID, alg: "ES256", use: "sig" }] }),
    REMOTE_AUTH_WEBHOOK_SECRET: crypto.randomUUID(),
    REMOTE_AUTH_WEBHOOK_URL: "",
    REMOTE_AUTH_WEBHOOK_URLS: "",
    SESSION_TRUTH_COMPARE_SAMPLE: "0",
    SESSION_TRUTH_SWEEP_USERS: "0",
  };
}

async function prepareConfig(app: string, directory: string, stage: Stage, vars: Record<string, string>) {
  const server = join(app, "dist", "server");
  const built = JSON.parse(await readFile(join(server, "wrangler.json"), "utf8"));
  if (built.main !== "index.js") throw new Error(`Unexpected Worker entry: ${built.main}`);
  const config = join(directory, `worker-${stage}.json`);
  const allVars = { ...vars, ...stageVars(stage) };
  const required: string[] = built.secrets?.required ?? [];
  const bindings: { name: string; class_name: string }[] = built.durable_objects.bindings.map(
    (binding: { name: string; class_name: string }) =>
      binding.name === "ACCOUNT_LIVE" ? { name: binding.name, class_name: "ProbeAccountLive" } : binding,
  );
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
      durable_objects: { bindings },
      migrations: [
        { tag: "activity-truth-probe-v1", new_sqlite_classes: bindings.map((binding) => binding.class_name) },
      ],
      vars: { ...built.vars, ...allVars },
      secrets: { ...built.secrets, required: required.filter((name) => !(name in allVars)) },
    }),
  );
  return config;
}

async function startWorker(app: string, config: string, state: string, stage: Stage): Promise<Worker> {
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
    if (ready) return { process: child, origin, config, state, app, stage, output: () => output };
    await new Promise((done) => setTimeout(done, 250));
  }
  child.kill("SIGTERM");
  throw new Error(`wrangler dev did not answer:\n${output.slice(-4_000)}`);
}

async function stopWorker(worker: Worker): Promise<void> {
  await writeFile(join(OUT, `worker-${worker.stage}.log`), worker.output());
  if (worker.process.exitCode !== null) return;
  const exited = new Promise((done) => worker.process.once("exit", done));
  worker.process.kill("SIGTERM");
  await exited;
}

async function d1(worker: Worker, sql: string): Promise<readonly Record<string, Json>[]> {
  const output = await run(
    "bunx",
    [
      "wrangler",
      "d1",
      "execute",
      "DB",
      "--local",
      "--persist-to",
      worker.state,
      "--config",
      worker.config,
      "--json",
      "--command",
      sql,
    ],
    worker.app,
  );
  return decodedText("wrangler d1 execute", jsonArrayIn(output), decodeRows).flatMap((entry) => entry.results);
}

async function request(
  worker: Worker,
  path: string,
  init: { method?: string; token?: string; json?: Json } = {},
): Promise<{ status: number; body: Json }> {
  const headers = new Headers();
  if (init.token) headers.set("Authorization", `Bearer ${init.token}`);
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

function jsonArrayIn(output: string): string {
  const start = output.search(/^\[/m);
  const end = output.lastIndexOf("\n]");
  return start === -1 || end < start ? output : output.slice(start, end + 2);
}

function decodedText<T>(source: string, text: string, decode: (text: string) => T): T {
  try {
    return decode(text);
  } catch (error) {
    throw new Error(`${source} gave text that is not the expected JSON: ${String(error)}\n${text.slice(0, 2_000)}`);
  }
}

async function settle(worker: Worker): Promise<Settle> {
  return decodedText(
    "settle probe",
    await (await fetch(`${worker.origin}${PROBE_PREFIX}/settle`)).text(),
    decodeSettle,
  );
}

async function objectState(
  worker: Worker,
  userId: string,
  extra: { op?: "inject" | "down" | "alarm"; on?: boolean; query?: string; values?: Json[] } = {},
): Promise<ObjectState> {
  const response = await fetch(`${worker.origin}${PROBE_PREFIX}/object`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, ...extra }),
  });
  return decodedText(`object probe ${response.status}`, await response.text(), decodeObjectState);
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
  return decodedText(`age probe ${response.status}`, await response.text(), decodeFound).found;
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

async function accessToken(worker: Worker, sessionToken: string): Promise<string> {
  const response = await request(worker, "/v1/auth/access-token", { method: "POST", token: sessionToken });
  if (response.status !== 200) throw new Error(`No access token: ${JSON.stringify(response)}`);
  return decodeAccessToken(response.body).accessToken;
}

interface WatchKey {
  publicKey: string;
  privateKey: CryptoKey;
}

function base64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64url");
}

async function tokenHashOf(token: string): Promise<string> {
  return base64Url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))));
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
  const hostId = "activity-host";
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

async function sessionIdOf(worker: Worker, token: string): Promise<string> {
  const [row] = decodeIds(
    await d1(worker, `SELECT id FROM auth_sessions WHERE token_hash = '${await tokenHashOf(token)}'`),
  );
  if (!row) throw new Error("The session of a token is missing.");
  return row.id;
}

async function startRemoteSession(worker: Worker, userId: string, token: string): Promise<string> {
  const now = Date.now();
  const sessionId = `activity-remote-${crypto.randomUUID()}`;
  await d1(
    worker,
    `INSERT OR IGNORE INTO users(id, identity_key, email, created_at, updated_at)
       VALUES ('activity-owner', 'email:activity-owner', 'activity-owner@example.test', 1, 1);
     INSERT OR IGNORE INTO remote_hosts(host_id, owner_user_id, name, auth_epoch, created_at, updated_at)
       VALUES ('activity-host', 'activity-owner', 'Host', 1, 1, 1);
     INSERT OR IGNORE INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at)
       VALUES ('activity-membership', 'activity-host', '${userId}', 'member', 'active', 1, 1);
     INSERT INTO remote_sessions(session_id, host_id, user_id, membership_id, started_at, expires_at, auth_session_hash)
       VALUES ('${sessionId}', 'activity-host', '${userId}', 'activity-membership', ${now}, ${now + DAY_MS}, '${await tokenHashOf(token)}')`,
  );
  return sessionId;
}

async function remoteTicket(worker: Worker, token: string, sessionId: string) {
  return await request(worker, `/v2/remote/sessions/${sessionId}/ticket`, {
    method: "POST",
    token,
    json: { clientPublicKey: CLIENT_KEY },
  });
}

interface Check {
  name: string;
  passed: boolean;
  detail?: Json;
}

interface Action {
  stage: Stage;
  action: string;
  requests: number;
  lastUsedWrites: number;
  d1Writes: number;
  d1Reads: number;
  objectRowsWritten: number;
  objectCalls: Record<string, number>;
  objectErrors: readonly string[];
}

const checks: Check[] = [];
const actions: Action[] = [];

function check(name: string, passed: boolean, detail?: Json) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

function lastUsedWrites(sql: readonly string[]): string[] {
  return sql.filter((statement) => LAST_USED_WRITE.test(statement));
}

async function measure<A>(
  worker: Worker,
  action: string,
  userIds: readonly string[],
  requests: number,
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
  const entry: Action = {
    stage: worker.stage,
    action,
    requests,
    lastUsedWrites: lastUsedWrites(sql).length,
    objectRowsWritten,
    ...counts,
  };
  actions.push(entry);
  return { value, action: entry, sql };
}

function usedAt(state: ObjectState, kind: string, id: string): number | null {
  return state.sessions.find((row) => row.kind === kind && row.id === id)?.used_at ?? null;
}

async function d1LastUsed(worker: Worker, authIds: readonly string[], watchIds: readonly string[] = []) {
  const quoted = (ids: readonly string[]) => ids.map((id) => `'${id}'`).join(", ") || "''";
  const rows = decodeLastUsed(
    await d1(
      worker,
      `SELECT id, last_used_at FROM auth_sessions WHERE id IN (${quoted(authIds)})
       UNION ALL SELECT watch_session_id AS id, last_used_at FROM watch_sessions WHERE watch_session_id IN (${quoted(watchIds)})`,
    ),
  );
  return Object.fromEntries(rows.map((row) => [row.id, row.last_used_at]));
}

async function age(
  worker: Worker,
  userId: string,
  sessions: { auth?: readonly string[]; watch?: readonly string[] },
  at: number,
) {
  const auth = sessions.auth ?? [];
  const watch = sessions.watch ?? [];
  const quoted = (ids: readonly string[]) => ids.map((id) => `'${id}'`).join(", ") || "''";
  await d1(
    worker,
    `UPDATE auth_sessions SET last_used_at = ${at} WHERE id IN (${quoted(auth)});
     UPDATE watch_sessions SET last_used_at = ${at} WHERE watch_session_id IN (${quoted(watch)})`,
  );
  for (const [kind, ids] of [
    ["auth", auth],
    ["watch", watch],
  ] as const) {
    for (const id of ids) {
      await objectState(worker, userId, {
        op: "inject",
        query: "UPDATE truth_sessions SET used_at = ? WHERE kind = ? AND id = ?",
        values: [at, kind, id],
      });
    }
  }
}

async function copyDue(worker: Worker, userId: string): Promise<ObjectState> {
  await objectState(worker, userId, {
    op: "inject",
    query: "UPDATE truth_activity SET queued_at = queued_at - ?",
    values: [COPY_GAP_MS + 60_000],
  });
  return await objectState(worker, userId, { op: "alarm" });
}

async function accountSessions(worker: Worker, token: string) {
  const response = await request(worker, "/v1/mobile-auth/devices?includeDesktop=true", { token });
  if (response.status !== 200) throw new Error(`The session list failed: ${JSON.stringify(response)}`);
  return Object.fromEntries(
    decodeAccountSessions(response.body).sessions.map((session) => [session.sessionId, session.lastActiveAt]),
  );
}

async function mobileDevices(worker: Worker, token: string) {
  const response = await request(worker, "/v1/mobile-auth/devices", { token });
  if (response.status !== 200) throw new Error(`The device list failed: ${JSON.stringify(response)}`);
  return Object.fromEntries(
    decodeDevices(response.body).devices.map((device) => [device.sessionId, device.lastActiveAt]),
  );
}

interface Users {
  userId: string;
  web: string;
  webId: string;
  remoteToken: string;
  remoteTokenId: string;
  remoteSession: string;
  mobile: string;
  mobileId: string;
  key: WatchKey;
  watch: { watchSessionId: string; token: string };
}

async function useAll(worker: Worker, users: Users, rounds: number) {
  const statuses: Record<string, number[]> = { web: [], mobile: [], watch: [], remote: [] };
  for (let round = 0; round < rounds; round += 1) {
    statuses.web?.push((await request(worker, "/v1/me", { token: users.web })).status);
    statuses.mobile?.push((await request(worker, "/v1/me", { token: users.mobile })).status);
    statuses.watch?.push((await watchTicket(worker, users.watch, users.key)).status);
    statuses.remote?.push((await remoteTicket(worker, users.remoteToken, users.remoteSession)).status);
  }
  return statuses;
}

function allOk(statuses: Record<string, number[]>): boolean {
  return Object.values(statuses).every((list) => list.every((status) => status === 200));
}

async function phaseOff(start: (stage: Stage) => Promise<Worker>): Promise<Users> {
  const setup = await start("off");
  const signedIn = await signIn(setup, "activity-a@example.test");
  const remote = await signIn(setup, "activity-a@example.test");
  const mobile = await signInMobile(setup, "activity-a@example.test", "Activity iPhone");
  const key = await watchKey();
  const watch = await pairWatch(setup, mobile, key);
  const users: Users = {
    userId: signedIn.userId,
    web: signedIn.token,
    webId: await sessionIdOf(setup, signedIn.token),
    remoteToken: remote.token,
    remoteTokenId: await sessionIdOf(setup, remote.token),
    remoteSession: await startRemoteSession(setup, signedIn.userId, remote.token),
    mobile,
    mobileId: await sessionIdOf(setup, mobile),
    key,
    watch,
  };
  const old = Date.now() - 2 * DAY_MS;
  await settle(setup);
  const worker = await start("off");
  await age(
    worker,
    users.userId,
    { auth: [users.webId, users.mobileId, users.remoteTokenId], watch: [watch.watchSessionId] },
    old,
  );
  const started = Date.now();
  const used = await measure(worker, `off: ${ROUNDS} rounds of 4 requests`, [users.userId], ROUNDS * 4, () =>
    useAll(worker, users, ROUNDS),
  );
  const values = await d1LastUsed(worker, [users.webId, users.mobileId, users.remoteTokenId], [watch.watchSessionId]);
  check(
    "off: each request answers as before (web, mobile, watch ticket, remote ticket)",
    allOk(used.value),
    used.value,
  );
  check(
    "off: D1 gets the per-request last_used_at writes as before (3 sessions on the 6 h step + 1 per watch ticket)",
    used.action.lastUsedWrites === 3 + ROUNDS && (used.action.objectCalls.sessionTruthUse ?? 0) === 0,
    { action: { ...used.action }, writes: lastUsedWrites(used.sql) },
  );
  check(
    "off: D1 last_used_at is the time of the request",
    Object.values(values).every((value) => value >= started),
    values,
  );
  return users;
}

async function phaseObject(worker: Worker, users: Users) {
  const old = Date.now() - 2 * DAY_MS;
  const auth = [users.webId, users.mobileId, users.remoteTokenId];
  await age(worker, users.userId, { auth, watch: [users.watch.watchSessionId] }, old);
  const started = Date.now();
  const used = await measure(
    worker,
    `object: ${ROUNDS} rounds of 4 requests (first use of the day)`,
    [users.userId],
    ROUNDS * 4,
    () => useAll(worker, users, ROUNDS),
  );
  const after = await objectState(worker, users.userId);
  const d1Before = await d1LastUsed(worker, auth, [users.watch.watchSessionId]);
  check("object: each request answers 200", allOk(used.value), used.value);
  check(`object: ${ROUNDS * 4} requests make 0 D1 last_used_at writes`, used.action.lastUsedWrites === 0, {
    action: { ...used.action },
    writes: lastUsedWrites(used.sql),
  });
  const objectUsed = {
    web: usedAt(after, "auth", users.webId),
    mobile: usedAt(after, "auth", users.mobileId),
    remote: usedAt(after, "auth", users.remoteTokenId),
    watch: usedAt(after, "watch", users.watch.watchSessionId),
  };
  check(
    "object: the object has the new used_at of each session, and queues 4 rows for the D1 copy",
    Object.values(objectUsed).every((value) => value !== null && value >= started) && after.activity.length === 4,
    { objectUsed, activity: after.activity.map((row) => ({ ...row })) },
  );
  check(
    "object: one sessionTruthUse call for each session (the isolate memo stops the repeats)",
    (used.action.objectCalls.sessionTruthUse ?? 0) === 4,
    used.action.objectCalls,
  );
  check(
    "object: the object writes 2 rows for each session (used_at + queue) and 2 for the lazy CREATE TABLE",
    used.action.objectRowsWritten === 4 * 2 + 2,
    used.action.objectRowsWritten,
  );
  check(
    "object: the alarm for the copy is at most 5 min after the first queued row",
    after.alarm !== null && after.alarm <= Math.min(...after.activity.map((row) => row.queued_at)) + COPY_GAP_MS,
    { alarm: after.alarm },
  );

  const again = await measure(worker, "object: same-day requests again", [users.userId], 4, () =>
    useAll(worker, users, 1),
  );
  check(
    "object: a same-day request writes 0 object rows, 0 D1 last_used_at rows and makes no object call",
    allOk(again.value) &&
      again.action.objectRowsWritten === 0 &&
      again.action.lastUsedWrites === 0 &&
      (again.action.objectCalls.sessionTruthUse ?? 0) === 0,
    { ...again.action },
  );

  const listBefore = await accountSessions(worker, users.web);
  check(
    "reader before the copy: the session list shows the older D1 value (late, not wrong; it shows the value of an earlier day until the copy)",
    listBefore[users.webId] === old && d1Before[users.webId] === old,
    { list: listBefore, d1: d1Before },
  );

  const copied = await measure(worker, "object: alarm copy to D1", [users.userId], 0, () =>
    copyDue(worker, users.userId),
  );
  const d1After = await d1LastUsed(worker, auth, [users.watch.watchSessionId]);
  const listAfter = await accountSessions(worker, users.web);
  const devicesAfter = await mobileDevices(worker, users.mobile);
  check(
    "copy: one alarm copies each queued value to D1 and empties the queue",
    copied.value.activity.length === 0 &&
      d1After[users.webId] === objectUsed.web &&
      d1After[users.mobileId] === objectUsed.mobile &&
      d1After[users.remoteTokenId] === objectUsed.remote &&
      d1After[users.watch.watchSessionId] === objectUsed.watch,
    { d1: d1After, objectUsed, objectRowsWritten: copied.action.objectRowsWritten },
  );
  check(
    "reader after the copy: the session list and the device list show the object value",
    listAfter[users.webId] === objectUsed.web &&
      listAfter[users.mobileId] === objectUsed.mobile &&
      devicesAfter[users.mobileId] === objectUsed.mobile,
    { list: listAfter, devices: devicesAfter },
  );

  const second = await signInMobile(worker, "activity-a@example.test", "Second iPhone");
  const secondId = await sessionIdOf(worker, second);
  await settle(worker);
  await age(worker, users.userId, { auth: [secondId] }, old);
  await request(worker, "/v1/me", { token: second });
  await settle(worker);
  const gap = await copyDue(worker, users.userId);
  const secondD1 = await d1LastUsed(worker, [secondId]);
  check(
    "copy budget: a second alarm within 5 min of the last copy does not copy (at most 1 batch in 5 min)",
    gap.activity.some((row) => row.id === secondId) &&
      secondD1[secondId] === old &&
      gap.alarm !== null &&
      gap.alarm >= Date.now() + COPY_GAP_MS - 60_000,
    { queued: gap.activity.map((row) => ({ ...row })), d1: secondD1, alarm: gap.alarm },
  );

  const down = await signIn(worker, "activity-a@example.test");
  const downId = await sessionIdOf(worker, down.token);
  const downRemote = await startRemoteSession(worker, users.userId, down.token);
  await settle(worker);
  await age(worker, users.userId, { auth: [downId] }, old);
  await objectState(worker, users.userId, { op: "down", on: true });
  const outage = await measure(worker, "object down: remote tickets with the D1 session source", [], 2, async () => [
    (await remoteTicket(worker, down.token, downRemote)).status,
    (await remoteTicket(worker, down.token, downRemote)).status,
  ]);
  await objectState(worker, users.userId, { op: "down", on: false });
  const missed = usedAt(await objectState(worker, users.userId), "auth", downId);
  const recovered = await measure(worker, "object up again: remote ticket", [users.userId], 1, async () =>
    remoteTicket(worker, down.token, downRemote),
  );
  const healed = usedAt(await objectState(worker, users.userId), "auth", downId);
  check(
    "object down (D1 session source): the request answers 200, with 0 D1 last_used_at writes",
    outage.value.every((status) => status === 200) && outage.action.lastUsedWrites === 0 && missed === old,
    { statuses: outage.value, action: { ...outage.action } },
  );
  check(
    "object up again: the next request copies the use to the object (the memo forgets a failed call)",
    recovered.value.status === 200 &&
      recovered.action.lastUsedWrites === 0 &&
      (recovered.action.objectCalls.sessionTruthUse ?? 0) === 1 &&
      healed !== null &&
      healed > old,
    { action: { ...recovered.action }, healed },
  );
  return { secondId, downId, old };
}

async function phaseTestEnv(start: (stage: Stage) => Promise<Worker>) {
  const setup = await start("test-env");
  const signedIn = await signIn(setup, "activity-t@example.test");
  const sessionId = await sessionIdOf(setup, signedIn.token);
  const old = Date.now() - 2 * DAY_MS;
  await settle(setup);
  await age(setup, signedIn.userId, { auth: [sessionId] }, old);
  const worker = await start("test-env");
  const started = Date.now();
  const used = await measure(worker, "test env: session truth off, activity object", [signedIn.userId], 3, async () => [
    (await request(worker, "/v1/me", { token: signedIn.token })).status,
    (await request(worker, "/v1/me", { token: signedIn.token })).status,
    (await request(worker, "/v1/me", { token: signedIn.token })).status,
  ]);
  const state = await objectState(worker, signedIn.userId);
  check(
    "test env (SESSION_TRUTH_MODE off): the sign-in fills the object, and the object gets the use, with 0 D1 last_used_at writes",
    used.value.every((status) => status === 200) &&
      used.action.lastUsedWrites === 0 &&
      (usedAt(state, "auth", sessionId) ?? 0) >= started &&
      state.activity.some((row) => row.id === sessionId),
    { action: { ...used.action }, sessions: state.sessions.map((row) => ({ ...row })) },
  );
  const copied = await copyDue(worker, signedIn.userId);
  const values = await d1LastUsed(worker, [sessionId]);
  check(
    "test env: the alarm copies the value to D1",
    copied.activity.length === 0 && values[sessionId] === usedAt(state, "auth", sessionId),
    values,
  );
}

async function phaseObjectSource(start: (stage: Stage, keepCache?: boolean) => Promise<Worker>, users: Users) {
  const setup = await start("object-source");
  const signedIn = await signIn(setup, "activity-s@example.test");
  const sessionId = await sessionIdOf(setup, signedIn.token);
  const spare = await signIn(setup, "activity-s@example.test");
  const spareAccess = await accessToken(setup, spare.token);
  const old = Date.now() - 2 * DAY_MS;
  await settle(setup);
  await age(setup, signedIn.userId, { auth: [sessionId] }, old);
  const worker = await start("object-source");
  const started = Date.now();
  const used = await measure(worker, "object source: reads", [signedIn.userId], 3, async () => [
    (await request(worker, "/v1/me", { token: signedIn.token })).status,
    (await request(worker, "/v1/me", { token: signedIn.token })).status,
    (await request(worker, "/v1/me", { token: users.web })).status,
  ]);
  const state = await objectState(worker, signedIn.userId);
  check(
    "object source: reads answer 200, the object gets the use, and D1 gets 0 last_used_at writes",
    used.value.every((status) => status === 200) &&
      used.action.lastUsedWrites === 0 &&
      (usedAt(state, "auth", sessionId) ?? 0) >= started,
    { action: { ...used.action } },
  );
  const primed = await request(worker, "/v1/me", { token: signedIn.token });
  if (primed.status !== 200) throw new Error(`The cached answer was not stored: ${JSON.stringify(primed)}`);

  const outage = await start("object-source", true);
  await breakChangeList(outage, true);
  await objectState(outage, signedIn.userId, { op: "down", on: true });
  const hash = await tokenHashOf(signedIn.token);
  const answers = await measure(outage, "object source down: reads", [], 3, async () => {
    const cached = await request(outage, "/v1/me", { token: signedIn.token });
    const uncached = await request(outage, "/v1/me", { token: spareAccess });
    const aged = await ageCachedAnswer(outage, `token:${hash}`, 61_000);
    const stale = await request(outage, "/v1/me", { token: signedIn.token });
    return { cached, uncached, aged, stale };
  });
  await objectState(outage, signedIn.userId, { op: "down", on: false });
  await breakChangeList(outage, false);
  const busy = (answer: { status: number; body: Json }) =>
    answer.status === 503 && JSON.stringify(answer.body).includes("session_check_unavailable");
  check("object source down: a cached answer at most 60 s old answers 200", answers.value.cached.status === 200, {
    status: answers.value.cached.status,
  });
  check(
    "object source down: with no cached answer, or one older than 60 s, the read gets a retryable 503; D1 gets 0 last_used_at writes",
    busy(answers.value.uncached) &&
      answers.value.aged &&
      busy(answers.value.stale) &&
      answers.action.lastUsedWrites === 0,
    {
      uncached: answers.value.uncached,
      aged: answers.value.aged,
      stale: answers.value.stale,
      action: { ...answers.action },
    },
  );
}

async function phaseRollback(worker: Worker, users: Users, objectPhase: { secondId: string; old: number }) {
  await age(worker, users.userId, { auth: [users.webId] }, objectPhase.old);
  const started = Date.now();
  const used = await measure(worker, "rollback: read after the switch to off", [users.userId], 2, async () => [
    (await request(worker, "/v1/me", { token: users.web })).status,
    (await request(worker, "/v1/me", { token: users.web })).status,
  ]);
  const after = await d1LastUsed(worker, [users.webId]);
  check(
    "rollback: the D1 write on the 6 h step comes back, with no sessionTruthUse call",
    used.value.every((status) => status === 200) &&
      used.action.lastUsedWrites === 1 &&
      (used.action.objectCalls.sessionTruthUse ?? 0) === 0 &&
      (after[users.webId] ?? 0) >= started,
    { action: { ...used.action }, d1: after },
  );
  const queued = await objectState(worker, users.userId);
  const queuedRow = queued.activity.find((row) => row.id === objectPhase.secondId);
  const expected = usedAt(queued, "auth", objectPhase.secondId);
  const copied = await copyDue(worker, users.userId);
  const values = await d1LastUsed(worker, [objectPhase.secondId]);
  check(
    "rollback: with ACTIVITY_TRUTH_MODE off, the alarm still copies the queued values, so D1 is correct",
    expected !== null &&
      expected > objectPhase.old &&
      copied.activity.length === 0 &&
      values[objectPhase.secondId] === expected,
    { queued: queuedRow ? { ...queuedRow } : null, objectUsedAt: expected, d1: values },
  );
  const list = await accountSessions(worker, users.web);
  check("rollback: the session list shows the copied value", list[objectPhase.secondId] === expected, list);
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
  const start = async (stage: Stage, keepCache = false) => {
    if (current) await stopWorker(current);
    if (!keepCache) await rm(join(state, "v3", "cache"), { recursive: true, force: true });
    const config = await prepareConfig(app, directory, stage, vars);
    if (!migrated) {
      await run(
        "bunx",
        ["wrangler", "d1", "migrations", "apply", "DB", "--local", "--persist-to", state, "--config", config],
        app,
      );
      migrated = true;
    }
    current = await startWorker(app, config, state, stage);
    return current;
  };
  let failure: string | null = null;
  try {
    const users = await phaseOff(start);
    const objectPhase = await phaseObject(await start("object"), users);
    await phaseTestEnv(start);
    await phaseObjectSource(start, users);
    await phaseRollback(await start("rollback"), users, objectPhase);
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
  const report = { generatedAt: new Date().toISOString(), passed, checks, actions };
  const reportPath = join(OUT, "report.json");
  await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  for (const entry of checks) console.log(`${entry.passed ? "ok" : "FAIL"} ${entry.name}`);
  console.table(
    actions.map(({ objectCalls, objectErrors, ...entry }) => ({
      ...entry,
      sessionTruthUse: objectCalls.sessionTruthUse ?? 0,
      objectErrors: objectErrors.length,
    })),
  );
  console.log(`Report: ${reportPath}`);
  if (!passed) process.exitCode = 1;
}

await main();

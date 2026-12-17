import { type ChildProcess, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { Option, Schema } from "effect";
import { freePort } from "./local-ports";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "billing-object");
const PROBE_MODULE = "billing-object-probe.js";
const PROBE_PREFIX = "/__billing-object";
const HOST_ID = "billing-object-host";
const MINUTE_CRON = "*/1 * * * *";
const SEED_TENTHS = 5000;
const STATE_WAIT_MS = 10_000;

const PROBE_SOURCE = `import worker, { AccountLive } from "./index.js";
export * from "./index.js";

const emptyCounts = () => ({ d1Reads: 0, d1Writes: 0, walletReads: 0, objectCalls: {}, objectErrors: [] });
let counts = emptyCounts();
const pending = new Set();
const statements = new WeakMap();
const cursors = new Map();
const down = new Set();
let depth = 0;
let patched = false;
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
  if (/AS welcome_issued/i.test(sql)) counts.walletReads += 1;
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
      if (typeof value !== "function" || typeof property !== "string" || !property.startsWith("billingCopy")) return value;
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
      if (query.includes("billing_copy")) opened.push(cursor);
      return cursor;
    };
    super(ctx, env);
    this.probeKey = key;
    this.probeExec = exec;
  }

  #stopped() {
    if (down.has(this.probeKey)) throw new Error("The probe stops this object.");
  }

  billingCopySync(snapshot) {
    this.#stopped();
    return super.billingCopySync(snapshot);
  }

  billingCopyRead(input) {
    this.#stopped();
    return super.billingCopyRead(input);
  }

  billingCopyStale(at) {
    this.#stopped();
    return super.billingCopyStale(at);
  }

  probeState() {
    const exists = this.probeExec("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'billing_copy'").toArray().length > 0;
    const copy = exists
      ? (this.probeExec(
          "SELECT balance_tenths, welcome_tenths, expiring_tenths, expiring_at, welcome_issued, read_at, stale_at FROM billing_copy WHERE slot = 1",
        ).toArray()[0] ?? null)
      : null;
    const rowsWritten = (cursors.get(this.probeKey) ?? []).reduce((sum, cursor) => sum + cursor.rowsWritten, 0);
    return { copy, rowsWritten };
  }

  probeDown(on) {
    if (on) down.add(this.probeKey);
    else down.delete(this.probeKey);
  }

  probeInject(query, values) {
    this.probeExec(query, ...values);
  }
}

const ANSWER_CACHE = "truth-answers";
const ANSWER_URL = "https://openbot.run/__openbot/truth-answers/v1/";

async function answerRequest(key) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("openbot-truth-answer:v1:" + key));
  let text = "";
  for (const byte of new Uint8Array(digest)) text += String.fromCharCode(byte);
  return new Request(ANSWER_URL + btoa(text).replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/, ""));
}

async function ageAnswer(key, ms) {
  const cache = await caches.open(ANSWER_CACHE);
  const request = await answerRequest(key);
  const response = await cache.match(request);
  if (!response) return false;
  const entry = await response.json();
  entry.storedAt -= ms;
  await cache.put(
    request,
    new Response(JSON.stringify(entry), {
      headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=60" },
    }),
  );
  return true;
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
    if (url.pathname === "${PROBE_PREFIX}/age") {
      const body = await request.json();
      return Response.json({ found: await ageAnswer(body.key, body.ms) });
    }
    if (url.pathname === "${PROBE_PREFIX}/scheduled") {
      const waits = [];
      try {
        await worker.scheduled(
          { cron: "${MINUTE_CRON}", scheduledTime: Date.now(), noRetry() {} },
          env,
          { waitUntil: (promise) => waits.push(track(promise)), passThroughOnException() {}, props: ctx.props },
        );
      } catch (error) {
        return Response.json({ error: String(error && error.message) }, { status: 500 });
      }
      await Promise.allSettled(waits);
      await settle();
      return new Response(null, { status: 204 });
    }
    if (url.pathname === "${PROBE_PREFIX}/object") {
      const body = await request.json();
      const object = objectOf(env, body.userId);
      if (body.op === "down") await object.probeDown(body.on);
      if (body.op === "inject") await object.probeInject(body.query, body.values);
      return Response.json(await object.probeState());
    }
    return worker.fetch(request, env, ctx);
  },
};
`;

type Stage = "off" | "compare" | "read";

function stageVars(stage: Stage): Record<string, string> {
  return { BILLING_D1_MODE: "off", BILLING_OBJECT_MODE: stage, BILLING_OBJECT_COMPARE_SAMPLE: "1" };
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

type Json = Schema.Json;

const SettleSchema = Schema.Struct({
  d1Reads: Schema.Number,
  d1Writes: Schema.Number,
  walletReads: Schema.Number,
  objectCalls: Schema.Record(Schema.String, Schema.Number),
  objectErrors: Schema.Array(Schema.String),
});
type Settle = typeof SettleSchema.Type;
const CopySchema = Schema.Struct({
  balance_tenths: Schema.Number,
  welcome_tenths: Schema.Number,
  expiring_tenths: Schema.Number,
  expiring_at: Schema.NullOr(Schema.Number),
  welcome_issued: Schema.Number,
  read_at: Schema.Number,
  stale_at: Schema.NullOr(Schema.Number),
});
const ObjectStateSchema = Schema.Struct({ copy: Schema.NullOr(CopySchema), rowsWritten: Schema.Number });
type ObjectState = typeof ObjectStateSchema.Type;
const decodeSettle = Schema.decodeUnknownSync(Schema.fromJsonString(SettleSchema));
const decodeObjectState = Schema.decodeUnknownSync(Schema.fromJsonString(ObjectStateSchema));
const decodeFound = Schema.decodeUnknownSync(Schema.fromJsonString(Schema.Struct({ found: Schema.Boolean })));
const decodeEmailStarted = Schema.decodeUnknownSync(
  Schema.Struct({ challengeId: Schema.NonEmptyString, developmentCode: Schema.NonEmptyString }),
);
const decodeSessionToken = Schema.decodeUnknownSync(Schema.Struct({ sessionToken: Schema.NonEmptyString }));
const decodeMe = Schema.decodeUnknownSync(Schema.Struct({ id: Schema.NonEmptyString }));
const decodeCredits = Schema.decodeUnknownOption(Schema.Struct({ balance: Schema.Number }));
const decodeErrorCode = Schema.decodeUnknownOption(Schema.Struct({ error: Schema.Struct({ code: Schema.String }) }));
const decodeRows = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Array(Schema.Struct({ results: Schema.Array(Schema.Record(Schema.String, Schema.Json)) })),
  ),
);
const decodeCounters = Schema.decodeUnknownSync(
  Schema.Array(Schema.Struct({ kind: Schema.String, count: Schema.Number })),
);
const decodeTenths = Schema.decodeUnknownSync(Schema.Array(Schema.Struct({ tenths: Schema.Number })));
const decodeJson = Schema.decodeUnknownSync(Schema.fromJsonString(Schema.Json));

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
  const keyId = "billing-object-1";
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
    STRIPE_SECRET_KEY: "sk_test_billing_object_offline",
    STRIPE_WEBHOOK_SECRET: "whsec_billing_object_offline",
    SKILLS_ADMIN_TOKEN: crypto.randomUUID(),
    SITE_REPORT_HASH_SECRET: crypto.randomUUID(),
    REMOTE_TICKET_KEY_ID: keyId,
    REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({ ...privateJwk, kid: keyId, alg: "ES256" }),
    REMOTE_TICKET_PUBLIC_JWKS: JSON.stringify({ keys: [{ ...publicJwk, kid: keyId, alg: "ES256", use: "sig" }] }),
    REMOTE_AUTH_WEBHOOK_SECRET: crypto.randomUUID(),
    REMOTE_AUTH_WEBHOOK_URL: "",
    REMOTE_AUTH_WEBHOOK_URLS: "",
    SESSION_TRUTH_COMPARE_SAMPLE: "0",
    SESSION_TRUTH_SWEEP_USERS: "0",
    TRUTH_COUNTER_SINK: "",
  };
}

async function prepareConfig(app: string, directory: string, stage: Stage, vars: Record<string, string>) {
  const server = join(app, "dist", "server");
  const built = JSON.parse(await readFile(join(server, "wrangler.json"), "utf8"));
  if (built.main !== "index.js") throw new Error(`Unexpected Worker entry: ${built.main}`);
  const config = join(directory, `worker-${stage}.json`);
  const allVars = { ...vars, ...stageVars(stage) };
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
      migrations: [{ tag: "billing-object-probe-v1", new_sqlite_classes: ["ProbeAccountLive"] }],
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

async function stopWorker(worker: Worker, label: string): Promise<void> {
  await writeFile(join(OUT, `worker-${label}.log`), worker.output());
  if (worker.process.exitCode !== null) return;
  const exited = new Promise((done) => worker.process.once("exit", done));
  worker.process.kill("SIGTERM");
  await exited;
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

const D1_BUSY_TRIES = 5;

async function d1(worker: Worker, sql: string): Promise<readonly Record<string, Json>[]> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await d1Once(worker, sql);
    } catch (error) {
      if (attempt >= D1_BUSY_TRIES || !String(error).includes("SQLITE_BUSY")) throw error;
      await new Promise((done) => setTimeout(done, 100 * attempt));
    }
  }
}

async function d1Once(worker: Worker, sql: string): Promise<readonly Record<string, Json>[]> {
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

function parsedBody(text: string): Json {
  if (text === "") return null;
  try {
    return decodeJson(text);
  } catch {
    return text.slice(0, 200);
  }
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
  return { status: response.status, body: parsedBody(await response.text()) };
}

async function probe(worker: Worker, path: string, body?: Json): Promise<string> {
  const response = await fetch(`${worker.origin}${PROBE_PREFIX}${path}`, {
    method: body === undefined ? "GET" : "POST",
    ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  const text = await response.text();
  if (response.status >= 400) throw new Error(`The probe ${path} answered ${response.status}: ${text.slice(0, 500)}`);
  return text;
}

async function settle(worker: Worker): Promise<Settle> {
  return decodedText("settle probe", await probe(worker, "/settle"), decodeSettle);
}

async function objectState(
  worker: Worker,
  userId: string,
  extra: { op?: "inject" | "down"; on?: boolean; query?: string; values?: Json[] } = {},
): Promise<ObjectState> {
  return decodedText("object probe", await probe(worker, "/object", { userId, ...extra }), decodeObjectState);
}

async function inject(worker: Worker, userId: string, query: string): Promise<ObjectState> {
  return await objectState(worker, userId, { op: "inject", query, values: [] });
}

async function setDown(worker: Worker, userId: string, on: boolean): Promise<void> {
  await objectState(worker, userId, { op: "down", on });
}

async function ageAnswer(worker: Worker, userId: string, ms: number): Promise<boolean> {
  return decodedText("age probe", await probe(worker, "/age", { key: `billing-wallet:${userId}`, ms }), decodeFound)
    .found;
}

async function flushCounts(worker: Worker): Promise<void> {
  await probe(worker, "/scheduled");
}

async function counters(worker: Worker): Promise<Record<string, number>> {
  const rows = decodeCounters(
    await d1(
      worker,
      "SELECT kind, sum(count) AS count FROM session_truth_counters WHERE kind LIKE 'billing.%' GROUP BY kind",
    ),
  );
  return Object.fromEntries(rows.map((row) => [row.kind, row.count]));
}

async function waitForCount(
  worker: Worker,
  before: Record<string, number>,
  kind: string,
): Promise<Record<string, number>> {
  const deadline = Date.now() + STATE_WAIT_MS;
  let added: Record<string, number> = {};
  while ((added[kind] ?? 0) === 0 && Date.now() < deadline) {
    await settle(worker);
    await flushCounts(worker);
    added = grown(before, await counters(worker));
  }
  return added;
}

function grown(before: Record<string, number>, after: Record<string, number>): Record<string, number> {
  const delta: Record<string, number> = {};
  for (const [kind, count] of Object.entries(after)) {
    const added = count - (before[kind] ?? 0);
    if (added > 0) delta[kind] = added;
  }
  return delta;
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

interface Check {
  name: string;
  passed: boolean;
  detail?: Json;
}

interface Action {
  stage: Stage;
  action: string;
  d1Reads: number;
  d1Writes: number;
  walletReads: number;
  objectRowsWritten: number;
  objectCalls: Record<string, number>;
  objectErrors: readonly string[];
}

const checks: Check[] = [];
const actions: Action[] = [];

function check(name: string, passed: boolean, detail?: Json) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

async function measure<A>(
  worker: Worker,
  action: string,
  userIds: readonly string[],
  work: () => Promise<A>,
): Promise<{ value: A; action: Action }> {
  await settle(worker);
  const before = await Promise.all(userIds.map((userId) => objectState(worker, userId)));
  const value = await work();
  const counts = await settle(worker);
  const after = await Promise.all(userIds.map((userId) => objectState(worker, userId)));
  const objectRowsWritten = after.reduce(
    (sum, state, index) => sum + state.rowsWritten - (before[index]?.rowsWritten ?? 0),
    0,
  );
  const entry: Action = { stage: worker.stage, action, objectRowsWritten, ...counts };
  actions.push(entry);
  return { value, action: entry };
}

function calls(action: Action, prefix = "billingCopy"): number {
  return Object.entries(action.objectCalls)
    .filter(([name]) => name.startsWith(prefix))
    .reduce((sum, [, count]) => sum + count, 0);
}

function balanceOf(response: { status: number; body: Json }): number | null {
  if (response.status !== 200) return null;
  const decoded = Option.getOrNull(decodeCredits(response.body));
  return decoded === null ? null : Math.round(decoded.balance * 10);
}

function errorCodeOf(response: { status: number; body: Json }): string | null {
  return Option.getOrNull(decodeErrorCode(response.body))?.error.code ?? null;
}

async function credits(worker: Worker, token: string) {
  return await request(worker, "/v1/me/credits", { token });
}

async function ledgerTenths(worker: Worker, userId: string): Promise<number> {
  const [row] = decodeTenths(
    await d1(
      worker,
      `SELECT total(amount_tenths) AS tenths FROM credit_ledger WHERE user_id = '${userId}' AND server_id IS NULL`,
    ),
  );
  return row?.tenths ?? 0;
}

async function waitForCopy(
  worker: Worker,
  userId: string,
  matches: (state: ObjectState) => boolean,
): Promise<ObjectState> {
  const deadline = Date.now() + STATE_WAIT_MS;
  let state = await objectState(worker, userId);
  while (!matches(state) && Date.now() < deadline) {
    await settle(worker);
    state = await objectState(worker, userId);
  }
  return state;
}

function copyJson(state: ObjectState): Json {
  return state.copy ? { ...state.copy } : null;
}

interface Owner {
  token: string;
  userId: string;
}

async function phaseOff(worker: Worker): Promise<Owner> {
  const owner = await signIn(worker, "billing-object-owner@example.test");
  const registered = await request(worker, "/v2/remote/hosts/register", {
    method: "POST",
    token: owner.token,
    json: { hostId: HOST_ID, name: "Billing object host", ownerMembershipId: "billing-object-owner" },
  });
  if (registered.status !== 201) throw new Error(`Host registration answered ${registered.status}.`);
  const old = Date.now() - 24 * 60 * 60_000;
  await d1(
    worker,
    `INSERT INTO credit_ledger(entry_id, user_id, server_id, amount_tenths, kind, actor_user_id, reference, created_at)
     VALUES ('billing-object:seed:1', '${owner.userId}', NULL, ${SEED_TENTHS}, 'grant', NULL, 'seed', ${old})`,
  );
  const before = await counters(worker);
  const read = await measure(worker, "off: 2 credit reads", [owner.userId], async () => [
    await credits(worker, owner.token),
    await credits(worker, owner.token),
  ]);
  await flushCounts(worker);
  const added = grown(before, await counters(worker));
  const state = await objectState(worker, owner.userId);
  check(
    "off: credit reads answer 200 from D1 with no object call, no copy and no billing counter",
    read.value.every((answer) => answer.status === 200) &&
      calls(read.action) === 0 &&
      read.action.walletReads >= 2 &&
      state.copy === null &&
      Object.keys(added).length === 0,
    { statuses: read.value.map((answer) => answer.status), action: { ...read.action }, added },
  );
  return owner;
}

async function phaseCompare(worker: Worker, owner: Owner): Promise<number> {
  const before = await counters(worker);
  const first = await measure(worker, "compare: first read fills the copy", [owner.userId], async () =>
    credits(worker, owner.token),
  );
  const filled = await waitForCopy(worker, owner.userId, (state) => state.copy !== null);
  const truth = balanceOf(first.value);
  check(
    "compare: the answer comes from D1, and the compare fills the missing copy with the truth",
    truth !== null &&
      first.action.walletReads >= 2 &&
      filled.copy !== null &&
      filled.copy.balance_tenths === truth &&
      filled.copy.stale_at === null,
    { balance: truth, action: { ...first.action }, copy: copyJson(filled) },
  );
  const same = await measure(worker, "compare: read with a copy that agrees", [owner.userId], async () =>
    credits(worker, owner.token),
  );
  check(
    "compare: a read with a copy that agrees answers the same value and writes 0 object rows",
    balanceOf(same.value) === truth && same.action.objectRowsWritten === 0,
    { balance: balanceOf(same.value), action: { ...same.action } },
  );
  await inject(worker, owner.userId, "UPDATE billing_copy SET balance_tenths = balance_tenths + 70 WHERE slot = 1");
  const atOnce = await counters(worker);
  const differs = await measure(worker, "compare: read with a copy that differs", [owner.userId], async () =>
    credits(worker, owner.token),
  );
  const repaired = await waitForCopy(
    worker,
    owner.userId,
    (state) => state.copy !== null && truth !== null && state.copy.balance_tenths === truth,
  );
  const direct = grown(atOnce, await counters(worker));
  check(
    "compare: a copy that differs does not change the answer, counts the difference with its direction and copy age after the recheck, and the sync repairs it",
    balanceOf(differs.value) === truth &&
      (direct["billing.compare.different"] ?? 0) >= 1 &&
      (direct["billing.diff.balance_tenths"] ?? 0) >= 1 &&
      (direct["billing.diff.truth_balance.lower"] ?? 0) >= 1 &&
      (direct["billing.diff.truth_balance.higher"] ?? 0) === 0 &&
      (direct["billing.diff.truth_expiry.equal"] ?? 0) >= 1 &&
      (direct["billing.diff.copy_age.under_5s"] ?? 0) + (direct["billing.diff.copy_age.under_30s"] ?? 0) >= 1 &&
      repaired.copy !== null &&
      truth !== null &&
      repaired.copy.balance_tenths === truth,
    { balance: balanceOf(differs.value), counted: direct, copy: copyJson(repaired) },
  );
  await inject(worker, owner.userId, "UPDATE billing_copy SET balance_tenths = balance_tenths + 70 WHERE slot = 1");
  const beforeRace = await counters(worker);
  const racing = await measure(
    worker,
    "compare: read with a copy that differs while a write is in flight",
    [owner.userId],
    async () => credits(worker, owner.token),
  );
  await inject(worker, owner.userId, `UPDATE billing_copy SET stale_at = ${Date.now()} WHERE slot = 1`);
  const race = await waitForCount(worker, beforeRace, "billing.compare.different.race");
  const healed = await credits(worker, owner.token);
  const fresh = await waitForCopy(
    worker,
    owner.userId,
    (state) => state.copy !== null && state.copy.stale_at === null && state.copy.balance_tenths === truth,
  );
  check(
    "compare: a difference that a later write marks within the recheck counts as different.race, not different",
    balanceOf(racing.value) === truth &&
      balanceOf(healed) === truth &&
      (race["billing.compare.different.race"] ?? 0) >= 1 &&
      (race["billing.compare.different"] ?? 0) === 0 &&
      fresh.copy !== null &&
      fresh.copy.stale_at === null,
    { counted: race, copy: copyJson(fresh) },
  );
  if (truth === null) throw new Error("The compare stage has no balance.");
  const unnoticed = Date.now();
  const unnoticedExpiry = unnoticed + 30 * 24 * 60 * 60_000;
  await d1(
    worker,
    `INSERT INTO credit_grants(grant_id, user_id, server_id, credits_tenths, remaining_tenths, source, starts_at, expires_at, created_at)
     VALUES ('code:billing-object:unnoticed', '${owner.userId}', NULL, 40, 40, 'code:billing-object', ${unnoticed}, ${unnoticedExpiry}, ${unnoticed});
     INSERT INTO credit_ledger(entry_id, user_id, server_id, amount_tenths, kind, actor_user_id, reference, created_at)
     VALUES ('grant:code:billing-object:unnoticed', '${owner.userId}', NULL, 40, 'grant', NULL, 'code:billing-object:unnoticed', ${unnoticed})`,
  );
  const beforeUnnoticed = await counters(worker);
  await credits(worker, owner.token);
  const missed = await waitForCount(worker, beforeUnnoticed, "billing.compare.different");
  const grantedTruth = truth + 40;
  const caught = await waitForCopy(
    worker,
    owner.userId,
    (state) => state.copy !== null && state.copy.balance_tenths === grantedTruth,
  );
  check(
    "compare: a grant written with no writer notice counts as different, with the source of the new expiry and the ledger kind after the copy",
    (missed["billing.compare.different"] ?? 0) >= 1 &&
      (missed["billing.diff.truth_balance.higher"] ?? 0) >= 1 &&
      (missed["billing.diff.truth_expiry.appeared"] ?? 0) >= 1 &&
      (missed["billing.diff.ledger_after_copy.grant"] ?? 0) >= 1 &&
      (missed["billing.diff.grant.code"] ?? 0) >= 1 &&
      (missed["billing.diff.grant_made.after_copy"] ?? 0) >= 1 &&
      (missed["billing.diff.facts_failed"] ?? 0) === 0 &&
      caught.copy !== null &&
      caught.copy.expiring_at === unnoticedExpiry,
    { counted: missed, copy: copyJson(caught) },
  );
  await flushCounts(worker);
  const added = grown(before, await counters(worker));
  check(
    "compare: the minute cron writes the compare and sync counts",
    (added["billing.compare.missing"] ?? 0) >= 1 &&
      (added["billing.compare.same"] ?? 0) >= 1 &&
      (added["billing.sync.written"] ?? 0) >= 1,
    added,
  );
  return grantedTruth;
}

async function phaseRead(worker: Worker, owner: Owner, truth: number): Promise<number> {
  const before = await counters(worker);
  await credits(worker, owner.token);
  await waitForCopy(worker, owner.userId, (state) => state.copy !== null && state.copy.stale_at === null);
  const steady = await measure(worker, "read: 3 reads from a valid copy", [owner.userId], async () => [
    await credits(worker, owner.token),
    await credits(worker, owner.token),
    await credits(worker, owner.token),
  ]);
  check(
    "read: reads answer the truth from the object, with 0 wallet reads on D1 and 0 object rows written",
    steady.value.every((answer) => balanceOf(answer) === truth) &&
      steady.action.walletReads === 0 &&
      (steady.action.objectCalls.billingCopyRead ?? 0) === 3 &&
      steady.action.objectRowsWritten === 0,
    { balances: steady.value.map(balanceOf), action: { ...steady.action } },
  );

  const ledgerBefore = await ledgerTenths(worker, owner.userId);
  await inject(worker, owner.userId, "UPDATE billing_copy SET balance_tenths = balance_tenths + 100000 WHERE slot = 1");
  const high = await credits(worker, owner.token);
  const over = await request(worker, "/v1/me/credits/transfer", {
    method: "POST",
    token: owner.token,
    json: { serverId: HOST_ID, direction: "to_server", credits: Math.ceil(truth / 10) + 5 },
  });
  const ledgerAfterRefused = await ledgerTenths(worker, owner.userId);
  check(
    "read: a copy above the truth shows in the read, but a spend over the truth balance gets 409 and the ledger does not change",
    balanceOf(high) === truth + 100_000 &&
      over.status === 409 &&
      errorCodeOf(over) === "credits_not_enough" &&
      ledgerAfterRefused === ledgerBefore,
    { shown: balanceOf(high), transfer: over, ledgerBefore, ledgerAfterRefused },
  );

  await inject(worker, owner.userId, "UPDATE billing_copy SET balance_tenths = 0 WHERE slot = 1");
  const low = await credits(worker, owner.token);
  const spend = await measure(worker, "read: transfer of 3 credits with a copy below the truth", [owner.userId], () =>
    request(worker, "/v1/me/credits/transfer", {
      method: "POST",
      token: owner.token,
      json: { serverId: HOST_ID, direction: "to_server", credits: 3 },
    }),
  );
  const ledgerAfterSpend = await ledgerTenths(worker, owner.userId);
  const afterSpend = balanceOf(spend.value);
  check(
    "read: a copy below the truth does not stop a valid spend; the debit uses the truth",
    balanceOf(low) === 0 &&
      spend.value.status === 200 &&
      afterSpend === truth - 30 &&
      ledgerAfterSpend === ledgerBefore - 30,
    { shown: balanceOf(low), status: spend.value.status, afterSpend, ledgerBefore, ledgerAfterSpend },
  );
  const copied = await waitForCopy(
    worker,
    owner.userId,
    (state) => state.copy !== null && state.copy.balance_tenths === afterSpend,
  );
  check(
    "read: after the debit commits, the writer notice marks the copy stale first (1 row), then brings it to the truth (1 row)",
    copied.copy !== null &&
      copied.copy.balance_tenths === afterSpend &&
      copied.copy.stale_at === null &&
      spend.action.objectCalls.billingCopyStale === 1 &&
      spend.action.objectCalls.billingCopySync === 1 &&
      spend.action.objectRowsWritten === 2,
    { copy: copyJson(copied), spend: { ...spend.action } },
  );
  const afterDebit = await measure(worker, "read: 2 reads after the debit", [owner.userId], async () => [
    await credits(worker, owner.token),
    await credits(worker, owner.token),
  ]);
  check(
    "read: reads after the debit answer the new truth, and the copy answers again with at most 1 D1 wallet read",
    afterDebit.value.every((answer) => balanceOf(answer) === afterSpend) && afterDebit.action.walletReads <= 1,
    { balances: afterDebit.value.map(balanceOf), action: { ...afterDebit.action } },
  );

  await inject(worker, owner.userId, "UPDATE billing_copy SET stale_at = read_at, balance_tenths = 7 WHERE slot = 1");
  const stale = await measure(worker, "read: read with a stale copy", [owner.userId], async () =>
    credits(worker, owner.token),
  );
  const refilled = await waitForCopy(worker, owner.userId, (state) => state.copy?.stale_at === null);
  check(
    "read: a stale copy falls back to 1 D1 wallet read, answers the truth, and the sync refills the copy",
    balanceOf(stale.value) === afterSpend &&
      stale.action.walletReads === 1 &&
      refilled.copy !== null &&
      refilled.copy.balance_tenths === afterSpend &&
      refilled.copy.stale_at === null,
    { balance: balanceOf(stale.value), action: { ...stale.action }, copy: copyJson(refilled) },
  );
  await flushCounts(worker);
  const added = grown(before, await counters(worker));
  check(
    "read: the minute cron writes the read counts",
    (added["billing.read.object"] ?? 0) >= 3 && (added["billing.read.stale"] ?? 0) >= 1,
    added,
  );
  if (afterSpend === null) throw new Error("The read stage has no balance after the spend.");
  return afterSpend;
}

async function phaseReadRestart(worker: Worker, owner: Owner, truth: number): Promise<void> {
  const before = await counters(worker);
  await inject(worker, owner.userId, "UPDATE billing_copy SET read_at = read_at - 200000 WHERE slot = 1");
  const aged = await measure(worker, "read restart: read with a copy 200 s old", [owner.userId], async () =>
    credits(worker, owner.token),
  );
  check(
    "read restart: a copy 200 s old answers from the object with 0 D1 wallet reads",
    balanceOf(aged.value) === truth && aged.action.walletReads === 0,
    { balance: balanceOf(aged.value), action: { ...aged.action } },
  );
  await inject(
    worker,
    owner.userId,
    "UPDATE billing_copy SET read_at = read_at - 700000, balance_tenths = 9 WHERE slot = 1",
  );
  const old = await measure(worker, "read restart: read with a copy older than 10 min", [owner.userId], async () =>
    credits(worker, owner.token),
  );
  const refilled = await waitForCopy(
    worker,
    owner.userId,
    (state) => state.copy !== null && state.copy.balance_tenths === truth,
  );
  check(
    "read restart: a copy older than 10 min falls back to 1 D1 wallet read and the sync refills it",
    balanceOf(old.value) === truth && old.action.walletReads === 1 && refilled.copy !== null,
    { balance: balanceOf(old.value), action: { ...old.action }, copy: copyJson(refilled) },
  );

  const other = await signIn(worker, "billing-object-other@example.test");
  await setDown(worker, owner.userId, true);
  await setDown(worker, other.userId, true);
  const atOnce = await counters(worker);
  const outage = await measure(worker, "read restart: reads while the object is down", [], async () => ({
    cached: await credits(worker, owner.token),
    uncached: await credits(worker, other.token),
  }));
  const direct = grown(atOnce, await counters(worker));
  check(
    "read restart: with the object down, a cached answer at most 60 s old answers 200 with no D1 wallet read",
    balanceOf(outage.value.cached) === truth && outage.action.walletReads === 0,
    { cached: outage.value.cached, action: { ...outage.action } },
  );
  check(
    "read restart: with the object down and no cached answer, the read gets 503 credits_unavailable and no D1 wallet read",
    outage.value.uncached.status === 503 &&
      errorCodeOf(outage.value.uncached) === "credits_unavailable" &&
      (direct["billing.read.unavailable"] ?? 0) >= 1,
    { uncached: outage.value.uncached, counted: direct },
  );
  await setDown(worker, other.userId, false);
  await flushCounts(worker);
  const added = grown(before, await counters(worker));
  check(
    "read restart: the minute cron writes the old, object_failed and cached counts",
    (added["billing.read.old"] ?? 0) >= 1 &&
      (added["billing.read.object_failed"] ?? 0) >= 2 &&
      (added["billing.read.cached"] ?? 0) >= 1,
    added,
  );
}

async function phaseAgedAnswer(worker: Worker, owner: Owner): Promise<void> {
  const aged = await ageAnswer(worker, owner.userId, 61_000);
  const answer = await measure(worker, "aged answer: read while the object is down", [], async () =>
    credits(worker, owner.token),
  );
  await setDown(worker, owner.userId, false);
  check(
    "aged answer: with the object down and a cached answer older than 60 s, the read gets 503 and no D1 wallet read",
    aged &&
      answer.value.status === 503 &&
      errorCodeOf(answer.value) === "credits_unavailable" &&
      answer.action.walletReads === 0,
    { aged, answer: answer.value, action: { ...answer.action } },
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
  const probeFile = join(app, "dist", "server", PROBE_MODULE);
  await writeFile(probeFile, PROBE_SOURCE);
  const directory = await mkdtemp(join(OUT, "run-"));
  const state = join(directory, "state");
  const vars = await testVars();
  let current: Worker | null = null;
  let currentLabel = "";
  let migrated = false;
  const start = async (stage: Stage, label: string, keepCache = false) => {
    if (current) await stopWorker(current, currentLabel);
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
    currentLabel = label;
    return current;
  };
  let failure: string | null = null;
  try {
    const owner = await phaseOff(await start("off", "off"));
    const truth = await phaseCompare(await start("compare", "compare"), owner);
    const afterSpend = await phaseRead(await start("read", "read"), owner, truth);
    await phaseReadRestart(await start("read", "read-restart", true), owner, afterSpend);
    const aged = await start("read", "aged-answer", true);
    await setDown(aged, owner.userId, true);
    await phaseAgedAnswer(aged, owner);
  } catch (error) {
    failure =
      error instanceof Error ? `${error.name}: ${error.message}\n${error.stack ?? ""}` : `thrown: ${String(error)}`;
  } finally {
    if (current) await stopWorker(current, currentLabel);
    await rm(probeFile, { force: true });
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
      objectCalls: Object.values(objectCalls).reduce((sum, count) => sum + count, 0),
      objectErrors: objectErrors.length,
    })),
  );
  console.log(`Report: ${reportPath}`);
  if (!passed) process.exitCode = 1;
}

await main();

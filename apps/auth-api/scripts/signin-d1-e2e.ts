import { type ChildProcess, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { createWriteStream, existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { join, resolve } from "node:path";
import { Schema } from "effect";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "signin-d1");
const KEY_ID = "signin-d1-1";
const HOST_ID = "signin-d1-host";
const COMPANY_DOMAIN = "corp.signin-d1.example.test";
const SCIM_TOKEN = `obscim_${"s".repeat(43)}`;
const RATE_WINDOW_MS = 15 * 60_000;
const START_EMAIL_LIMIT = 5;
const SLOW_MS = 2_500;
const PROBE_MODULE = "signin-d1-probe.js";
const GATEWAY_MODULE = "signin-d1-gateway.js";
const CONTROL_PATH = "/__signin-d1/control";
const COUNTS_PATH = "/__signin-d1/counts";
const MODE_PATH = "/__signin-d1/mode";
const SQL_PATH = "/__signin-d1/sql";
const SCHEDULED_PATH = "/__signin-d1/scheduled";
const TEST_IP_HEADER = "x-signin-d1-test-ip";
const MINUTE_CRON = "*/1 * * * *";
const RETENTION_CRON = "*/5 * * * *";

const PROBE_SOURCE = `import { env as globalEnv } from "cloudflare:workers";
import worker from "./index.js";
export * from "./index.js";

const emptyDatabase = () => ({ statements: 0, challenge: 0, rate: 0, writes: 0, failed: 0 });
const empty = () => ({ main: emptyDatabase(), signin: emptyDatabase() });
let counts = empty();
let failure = "none";
let quiet = false;
const pending = new Set();
const statements = new WeakMap();
const tags = new WeakMap();
const patchedPrototypes = new Set();
const directFetch = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (url.hostname === "127.0.0.1" || url.hostname === "localhost") return directFetch(input, init);
  return Promise.resolve(Response.json({ error: { code: "blocked", message: "blocked" } }, { status: 503 }));
};

function track(value) {
  const settled = Promise.resolve(value).then(() => undefined, () => undefined);
  pending.add(settled);
  settled.then(() => pending.delete(settled));
  return value;
}

function count(tag, sqls) {
  const bucket = counts[tag];
  for (const sql of sqls) {
    bucket.statements += 1;
    if (/\\bemail_login_challenges\\b/i.test(sql)) bucket.challenge += 1;
    if (/\\bauth_rate_limits\\b/i.test(sql)) bucket.rate += 1;
    if (/^\\s*(INSERT|UPDATE|DELETE|REPLACE)\\b/i.test(sql)) bucket.writes += 1;
  }
}

function injected(tag, sqls, call) {
  if (tag !== "signin" || failure === "none") return null;
  if (failure === "slow-create" && !sqls.some((sql) => /^\\s*INSERT\\s+INTO\\s+email_login_challenges\\b/i.test(sql))) return null;
  counts.signin.failed += 1;
  if (failure === "error") return track(Promise.reject(new Error("D1_ERROR: Network connection lost.")));
  if (failure === "hang") return new Promise(() => undefined);
  return track(
    Promise.resolve(call()).then((value) => new Promise((done) => setTimeout(() => done(value), ${SLOW_MS}))),
  );
}

function measured(call, describe) {
  return function (...args) {
    if (quiet) return call(this, args);
    const described = describe(this, args);
    if (!described) return call(this, args);
    count(described.tag, described.sqls);
    const failed = injected(described.tag, described.sqls, () => call(this, args));
    if (failed) return failed;
    return track(call(this, args));
  };
}

function statementInfo(statement) {
  const info = statements.get(statement);
  return { tag: info ? info.tag : "main", sqls: [info ? info.sql : ""] };
}

function patchPrototypes(database) {
  if (!database) return;
  const databaseProto = Object.getPrototypeOf(database);
  if (patchedPrototypes.has(databaseProto)) return;
  patchedPrototypes.add(databaseProto);
  const sessionProto = Object.getPrototypeOf(database.withSession("first-unconstrained"));
  const statementProto = Object.getPrototypeOf(database.prepare("SELECT 1"));
  const withSession = databaseProto.withSession;
  databaseProto.withSession = function (...args) {
    const session = withSession.apply(this, args);
    tags.set(session, tags.get(this) ?? "main");
    return session;
  };
  for (const proto of [databaseProto, sessionProto]) {
    const prepare = proto.prepare;
    proto.prepare = function (sql) {
      const statement = prepare.call(this, sql);
      statements.set(statement, { sql, tag: tags.get(this) ?? "main" });
      return statement;
    };
    const batch = proto.batch;
    proto.batch = measured(
      (self, args) => batch.apply(self, args),
      (self, [list]) => ({
        tag: tags.get(self) ?? "main",
        sqls: list.map((statement) => statements.get(statement)?.sql ?? ""),
      }),
    );
  }
  if (patchedPrototypes.has(statementProto)) return;
  patchedPrototypes.add(statementProto);
  const bind = statementProto.bind;
  statementProto.bind = function (...values) {
    const bound = bind.apply(this, values);
    statements.set(bound, statements.get(this));
    return bound;
  };
  for (const method of ["all", "run", "raw", "first"]) {
    const original = statementProto[method];
    statementProto[method] = measured((self, args) => original.apply(self, args), statementInfo);
  }
}

function prepareEnv(env) {
  for (const source of [env, globalEnv]) {
    if (source.DB) tags.set(source.DB, "main");
    if (source.SIGNIN_DB) tags.set(source.SIGNIN_DB, "signin");
  }
  patchPrototypes(env.DB);
  patchPrototypes(env.SIGNIN_DB);
  return env;
}

async function settle() {
  await new Promise((done) => setTimeout(done, 0));
  while (pending.size > 0) await Promise.all([...pending]);
}

async function quietly(operation) {
  await settle();
  quiet = true;
  try {
    return await operation();
  } finally {
    quiet = false;
  }
}

export default {
  ...worker,
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    const bindings = prepareEnv(env);
    if (path === "${CONTROL_PATH}") {
      const body = await request.json();
      failure = body.failure;
      return new Response(null, { status: 204 });
    }
    if (path === "${COUNTS_PATH}") {
      await settle();
      const result = counts;
      counts = empty();
      return Response.json(result);
    }
    if (path === "${MODE_PATH}") {
      return Response.json({
        request: env.SIGNIN_D1_MODE ?? null,
        global: globalEnv.SIGNIN_D1_MODE ?? null,
        mainReads: globalEnv.SIGNIN_D1_MAIN_READS ?? null,
      });
    }
    if (path === "${SQL_PATH}") {
      const body = await request.json();
      const database = body.database === "signin" ? env.SIGNIN_DB : env.DB;
      try {
        const results = await quietly(() =>
          database.batch(body.statements.map((entry) => database.prepare(entry.sql).bind(...entry.params))),
        );
        return Response.json(results.map((result) => result.results ?? []));
      } catch (error) {
        return Response.json({ error: String(error && error.message) }, { status: 409 });
      }
    }
    if (path === "${SCHEDULED_PATH}") {
      const cron = url.searchParams.get("cron") ?? "";
      const waits = [];
      await worker.scheduled(
        { cron, scheduledTime: Date.now(), noRetry() {} },
        bindings,
        { waitUntil: (promise) => waits.push(track(promise)), passThroughOnException() {}, props: ctx.props },
      );
      await Promise.allSettled(waits);
      await settle();
      return new Response(null, { status: 204 });
    }
    const headers = new Headers(request.headers);
    const testIp = headers.get("${TEST_IP_HEADER}");
    if (testIp) headers.set("CF-Connecting-IP", testIp);
    const context = {
      waitUntil: (promise) => {
        track(promise);
        ctx.waitUntil(promise);
      },
      passThroughOnException: () => ctx.passThroughOnException(),
      props: ctx.props,
    };
    return worker.fetch(new Request(request, { headers }), bindings, context);
  },
};
`;

const GATEWAY_SOURCE = `export default {
  async fetch() {
    return Response.json({ error: { code: "not_found" } }, { status: 404 });
  },
};
`;

type WorkerConfig = "off" | "shadow" | "compare" | "write" | "write-noreads";
type Failure = "none" | "error" | "hang" | "slow-create";
type Database = "main" | "signin";
type Json = Schema.Json;
type SqlValue = string | number | null;

interface Worker {
  process: ChildProcess;
  origin: string;
  config: WorkerConfig;
}

const DatabaseCountsSchema = Schema.Struct({
  statements: Schema.Number,
  challenge: Schema.Number,
  rate: Schema.Number,
  writes: Schema.Number,
  failed: Schema.Number,
});
const CountsSchema = Schema.Struct({ main: DatabaseCountsSchema, signin: DatabaseCountsSchema });
type Counts = typeof CountsSchema.Type;

const decodeCounts = Schema.decodeUnknownSync(Schema.fromJsonString(CountsSchema));
const decodeModes = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Struct({
      request: Schema.NullOr(Schema.String),
      global: Schema.NullOr(Schema.String),
      mainReads: Schema.NullOr(Schema.String),
    }),
  ),
);
const decodeSqlResults = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Array(Schema.Array(Schema.Record(Schema.String, Schema.Json)))),
);
const decodeJson = Schema.decodeUnknownSync(Schema.fromJsonString(Schema.Json));
const decodeStarted = Schema.decodeUnknownSync(
  Schema.Struct({ challengeId: Schema.NonEmptyString, developmentCode: Schema.NonEmptyString }),
);
const decodeVerified = Schema.decodeUnknownSync(Schema.Struct({ sessionToken: Schema.NonEmptyString }));
const decodeErrorCode = Schema.decodeUnknownSync(Schema.Struct({ error: Schema.Struct({ code: Schema.String }) }));
const decodeMe = Schema.decodeUnknownSync(Schema.Struct({ id: Schema.NonEmptyString }));
const decodeScimUser = Schema.decodeUnknownSync(Schema.Struct({ id: Schema.NonEmptyString }));
const decodeCount = Schema.decodeUnknownSync(Schema.Struct({ count: Schema.Number }));
const decodeTotal = Schema.decodeUnknownSync(Schema.Struct({ total: Schema.Number }));
const decodeConsumed = Schema.decodeUnknownSync(
  Schema.Struct({ total: Schema.Number, open: Schema.NullOr(Schema.Number) }),
);

async function freePort(): Promise<number> {
  return await new Promise((resolvePort, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() =>
        typeof address === "object" && address ? resolvePort(address.port) : reject(new Error("No port.")),
      );
    });
  });
}

async function run(command: string, args: readonly string[], cwd: string, env: NodeJS.ProcessEnv = process.env) {
  const child = spawn(command, args, { cwd, env, stdio: ["ignore", "pipe", "pipe"] });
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
    STRIPE_SECRET_KEY: "sk_test_signin_d1_offline",
    STRIPE_WEBHOOK_SECRET: "whsec_signin_d1_offline",
    SKILLS_ADMIN_TOKEN: crypto.randomUUID(),
    SITE_REPORT_HASH_SECRET: crypto.randomUUID(),
    REMOTE_TICKET_KEY_ID: KEY_ID,
    REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({ ...privateJwk, kid: KEY_ID, alg: "ES256" }),
    REMOTE_TICKET_PUBLIC_JWKS: JSON.stringify({ keys: [{ ...publicJwk, kid: KEY_ID, alg: "ES256", use: "sig" }] }),
    REMOTE_AUTH_WEBHOOK_SECRET: crypto.randomUUID(),
    REMOTE_AUTH_WEBHOOK_URL: "",
    REMOTE_AUTH_WEBHOOK_URLS: "",
    BILLING_D1_MODE: "off",
    SIGNIN_D1_COMPARE_SAMPLE: "1",
  };
}

function modeVars(config: WorkerConfig): Record<string, string> {
  if (config === "write-noreads") return { SIGNIN_D1_MODE: "write", SIGNIN_D1_MAIN_READS: "off" };
  return { SIGNIN_D1_MODE: config, SIGNIN_D1_MAIN_READS: "on" };
}

async function prepareConfigs(app: string, vars: Record<string, string>) {
  const workerConfigs: readonly WorkerConfig[] = ["off", "shadow", "compare", "write", "write-noreads"];
  const server = join(app, "dist", "server");
  const built = JSON.parse(await readFile(join(server, "wrangler.json"), "utf8"));
  if (built.main !== "index.js") throw new Error(`Unexpected Worker entry: ${built.main}`);
  const databases: { binding: string; migrations_dir: string }[] = built.d1_databases ?? [];
  for (const binding of ["DB", "BILLING_DB", "SIGNIN_DB"]) {
    if (!databases.some((database) => database.binding === binding)) {
      throw new Error(`The built Worker has no ${binding} binding.`);
    }
  }
  const builtVars: Record<string, string> = built.vars ?? {};
  if (builtVars.SIGNIN_D1_MODE !== "off") throw new Error("The built Worker must keep SIGNIN_D1_MODE off.");
  const probe = join(server, PROBE_MODULE);
  const directory = await mkdtemp(join(OUT, "config-"));
  const gateway = join(directory, GATEWAY_MODULE);
  const gatewayConfig = join(directory, "gateway.json");
  await writeFile(probe, PROBE_SOURCE);
  await writeFile(gateway, GATEWAY_SOURCE);
  const required: string[] = built.secrets?.required ?? [];
  const configs = new Map<WorkerConfig, string>();
  for (const workerConfig of workerConfigs) {
    const config = join(directory, `worker-${workerConfig}.json`);
    const allVars = { ...vars, ...modeVars(workerConfig) };
    await writeFile(
      config,
      JSON.stringify({
        ...built,
        main: probe,
        assets: { ...built.assets, directory: resolve(server, built.assets.directory) },
        d1_databases: databases.map((database) => ({
          ...database,
          migrations_dir: resolve(server, database.migrations_dir),
        })),
        vars: { ...builtVars, ...allVars },
        services: [{ binding: "MEDIA_GATEWAY", service: "openbot-media-gateway" }],
        secrets: { ...built.secrets, required: required.filter((name) => !(name in allVars)) },
      }),
    );
    configs.set(workerConfig, config);
  }
  await writeFile(
    gatewayConfig,
    JSON.stringify({ name: "openbot-media-gateway", main: gateway, compatibility_date: built.compatibility_date }),
  );
  return {
    config: (workerConfig: WorkerConfig) => configs.get(workerConfig) ?? "",
    gatewayConfig,
    cleanup: async () => {
      await rm(probe, { force: true });
      await rm(directory, { recursive: true, force: true });
    },
  };
}

async function startWorker(
  app: string,
  config: WorkerConfig,
  configPath: string,
  gatewayConfig: string,
  state: string,
): Promise<Worker> {
  const port = await freePort();
  const inspectorPort = await freePort();
  const child = spawn(
    "bunx",
    [
      "wrangler",
      "dev",
      "--config",
      configPath,
      "--config",
      gatewayConfig,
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
  const log = createWriteStream(join(OUT, "wrangler.log"), { flags: "a" });
  child.stdout?.on("data", (chunk) => {
    output += chunk;
    log.write(chunk);
  });
  child.stderr?.on("data", (chunk) => {
    output += chunk;
    log.write(chunk);
  });
  child.once("exit", () => log.end());
  const origin = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`wrangler dev stopped:\n${output.slice(-4_000)}`);
    const ready = await fetch(`${origin}/v1/me`).then(
      (response) => response.status === 401,
      () => false,
    );
    if (ready) {
      const worker = { process: child, origin, config };
      await expectMode(worker);
      return worker;
    }
    await new Promise((done) => setTimeout(done, 250));
  }
  child.kill("SIGTERM");
  throw new Error(`wrangler dev did not answer:\n${output.slice(-4_000)}`);
}

async function stopWorker(worker: Worker): Promise<void> {
  if (worker.process.exitCode !== null) return;
  const exited = new Promise((done) => worker.process.once("exit", done));
  worker.process.kill("SIGTERM");
  await exited;
}

async function probePost(worker: Worker, path: string, body: Json): Promise<Response> {
  const response = await fetch(`${worker.origin}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${path} answered ${response.status}: ${(await response.text()).slice(0, 400)}`);
  return response;
}

async function expectMode(worker: Worker): Promise<void> {
  const expected = modeVars(worker.config);
  const modes = decodeModes(await (await fetch(`${worker.origin}${MODE_PATH}`)).text());
  if (
    modes.request !== expected.SIGNIN_D1_MODE ||
    modes.global !== expected.SIGNIN_D1_MODE ||
    modes.mainReads !== expected.SIGNIN_D1_MAIN_READS
  ) {
    throw new Error(`The Worker did not take the configuration ${worker.config}.`);
  }
}

async function takeCounts(worker: Worker): Promise<Counts> {
  return decodeCounts(await (await fetch(`${worker.origin}${COUNTS_PATH}`)).text());
}

async function control(worker: Worker, failure: Failure): Promise<void> {
  await (await probePost(worker, CONTROL_PATH, { failure })).arrayBuffer();
}

async function sql(worker: Worker, database: Database, statement: string, params: readonly SqlValue[] = []) {
  const response = await probePost(worker, SQL_PATH, {
    database,
    statements: [{ sql: statement, params: [...params] }],
  });
  return decodeSqlResults(await response.text())[0] ?? [];
}

async function scheduled(worker: Worker, cron: string): Promise<void> {
  const response = await fetch(`${worker.origin}${SCHEDULED_PATH}?cron=${encodeURIComponent(cron)}`);
  if (response.status !== 204) throw new Error(`The scheduled run answered ${response.status}.`);
}

function parsedBody(text: string): Json {
  try {
    return decodeJson(text);
  } catch {
    return text.slice(0, 200);
  }
}

let ipCounter = 0;

function nextIp(): string {
  ipCounter += 1;
  return `198.51.${Math.floor(ipCounter / 250)}.${(ipCounter % 250) + 1}`;
}

async function request(
  worker: Worker,
  path: string,
  init: { method?: string; json?: Json; token?: string } = {},
): Promise<{ status: number; body: Json }> {
  const headers = new Headers({ [TEST_IP_HEADER]: nextIp() });
  if (init.json !== undefined) headers.set("Content-Type", "application/json");
  if (init.token) headers.set("Authorization", `Bearer ${init.token}`);
  const response = await fetch(`${worker.origin}${path}`, {
    method: init.method ?? "GET",
    headers,
    ...(init.json !== undefined ? { body: JSON.stringify(init.json) } : {}),
  });
  return { status: response.status, body: parsedBody(await response.text()) };
}

function errorCode(body: Json): string | null {
  try {
    return decodeErrorCode(body).error.code;
  } catch {
    return null;
  }
}

interface Code {
  challengeId: string;
  code: string;
  idHash: string;
}

function idHashOf(challengeId: string): string {
  return createHash("sha256").update(challengeId).digest("base64url");
}

async function startCode(worker: Worker, email: string): Promise<Code> {
  const answer = await request(worker, "/v1/auth/email/start", { method: "POST", json: { email } });
  if (answer.status !== 200) {
    throw new Error(`Email start on ${worker.config} answered ${answer.status} ${errorCode(answer.body)}.`);
  }
  const started = decodeStarted(answer.body);
  return { challengeId: started.challengeId, code: started.developmentCode, idHash: idHashOf(started.challengeId) };
}

interface Verified {
  status: number;
  code: string | null;
  token: string | null;
}

async function verify(worker: Worker, code: Code, value = code.code): Promise<Verified> {
  const answer = await request(worker, "/v1/auth/email/verify", {
    method: "POST",
    json: { challengeId: code.challengeId, code: value },
  });
  if (answer.status !== 200) return { status: answer.status, code: errorCode(answer.body), token: null };
  return { status: 200, code: null, token: decodeVerified(answer.body).sessionToken };
}

async function startStatus(worker: Worker, email: string): Promise<string> {
  const answer = await request(worker, "/v1/auth/email/start", { method: "POST", json: { email } });
  return answer.status === 200 ? "sent" : (errorCode(answer.body) ?? String(answer.status));
}

async function userIdOf(worker: Worker, token: string): Promise<string> {
  const answer = await request(worker, "/v1/me", { token });
  return decodeMe(answer.body).id;
}

async function rowCount(worker: Worker, database: Database, statement: string, params: readonly SqlValue[] = []) {
  return decodeCount((await sql(worker, database, statement, params))[0] ?? { count: 0 }).count;
}

async function openCodes(worker: Worker, database: Database, email: string) {
  const row = (
    await sql(
      worker,
      database,
      "SELECT count(*) AS total, sum(consumed_at IS NULL) AS open FROM email_login_challenges WHERE email = ?",
      [email],
    )
  )[0];
  const decoded = decodeConsumed(row ?? { total: 0, open: 0 });
  return { total: decoded.total, open: decoded.open ?? 0 };
}

async function activeMemberships(worker: Worker, userId: string): Promise<number> {
  const row = (
    await sql(
      worker,
      "main",
      "SELECT count(*) AS total FROM remote_memberships WHERE user_id = ? AND status = 'active'",
      [userId],
    )
  )[0];
  return decodeTotal(row ?? { total: 0 }).total;
}

async function scimRequest(worker: Worker, path: string, method: string, json?: Json) {
  const response = await fetch(`${worker.origin}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${SCIM_TOKEN}`,
      [TEST_IP_HEADER]: nextIp(),
      ...(json === undefined ? {} : { "Content-Type": "application/scim+json" }),
    },
    ...(json === undefined ? {} : { body: JSON.stringify(json) }),
  });
  return { status: response.status, body: parsedBody(await response.text()) };
}

async function scimCreate(worker: Worker, email: string): Promise<string> {
  const answer = await scimRequest(worker, "/scim/v2/Users", "POST", {
    schemas: ["urn:ietf:params:scim:schemas:core:2.0:User"],
    userName: email,
    externalId: `ext-${email.split("@")[0]}`,
    active: true,
  });
  if (answer.status !== 201) throw new Error(`SCIM create answered ${answer.status}.`);
  return decodeScimUser(answer.body).id;
}

function windowOf(time: number): number {
  return Math.floor(time / RATE_WINDOW_MS);
}

function sum(list: readonly Counts[], database: Database, field: keyof Counts["main"]): number {
  return list.reduce((total, entry) => total + entry[database][field], 0);
}

interface Check {
  name: string;
  passed: boolean;
  detail?: Json;
}

async function scenario(app: string) {
  const state = join(OUT, "state");
  await rm(state, { recursive: true, force: true });
  const configs = await prepareConfigs(app, await testVars());
  const checks: Check[] = [];
  const measurements: Record<string, Json> = {};
  const check = (name: string, passed: boolean, detail?: Json) => {
    checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
    console.log(`${passed ? "ok" : "FAIL"} ${name}`);
  };
  let serial = 0;
  const email = (label: string, domain = "signin-d1.example.test") => {
    serial += 1;
    return `${label}-${serial}@${domain}`;
  };
  const running = new Set<Worker>();
  const start = async (config: WorkerConfig) => {
    const worker = await startWorker(app, config, configs.config(config), configs.gatewayConfig, state);
    running.add(worker);
    return worker;
  };
  const stop = async (worker: Worker) => {
    await stopWorker(worker);
    running.delete(worker);
  };
  const restart = async (worker: Worker) => {
    await stop(worker);
    return await start(worker.config);
  };
  try {
    for (const binding of ["DB", "BILLING_DB", "SIGNIN_DB"]) {
      await run(
        "bunx",
        [
          "wrangler",
          "d1",
          "migrations",
          "apply",
          binding,
          "--local",
          "--persist-to",
          state,
          "--config",
          configs.config("off"),
        ],
        app,
        { ...process.env, CI: "1" },
      );
    }

    const signInWorks = async (worker: Worker, label: string) => {
      const code = await startCode(worker, email(label));
      const first = await verify(worker, code);
      return { code, first };
    };

    const basicChecks = async (worker: Worker) => {
      const mode = worker.config;
      await takeCounts(worker);
      const { code, first } = await signInWorks(worker, `basic-${mode}`);
      const signInCounts = await takeCounts(worker);
      check(`${mode}: sign-in works`, first.status === 200, { status: first.status });
      measurements[`${mode}.signInStatements`] = { main: signInCounts.main, signin: signInCounts.signin };
      const again = await verify(worker, code);
      check(`${mode}: a code works once`, again.status !== 200, { status: again.status, code: again.code });

      const locked = await startCode(worker, email(`locked-${mode}`));
      const wrong: (string | null)[] = [];
      for (let attempt = 0; attempt < 5; attempt += 1) wrong.push((await verify(worker, locked, "ZZZZ-9999")).code);
      const afterLock = await verify(worker, locked);
      check(
        `${mode}: wrong codes lock the code`,
        wrong.at(-1) === "too_many_code_attempts" && afterLock.status !== 200,
        { lastWrong: wrong.at(-1) ?? null, afterLock: afterLock.status },
      );

      const rate = await rateCheck(() => worker);
      check(`${mode}: rate limit holds`, rate.limited, rate.detail);

      const scim = await scimCheck(worker);
      check(`${mode}: SCIM deactivation consumes an earlier code`, scim.passed, scim.detail);
    };

    const rateCheck = async (current: () => Worker, switchAfterThree?: () => Promise<void>) => {
      let pendingSwitch = switchAfterThree;
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const target = email("rate");
        const statuses: string[] = [];
        const startedAt = Date.now();
        for (let count = 0; count <= START_EMAIL_LIMIT; count += 1) {
          if (count === 3 && pendingSwitch) {
            await pendingSwitch();
            pendingSwitch = undefined;
          }
          statuses.push(await startStatus(current(), target));
        }
        if (windowOf(startedAt) !== windowOf(Date.now())) continue;
        const limited =
          statuses[0] === "sent" &&
          statuses.slice(1, START_EMAIL_LIMIT).every((status) => status === "code_recently_sent") &&
          statuses[START_EMAIL_LIMIT] === "rate_limited";
        return { limited, detail: { statuses, attempt } };
      }
      return { limited: false, detail: { statuses: ["window boundary twice"], attempt: 2 } };
    };

    let scimReady = false;
    const scimCheck = async (worker: Worker) => {
      if (!scimReady) await setUpScim(worker);
      scimReady = true;
      const target = email(`scim-${worker.config}`, COMPANY_DOMAIN);
      const userId = await scimCreate(worker, target);
      const code = await startCode(worker, target);
      const deleted = await scimRequest(worker, `/scim/v2/Users/${userId}`, "DELETE");
      const after = await verify(worker, code);
      const main = await openCodes(worker, "main", target);
      const signin = await openCodes(worker, "signin", target);
      const passed = deleted.status === 204 && after.status !== 200 && main.open === 0 && signin.open === 0;
      return { passed, detail: { scim: deleted.status, verify: after.status, main, signin } };
    };

    const setUpScim = async (worker: Worker) => {
      const { first } = await signInWorks(worker, "scim-owner");
      if (!first.token) throw new Error("The SCIM owner could not sign in.");
      const ownerId = await userIdOf(worker, first.token);
      const now = Date.now();
      await sql(
        worker,
        "main",
        "INSERT INTO remote_hosts(host_id, owner_user_id, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
        [HOST_ID, ownerId, "Sign-in D1 host", now, now],
      );
      await sql(
        worker,
        "main",
        `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at)
         VALUES (?, ?, ?, 'owner', 'active', ?, ?)`,
        [`scim-owner-${worker.config}`, HOST_ID, ownerId, now, now],
      );
      await sql(
        worker,
        "main",
        `INSERT INTO company_sign_in_connections(host_id, issuer, client_id, client_secret_ciphertext, enabled,
           updated_by_user_id, tested_at, scim_token_hash, scim_token_created_at, created_at, updated_at)
         VALUES (?, 'https://idp.example.test', 'client', 'cipher', 0, ?, ?, ?, ?, ?, ?)`,
        [HOST_ID, ownerId, now, createHash("sha256").update(SCIM_TOKEN).digest("base64url"), now, now, now],
      );
      await sql(worker, "main", "INSERT INTO company_sign_in_domains(domain, host_id) VALUES (?, ?)", [
        COMPANY_DOMAIN,
        HOST_ID,
      ]);
    };

    const failureChecks = async (worker: Worker) => {
      let current = worker;
      for (const failure of ["error", "hang"] as const) {
        await control(current, failure);
        const { first } = await signInWorks(current, `outage-${failure}-${current.config}`);
        await control(current, "none");
        check(
          `${current.config}: sign-in works while SIGNIN_DB fails (${failure === "hang" ? "timeout" : "error"})`,
          first.status === 200,
          {
            status: first.status,
          },
        );
        if (failure === "hang") current = await restart(current);
      }
      return current;
    };

    const fallbackAfterRecovery = async (worker: Worker) => {
      await control(worker, "error");
      const code = await startCode(worker, email(`fallback-${worker.config}`));
      const onMain = await rowCount(
        worker,
        "main",
        "SELECT count(*) AS count FROM email_login_challenges WHERE id_hash = ?",
        [code.idHash],
      );
      await control(worker, "none");
      const recovered = await restart(worker);
      const verified = await verify(recovered, code);
      const again = await verify(recovered, code);
      check(
        `${worker.config}: a fallback code is found after recovery`,
        onMain === 1 && verified.status === 200 && again.status !== 200,
        {
          onMain,
          verified: verified.status,
          again: again.status,
        },
      );
      return recovered;
    };

    const slowCreate = async (worker: Worker, verifyFirstDuringOutage: boolean) => {
      await control(worker, "slow-create");
      const code = await startCode(worker, email(`slow-${verifyFirstDuringOutage ? "outage" : "recovered"}`));
      const during = verifyFirstDuringOutage ? await verify(worker, code) : null;
      await control(worker, "none");
      const recovered = await restart(worker);
      const onMain = await rowCount(
        recovered,
        "main",
        "SELECT count(*) AS count FROM email_login_challenges WHERE id_hash = ?",
        [code.idHash],
      );
      const onSignin = await rowCount(
        recovered,
        "signin",
        "SELECT count(*) AS count FROM email_login_challenges WHERE id_hash = ? AND shadow = 0",
        [code.idHash],
      );
      const first = await verify(recovered, code);
      const second = await verify(recovered, code);
      const successes = [during, first, second].filter((entry) => entry?.status === 200).length;
      check(
        `${worker.config}: a timed-out but applied create gives one use (${verifyFirstDuringOutage ? "used during outage" : "used after recovery"})`,
        onMain === 1 && onSignin === 1 && successes === 1,
        { onMain, onSignin, during: during?.status ?? null, first: first.status, second: second.status },
      );
      return recovered;
    };

    const scimOutage = async (worker: Worker) => {
      const target = email("scim-outage", COMPANY_DOMAIN);
      const userId = await scimCreate(worker, target);
      const code = await startCode(worker, target);
      const joinedAt = Date.now();
      await sql(
        worker,
        "main",
        `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at)
         VALUES (?, ?, ?, 'member', 'active', ?, ?)`,
        [`scim-outage-${worker.config}`, HOST_ID, userId, joinedAt, joinedAt],
      );
      const membersBefore = await activeMemberships(worker, userId);
      await control(worker, "error");
      const failed = await scimRequest(worker, `/scim/v2/Users/${userId}`, "DELETE");
      const membersAfterFailure = await activeMemberships(worker, userId);
      const duringOutage = await verify(worker, code);
      await control(worker, "none");
      const retried = await scimRequest(worker, `/scim/v2/Users/${userId}`, "DELETE");
      const after = await verify(worker, code);
      const signin = await openCodes(worker, "signin", target);
      check(
        `${worker.config}: SCIM during a SIGNIN_DB outage fails for a retry, and the retry consumes the code`,
        failed.status >= 500 &&
          membersBefore === 1 &&
          membersAfterFailure === 0 &&
          duringOutage.status !== 200 &&
          retried.status === 204 &&
          after.status !== 200 &&
          signin.open === 0,
        {
          failed: failed.status,
          membersBefore,
          membersAfterFailure,
          duringOutage: duringOutage.status,
          retried: retried.status,
          after: after.status,
          signin,
        },
      );
    };

    let worker = await start("off");
    const offCounts: Counts[] = [];
    await takeCounts(worker);
    await basicChecks(worker);
    offCounts.push(await takeCounts(worker));
    await control(worker, "error");
    const offOutage = await signInWorks(worker, "off-outage");
    await control(worker, "none");
    check("off: sign-in works with SIGNIN_DB failing", offOutage.first.status === 200, {
      status: offOutage.first.status,
    });
    await scheduled(worker, MINUTE_CRON);
    await scheduled(worker, RETENTION_CRON);
    offCounts.push(await takeCounts(worker));
    const offSignin = sum(offCounts, "signin", "statements");
    check("off: no SIGNIN_DB statement", offSignin === 0, { signinStatements: offSignin });
    measurements["off.mainStatements"] = sum(offCounts, "main", "statements");
    await stop(worker);

    worker = await start("shadow");
    await basicChecks(worker);
    const shadowCopy = await rowCount(
      worker,
      "signin",
      "SELECT count(*) AS count FROM email_login_challenges WHERE shadow = 1",
    );
    const shadowTruth = await rowCount(
      worker,
      "signin",
      "SELECT count(*) AS count FROM email_login_challenges WHERE shadow = 0",
    );
    check("shadow: SIGNIN_DB keeps only shadow copies", shadowCopy > 0 && shadowTruth === 0, {
      shadowCopy,
      shadowTruth,
    });
    worker = await failureChecks(worker);
    await stop(worker);

    worker = await start("compare");
    await basicChecks(worker);
    await scheduled(worker, MINUTE_CRON);
    const compareCounts = await sql(
      worker,
      "signin",
      "SELECT name, count FROM signin_d1_counts WHERE name LIKE 'compare.%'",
    );
    check(
      "compare: sampled copies match",
      compareCounts.some((row) => row.name === "compare.same") &&
        !compareCounts.some((row) => row.name === "compare.different"),
      {
        counts: compareCounts,
      },
    );
    worker = await failureChecks(worker);
    const compareToWrite = await rateCheck(
      () => worker,
      async () => {
        await stop(worker);
        worker = await start("write");
      },
    );
    check("compare to write: rate limit holds across the switch", compareToWrite.limited, compareToWrite.detail);
    if (worker.config !== "write") throw new Error("The write Worker did not start.");

    await basicChecks(worker);
    worker = await failureChecks(worker);
    worker = await fallbackAfterRecovery(worker);
    worker = await slowCreate(worker, false);
    worker = await slowCreate(worker, true);
    await scimOutage(worker);
    const expiredId = createHash("sha256").update(`expired-${Date.now()}`).digest("base64url");
    await sql(
      worker,
      "signin",
      `INSERT INTO email_login_challenges(id_hash, email, code_hash, source_ip_hash, created_at, expires_at, max_attempts, delivery_state, shadow)
       VALUES (?, 'expired@signin-d1.example.test', 'x', 'x', 1, 2, 5, 'sent', 0)`,
      [expiredId],
    );
    await takeCounts(worker);
    await scheduled(worker, MINUTE_CRON);
    await scheduled(worker, RETENTION_CRON);
    const cronCounts = await takeCounts(worker);
    const countRows = await rowCount(worker, "signin", "SELECT count(*) AS count FROM signin_d1_counts");
    const expiredLeft = await rowCount(
      worker,
      "signin",
      "SELECT count(*) AS count FROM email_login_challenges WHERE id_hash = ?",
      [expiredId],
    );
    check("write: the cron writes counters and prunes expired codes", countRows > 0 && expiredLeft === 0, {
      countRows,
      expiredLeft,
    });
    measurements["write.cronStatements"] = { main: cronCounts.main, signin: cronCounts.signin };
    const counters = await sql(
      worker,
      "signin",
      "SELECT name, sum(count) AS count FROM signin_d1_counts GROUP BY name ORDER BY name",
    );
    measurements["write.counters"] = counters;

    const rollbackCode = await startCode(worker, email("rollback"));
    const rollbackRate = email("rollback-rate");
    const rollbackStatuses: string[] = [];
    const rollbackStartedAt = Date.now();
    for (let count = 0; count < 3; count += 1) rollbackStatuses.push(await startStatus(worker, rollbackRate));
    const truthBefore = await rowCount(
      worker,
      "signin",
      "SELECT count(*) AS count FROM email_login_challenges WHERE shadow = 0",
    );
    const rateBefore = await rowCount(
      worker,
      "signin",
      "SELECT count(*) AS count FROM auth_rate_limits WHERE shadow = 0",
    );
    await stop(worker);

    worker = await start("compare");
    const rollbackVerified = await verify(worker, rollbackCode);
    const rollbackAgain = await verify(worker, rollbackCode);
    check(
      "rollback to compare: a code from write mode works once",
      rollbackVerified.status === 200 && rollbackAgain.status !== 200,
      {
        first: rollbackVerified.status,
        second: rollbackAgain.status,
      },
    );
    for (let count = 0; count < START_EMAIL_LIMIT + 1 - 3; count += 1) {
      rollbackStatuses.push(await startStatus(worker, rollbackRate));
    }
    const rollbackSameWindow = windowOf(rollbackStartedAt) === windowOf(Date.now());
    check(
      "rollback to compare: rate limit holds across the switch",
      !rollbackSameWindow || rollbackStatuses[START_EMAIL_LIMIT] === "rate_limited",
      { statuses: rollbackStatuses, sameWindow: rollbackSameWindow },
    );
    const truthAfter = await rowCount(
      worker,
      "signin",
      "SELECT count(*) AS count FROM email_login_challenges WHERE shadow = 0",
    );
    const rateAfter = await rowCount(
      worker,
      "signin",
      "SELECT count(*) AS count FROM auth_rate_limits WHERE shadow = 0",
    );
    check("rollback to compare: no SIGNIN_DB row is lost", truthAfter >= truthBefore && rateAfter >= rateBefore, {
      truthBefore,
      truthAfter,
      rateBefore,
      rateAfter,
    });
    await stop(worker);

    worker = await start("write-noreads");
    await basicChecks(worker);
    worker = await failureChecks(worker);
    worker = await fallbackAfterRecovery(worker);
    await control(worker, "error");
    const outageRate = await rateCheck(() => worker);
    await control(worker, "none");
    check("write-noreads: rate limit holds during a SIGNIN_DB outage", outageRate.limited, outageRate.detail);
    const splitTarget = email("split-window");
    const splitStatuses: string[] = [];
    for (let count = 0; count < 3; count += 1) splitStatuses.push(await startStatus(worker, splitTarget));
    await control(worker, "error");
    for (let count = 0; count < START_EMAIL_LIMIT; count += 1)
      splitStatuses.push(await startStatus(worker, splitTarget));
    await control(worker, "none");
    measurements["write-noreads.outageWindowStatuses"] = splitStatuses;
    await takeCounts(worker);
    await signInWorks(worker, "noreads-measure");
    measurements["write-noreads.signInStatementsRepeat"] = await takeCounts(worker);
    await stop(worker);

    const pairs: readonly (readonly [WorkerConfig, WorkerConfig])[] = [
      ["off", "compare"],
      ["shadow", "write"],
      ["compare", "write"],
      ["write", "write-noreads"],
    ];
    const pairResults: Json[] = [];
    for (const [left, right] of pairs) {
      const a = await start(left);
      const b = await start(right);
      let atMostOnce = true;
      let usable = true;
      const detail: Json[] = [];
      for (const [creator, other] of [
        [a, b],
        [b, a],
      ] as const) {
        const sequential = await startCode(creator, email(`pair-${left}-${right}`));
        const otherFirst = await verify(other, sequential);
        const creatorThen = await verify(creator, sequential);
        const sequentialUses = [otherFirst, creatorThen].filter((entry) => entry.status === 200).length;
        const parallel = await startCode(creator, email(`pair-${left}-${right}-parallel`));
        const raced = await Promise.all([verify(creator, parallel), verify(other, parallel)]);
        const racedUses = raced.filter((entry) => entry.status === 200).length;
        atMostOnce &&= sequentialUses <= 1 && racedUses <= 1;
        usable &&= sequentialUses === 1 && racedUses === 1;
        detail.push({
          creator: creator.config,
          other: other.config,
          otherFirst: otherFirst.status,
          creatorThen: creatorThen.status,
          raced: raced.map((entry) => entry.status),
        });
      }
      check(`two versions ${left} + ${right}: a code works at most once`, atMostOnce, detail);
      pairResults.push({ left, right, usable, detail });
      await stop(b);
      await stop(a);
    }
    measurements.pairs = pairResults;
    return { checks, measurements };
  } finally {
    for (const worker of [...running]) await stopWorker(worker);
    await configs.cleanup();
  }
}

async function main() {
  const build = !process.argv.includes("--no-build");
  await mkdir(OUT, { recursive: true });
  await rm(join(OUT, "wrangler.log"), { force: true });
  const app = join(ROOT, "apps", "auth-api");
  if (build) await run("bun", ["run", "build"], app);
  if (!existsSync(join(app, "dist", "server", "wrangler.json"))) {
    throw new Error("Build the Worker first: bun run api:build, or leave out --no-build.");
  }
  const result = await scenario(app);
  const passed = result.checks.length > 0 && result.checks.every((entry) => entry.passed);
  const report = { generatedAt: new Date().toISOString(), passed, ...result };
  const reportPath = join(OUT, "report.json");
  await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  console.log(`Report: ${reportPath}`);
  if (!passed) process.exitCode = 1;
}

await main();

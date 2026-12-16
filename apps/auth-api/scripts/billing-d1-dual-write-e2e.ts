import { type ChildProcess, spawn } from "node:child_process";
import { createHmac } from "node:crypto";
import { createWriteStream, existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { CREDIT_METADATA, CREDIT_METADATA_KIND, creditStopAt, formatCreditCode } from "@openbot/contracts/credits";
import { Schema } from "effect";
import { BILLING_D1_TABLES } from "../src/server/billing-d1-tables";
import { checkBillingD1 } from "./billing-d1-check";
import { freePort } from "./local-ports";
import { holdLongTimers, PROBE_CLOCK_SOURCE, passHeldTimers } from "./probe-clock";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "billing-d1-dual-write");
const KEY_ID = "billing-dual-1";
const HOST_ID = "billing-dual-host";
const OWNER_EMAIL = "billing-dual-owner@example.test";
const MEMBER_EMAIL = "billing-dual-member@example.test";
const PERSONAL_CODE = "AAAABBBBCCCCDDDD";
const SERVER_CODE = "EEEEFFFFGGGGHHHH";
const DAY_MS = 24 * 60 * 60 * 1_000;
const BULK_LEDGER_ROWS = 60;
const BACKFILL_ROWS = 7;
const MAX_BACKFILL_TICKS = 200;
const COPY_CRON = "*/1 * * * *";
const PROBE_MODULE = "billing-dual-probe.js";
const GATEWAY_MODULE = "billing-dual-gateway.js";
const COUNTS_PATH = "/__billing-dual/counts";
const CONTROL_PATH = "/__billing-dual/control";
const SQL_PATH = "/__billing-dual/sql";
const MODE_PATH = "/__billing-dual/mode";
const DIFF_PATH = "/__billing-dual/diff";
const SCHEDULED_PATH = "/__billing-dual/scheduled";
const CLOCK_PATH = "/__billing-dual/clock";
const JOB_CHARGED = "00000000-0000-4000-8000-00000000d0de";
const JOB_RELEASED = "00000000-0000-4000-8000-0000000fd11e";
const JOB_WRITE_CHARGED = "00000000-0000-4000-8000-0000000a11ce";
const JOB_WRITE_RELEASED = "00000000-0000-4000-8000-0000000b0b00";
const BURST_TRANSFERS = 16;
const BURST_SPACING_MS = 15;
const REVERSE_BULK_ROWS = 1_200;
const WEBHOOK_SECRET = "whsec_billing_dual_offline";
const PURCHASE_STOP = creditStopAt(0, "eur");

const PROBE_TABLES = BILLING_D1_TABLES.map((entry) => ({ name: entry.name, columns: entry.columns }));

const PROBE_SOURCE = `import { env as globalEnv } from "cloudflare:workers";
import worker from "./index.js";
${PROBE_CLOCK_SOURCE}
export * from "./index.js";

const TABLES = ${JSON.stringify(PROBE_TABLES)};
const emptyDatabase = () => ({ statements: 0, truthReads: 0, batches: 0, creditReads: 0, sessionCreditReads: 0, creditWrites: 0, copyWrites: 0, rowsRead: 0, rowsWritten: 0, failed: 0 });
const empty = () => ({ requests: 0, main: emptyDatabase(), billing: emptyDatabase(), blocked: [] });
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
  counts.blocked.push(url.host);
  return Promise.resolve(Response.json({ error: { code: "blocked", message: "blocked" } }, { status: 503 }));
};

function track(value) {
  const settled = Promise.resolve(value).then(() => undefined, () => undefined);
  pending.add(settled);
  settled.then(() => pending.delete(settled));
  return value;
}

function isCreditRead(sql) {
  return /^\\s*(SELECT|WITH)\\b/i.test(sql) && /\\bcredit_/i.test(sql) && !/\\bbilling_d1_/i.test(sql);
}

function isTruthRead(sql) {
  return /^\\s*SELECT truth, closed, reverse, hold, updated_at, synced_at FROM billing_d1_state\\b/i.test(sql);
}

function isCopyWrite(sql) {
  return /^\\s*(INSERT|UPDATE|DELETE|REPLACE)\\b/i.test(sql) && /\\bbilling_d1_/i.test(sql);
}

function isCreditWrite(sql) {
  return /^\\s*(INSERT|UPDATE|DELETE|REPLACE)\\b/i.test(sql) && /\\bcredit_/i.test(sql) && !/\\bbilling_d1_/i.test(sql);
}

function failing(tag, sqls, session) {
  if (tag !== "billing") return false;
  if (failure === "all") return true;
  if (failure === "session") return session === true;
  return failure === "copy" && sqls.some((sql) => /\\bINTO\\s+credit_/i.test(sql));
}

function addMeta(tag, results) {
  for (const result of results) {
    const meta = result && result.meta;
    if (!meta) continue;
    counts[tag].rowsRead += meta.rows_read ?? 0;
    counts[tag].rowsWritten += meta.rows_written ?? 0;
  }
}

function measured(call, describe, metaOf) {
  return function (...args) {
    if (quiet) return call(this, args);
    const described = describe(this, args);
    if (!described) return call(this, args);
    const { tag, sqls, batch, session } = described;
    const bucket = counts[tag];
    bucket.statements += sqls.length;
    bucket.truthReads += sqls.filter(isTruthRead).length;
    bucket.creditReads += sqls.filter(isCreditRead).length;
    if (session) bucket.sessionCreditReads += sqls.filter(isCreditRead).length;
    bucket.creditWrites += sqls.filter(isCreditWrite).length;
    bucket.copyWrites += sqls.filter(isCopyWrite).length;
    if (batch) bucket.batches += 1;
    if (failing(tag, sqls, session)) {
      bucket.failed += 1;
      return track(Promise.reject(new Error("D1_ERROR: Network connection lost.")));
    }
    return track(
      Promise.resolve(call(this, args)).then((value) => {
        addMeta(tag, metaOf(value));
        return value;
      }),
    );
  };
}

function statementInfo(statement) {
  const info = statements.get(statement);
  return { tag: info ? info.tag : "main", sqls: [info ? info.sql : ""], batch: false, session: info ? info.session : false };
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
      statements.set(statement, { sql, tag: tags.get(this) ?? "main", session: proto === sessionProto });
      return statement;
    };
    const batch = proto.batch;
    proto.batch = measured(
      (self, args) => batch.apply(self, args),
      (self, [list]) => (proto === sessionProto && !tags.has(self) ? null : {
        tag: tags.get(self) ?? "main",
        sqls: list.map((statement) => statements.get(statement)?.sql ?? ""),
        batch: true,
        session: proto === sessionProto,
      }),
      (value) => value,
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
  const all = statementProto.all;
  const run = statementProto.run;
  const raw = statementProto.raw;
  statementProto.all = measured((self) => all.call(self), statementInfo, (value) => [value]);
  statementProto.run = measured((self) => run.call(self), statementInfo, (value) => [value]);
  statementProto.raw = measured((self, args) => raw.apply(self, args), statementInfo, () => []);
  statementProto.first = measured(
    (self, [column]) =>
      all.call(self).then((result) => {
        const row = result.results[0] ?? null;
        return { result, value: column === undefined || row === null ? row : (row[column] ?? null) };
      }),
    statementInfo,
    (value) => [value.result],
  );
  const first = statementProto.first;
  statementProto.first = function (...args) {
    return first.apply(this, args).then((value) => value.value);
  };
}

function prepareEnv(env) {
  tags.set(env.DB, "main");
  if (env.BILLING_DB) tags.set(env.BILLING_DB, "billing");
  patchPrototypes(env.DB);
  patchPrototypes(env.BILLING_DB);
  return env;
}

async function settle() {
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

async function tableRows(database, table) {
  const select = table.columns.map((column) => "quote(" + column + ")").join(", ");
  const result = await database.prepare("SELECT json_array(" + select + ") AS r FROM " + table.name).all();
  return result.results.map((row) => row.r).sort();
}

async function diff(env) {
  const tables = {};
  for (const table of TABLES) {
    const main = await tableRows(env.DB, table);
    const billing = await tableRows(env.BILLING_DB, table);
    const mainSet = new Set(main);
    const billingSet = new Set(billing);
    tables[table.name] = {
      main: main.length,
      billing: billing.length,
      onlyMain: main.filter((row) => !billingSet.has(row)).length,
      onlyBilling: billing.filter((row) => !mainSet.has(row)).length,
    };
  }
  return tables;
}

export default {
  ...worker,
  async fetch(request, env, ctx) {
    const clocked = await probeClock(request, "${CLOCK_PATH}");
    if (clocked) return clocked;
    const path = new URL(request.url).pathname;
    if (path === "${CONTROL_PATH}") {
      const body = await request.json();
      if (body.failure) failure = body.failure;
      return new Response(null, { status: 204 });
    }
    const bindings = prepareEnv(env);
    if (path === "${COUNTS_PATH}") {
      await settle();
      const result = counts;
      counts = empty();
      return Response.json(result);
    }
    if (path === "${MODE_PATH}") {
      return Response.json({ request: env.BILLING_D1_MODE ?? null, global: globalEnv.BILLING_D1_MODE ?? null });
    }
    if (path === "${SQL_PATH}") {
      const body = await request.json();
      const database = body.database === "billing" ? env.BILLING_DB : env.DB;
      try {
        const results = await quietly(() => database.batch(body.statements.map((sql) => database.prepare(sql))));
        return Response.json(results.map((result) => result.results ?? []));
      } catch (error) {
        return Response.json({ error: String(error && error.message) }, { status: 409 });
      }
    }
    if (path === "${DIFF_PATH}") {
      return Response.json(await quietly(() => diff(env)));
    }
    if (path === "${SCHEDULED_PATH}") {
      counts.requests += 1;
      const cron = new URL(request.url).searchParams.get("cron") ?? "";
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
    counts.requests += 1;
    const context = {
      waitUntil: (promise) => {
        track(promise);
        ctx.waitUntil(promise);
      },
      passThroughOnException: () => ctx.passThroughOnException(),
      props: ctx.props,
    };
    return worker.fetch(request, bindings, context);
  },
};
`;

const GATEWAY_SOURCE = `const jobs = new Map();
export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/v1/models") {
      return Response.json({ models: [{ id: "image-one", upstream: "fake", specs: {}, welcome: { upstream: "fake" } }] });
    }
    if (url.pathname === "/v1/jobs" && request.method === "POST") {
      const form = await request.formData();
      const generation = JSON.parse(String(form.get("request")));
      jobs.set(generation.jobId, generation.prompt.includes("fail") ? "failed" : "completed");
      return Response.json({ upstream: "fake", id: generation.jobId, status: "queued", pollAfterSeconds: 1 });
    }
    const match = /^\\/v1\\/jobs\\/([^/]+)\\/([^/]+)(\\/result|\\/outputs\\/\\d+)?$/.exec(url.pathname);
    if (match) {
      const id = decodeURIComponent(match[2]);
      const status = jobs.get(id) ?? "failed";
      if (match[3] === "/result") return Response.json({ artifacts: [{ mimeType: "image/png", width: 1, height: 1 }] });
      if (match[3]) return new Response(new Uint8Array([137, 80, 78, 71]), { headers: { "Content-Type": "image/png" } });
      return Response.json({ upstream: "fake", id, status, pollAfterSeconds: 1, failure: status === "failed" ? "upstream_failed" : null });
    }
    return Response.json({ error: { code: "not_found" } }, { status: 404 });
  },
};
`;

type Mode = "off" | "shadow" | "compare" | "read" | "write";
type WorkerConfig = Mode | "read-replica";
type Failure = "none" | "copy" | "all" | "session";

interface Worker {
  process: ChildProcess;
  origin: string;
}

const DatabaseCountsSchema = Schema.Struct({
  statements: Schema.Number,
  truthReads: Schema.Number,
  batches: Schema.Number,
  creditReads: Schema.Number,
  sessionCreditReads: Schema.Number,
  creditWrites: Schema.Number,
  copyWrites: Schema.Number,
  rowsRead: Schema.Number,
  rowsWritten: Schema.Number,
  failed: Schema.Number,
});
const CountsSchema = Schema.Struct({
  requests: Schema.Number,
  main: DatabaseCountsSchema,
  billing: DatabaseCountsSchema,
  blocked: Schema.Array(Schema.String),
});
type Counts = typeof CountsSchema.Type;
const TableDiffSchema = Schema.Struct({
  main: Schema.Number,
  billing: Schema.Number,
  onlyMain: Schema.Number,
  onlyBilling: Schema.Number,
});
type TableDiffs = Readonly<Record<string, typeof TableDiffSchema.Type>>;
type Json = Schema.Json;
type JsonObject = Schema.JsonObject;

const decodeCounts = Schema.decodeUnknownSync(Schema.fromJsonString(CountsSchema));
const decodeDiffs = Schema.decodeUnknownSync(Schema.fromJsonString(Schema.Record(Schema.String, TableDiffSchema)));
const decodeSqlResults = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Array(Schema.Array(Schema.Record(Schema.String, Schema.Json)))),
);
const decodeJson = Schema.decodeUnknownSync(Schema.fromJsonString(Schema.Json));
const decodeEmailStarted = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Struct({ challengeId: Schema.NonEmptyString, developmentCode: Schema.NonEmptyString })),
);
const decodeEmailVerified = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Struct({ sessionToken: Schema.NonEmptyString })),
);
const decodeMe = Schema.decodeUnknownSync(Schema.fromJsonString(Schema.Struct({ id: Schema.NonEmptyString })));

async function run(
  command: string,
  args: readonly string[],
  cwd: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<string> {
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
    STRIPE_SECRET_KEY: "sk_test_billing_dual_offline",
    STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET,
    SKILLS_ADMIN_TOKEN: crypto.randomUUID(),
    SITE_REPORT_HASH_SECRET: crypto.randomUUID(),
    REMOTE_TICKET_KEY_ID: KEY_ID,
    REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({ ...privateJwk, kid: KEY_ID, alg: "ES256" }),
    REMOTE_TICKET_PUBLIC_JWKS: JSON.stringify({ keys: [{ ...publicJwk, kid: KEY_ID, alg: "ES256", use: "sig" }] }),
    REMOTE_AUTH_WEBHOOK_SECRET: crypto.randomUUID(),
    REMOTE_AUTH_WEBHOOK_URL: "",
    REMOTE_AUTH_WEBHOOK_URLS: "",
    BILLING_D1_MODE: "off",
    BILLING_D1_BACKFILL_ROWS: String(BACKFILL_ROWS),
    BILLING_D1_COMPARE_SAMPLE: "1",
  };
}

function modeOf(workerConfig: WorkerConfig): Mode {
  return workerConfig === "read-replica" ? "read" : workerConfig;
}

async function prepareConfigs(app: string, vars: Record<string, string>) {
  const workerConfigs: readonly WorkerConfig[] = ["off", "shadow", "compare", "read", "read-replica", "write"];
  const server = join(app, "dist", "server");
  const built = JSON.parse(await readFile(join(server, "wrangler.json"), "utf8"));
  if (built.main !== "index.js") throw new Error(`Unexpected Worker entry: ${built.main}`);
  const databases: { binding: string; migrations_dir: string }[] = built.d1_databases ?? [];
  for (const binding of ["DB", "BILLING_DB"]) {
    if (!databases.some((database) => database.binding === binding)) {
      throw new Error(`The built Worker has no ${binding} binding.`);
    }
  }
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
    const modeVars = {
      ...vars,
      BILLING_D1_MODE: modeOf(workerConfig),
      BILLING_D1_REPLICA_READS: workerConfig === "read-replica" ? "on" : "off",
    };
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
        vars: { ...built.vars, ...modeVars },
        services: [{ binding: "MEDIA_GATEWAY", service: "openbot-media-gateway" }],
        secrets: { ...built.secrets, required: required.filter((name) => !(name in modeVars)) },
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

async function startWorker(app: string, config: string, gatewayConfig: string, state: string): Promise<Worker> {
  const port = await freePort();
  const inspectorPort = await freePort([port]);
  const child = spawn(
    "bunx",
    [
      "wrangler",
      "dev",
      "--config",
      config,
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
  child.once("close", () => log.end());
  const origin = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`wrangler dev stopped:\n${output.slice(-4_000)}`);
    const ready = await fetch(`${origin}/v1/me`).then(
      (response) => response.status === 401,
      () => false,
    );
    if (ready) return { process: child, origin };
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

async function takeCounts(worker: Worker): Promise<Counts> {
  return decodeCounts(await (await fetch(`${worker.origin}${COUNTS_PATH}`)).text());
}

const decodeModes = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Struct({ request: Schema.NullOr(Schema.String), global: Schema.NullOr(Schema.String) })),
);

async function control(worker: Worker, failure: Failure): Promise<void> {
  await (await probePost(worker, CONTROL_PATH, { failure })).arrayBuffer();
}

async function expectMode(worker: Worker, mode: Mode): Promise<void> {
  const modes = decodeModes(await (await fetch(`${worker.origin}${MODE_PATH}`)).text());
  if (modes.request !== mode || modes.global !== mode) throw new Error(`The Worker did not take mode ${mode}.`);
}

async function sql(worker: Worker, database: "main" | "billing", statements: readonly string[]) {
  return decodeSqlResults(await (await probePost(worker, SQL_PATH, { database, statements: [...statements] })).text());
}

async function sqlError(worker: Worker, database: "main" | "billing", statements: readonly string[]) {
  const response = await fetch(`${worker.origin}${SQL_PATH}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ database, statements: [...statements] }),
  });
  return { status: response.status, text: await response.text() };
}

async function one(worker: Worker, database: "main" | "billing", statement: string): Promise<JsonObject> {
  return (await sql(worker, database, [statement]))[0]?.[0] ?? {};
}

async function diff(worker: Worker): Promise<TableDiffs> {
  return decodeDiffs(await (await fetch(`${worker.origin}${DIFF_PATH}`)).text());
}

function differences(diffs: TableDiffs): number {
  return Object.values(diffs).reduce((total, entry) => total + entry.onlyMain + entry.onlyBilling, 0);
}

interface Step {
  phase: string;
  name: string;
  status: number;
  counts: Counts;
  heldWaitsPassed?: number;
}

interface Session {
  token: string;
  userId: string;
}

async function request(
  worker: Worker,
  path: string,
  init: { method?: string; token?: string; json?: Json; form?: FormData; signed?: SignedBody } = {},
): Promise<{ status: number; body: Json }> {
  const headers = new Headers(init.signed?.headers);
  if (init.token) headers.set("Authorization", `Bearer ${init.token}`);
  if (init.json !== undefined) headers.set("Content-Type", "application/json");
  const response = await fetch(`${worker.origin}${path}`, {
    method: init.method ?? "GET",
    headers,
    ...(init.json !== undefined ? { body: JSON.stringify(init.json) } : {}),
    ...(init.form ? { body: init.form } : {}),
    ...(init.signed ? { body: init.signed.body } : {}),
  });
  const text = await response.text();
  return { status: response.status, body: parsedBody(text) };
}

function parsedBody(text: string): Json {
  try {
    return decodeJson(text);
  } catch {
    return text.slice(0, 200);
  }
}

async function signIn(worker: Worker, email: string): Promise<Session> {
  const started = decodeEmailStarted(
    JSON.stringify((await request(worker, "/v1/auth/email/start", { method: "POST", json: { email } })).body),
  );
  const verified = decodeEmailVerified(
    JSON.stringify(
      (
        await request(worker, "/v1/auth/email/verify", {
          method: "POST",
          json: { challengeId: started.challengeId, code: started.developmentCode },
        })
      ).body,
    ),
  );
  const me = decodeMe(JSON.stringify((await request(worker, "/v1/me", { token: verified.sessionToken })).body));
  return { token: verified.sessionToken, userId: me.id };
}

async function hexSha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function seedStatements(owner: string, member: string, now: number): Promise<string[]> {
  const old = now - 9 * DAY_MS;
  const image = {
    aspects: ["1:1"],
    defaultAspect: "1:1",
    resolutions: [],
    defaultResolution: null,
    durations: [],
    defaultDuration: null,
    frames: 0,
    references: 0,
    audio: false,
    maxCount: 4,
    promptRequired: true,
  };
  return [
    `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at)
     VALUES ('billing-dual-member', '${HOST_ID}', '${member}', 'member', 'active', ${now}, ${now})`,
    `INSERT INTO credit_ledger(entry_id, user_id, server_id, amount_tenths, kind, actor_user_id, reference, created_at)
     VALUES ('seed:owner:1', '${owner}', NULL, 5000, 'grant', NULL, 'seed', ${old}),
            ('seed:owner:2', '${owner}', NULL, -400, 'expiry', NULL, 'seed', ${old + DAY_MS}),
            ('seed:member:1', '${member}', NULL, 300, 'grant', NULL, 'seed', ${old}),
            ('seed:server:1', NULL, '${HOST_ID}', 2000, 'grant', NULL, 'seed', ${old + 3_600_000})`,
    `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${BULK_LEDGER_ROWS})
     INSERT INTO credit_ledger(entry_id, user_id, server_id, amount_tenths, kind, actor_user_id, reference, created_at)
     SELECT 'seed:bulk:' || i, '${owner}', NULL, 10, 'grant', NULL, 'seed', ${old} + i FROM n`,
    `INSERT INTO credit_codes(code_id, code_hash, credits_tenths, max_redemptions, grant_days, expires_at, note, campaign, created_at)
     VALUES ('billing-dual-personal', '${await hexSha256(PERSONAL_CODE)}', 250, 5, 30, NULL, 'dual personal', 'dual', ${now}),
            ('billing-dual-server', '${await hexSha256(SERVER_CODE)}', 120, 5, 30, NULL, 'dual server', 'dual', ${now})`,
    `INSERT INTO credit_media_models(model_id, upstream_id, kind, name, maker, variant, position, enabled, specs, upstream_params, updated_at)
     VALUES ('image-one', 'up-image-1', 'image', 'Image One', 'Maker', NULL, 1, 1, '${JSON.stringify(image)}', '{}', 1)`,
    `INSERT INTO credit_media_prices(model_id, resolution, unit, credits, silent_credits, updated_at)
     VALUES ('image-one', '', 'item', 1.5, NULL, 1)`,
  ];
}

function mediaForm(jobId: string, prompt: string): FormData {
  const form = new FormData();
  form.set(
    "request",
    JSON.stringify({
      jobId,
      model: "image-one",
      prompt,
      aspect: "1:1",
      resolution: null,
      duration: null,
      count: 1,
      audio: false,
    }),
  );
  return form;
}

interface SignedBody {
  readonly body: string;
  readonly headers: Readonly<Record<string, string>>;
}

function signedStripeEvent(eventId: string, sessionId: string, userId: string): SignedBody {
  const created = Math.floor(Date.now() / 1_000);
  const body = JSON.stringify({
    id: eventId,
    type: "checkout.session.completed",
    created,
    data: {
      object: {
        id: sessionId,
        object: "checkout.session",
        mode: "payment",
        payment_status: "paid",
        payment_intent: `pi_${sessionId}`,
        amount_total: PURCHASE_STOP.eurMinor,
        currency: "eur",
        metadata: {
          [CREDIT_METADATA.kind]: CREDIT_METADATA_KIND,
          [CREDIT_METADATA.userId]: userId,
          [CREDIT_METADATA.credits]: String(PURCHASE_STOP.credits),
        },
      },
    },
  });
  const signature = createHmac("sha256", WEBHOOK_SECRET).update(`${created}.${body}`).digest("hex");
  return {
    body,
    headers: { "Content-Type": "application/json", "Stripe-Signature": `t=${created},v1=${signature}` },
  };
}

function sameJson(left: Json, right: Json): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

interface Check {
  name: string;
  passed: boolean;
  detail?: Json;
}

function sumCounts(
  list: readonly Counts[],
  database: "main" | "billing",
  field: "statements" | "truthReads" | "rowsWritten",
) {
  return list.reduce((total, entry) => total + entry[database][field], 0);
}

function otherBillingStatements(list: readonly Counts[]) {
  return sumCounts(list, "billing", "statements") - sumCounts(list, "billing", "truthReads");
}

async function scenario(app: string) {
  const state = join(OUT, "state");
  await rm(state, { recursive: true, force: true });
  const configs = await prepareConfigs(app, await testVars());
  const steps: Step[] = [];
  const checks: Check[] = [];
  const check = (name: string, passed: boolean, detail?: Json) => {
    checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
    console.log(`${passed ? "ok" : "FAIL"} ${name}`);
  };
  try {
    for (const binding of ["DB", "BILLING_DB"]) {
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
    let worker = await startWorker(app, configs.config("off"), configs.gatewayConfig, state);
    const switchMode = async (workerConfig: WorkerConfig) => {
      await stopWorker(worker);
      worker = await startWorker(app, configs.config(workerConfig), configs.gatewayConfig, state);
      await expectMode(worker, modeOf(workerConfig));
    };
    try {
      let phase = "setup";
      const step = async (name: string, path: string, init: Parameters<typeof request>[2] = {}) => {
        await takeCounts(worker);
        const result = await request(worker, path, init);
        const counts = await takeCounts(worker);
        steps.push({ phase, name, status: result.status, counts });
        console.log(
          `[${phase}] ${name.padEnd(46)} ${result.status}  main ${counts.main.statements}/${counts.main.rowsWritten}w  billing ${counts.billing.statements}/${counts.billing.rowsWritten}w`,
        );
        return { ...result, counts };
      };
      const tick = async (name = "cron */1") => {
        await takeCounts(worker);
        const response = await fetch(`${worker.origin}${SCHEDULED_PATH}?cron=${encodeURIComponent(COPY_CRON)}`);
        await response.arrayBuffer();
        const counts = await takeCounts(worker);
        steps.push({ phase, name, status: response.status, counts });
        return { status: response.status, counts };
      };
      const capture = async () =>
        await one(
          worker,
          "main",
          `SELECT enabled, epoch, copy_failures, last_failure,
                  (SELECT count(*) FROM billing_d1_changes) AS changes
             FROM billing_d1_capture WHERE id = 1`,
        );
      const backfillUntilDone = async (epoch: number) => {
        const ticks: Counts[] = [];
        for (let index = 0; index < MAX_BACKFILL_TICKS; index += 1) {
          ticks.push((await tick("cron */1 (backfill)")).counts);
          const done = await one(
            worker,
            "billing",
            `SELECT count(*) AS done FROM billing_d1_backfill WHERE phase = 'done' AND epoch = ${epoch}`,
          );
          if (done.done === BILLING_D1_TABLES.length) break;
        }
        return ticks;
      };
      const statusOk = (name: string, status: number, expected: number) =>
        check(`${phase}: ${name} answers ${expected}`, status === expected, { status });

      const owner = await signIn(worker, OWNER_EMAIL);
      const member = await signIn(worker, MEMBER_EMAIL);
      const registered = await request(worker, "/v2/remote/hosts/register", {
        method: "POST",
        token: owner.token,
        json: { hostId: HOST_ID, name: "Billing dual host", ownerMembershipId: "billing-dual-owner" },
      });
      if (registered.status !== 201) throw new Error(`Host registration answered ${registered.status}.`);
      await sql(worker, "main", await seedStatements(owner.userId, member.userId, Date.now()));
      const ownerAuth = { token: owner.token };
      let truthDatabase: "main" | "billing" = "main";
      const ownerPersonalTenths = async () =>
        Number(
          (
            await one(
              worker,
              truthDatabase,
              `SELECT total(amount_tenths) AS tenths FROM credit_ledger WHERE user_id = '${owner.userId}' AND server_id IS NULL`,
            )
          ).tenths,
        );
      const replayPurchase = async () => {
        const session = `cs_billing_dual_${phase.replaceAll("-", "_")}`;
        const before = await ownerPersonalTenths();
        const deliveries = [
          ["paid", `evt_${session}_1`],
          ["same event again", `evt_${session}_1`],
          ["new event, same payment", `evt_${session}_2`],
        ] as const;
        const statuses: number[] = [];
        for (const [name, eventId] of deliveries) {
          const delivered = await step(`POST /v1/stripe/webhook (${name})`, "/v1/stripe/webhook", {
            method: "POST",
            signed: signedStripeEvent(eventId, session, owner.userId),
          });
          statuses.push(delivered.status);
        }
        const granted = (await ownerPersonalTenths()) - before;
        const rows = await one(
          worker,
          truthDatabase,
          `SELECT (SELECT count(*) FROM credit_ledger WHERE entry_id = 'purchase:${session}') AS ledger,
                  (SELECT count(*) FROM credit_purchases WHERE checkout_session_id = '${session}' AND status = 'paid') AS purchases`,
        );
        check(
          `${phase}: a replayed Stripe payment grants its credits once`,
          statuses.every((status) => status === 200) &&
            rows.ledger === 1 &&
            rows.purchases === 1 &&
            granted === Math.round(PURCHASE_STOP.credits * 10),
          { statuses, rows, granted },
        );
      };
      const memberAuth = { token: member.token };
      const transfer = {
        ...ownerAuth,
        method: "POST",
        json: { serverId: HOST_ID, direction: "to_server", credits: 3 },
      };

      phase = "off";
      await expectMode(worker, "off");
      const offStart = steps.length;
      statusOk(
        "redeem personal code",
        (
          await step("POST /v1/me/credits/redeem (personal)", "/v1/me/credits/redeem", {
            ...ownerAuth,
            method: "POST",
            json: { code: formatCreditCode(PERSONAL_CODE) },
          })
        ).status,
        200,
      );
      statusOk(
        "transfer",
        (await step("POST /v1/me/credits/transfer", "/v1/me/credits/transfer", transfer)).status,
        200,
      );
      statusOk("credits read", (await step("GET /v1/me/credits", "/v1/me/credits", ownerAuth)).status, 200);
      await replayPurchase();
      const offTick = await tick();
      check("off: the cron answers", offTick.status === 204);
      const offSteps = steps.slice(offStart);
      check(
        "off: requests and the cron send BILLING_DB only the cached truth read",
        otherBillingStatements(offSteps.map((entry) => entry.counts)) === 0,
        offSteps.map((entry) => ({
          name: entry.name,
          billing: entry.counts.billing.statements,
          truthReads: entry.counts.billing.truthReads,
        })),
      );
      const offCapture = await capture();
      check(
        "off: the capture gate stays closed and no change row is kept",
        offCapture.enabled === 0 && offCapture.changes === 0,
        offCapture,
      );

      phase = "shadow-backfill";
      await switchMode("shadow");
      const backfillTicks = await backfillUntilDone(1);
      const backfillState = (
        await sql(worker, "billing", ["SELECT table_name, phase, copied FROM billing_d1_backfill ORDER BY table_name"])
      )[0];
      const ledgerBackfill = backfillState?.find((row) => row.table_name === "credit_ledger");
      check(
        "shadow: the backfill copies every table and ends in phase done",
        backfillState?.length === BILLING_D1_TABLES.length && backfillState.every((row) => row.phase === "done"),
        backfillState,
      );
      check(
        `shadow: the backfill copies at most ${BACKFILL_ROWS} rows per cron run, over many runs`,
        backfillTicks.length > 2 && Number(ledgerBackfill?.copied ?? 0) >= BULK_LEDGER_ROWS,
        { ticks: backfillTicks.length, ledger: ledgerBackfill ?? null },
      );
      const backfillDiff = await diff(worker);
      check("shadow: after the backfill, the two databases have the same rows", differences(backfillDiff) === 0, {
        ...backfillDiff,
      });

      phase = "shadow";
      const shadowStart = steps.length;
      statusOk(
        "redeem server code",
        (
          await step("POST /v1/me/credits/redeem (server, member)", "/v1/me/credits/redeem", {
            ...memberAuth,
            method: "POST",
            json: { code: formatCreditCode(SERVER_CODE), serverId: HOST_ID },
          })
        ).status,
        200,
      );
      statusOk(
        "transfer",
        (await step("POST /v1/me/credits/transfer", "/v1/me/credits/transfer", transfer)).status,
        200,
      );
      statusOk(
        "media hold",
        (
          await step("POST /v1/media/jobs (hold, completes)", "/v1/media/jobs", {
            ...ownerAuth,
            method: "POST",
            form: mediaForm(JOB_CHARGED, "a red square"),
          })
        ).status,
        202,
      );
      statusOk(
        "media charge",
        (await step("GET /v1/media/jobs/:id (charge)", `/v1/media/jobs/${JOB_CHARGED}`, ownerAuth)).status,
        200,
      );
      statusOk(
        "media hold",
        (
          await step("POST /v1/media/jobs (hold, fails)", "/v1/media/jobs", {
            ...ownerAuth,
            method: "POST",
            form: mediaForm(JOB_RELEASED, "please fail"),
          })
        ).status,
        202,
      );
      statusOk(
        "media release",
        (await step("GET /v1/media/jobs/:id (release)", `/v1/media/jobs/${JOB_RELEASED}`, ownerAuth)).status,
        200,
      );
      await replayPurchase();
      const shadowRequests = steps.slice(shadowStart);
      check(
        "shadow: requests send BILLING_DB only the cached truth read",
        otherBillingStatements(shadowRequests.map((entry) => entry.counts)) === 0,
      );
      const queued = await capture();
      check("shadow: the main D1 keeps the billing writes in the capture outbox", Number(queued.changes) > 0, queued);
      const shadowTick = await tick();
      const shadowCapture = await capture();
      const shadowDiff = await diff(worker);
      check(
        "shadow: one cron run copies every billing write",
        shadowTick.status === 204 && shadowCapture.changes === 0 && differences(shadowDiff) === 0,
        { capture: shadowCapture, diff: { ...shadowDiff } },
      );

      phase = "shadow-failure";
      await control(worker, "copy");
      statusOk(
        "transfer while BILLING_DB copies fail",
        (await step("POST /v1/me/credits/transfer", "/v1/me/credits/transfer", transfer)).status,
        200,
      );
      const failedTick = await tick("cron */1 (BILLING_DB copy fails)");
      const failedCapture = await capture();
      const failedDiff = await diff(worker);
      check("shadow: a failed copy does not fail the cron", failedTick.status === 204, failedTick.counts);
      check(
        "shadow: a failed copy is counted and its changes stay in the outbox",
        failedCapture.copy_failures === 1 &&
          failedCapture.last_failure === "drain:network" &&
          Number(failedCapture.changes) > 0 &&
          (failedDiff.credit_ledger?.onlyMain ?? 0) > 0,
        { capture: failedCapture, ledger: failedDiff.credit_ledger ?? null },
      );
      await control(worker, "none");
      await tick("cron */1 (retry)");
      const repairedCapture = await capture();
      const repairedDiff = await diff(worker);
      check(
        "shadow: the next cron run copies the outbox and repairs BILLING_DB",
        repairedCapture.changes === 0 && differences(repairedDiff) === 0,
        { capture: repairedCapture, diff: { ...repairedDiff } },
      );

      phase = "compare-outage";
      await switchMode("compare");
      await control(worker, "all");
      statusOk(
        "credits read while BILLING_DB is down",
        (await step("GET /v1/me/credits", "/v1/me/credits", ownerAuth)).status,
        200,
      );
      statusOk(
        "transfer while BILLING_DB is down",
        (await step("POST /v1/me/credits/transfer", "/v1/me/credits/transfer", transfer)).status,
        200,
      );
      const outageTick = await tick("cron */1 (BILLING_DB down)");
      const outageCapture = await capture();
      check(
        "compare: a BILLING_DB outage does not fail requests or the cron, and is counted",
        outageTick.status === 204 &&
          outageCapture.copy_failures === 2 &&
          outageCapture.last_failure === "lease:network" &&
          Number(outageCapture.changes) > 0,
        outageCapture,
      );
      await control(worker, "none");
      await tick("cron */1 (retry)");
      const recoveredCapture = await capture();
      const recoveredDiff = await diff(worker);
      check(
        "compare: after the outage, the outbox repairs BILLING_DB",
        recoveredCapture.changes === 0 && differences(recoveredDiff) === 0,
        { capture: recoveredCapture, diff: { ...recoveredDiff } },
      );
      const compareCredits = await step("GET /v1/me/credits (main answers)", "/v1/me/credits", ownerAuth);
      const compareActivity = await step(
        "GET /v1/me/credits/activity (main answers)",
        "/v1/me/credits/activity",
        ownerAuth,
      );
      check(
        "compare: the main D1 answers the balance and activity reads",
        compareCredits.status === 200 &&
          compareActivity.status === 200 &&
          compareCredits.counts.billing.creditReads === 0 &&
          compareActivity.counts.billing.creditReads === 0,
        { credits: compareCredits.counts, activity: compareActivity.counts },
      );

      phase = "read";
      await switchMode("read");
      await tick("cron */1 (sync mark)");
      const synced = await one(worker, "billing", "SELECT synced_at FROM billing_d1_state WHERE id = 1");
      check(
        "read: a cron run that ends with an empty outbox marks BILLING_DB as synced",
        typeof synced.synced_at === "number" && synced.synced_at > 0,
        synced,
      );
      const readCredits = await step("GET /v1/me/credits (BILLING_DB answers)", "/v1/me/credits", ownerAuth);
      const readActivity = await step(
        "GET /v1/me/credits/activity (BILLING_DB answers)",
        "/v1/me/credits/activity",
        ownerAuth,
      );
      check(
        "read: BILLING_DB answers the balance and activity reads, and the main D1 gets fewer credit reads",
        readCredits.counts.billing.creditReads > 0 &&
          readActivity.counts.billing.creditReads > 0 &&
          readCredits.counts.main.creditReads < compareCredits.counts.main.creditReads &&
          readActivity.counts.main.creditReads < compareActivity.counts.main.creditReads,
        {
          compare: {
            credits: compareCredits.counts.main.creditReads,
            activity: compareActivity.counts.main.creditReads,
          },
          read: { credits: readCredits.counts.main.creditReads, activity: readActivity.counts.main.creditReads },
        },
      );
      check(
        "read: with BILLING_D1_REPLICA_READS off, BILLING_DB answers without a D1 session",
        readCredits.counts.billing.sessionCreditReads === 0 && readActivity.counts.billing.sessionCreditReads === 0,
        { credits: readCredits.counts.billing, activity: readActivity.counts.billing },
      );
      check(
        "read: the balance and activity are the same as in compare mode",
        readCredits.status === 200 &&
          readActivity.status === 200 &&
          sameJson(readCredits.body, compareCredits.body) &&
          sameJson(readActivity.body, compareActivity.body),
        { compare: compareCredits.body, read: readCredits.body },
      );
      await control(worker, "all");
      const downCredits = await step("GET /v1/me/credits (BILLING_DB down)", "/v1/me/credits", ownerAuth);
      const downActivity = await step(
        "GET /v1/me/credits/activity (BILLING_DB down)",
        "/v1/me/credits/activity",
        ownerAuth,
      );
      await control(worker, "none");
      check(
        "read: when BILLING_DB fails, the main D1 answers with the same results",
        downCredits.status === 200 &&
          downActivity.status === 200 &&
          downCredits.counts.billing.failed + downActivity.counts.billing.failed > 0 &&
          sameJson(downCredits.body, compareCredits.body) &&
          sameJson(downActivity.body, compareActivity.body),
        { credits: downCredits.counts, activity: downActivity.counts },
      );
      const readWritesStart = steps.length;
      statusOk(
        "transfer",
        (await step("POST /v1/me/credits/transfer", "/v1/me/credits/transfer", transfer)).status,
        200,
      );
      await replayPurchase();
      const readWrites = steps.slice(readWritesStart);
      const readQueued = await capture();
      check(
        "read: billing writes go to the main D1 and its outbox, not to BILLING_DB",
        Number(readQueued.changes) > 0 &&
          readWrites.every((entry) => entry.counts.billing.creditWrites === 0) &&
          readWrites.reduce((total, entry) => total + entry.counts.main.creditWrites, 0) > 0,
        {
          capture: readQueued,
          writes: readWrites.map((entry) => ({ name: entry.name, billing: entry.counts.billing })),
        },
      );
      await tick("cron */1 (copy)");
      const readCopied = await capture();
      const readDiff = await diff(worker);
      check(
        "read: the next cron run copies the writes to BILLING_DB",
        readCopied.changes === 0 && differences(readDiff) === 0,
        { capture: readCopied, diff: { ...readDiff } },
      );
      await sql(worker, "billing", ["UPDATE billing_d1_state SET synced_at = 1 WHERE id = 1"]);
      await switchMode("read");
      const staleCredits = await step("GET /v1/me/credits (BILLING_DB stale)", "/v1/me/credits", ownerAuth);
      check(
        "read: while BILLING_DB is not marked as synced, the main D1 answers",
        staleCredits.status === 200 && staleCredits.counts.billing.creditReads === 0,
        staleCredits.counts,
      );
      await tick("cron */1 (sync mark)");
      await switchMode("read");
      const freshCredits = await step("GET /v1/me/credits (BILLING_DB synced)", "/v1/me/credits", ownerAuth);
      check(
        "read: after the next cron run, BILLING_DB answers with the same balance as the main D1",
        freshCredits.status === 200 &&
          freshCredits.counts.billing.creditReads > 0 &&
          sameJson(freshCredits.body, staleCredits.body),
        { stale: staleCredits.body, fresh: freshCredits.body },
      );

      phase = "read-replica";
      await switchMode("read-replica");
      const replicaCredits = await step("GET /v1/me/credits (BILLING_DB session)", "/v1/me/credits", ownerAuth);
      const replicaActivity = await step(
        "GET /v1/me/credits/activity (BILLING_DB session)",
        "/v1/me/credits/activity",
        ownerAuth,
      );
      check(
        "read-replica: BILLING_DB answers the balance and activity reads through a D1 session",
        replicaCredits.status === 200 &&
          replicaActivity.status === 200 &&
          replicaCredits.counts.billing.sessionCreditReads > 0 &&
          replicaActivity.counts.billing.sessionCreditReads > 0 &&
          replicaCredits.counts.billing.sessionCreditReads === replicaCredits.counts.billing.creditReads &&
          replicaActivity.counts.billing.sessionCreditReads === replicaActivity.counts.billing.creditReads &&
          replicaCredits.counts.main.creditReads === freshCredits.counts.main.creditReads,
        { credits: replicaCredits.counts, activity: replicaActivity.counts, read: freshCredits.counts },
      );
      check("read-replica: the balance is the same as in read mode", sameJson(replicaCredits.body, freshCredits.body), {
        read: freshCredits.body,
        replica: replicaCredits.body,
      });
      await control(worker, "session");
      const replicaDownCredits = await step(
        "GET /v1/me/credits (BILLING_DB session fails)",
        "/v1/me/credits",
        ownerAuth,
      );
      const replicaDownActivity = await step(
        "GET /v1/me/credits/activity (BILLING_DB session fails)",
        "/v1/me/credits/activity",
        ownerAuth,
      );
      await control(worker, "none");
      check(
        "read-replica: when the BILLING_DB session fails, the main D1 answers with the same results",
        replicaDownCredits.status === 200 &&
          replicaDownActivity.status === 200 &&
          replicaDownCredits.counts.billing.failed > 0 &&
          replicaDownActivity.counts.billing.failed > 0 &&
          replicaDownCredits.counts.main.creditReads > replicaCredits.counts.main.creditReads &&
          replicaDownActivity.counts.main.creditReads > replicaActivity.counts.main.creditReads &&
          sameJson(replicaDownCredits.body, replicaCredits.body) &&
          sameJson(replicaDownActivity.body, replicaActivity.body),
        { credits: replicaDownCredits.counts, activity: replicaDownActivity.counts },
      );
      await sql(worker, "billing", ["UPDATE billing_d1_state SET synced_at = 1 WHERE id = 1"]);
      await switchMode("read-replica");
      const replicaStaleCredits = await step(
        "GET /v1/me/credits (BILLING_DB session, not synced)",
        "/v1/me/credits",
        ownerAuth,
      );
      check(
        "read-replica: while BILLING_DB is not marked as synced, the main D1 answers",
        replicaStaleCredits.status === 200 &&
          replicaStaleCredits.counts.billing.creditReads === 0 &&
          replicaStaleCredits.counts.main.creditReads > 0 &&
          sameJson(replicaStaleCredits.body, replicaCredits.body),
        replicaStaleCredits.counts,
      );
      await tick("cron */1 (sync mark)");

      phase = "compare";
      await switchMode("compare");
      await sql(worker, "billing", ["DELETE FROM billing_d1_compare_counts", "DELETE FROM billing_d1_compare_pending"]);
      const compareStart = steps.length;
      const rolledBack = await step("GET /v1/me/credits", "/v1/me/credits", ownerAuth);
      statusOk("credits read", rolledBack.status, 200);
      check(
        "compare: after a rollback from read mode, the main D1 answers with the same balance",
        rolledBack.counts.billing.creditReads === 0 && sameJson(rolledBack.body, freshCredits.body),
        { counts: rolledBack.counts, body: rolledBack.body },
      );
      statusOk(
        "activity read",
        (await step("GET /v1/me/credits/activity", "/v1/me/credits/activity", ownerAuth)).status,
        200,
      );
      statusOk("media balance read", (await step("GET /v1/media/balance", "/v1/media/balance", ownerAuth)).status, 200);
      const compareReads = steps.slice(compareStart);
      const sampled = await one(worker, "billing", "SELECT count(*) AS pending FROM billing_d1_compare_pending");
      check("compare: sampled reads are queued in BILLING_DB", Number(sampled.pending) > 0, sampled);
      await sql(worker, "billing", [
        `INSERT INTO billing_d1_compare_pending (query_key, sql, params, tables, created_at)
          SELECT p.query_key || ':' || n.value, p.sql, p.params, p.tables, p.created_at
            FROM billing_d1_compare_pending p, json_each('[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20]') n`,
      ]);
      const batches = await one(worker, "billing", "SELECT count(*) AS pending FROM billing_d1_compare_pending");
      check("compare: more than one batch of reads is queued", Number(batches.pending) > 50, batches);
      await tick("cron */1 (compare)");
      const sameCounts = (
        await sql(worker, "billing", [
          "SELECT table_name, same, different, unsettled, failed FROM billing_d1_compare_counts ORDER BY table_name",
        ])
      )[0];
      const pendingAfter = await one(worker, "billing", "SELECT count(*) AS pending FROM billing_d1_compare_pending");
      check(
        "compare: the sampled reads give the same rows in both databases",
        (sameCounts?.length ?? 0) > 0 &&
          sameCounts?.every((row) => Number(row.same) > 0 && row.different === 0 && row.failed === 0) === true &&
          sameCounts.reduce((total, row) => total + Number(row.same), 0) >= Number(batches.pending) &&
          pendingAfter.pending === 0,
        { counts: sameCounts ?? [], queued: batches.pending ?? null, pending: pendingAfter.pending ?? null },
      );
      await sql(worker, "billing", [
        `UPDATE credit_ledger SET amount_tenths = amount_tenths + 1
          WHERE rowid = (SELECT max(rowid) FROM credit_ledger WHERE user_id = '${owner.userId}')`,
      ]);
      await step("GET /v1/me/credits (injected difference)", "/v1/me/credits", ownerAuth);
      await step("GET /v1/me/credits/activity (injected difference)", "/v1/me/credits/activity", ownerAuth);
      await tick("cron */1 (compare)");
      const differentCounts = (
        await sql(worker, "billing", [
          "SELECT table_name, same, different FROM billing_d1_compare_counts WHERE table_name = 'credit_ledger'",
        ])
      )[0]?.[0];
      const kept = await one(
        worker,
        "billing",
        "SELECT count(*) AS kept, max(table_name) AS table_name FROM billing_d1_compare_differences",
      );
      check(
        "compare: an injected difference is counted per table and day",
        Number(differentCounts?.different ?? 0) >= 1 && Number(kept.kept) >= 1,
        { counts: differentCounts ?? null, kept },
      );
      await replayPurchase();

      phase = "off-again";
      await switchMode("off");
      const closeTick = await tick();
      await step("POST /v1/me/credits/transfer", "/v1/me/credits/transfer", transfer);
      const closeTick2 = await tick();
      const closedCapture = await capture();
      check(
        "off again: the cron closes the gate, deletes the outbox, and sends BILLING_DB only the cached truth read",
        closedCapture.enabled === 0 &&
          closedCapture.changes === 0 &&
          otherBillingStatements([closeTick.counts, closeTick2.counts]) === 0 &&
          otherBillingStatements(steps.filter((entry) => entry.phase === "off-again").map((entry) => entry.counts)) ===
            0,
        closedCapture,
      );

      phase = "shadow-again";
      await switchMode("shadow");
      const rebuildTicks = await backfillUntilDone(2);
      const rebuiltDiff = await diff(worker);
      check(
        "shadow again: a new epoch wipes BILLING_DB, copies it again and repairs the injected difference",
        differences(rebuiltDiff) === 0 && rebuildTicks.length > 2,
        { ticks: rebuildTicks.length, diff: { ...rebuiltDiff } },
      );

      const truthState = async () => ({
        main: await one(
          worker,
          "main",
          `SELECT enabled, epoch, closed, bypass, copy_failures, last_failure,
                  (SELECT count(*) FROM billing_d1_changes) AS changes
             FROM billing_d1_capture WHERE id = 1`,
        ),
        billing: await one(
          worker,
          "billing",
          `SELECT truth, epoch, closed, bypass, reverse, hold,
                  (SELECT count(*) FROM billing_d1_reverse_changes) AS reverse_changes,
                  (SELECT count(*) FROM billing_d1_backfill WHERE phase = 'done' AND epoch = s.epoch) AS backfill_done
             FROM billing_d1_state s WHERE id = 1`,
        ),
      });
      const balances = async (database: "main" | "billing") => {
        const row = await one(
          worker,
          database,
          `SELECT (SELECT total(amount_tenths) FROM credit_ledger WHERE user_id = '${owner.userId}' AND server_id IS NULL) AS personal,
                  (SELECT total(amount_tenths) FROM credit_ledger WHERE server_id = '${HOST_ID}') AS server,
                  (SELECT count(*) FROM credit_ledger) AS ledger`,
        );
        return { personal: Number(row.personal), server: Number(row.server), ledger: Number(row.ledger) };
      };
      const burst = async (label: string) => {
        await takeCounts(worker);
        await holdLongTimers(`${worker.origin}${CLOCK_PATH}`, true);
        const scheduled = fetch(`${worker.origin}${SCHEDULED_PATH}?cron=${encodeURIComponent(COPY_CRON)}`).then(
          async (response) => {
            await response.arrayBuffer();
            return response.status;
          },
        );
        const transfers = await Promise.all(
          Array.from({ length: BURST_TRANSFERS }, (_, index) =>
            new Promise((done) => setTimeout(done, index * BURST_SPACING_MS)).then(() =>
              request(worker, "/v1/me/credits/transfer", {
                ...ownerAuth,
                method: "POST",
                json: { serverId: HOST_ID, direction: "to_server", credits: 1 },
              }),
            ),
          ),
        );
        const heldWaitsPassed = await passHeldTimers(`${worker.origin}${CLOCK_PATH}`, scheduled);
        await holdLongTimers(`${worker.origin}${CLOCK_PATH}`, false);
        const tickStatus = await scheduled;
        const counts = await takeCounts(worker);
        steps.push({
          phase,
          name: `${label} (cron with ${BURST_TRANSFERS} transfers)`,
          status: tickStatus,
          counts,
          heldWaitsPassed,
        });
        return { tickStatus, statuses: transfers.map((result) => result.status) };
      };
      const spendKept = (
        before: { personal: number; server: number },
        after: { personal: number; server: number },
        statuses: readonly number[],
      ) => {
        const moved = statuses.filter((status) => status === 200).length * 10;
        return (
          statuses.every((status) => status === 200 || status === 409 || status === 429) &&
          after.personal === before.personal - moved &&
          after.server === before.server + moved
        );
      };
      const bypassed = (statement: string) => [
        "UPDATE billing_d1_state SET bypass = 1 WHERE id = 1",
        statement,
        "UPDATE billing_d1_state SET bypass = 0 WHERE id = 1",
      ];

      phase = "write-baseline";
      await switchMode("read");
      await tick("cron */1 (sync mark)");
      const baselineCredits = await step("GET /v1/me/credits (read)", "/v1/me/credits", ownerAuth);
      const baselineActivity = await step("GET /v1/me/credits/activity (read)", "/v1/me/credits/activity", ownerAuth);
      await switchMode("write");
      const preCutoverCredits = await step("GET /v1/me/credits (write, main truth)", "/v1/me/credits", ownerAuth);
      const preCutoverActivity = await step(
        "GET /v1/me/credits/activity (write, main truth)",
        "/v1/me/credits/activity",
        ownerAuth,
      );
      check(
        "write: before the cutover, the balance and activity are the same as in read mode",
        preCutoverCredits.status === 200 &&
          sameJson(preCutoverCredits.body, baselineCredits.body) &&
          sameJson(preCutoverActivity.body, baselineActivity.body),
        { read: baselineCredits.body, write: preCutoverCredits.body },
      );

      phase = "write-verify";
      const injected = `UPDATE credit_ledger SET amount_tenths = amount_tenths + 7
          WHERE entry_id = 'seed:bulk:1'`;
      const restored = `UPDATE credit_ledger SET amount_tenths = amount_tenths - 7
          WHERE entry_id = 'seed:bulk:1'`;
      await sql(worker, "billing", bypassed(injected));
      await tick("cron */1 (cutover, check fails)");
      const refused = await truthState();
      check(
        "write: a difference in the aggregate check stops the cutover and opens the main D1 again",
        refused.billing.truth === "main" &&
          refused.main.closed === 0 &&
          refused.main.enabled === 1 &&
          String(refused.main.last_failure).startsWith("verify:cutover:credit_ledger"),
        refused,
      );
      statusOk(
        "transfer after a stopped cutover",
        (await step("POST /v1/me/credits/transfer", "/v1/me/credits/transfer", transfer)).status,
        200,
      );
      await sql(worker, "billing", bypassed(restored));
      await tick("cron */1 (held after a failed check)");
      const held = await truthState();
      check(
        "write: after a failed check, the cron holds the cutover and keeps the main D1 open until an operator clears the hold",
        held.billing.truth === "main" &&
          held.main.closed === 0 &&
          String(held.billing.hold).startsWith("verify:cutover:credit_ledger"),
        held,
      );
      await sql(worker, "billing", ["UPDATE billing_d1_state SET hold = NULL WHERE id = 1"]);

      phase = "write-cutover";
      const beforeCutover = await balances("main");
      const cutover = await burst("cutover");
      const cutoverState = await truthState();
      truthDatabase = "billing";
      const afterCutover = await balances("billing");
      const cutoverDiff = await diff(worker);
      check(
        "write: the cutover under concurrent transfers loses no spend and makes no double spend",
        cutover.tickStatus === 204 && spendKept(beforeCutover, afterCutover, cutover.statuses),
        { statuses: cutover.statuses, before: beforeCutover, after: afterCutover },
      );
      check(
        "write: after the cutover, BILLING_DB is the truth and the main D1 is closed with no capture",
        cutoverState.billing.truth === "billing" &&
          cutoverState.billing.closed === 0 &&
          cutoverState.billing.reverse === 1 &&
          cutoverState.main.closed === 1 &&
          cutoverState.main.enabled === 0 &&
          cutoverState.main.changes === 0,
        cutoverState,
      );
      check(
        "write: the main D1 keeps no billing row that BILLING_DB does not have",
        Object.values(cutoverDiff).every((entry) => entry.onlyMain === 0 || entry.onlyBilling > 0),
        { ...cutoverDiff },
      );
      const fenced = await sqlError(worker, "main", [
        `INSERT INTO credit_code_limits (key_hash, window_start, count) VALUES ('${"0".repeat(64)}', 1, 1)`,
      ]);
      check(
        "write: the main D1 refuses a billing write with billing_d1_moved",
        fenced.status === 409 && fenced.text.includes("billing_d1_moved"),
        fenced,
      );

      phase = "write";
      const writeStart = steps.length;
      const writeCredits = await step("GET /v1/me/credits (BILLING_DB truth)", "/v1/me/credits", ownerAuth);
      statusOk("credits read", writeCredits.status, 200);
      statusOk(
        "transfer",
        (await step("POST /v1/me/credits/transfer", "/v1/me/credits/transfer", transfer)).status,
        200,
      );
      statusOk(
        "media hold",
        (
          await step("POST /v1/media/jobs (hold, completes)", "/v1/media/jobs", {
            ...ownerAuth,
            method: "POST",
            form: mediaForm(JOB_WRITE_CHARGED, "a blue square"),
          })
        ).status,
        202,
      );
      statusOk(
        "media charge",
        (await step("GET /v1/media/jobs/:id (charge)", `/v1/media/jobs/${JOB_WRITE_CHARGED}`, ownerAuth)).status,
        200,
      );
      statusOk(
        "media hold",
        (
          await step("POST /v1/media/jobs (hold, fails)", "/v1/media/jobs", {
            ...ownerAuth,
            method: "POST",
            form: mediaForm(JOB_WRITE_RELEASED, "please fail"),
          })
        ).status,
        202,
      );
      statusOk(
        "media release",
        (await step("GET /v1/media/jobs/:id (release)", `/v1/media/jobs/${JOB_WRITE_RELEASED}`, ownerAuth)).status,
        200,
      );
      statusOk(
        "redeem personal code",
        (
          await step("POST /v1/me/credits/redeem (personal)", "/v1/me/credits/redeem", {
            ...memberAuth,
            method: "POST",
            json: { code: formatCreditCode(PERSONAL_CODE) },
          })
        ).status,
        200,
      );
      await replayPurchase();
      await sql(worker, "billing", [
        `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${REVERSE_BULK_ROWS})
         INSERT INTO credit_code_limits (key_hash, window_start, count)
         SELECT printf('%064x', i), ${Date.now()}, 1 FROM n`,
      ]);
      const holdTick = await tick("cron */1 (hold)");
      const writeSteps = steps.slice(writeStart);
      const writeRequests = writeSteps.filter((entry) => entry.name !== "cron */1 (hold)");
      check(
        "write: requests send 0 billing reads and 0 billing writes to the main D1",
        writeRequests.every((entry) => entry.counts.main.creditReads === 0 && entry.counts.main.creditWrites === 0) &&
          writeRequests.reduce((total, entry) => total + entry.counts.billing.creditWrites, 0) > 0,
        writeRequests.map((entry) => ({ name: entry.name, main: entry.counts.main, billing: entry.counts.billing })),
      );
      check(
        "write: the cron sends 0 billing or copy statements to the main D1",
        holdTick.status === 204 &&
          holdTick.counts.main.creditReads === 0 &&
          holdTick.counts.main.creditWrites === 0 &&
          holdTick.counts.main.copyWrites === 0,
        holdTick.counts,
      );
      const writeState = await truthState();
      check(
        "write: BILLING_DB keeps its changes in the reverse outbox",
        writeState.billing.truth === "billing" && Number(writeState.billing.reverse_changes) > REVERSE_BULK_ROWS,
        writeState,
      );
      const writeCheck = await checkBillingD1({
        config: configs.config("write"),
        env: null,
        local: true,
        persistTo: state,
      });
      check(
        "write: the check script shows truth billing, settled, and no compare against the frozen main D1",
        writeCheck.truth === "billing" && writeCheck.settled && writeCheck.same === null,
        { truth: writeCheck.truth, settled: writeCheck.settled, same: writeCheck.same },
      );
      const writeFinalCredits = await step("GET /v1/me/credits (write, final)", "/v1/me/credits", ownerAuth);
      const writeFinalActivity = await step(
        "GET /v1/me/credits/activity (write, final)",
        "/v1/me/credits/activity",
        ownerAuth,
      );

      phase = "rollback";
      await switchMode("shadow");
      const shadowMain = await balances("main");
      const shadowBefore = await balances("billing");
      const shadowTransfer = await step(
        "POST /v1/me/credits/transfer (shadow, BILLING_DB is the truth)",
        "/v1/me/credits/transfer",
        transfer,
      );
      const shadowAfter = await balances("billing");
      check(
        "rollback: in shadow mode before the copy back, a transfer uses BILLING_DB and does not change the frozen main D1",
        shadowTransfer.status === 200 &&
          shadowAfter.personal === shadowBefore.personal - 30 &&
          shadowAfter.server === shadowBefore.server + 30 &&
          sameJson(await balances("main"), shadowMain),
        { status: shadowTransfer.status, before: shadowBefore, after: shadowAfter },
      );
      await switchMode("read");
      const frozenMain = await balances("main");
      const truthDown = await balances("billing");
      await control(worker, "all");
      const downTransfer = await step(
        "POST /v1/me/credits/transfer (truth read fails)",
        "/v1/me/credits/transfer",
        transfer,
      );
      const downRead = await step("GET /v1/me/credits (truth read fails)", "/v1/me/credits", ownerAuth);
      await control(worker, "none");
      const afterDownMain = await balances("main");
      const afterDownBilling = await balances("billing");
      check(
        "rollback: with BILLING_DB as the truth and its truth read failing, a request fails and does not use the frozen main D1",
        downTransfer.status >= 500 &&
          downRead.status >= 500 &&
          sameJson(afterDownMain, frozenMain) &&
          sameJson(afterDownBilling, truthDown),
        { transfer: downTransfer.status, read: downRead.status, main: afterDownMain, billing: afterDownBilling },
      );
      const beforeRollback = await balances("billing");
      const rollback = await burst("rollback");
      const rollbackState = await truthState();
      truthDatabase = "main";
      const afterRollback = await balances("main");
      check(
        "rollback: the copy back under concurrent transfers loses no spend and makes no double spend",
        rollback.tickStatus === 204 && spendKept(beforeRollback, afterRollback, rollback.statuses),
        { statuses: rollback.statuses, before: beforeRollback, after: afterRollback },
      );
      check(
        "rollback: the main D1 is the truth again with the same epoch, and BILLING_DB is closed",
        rollbackState.billing.truth === "main" &&
          rollbackState.billing.closed === 1 &&
          rollbackState.billing.reverse === 0 &&
          rollbackState.billing.reverse_changes === 0 &&
          rollbackState.billing.epoch === cutoverState.billing.epoch &&
          rollbackState.billing.backfill_done === BILLING_D1_TABLES.length &&
          rollbackState.main.closed === 0 &&
          rollbackState.main.enabled === 1 &&
          rollbackState.main.epoch === cutoverState.main.epoch,
        rollbackState,
      );
      await tick("cron */1 (copy after rollback)");
      const rollbackDiff = await diff(worker);
      check(
        "rollback: after the next cron run, the two databases have the same rows",
        differences(rollbackDiff) === 0,
        { ...rollbackDiff },
      );
      const misrouted = await sqlError(worker, "billing", bypassed(injected).slice(1, 2));
      check(
        "rollback: BILLING_DB refuses a billing write with billing_d1_moved",
        misrouted.status === 409 && misrouted.text.includes("billing_d1_moved"),
        misrouted,
      );
      await tick("cron */1 (sync mark)");
      const rollbackCredits = await step("GET /v1/me/credits (read after rollback)", "/v1/me/credits", ownerAuth);
      const rollbackActivity = await step(
        "GET /v1/me/credits/activity (read after rollback)",
        "/v1/me/credits/activity",
        ownerAuth,
      );
      await switchMode("compare");
      const compareAfterCredits = await step(
        "GET /v1/me/credits (compare after rollback)",
        "/v1/me/credits",
        ownerAuth,
      );
      const compareAfterActivity = await step(
        "GET /v1/me/credits/activity (compare after rollback)",
        "/v1/me/credits/activity",
        ownerAuth,
      );
      const burstMoved = rollback.statuses.filter((status) => status === 200).length;
      const personalOf = (body: Json) => JSON.stringify(body);
      check(
        "rollback: read and compare modes show the same balance and activity",
        rollbackCredits.status === 200 &&
          sameJson(rollbackCredits.body, compareAfterCredits.body) &&
          sameJson(rollbackActivity.body, compareAfterActivity.body),
        { read: rollbackCredits.body, compare: compareAfterCredits.body },
      );
      check(
        "rollback: with no transfer in the rollback, the balance is the same as in write mode",
        burstMoved > 0 || personalOf(rollbackCredits.body) === personalOf(writeFinalCredits.body),
        { write: writeFinalCredits.body, read: rollbackCredits.body, moved: burstMoved },
      );
      await replayPurchase();
      statusOk(
        "transfer",
        (await step("POST /v1/me/credits/transfer", "/v1/me/credits/transfer", transfer)).status,
        200,
      );
      await tick("cron */1 (copy)");
      const finalDiff = await diff(worker);
      check("rollback: compare mode copies the new writes to BILLING_DB again", differences(finalDiff) === 0, {
        ...finalDiff,
      });
      const compareCheck = await checkBillingD1({
        config: configs.config("compare"),
        env: null,
        local: true,
        persistTo: state,
      });
      check(
        "rollback: the check script shows truth main, the same rows and settled",
        compareCheck.truth === "main" && compareCheck.same === true && compareCheck.settled,
        { truth: compareCheck.truth, settled: compareCheck.settled, differences: compareCheck.differences.length },
      );

      const transferRows = (label: string) => {
        const entry = steps.find((item) => item.phase === label && item.name === "POST /v1/me/credits/transfer");
        return entry ? { main: entry.counts.main, billing: entry.counts.billing } : null;
      };
      const measurements = {
        transferRowsWritten: {
          off: transferRows("off"),
          shadow: transferRows("shadow"),
          write: transferRows("write"),
        },
        writeActivityRead: writeFinalActivity.counts,
        writeHoldTick: holdTick.counts,
        compareReads: compareReads.map((entry) => ({ name: entry.name, billing: entry.counts.billing })),
        displayReads: {
          compare: { credits: compareCredits.counts, activity: compareActivity.counts },
          read: { credits: readCredits.counts, activity: readActivity.counts },
        },
        backfill: {
          ticks: backfillTicks.length,
          mainStatements: sumCounts(backfillTicks, "main", "statements"),
          mainRowsWritten: sumCounts(backfillTicks, "main", "rowsWritten"),
          billingStatements: sumCounts(backfillTicks, "billing", "statements"),
          billingRowsWritten: sumCounts(backfillTicks, "billing", "rowsWritten"),
        },
        shadowCopyTick: shadowTick.counts,
        idleOffTick: offTick.counts,
      };
      return { checks, steps, measurements };
    } finally {
      await stopWorker(worker);
    }
  } finally {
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
  console.log(JSON.stringify(result.measurements, null, 2));
  console.log(`Report: ${reportPath}`);
  if (!passed) process.exitCode = 1;
}

await main();

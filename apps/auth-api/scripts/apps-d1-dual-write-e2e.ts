import { type ChildProcess, spawn } from "node:child_process";
import { createWriteStream, existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { Schema } from "effect";
import { zipSync } from "fflate";
import { APPS_D1_TABLES } from "../src/server/apps-d1-tables";
import { checkAppsD1 } from "./apps-d1-check";
import { freePort } from "./local-ports";
import { holdLongTimers, PROBE_CLOCK_SOURCE, passHeldTimers } from "./probe-clock";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "apps-d1-dual-write");
const KEY_ID = "apps-dual-1";
const HOST_ID = "apps-dual-host";
const OWNER_EMAIL = "apps-dual-owner@example.test";
const RECIPIENT_EMAIL = "apps-dual-recipient@example.test";
const CREATOR_EMAIL = "apps-dual-creator@example.test";
const LATE_CREATOR_EMAIL = "apps-dual-late@example.test";
const ROLLBACK_CREATOR_EMAIL = "apps-dual-rollback@example.test";
const SKILL_ID = "00000000-0000-4000-8000-0000000a9901";
const SKILL_VERSION_ID = "00000000-0000-4000-8000-0000000a9902";
const SKILL_SLUG = "apps-dual-skill";
const LINKED_SITE = "apps-dual-linked-site";
const READDED_HOST_ID = "apps-dual-readded-host";
const READDED_SITE = "apps-dual-readded-site";
const BULK_AUDIT_ROWS = 40;
const BACKFILL_ROWS = 7;
const MAX_BACKFILL_TICKS = 300;
const COPY_CRON = "*/1 * * * *";
const PROBE_MODULE = "apps-dual-probe.js";
const GUARD_MODULE = "apps-dual-guard.js";
const GATEWAY_MODULE = "apps-dual-gateway.js";
const COUNTS_PATH = "/__apps-dual/counts";
const CONTROL_PATH = "/__apps-dual/control";
const SQL_PATH = "/__apps-dual/sql";
const MODE_PATH = "/__apps-dual/mode";
const DIFF_PATH = "/__apps-dual/diff";
const SCHEDULED_PATH = "/__apps-dual/scheduled";
const CLOCK_PATH = "/__apps-dual/clock";
const MIXED_PATH = "/__apps-dual/mixed";
const BUNDLE_PATH = "/__apps-dual/bundle";
const SKILL_BUNDLE_KEY = `skills/${SKILL_ID}/versions/${SKILL_VERSION_ID}.zip`;
const BURST_AGENTS = 4;
const BURST_SPACING_MS = 15;
const MEASURE_AGENT = "apps-dual-measure";

const PROBE_TABLES = APPS_D1_TABLES.map((entry) => ({ name: entry.name, columns: entry.columns }));
const APPS_TABLE_PATTERN = `\\\\b(${APPS_D1_TABLES.map((entry) => entry.name).join("|")})\\\\b`;

const PROBE_SOURCE = `import { env as globalEnv } from "cloudflare:workers";
import worker from "./index.js";
${PROBE_CLOCK_SOURCE}
import { appsD1 } from "./${GUARD_MODULE}";
export * from "./index.js";

const TABLES = ${JSON.stringify(PROBE_TABLES)};
const APPS_TABLES = new RegExp("${APPS_TABLE_PATTERN}", "i");
const CREATORS = "SELECT owner_user_id AS id FROM marketplace_skills UNION SELECT owner_user_id FROM marketplace_agents UNION SELECT owner_user_id FROM agent_templates";
const emptyDatabase = () => ({ statements: 0, truthReads: 0, batches: 0, appsReads: 0, appsWrites: 0, copyWrites: 0, rowsRead: 0, rowsWritten: 0, failed: 0 });
const empty = () => ({ requests: 0, main: emptyDatabase(), apps: emptyDatabase(), blocked: [] });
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

function isAppsTable(sql) {
  return APPS_TABLES.test(sql) && !/\\bapps_d1_/i.test(sql);
}

function isAppsRead(sql) {
  return /^\\s*(SELECT|WITH)\\b/i.test(sql) && isAppsTable(sql);
}

function isAppsWrite(sql) {
  return /^\\s*(INSERT|UPDATE|DELETE|REPLACE)\\b/i.test(sql) && isAppsTable(sql);
}

function isTruthRead(sql) {
  return /^\\s*SELECT truth, closed, reverse, hold, updated_at, synced_at FROM apps_d1_state\\b/i.test(sql);
}

function isCopyWrite(sql) {
  return /^\\s*(INSERT|UPDATE|DELETE|REPLACE)\\b/i.test(sql) && /\\bapps_d1_/i.test(sql);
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
    const { tag, sqls, batch } = described;
    const bucket = counts[tag];
    bucket.statements += sqls.length;
    bucket.truthReads += sqls.filter(isTruthRead).length;
    bucket.appsReads += sqls.filter(isAppsRead).length;
    bucket.appsWrites += sqls.filter(isAppsWrite).length;
    bucket.copyWrites += sqls.filter(isCopyWrite).length;
    if (batch) bucket.batches += 1;
    if (tag === "apps" && failure === "all") {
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
  return { tag: info ? info.tag : "main", sqls: [info ? info.sql : ""], batch: false };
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
      (self, [list]) => (proto === sessionProto && !tags.has(self) ? null : {
        tag: tags.get(self) ?? "main",
        sqls: list.map((statement) => statements.get(statement)?.sql ?? ""),
        batch: true,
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
  if (env.APPS_DB) tags.set(env.APPS_DB, "apps");
  patchPrototypes(env.DB);
  patchPrototypes(env.APPS_DB);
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
  const result = await database
    .prepare("SELECT " + table.columns[0] + " AS k, json_array(" + select + ") AS r FROM " + table.name)
    .all();
  return result.results;
}

async function profileKeys(env) {
  const creators = await env.DB.prepare(CREATORS).all();
  const kept = await env.APPS_DB.prepare("SELECT user_id AS id FROM apps_user_profiles").all();
  return new Set([...creators.results, ...kept.results].map((row) => row.id));
}

async function diff(env) {
  const tables = {};
  const keys = await profileKeys(env);
  for (const table of TABLES) {
    const profiles = table.name === "apps_user_profiles";
    const main = (await tableRows(env.DB, table)).filter((row) => !profiles || keys.has(row.k)).map((row) => row.r).sort();
    const apps = (await tableRows(env.APPS_DB, table)).map((row) => row.r).sort();
    const mainSet = new Set(main);
    const appsSet = new Set(apps);
    tables[table.name] = {
      main: main.length,
      apps: apps.length,
      onlyMain: main.filter((row) => !appsSet.has(row)).length,
      onlyApps: apps.filter((row) => !mainSet.has(row)).length,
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
      return Response.json({ request: env.APPS_D1_MODE ?? null, global: globalEnv.APPS_D1_MODE ?? null });
    }
    if (path === "${SQL_PATH}") {
      const body = await request.json();
      const database = body.database === "apps" ? env.APPS_DB : env.DB;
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
    if (path === "${BUNDLE_PATH}") {
      await env.SKILLS.put(new URL(request.url).searchParams.get("key") ?? "", await request.arrayBuffer());
      return new Response(null, { status: 204 });
    }
    if (path === "${MIXED_PATH}") {
      const body = await request.json();
      const routed = appsD1(env);
      try {
        await quietly(() => routed.batch([routed.prepare(body.apps), env.DB.prepare(body.main)]));
        return Response.json({ ok: true });
      } catch (error) {
        return Response.json({ error: String(error && error.message) }, { status: 409 });
      }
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

const GATEWAY_SOURCE = `export default {
  async fetch() {
    return Response.json({ error: { code: "not_found" } }, { status: 404 });
  },
};
`;

type Mode = "off" | "shadow" | "compare" | "read" | "write";
type Failure = "none" | "all";
type Database = "main" | "apps";

interface Worker {
  process: ChildProcess;
  origin: string;
}

const DatabaseCountsSchema = Schema.Struct({
  statements: Schema.Number,
  truthReads: Schema.Number,
  batches: Schema.Number,
  appsReads: Schema.Number,
  appsWrites: Schema.Number,
  copyWrites: Schema.Number,
  rowsRead: Schema.Number,
  rowsWritten: Schema.Number,
  failed: Schema.Number,
});
const CountsSchema = Schema.Struct({
  requests: Schema.Number,
  main: DatabaseCountsSchema,
  apps: DatabaseCountsSchema,
  blocked: Schema.Array(Schema.String),
});
type Counts = typeof CountsSchema.Type;
const TableDiffSchema = Schema.Struct({
  main: Schema.Number,
  apps: Schema.Number,
  onlyMain: Schema.Number,
  onlyApps: Schema.Number,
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
const decodeModes = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Struct({ request: Schema.NullOr(Schema.String), global: Schema.NullOr(Schema.String) })),
);
const decodeTemplate = Schema.decodeUnknownSync(Schema.fromJsonString(Schema.Struct({ id: Schema.NonEmptyString })));
const decodeUpload = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Struct({ uploadId: Schema.NonEmptyString, site: Schema.Struct({ id: Schema.NonEmptyString }) }),
  ),
);
const decodeTransfer = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Struct({ transferId: Schema.NonEmptyString })),
);
const decodeCreator = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Struct({ creatorName: Schema.NullOr(Schema.String) })),
);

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
    STRIPE_SECRET_KEY: "sk_test_apps_dual_offline",
    STRIPE_WEBHOOK_SECRET: "whsec_apps_dual_offline",
    SKILLS_ADMIN_TOKEN: crypto.randomUUID(),
    SITE_REPORT_HASH_SECRET: crypto.randomUUID(),
    REMOTE_TICKET_KEY_ID: KEY_ID,
    REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({ ...privateJwk, kid: KEY_ID, alg: "ES256" }),
    REMOTE_TICKET_PUBLIC_JWKS: JSON.stringify({ keys: [{ ...publicJwk, kid: KEY_ID, alg: "ES256", use: "sig" }] }),
    REMOTE_AUTH_WEBHOOK_SECRET: crypto.randomUUID(),
    REMOTE_AUTH_WEBHOOK_URL: "",
    REMOTE_AUTH_WEBHOOK_URLS: "",
    BILLING_D1_MODE: "off",
    CATALOG_CACHE: "off",
    APPS_D1_MODE: "off",
    APPS_D1_BACKFILL_ROWS: String(BACKFILL_ROWS),
    APPS_D1_COMPARE_SAMPLE: "1",
    APPS_D1_REPLICA_READS: "off",
    SITE_PUBLISH_ENABLED: "true",
    SITE_COOKIE_ISOLATION_READY: "true",
  };
}

interface RateLimit {
  readonly simple?: { readonly limit: number; readonly period: number };
}

async function prepareConfigs(app: string, vars: Record<string, string>) {
  const modes: readonly Mode[] = ["off", "shadow", "compare", "read", "write"];
  const server = join(app, "dist", "server");
  const built = JSON.parse(await readFile(join(server, "wrangler.json"), "utf8"));
  if (built.main !== "index.js") throw new Error(`Unexpected Worker entry: ${built.main}`);
  const databases: { binding: string; migrations_dir: string }[] = built.d1_databases ?? [];
  for (const binding of ["DB", "APPS_DB"]) {
    if (!databases.some((database) => database.binding === binding)) {
      throw new Error(`The built Worker has no ${binding} binding.`);
    }
  }
  const probe = join(server, PROBE_MODULE);
  const guard = join(server, GUARD_MODULE);
  const directory = await mkdtemp(join(OUT, "config-"));
  const gateway = join(directory, GATEWAY_MODULE);
  const gatewayConfig = join(directory, "gateway.json");
  await run(
    "bun",
    [
      "build",
      "src/server/apps-d1.ts",
      "--target=browser",
      "--format=esm",
      "--external",
      "cloudflare:*",
      "--external",
      "node:*",
      "--outfile",
      guard,
    ],
    app,
  );
  await writeFile(probe, PROBE_SOURCE);
  await writeFile(gateway, GATEWAY_SOURCE);
  const required: string[] = built.secrets?.required ?? [];
  const rateLimits: RateLimit[] = built.ratelimits ?? [];
  const configs = new Map<Mode, string>();
  for (const mode of modes) {
    const config = join(directory, `worker-${mode}.json`);
    const modeVars = { ...vars, APPS_D1_MODE: mode };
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
        ratelimits: rateLimits.map((limit) => ({
          ...limit,
          ...(limit.simple ? { simple: { ...limit.simple, limit: 100_000 } } : {}),
        })),
        vars: { ...built.vars, ...modeVars },
        services: [{ binding: "MEDIA_GATEWAY", service: "openbot-media-gateway" }],
        secrets: { ...built.secrets, required: required.filter((name) => !(name in modeVars)) },
      }),
    );
    configs.set(mode, config);
  }
  await writeFile(
    gatewayConfig,
    JSON.stringify({ name: "openbot-media-gateway", main: gateway, compatibility_date: built.compatibility_date }),
  );
  return {
    config: (mode: Mode) => configs.get(mode) ?? "",
    gatewayConfig,
    cleanup: async () => {
      await rm(probe, { force: true });
      await rm(guard, { force: true });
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

async function control(worker: Worker, failure: Failure): Promise<void> {
  await (await probePost(worker, CONTROL_PATH, { failure })).arrayBuffer();
}

async function expectMode(worker: Worker, mode: Mode): Promise<void> {
  const modes = decodeModes(await (await fetch(`${worker.origin}${MODE_PATH}`)).text());
  if (modes.request !== mode || modes.global !== mode) throw new Error(`The Worker did not take mode ${mode}.`);
}

async function sql(worker: Worker, database: Database, statements: readonly string[]) {
  return decodeSqlResults(await (await probePost(worker, SQL_PATH, { database, statements: [...statements] })).text());
}

async function failedPost(worker: Worker, path: string, body: Json) {
  const response = await fetch(`${worker.origin}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: response.status, text: await response.text() };
}

async function sqlError(worker: Worker, database: Database, statements: readonly string[]) {
  return await failedPost(worker, SQL_PATH, { database, statements: [...statements] });
}

async function one(worker: Worker, database: Database, statement: string): Promise<JsonObject> {
  return (await sql(worker, database, [statement]))[0]?.[0] ?? {};
}

async function diff(worker: Worker): Promise<TableDiffs> {
  return decodeDiffs(await (await fetch(`${worker.origin}${DIFF_PATH}`)).text());
}

function differences(diffs: TableDiffs): number {
  return Object.values(diffs).reduce((total, entry) => total + entry.onlyMain + entry.onlyApps, 0);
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
  email: string;
}

interface RequestInit {
  method?: string;
  token?: string;
  json?: Json;
  form?: FormData;
  body?: string;
  headers?: Readonly<Record<string, string>>;
}

async function request(worker: Worker, path: string, init: RequestInit = {}): Promise<{ status: number; body: Json }> {
  const headers = new Headers(init.headers);
  if (init.token) headers.set("Authorization", `Bearer ${init.token}`);
  if (init.json !== undefined) headers.set("Content-Type", "application/json");
  const response = await fetch(`${worker.origin}${path}`, {
    method: init.method ?? "GET",
    headers,
    ...(init.json !== undefined ? { body: JSON.stringify(init.json) } : {}),
    ...(init.form ? { body: init.form } : {}),
    ...(init.body !== undefined ? { body: init.body } : {}),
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
  return { token: verified.sessionToken, userId: me.id, email };
}

function seedStatements(owner: string, now: number): string[] {
  return [
    `UPDATE users SET name = 'Apps Owner' WHERE id = '${owner}'`,
    `INSERT INTO marketplace_skills(id, slug, owner_user_id, approved_version_id, installs, featured, created_at, updated_at,
       show_creator_avatar, verified)
     VALUES ('${SKILL_ID}', '${SKILL_SLUG}', '${owner}', '${SKILL_VERSION_ID}', 3, 0, ${now}, ${now}, 0, 1)`,
    `INSERT INTO marketplace_skill_versions(id, skill_id, version, name, description, category, status, rejection_note,
       bundle_key, bundle_sha256, files_json, icon_key, created_at, reviewed_at, card_key)
     VALUES ('${SKILL_VERSION_ID}', '${SKILL_ID}', 1, 'Apps dual skill', 'A skill for the apps split check',
       'productivity', 'approved', NULL, '${SKILL_BUNDLE_KEY}', '${"0".repeat(64)}', '["SKILL.md"]', NULL,
       ${now}, ${now}, NULL)`,
    `INSERT INTO hosted_sites(id, user_id, hostname, title, description, framework, spa_fallback, status,
       current_deployment_id, created_at, updated_at, server_id)
     VALUES ('${LINKED_SITE}', '${owner}', 'apps-dual-linked', 'Linked site', 'A site on the server', 'vanilla', 0,
       'active', NULL, ${now}, ${now}, '${HOST_ID}')`,
    `INSERT INTO server_site_limits(server_id, owner_user_id, site_limit, created_at, updated_at)
     VALUES ('${HOST_ID}', '${owner}', 5, ${now}, ${now})`,
    `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${BULK_AUDIT_ROWS})
     INSERT INTO site_audit_log(id, user_id, site_id, operation, created_at)
     SELECT 'apps-dual-audit-' || i, '${owner}', '${LINKED_SITE}', 'seed', ${now} + i FROM n`,
  ];
}

function skillArchive(): Uint8Array {
  const content =
    "---\nname: Apps dual skill\ndescription: A skill for the apps split check\n---\n\n# Apps dual skill\n\nCheck the split.\n";
  return zipSync({ "SKILL.md": new TextEncoder().encode(content) }, { level: 6 });
}

function snapshot(description: string): Json {
  return {
    name: "Sentinel",
    title: "",
    description,
    avatarSeed: "sentinel",
    avatarHue: 150,
    skills: [],
    routines: [],
  };
}

function templateForm(sourceAgentId: string, description: string): FormData {
  const form = new FormData();
  form.set("snapshot", JSON.stringify(snapshot(description)));
  form.set("sourceAgentId", sourceAgentId);
  return form;
}

function sameJson(left: Json, right: Json): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

interface Check {
  name: string;
  passed: boolean;
  detail?: Json;
}

const SITE_BODY = "<!doctype html><title>apps dual</title>";

function sumMain(list: readonly Step[], field: "statements" | "appsReads" | "appsWrites" | "rowsRead" | "rowsWritten") {
  return list.reduce((total, entry) => total + entry.counts.main[field], 0);
}

function sumApps(list: readonly Step[], field: "statements" | "appsReads" | "appsWrites") {
  return list.reduce((total, entry) => total + entry.counts.apps[field], 0);
}

function nonTruthAppsStatements(list: readonly Step[]) {
  return list.reduce((total, entry) => total + entry.counts.apps.statements - entry.counts.apps.truthReads, 0);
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
    for (const binding of ["DB", "APPS_DB"]) {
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
    const switchMode = async (mode: Mode) => {
      await stopWorker(worker);
      worker = await startWorker(app, configs.config(mode), configs.gatewayConfig, state);
      await expectMode(worker, mode);
    };
    try {
      let phase = "setup";
      const step = async (name: string, path: string, init: RequestInit = {}) => {
        await takeCounts(worker);
        const result = await request(worker, path, init);
        const counts = await takeCounts(worker);
        steps.push({ phase, name, status: result.status, counts });
        console.log(
          `[${phase}] ${name.padEnd(52)} ${result.status}  main ${counts.main.statements}/${counts.main.rowsWritten}w  apps ${counts.apps.statements}/${counts.apps.rowsWritten}w`,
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
          `SELECT enabled, epoch, closed, copy_failures, last_failure,
                  (SELECT count(*) FROM apps_d1_changes) AS changes,
                  (SELECT count(*) FROM apps_host_changes) AS host_changes
             FROM apps_d1_capture WHERE id = 1`,
        );
      const truthState = async () => ({
        main: await capture(),
        apps: await one(
          worker,
          "apps",
          `SELECT truth, epoch, closed, bypass, reverse, hold,
                  (SELECT count(*) FROM apps_d1_reverse_changes) AS reverse_changes,
                  (SELECT count(*) FROM apps_d1_backfill WHERE phase = 'done' AND epoch = s.epoch) AS backfill_done
             FROM apps_d1_state s WHERE id = 1`,
        ),
      });
      const backfillUntilDone = async (epoch: number) => {
        const ticks: Step[] = [];
        for (let index = 0; index < MAX_BACKFILL_TICKS; index += 1) {
          await tick("cron */1 (backfill)");
          const last = steps.at(-1);
          if (last) ticks.push(last);
          const done = await one(
            worker,
            "apps",
            `SELECT count(*) AS done FROM apps_d1_backfill WHERE phase = 'done' AND epoch = ${epoch}`,
          );
          if (done.done === APPS_D1_TABLES.length) break;
        }
        return ticks;
      };
      const statusOk = (name: string, status: number, expected: number) =>
        check(`${phase}: ${name} answers ${expected}`, status === expected, { status });
      const bypassed = (statement: string) => [
        "UPDATE apps_d1_state SET bypass = 1 WHERE id = 1",
        statement,
        "UPDATE apps_d1_state SET bypass = 0 WHERE id = 1",
      ];

      const owner = await signIn(worker, OWNER_EMAIL);
      const recipient = await signIn(worker, RECIPIENT_EMAIL);
      const creator = await signIn(worker, CREATOR_EMAIL);
      const registered = await request(worker, "/v2/remote/hosts/register", {
        method: "POST",
        token: owner.token,
        json: { hostId: HOST_ID, name: "Apps dual host", ownerMembershipId: "apps-dual-owner" },
      });
      if (registered.status !== 201) throw new Error(`Host registration answered ${registered.status}.`);
      await sql(worker, "main", seedStatements(owner.userId, Date.now()));
      const bundle = await fetch(`${worker.origin}${BUNDLE_PATH}?key=${encodeURIComponent(SKILL_BUNDLE_KEY)}`, {
        method: "POST",
        body: new Blob([new Uint8Array(skillArchive())]),
      });
      if (bundle.status !== 204) throw new Error(`The skill bundle upload answered ${bundle.status}.`);

      let truthDatabase: Database = "main";
      let siteId: string | null = null;
      let templateId = "";
      let measureRound = 0;

      const publishTemplate = async (session: Session, sourceAgentId: string, description: string, name: string) =>
        await step(name, "/v1/agent-templates/", {
          method: "POST",
          token: session.token,
          form: templateForm(sourceAgentId, description),
        });
      const deploySite = async (label: string) => {
        const started = await step(`POST /v1/sites/ ${label}`, "/v1/sites/", {
          method: "POST",
          token: owner.token,
          headers: { "Idempotency-Key": `apps-dual-${crypto.randomUUID()}` },
          json: {
            title: "Apps dual site",
            description: "A site for the apps split check",
            framework: "vanilla",
            spaFallback: false,
            siteId,
            files: [{ path: "index.html", size: Buffer.byteLength(SITE_BODY), mimeType: "text/html" }],
          },
        });
        if (started.status !== 201) return [started.status];
        const upload = decodeUpload(JSON.stringify(started.body));
        siteId = upload.site.id;
        const put = await step(
          `PUT /v1/sites/uploads/:id/file ${label}`,
          `/v1/sites/uploads/${upload.uploadId}/file?path=index.html`,
          {
            method: "PUT",
            token: owner.token,
            headers: { "Content-Type": "text/html", "Content-Length": String(Buffer.byteLength(SITE_BODY)) },
            body: SITE_BODY,
          },
        );
        const activated = await step(
          `POST /v1/sites/uploads/:id/activate ${label}`,
          `/v1/sites/uploads/${upload.uploadId}/activate`,
          {
            method: "POST",
            token: owner.token,
            headers: { "Idempotency-Key": `apps-dual-${crypto.randomUUID()}` },
          },
        );
        return [started.status, put.status, activated.status];
      };
      const catalogReads = async (label: string) => {
        const list = await step(`GET /v1/skills ${label}`, "/v1/skills");
        const skill = await step(`GET /v1/skills/:id ${label}`, `/v1/skills/${SKILL_ID}`);
        const slug = await step(`GET /v1/skills/slug/:slug ${label}`, `/v1/skills/slug/${SKILL_SLUG}`);
        const agents = await step(`GET /v1/marketplace/agents ${label}`, "/v1/marketplace/agents");
        return { list, skill, slug, agents };
      };
      const routeSet = async () => {
        measureRound += 1;
        const start = steps.length;
        const catalog = await catalogReads("(catalog)");
        const template = await step("GET /v1/agent-templates/:id", `/v1/agent-templates/${templateId}`);
        const sites = await step("GET /v1/sites/?scope=unlinked", "/v1/sites/?scope=unlinked", {
          token: owner.token,
        });
        const mine = await step("GET /v1/skills/mine", "/v1/skills/mine", { token: owner.token });
        const published = await publishTemplate(
          owner,
          MEASURE_AGENT,
          `Measure round ${measureRound}`,
          "POST /v1/agent-templates/ (update)",
        );
        const deployed = await deploySite("(redeploy)");
        const routeSteps = steps.slice(start);
        const statuses = [
          catalog.list.status,
          catalog.skill.status,
          catalog.slug.status,
          catalog.agents.status,
          template.status,
          sites.status,
          mine.status,
          published.status,
          ...deployed,
        ];
        statusOk(
          "every measured route",
          statuses.every((status) => status >= 200 && status < 300) ? 200 : Math.max(...statuses),
          200,
        );
        return { catalog, template, routeSteps };
      };
      const hostRows = async (database: Database) =>
        await one(
          worker,
          database,
          `SELECT (SELECT user_id FROM hosted_sites WHERE id = '${LINKED_SITE}') AS site_user,
                  (SELECT owner_user_id FROM server_site_limits WHERE server_id = '${HOST_ID}') AS limit_owner`,
        );
      const transferHost = async (from: Session, to: Session) => {
        const started = await step(
          "POST /v2/remote/hosts/:id/owner-transfer",
          `/v2/remote/hosts/${HOST_ID}/owner-transfer`,
          {
            method: "POST",
            token: from.token,
            json: { email: to.email },
          },
        );
        if (started.status !== 201) return { started: started.status, accepted: 0 };
        const transfer = decodeTransfer(JSON.stringify(started.body));
        const accepted = await step(
          "POST /v2/remote/owner-transfers/:id/accept",
          `/v2/remote/owner-transfers/${transfer.transferId}/accept`,
          { method: "POST", token: to.token },
        );
        return { started: started.status, accepted: accepted.status };
      };
      const burst = async (label: string, description: string) => {
        await takeCounts(worker);
        await holdLongTimers(`${worker.origin}${CLOCK_PATH}`, true);
        const scheduled = fetch(`${worker.origin}${SCHEDULED_PATH}?cron=${encodeURIComponent(COPY_CRON)}`).then(
          async (response) => {
            await response.arrayBuffer();
            return response.status;
          },
        );
        const writers = [recipient, creator].flatMap((session) =>
          Array.from({ length: BURST_AGENTS }, (_, index) => ({ session, sourceAgentId: `apps-dual-burst-${index}` })),
        );
        const results = await Promise.all(
          writers.map((writer, index) =>
            new Promise((done) => setTimeout(done, index * BURST_SPACING_MS)).then(async () => ({
              ...writer,
              description: `${description} ${index}`,
              result: await request(worker, "/v1/agent-templates/", {
                method: "POST",
                token: writer.session.token,
                form: templateForm(writer.sourceAgentId, `${description} ${index}`),
              }),
            })),
          ),
        );
        const heldWaitsPassed = await passHeldTimers(`${worker.origin}${CLOCK_PATH}`, scheduled);
        await holdLongTimers(`${worker.origin}${CLOCK_PATH}`, false);
        const tickStatus = await scheduled;
        const counts = await takeCounts(worker);
        steps.push({
          phase,
          name: `${label} (cron with ${writers.length} template publishes)`,
          status: tickStatus,
          counts,
          heldWaitsPassed,
        });
        return { tickStatus, results };
      };
      const burstKept = async (database: Database, results: Awaited<ReturnType<typeof burst>>["results"]) => {
        const kept: { status: number; stored: boolean }[] = [];
        for (const entry of results) {
          const row = await one(
            worker,
            database,
            `SELECT snapshot_json FROM agent_templates
              WHERE owner_user_id = '${entry.session.userId}' AND source_agent_id = '${entry.sourceAgentId}'`,
          );
          kept.push({
            status: entry.result.status,
            stored: typeof row.snapshot_json === "string" && row.snapshot_json.includes(entry.description),
          });
        }
        return kept;
      };

      phase = "off";
      await expectMode(worker, "off");
      const offStart = steps.length;
      const firstSite = await deploySite("(new unlinked site)");
      statusOk("first site deploy", Math.max(...firstSite), 201);
      const firstTemplate = await publishTemplate(owner, MEASURE_AGENT, "Measure round 0", "POST /v1/agent-templates/");
      statusOk("template publish", firstTemplate.status, 201);
      templateId = decodeTemplate(JSON.stringify(firstTemplate.body)).id;
      const offRoutes = await routeSet();
      const offTransfer = await transferHost(owner, recipient);
      const offHost = await hostRows("main");
      const offCapture = await capture();
      check(
        "off: an owner transfer moves the server sites on the main D1 at once, with no host change row",
        offTransfer.accepted === 200 &&
          offHost.site_user === recipient.userId &&
          offHost.limit_owner === recipient.userId &&
          offCapture.host_changes === 0,
        { transfer: offTransfer, host: offHost, capture: offCapture },
      );
      const offTick = await tick();
      check("off: the cron answers", offTick.status === 204);
      const offSteps = steps.slice(offStart);
      check(
        "off: requests and the cron send 0 statements to APPS_DB",
        offSteps.every((entry) => entry.counts.apps.statements === 0),
        offSteps.map((entry) => ({ name: entry.name, apps: entry.counts.apps.statements })),
      );
      const offGate = await capture();
      check(
        "off: the capture gate stays closed and no change row is kept",
        offGate.enabled === 0 && offGate.changes === 0,
        offGate,
      );

      phase = "shadow-backfill";
      await switchMode("shadow");
      const backfillTicks = await backfillUntilDone(1);
      const backfillState = (
        await sql(worker, "apps", ["SELECT table_name, phase, copied FROM apps_d1_backfill ORDER BY table_name"])
      )[0];
      const auditBackfill = backfillState?.find((row) => row.table_name === "site_audit_log");
      check(
        "shadow: the backfill copies every table and ends in phase done",
        backfillState?.length === APPS_D1_TABLES.length && backfillState.every((row) => row.phase === "done"),
        backfillState,
      );
      check(
        `shadow: the backfill copies at most ${BACKFILL_ROWS} rows per cron run, over many runs`,
        backfillTicks.length > 2 && Number(auditBackfill?.copied ?? 0) >= BULK_AUDIT_ROWS,
        { ticks: backfillTicks.length, audit: auditBackfill ?? null },
      );
      const backfillDiff = await diff(worker);
      check(
        "shadow: after the backfill, the two databases have the same rows, and APPS_DB keeps only creator profiles",
        differences(backfillDiff) === 0 && backfillDiff.apps_user_profiles?.apps === 1,
        { ...backfillDiff },
      );

      phase = "shadow";
      const shadowStart = steps.length;
      const shadowRoutes = await routeSet();
      const shadowRequests = steps.slice(shadowStart);
      check(
        "shadow: requests send APPS_DB only the cached truth read",
        nonTruthAppsStatements(shadowRequests) === 0,
        shadowRequests.map((entry) => ({ name: entry.name, apps: entry.counts.apps })),
      );
      const shadowTransfer = await transferHost(recipient, owner);
      const queuedHost = await hostRows("main");
      const queued = await capture();
      check(
        "shadow: an owner transfer writes one host change row and leaves the sites to the cron",
        shadowTransfer.accepted === 200 &&
          queued.host_changes === 1 &&
          queuedHost.site_user === recipient.userId &&
          Number(queued.changes) > 0,
        { transfer: shadowTransfer, host: queuedHost, capture: queued },
      );
      const shadowTick = await tick();
      const shadowHost = await hostRows("main");
      const shadowCopiedHost = await hostRows("apps");
      const shadowCapture = await capture();
      const shadowDiff = await diff(worker);
      check(
        "shadow: one cron run applies the owner transfer and copies every apps write",
        shadowTick.status === 204 &&
          shadowHost.site_user === owner.userId &&
          shadowHost.limit_owner === owner.userId &&
          sameJson(shadowCopiedHost, shadowHost) &&
          shadowCapture.host_changes === 0 &&
          shadowCapture.changes === 0 &&
          differences(shadowDiff) === 0,
        { host: shadowHost, apps: shadowCopiedHost, capture: shadowCapture, diff: { ...shadowDiff } },
      );

      phase = "compare";
      await switchMode("compare");
      await sql(worker, "apps", ["DELETE FROM apps_d1_compare_counts", "DELETE FROM apps_d1_compare_pending"]);
      const compareStart = steps.length;
      const compareRoutes = await routeSet();
      const sampled = await one(worker, "apps", "SELECT count(*) AS pending FROM apps_d1_compare_pending");
      check("compare: sampled reads are queued in APPS_DB", Number(sampled.pending) > 0, sampled);
      check(
        "compare: requests send APPS_DB only the truth read and the compare samples",
        steps
          .slice(compareStart)
          .every((entry) => entry.counts.apps.appsReads === 0 && entry.counts.apps.appsWrites === 0),
        steps.slice(compareStart).map((entry) => ({ name: entry.name, apps: entry.counts.apps })),
      );
      await tick("cron */1 (compare)");
      const sameCounts = (
        await sql(worker, "apps", [
          "SELECT table_name, same, different, unsettled, failed FROM apps_d1_compare_counts ORDER BY table_name",
        ])
      )[0];
      const pendingAfter = await one(worker, "apps", "SELECT count(*) AS pending FROM apps_d1_compare_pending");
      check(
        "compare: the sampled reads give the same rows in both databases",
        (sameCounts?.length ?? 0) > 0 &&
          sameCounts?.every((row) => row.different === 0 && row.failed === 0) === true &&
          sameCounts.reduce((total, row) => total + Number(row.same), 0) > 0 &&
          pendingAfter.pending === 0,
        { counts: sameCounts ?? [], pending: pendingAfter.pending ?? null },
      );
      await tick("cron */1 (copy)");
      check("compare: the cron copies the compare-mode writes", differences(await diff(worker)) === 0);

      phase = "read";
      await switchMode("read");
      await tick("cron */1 (sync mark)");
      const synced = await one(worker, "apps", "SELECT synced_at FROM apps_d1_state WHERE id = 1");
      check(
        "read: a cron run that ends with an empty outbox marks APPS_DB as synced",
        typeof synced.synced_at === "number" && synced.synced_at > 0,
        synced,
      );
      const readStart = steps.length;
      const readRoutes = await routeSet();
      const readWrites = steps
        .slice(readStart)
        .filter((entry) => entry.name.startsWith("POST") || entry.name.startsWith("PUT"));
      const readQueued = await capture();
      check(
        "read: apps writes go to the main D1 and its outbox, not to APPS_DB",
        Number(readQueued.changes) > 0 &&
          readWrites.every((entry) => entry.counts.apps.appsWrites === 0) &&
          sumMain(readWrites, "appsWrites") > 0,
        { capture: readQueued, writes: readWrites.map((entry) => ({ name: entry.name, apps: entry.counts.apps })) },
      );
      const compareCatalog = compareRoutes.catalog;
      const readCatalog = await catalogReads("(APPS_DB answers)");
      const catalogEntries = (catalog: typeof readCatalog) => [
        catalog.list,
        catalog.skill,
        catalog.slug,
        catalog.agents,
      ];
      check(
        "read: APPS_DB answers the public catalog reads, and the main D1 gets no catalog read",
        catalogEntries(readCatalog).every(
          (entry) => entry.status === 200 && entry.counts.apps.appsReads > 0 && entry.counts.main.appsReads === 0,
        ),
        catalogEntries(readCatalog).map((entry) => ({ main: entry.counts.main, apps: entry.counts.apps })),
      );
      check(
        "read: the catalog answers are the same as in compare mode",
        catalogEntries(readCatalog).every((entry, index) =>
          sameJson(entry.body, catalogEntries(compareCatalog)[index]?.body ?? null),
        ),
        { compare: compareCatalog.list.body, read: readCatalog.list.body },
      );
      const readMine = await step("GET /v1/skills/mine (owner view)", "/v1/skills/mine", { token: owner.token });
      check(
        "read: owner views stay on the main D1",
        readMine.status === 200 && readMine.counts.apps.appsReads === 0 && readMine.counts.main.appsReads > 0,
        { main: readMine.counts.main, apps: readMine.counts.apps },
      );
      await control(worker, "all");
      const downCatalog = await catalogReads("(APPS_DB down)");
      await control(worker, "none");
      check(
        "read: when APPS_DB fails, the main D1 answers the catalog with the same results",
        catalogEntries(downCatalog).every(
          (entry, index) =>
            entry.status === 200 && sameJson(entry.body, catalogEntries(readCatalog)[index]?.body ?? null),
        ) && catalogEntries(downCatalog).some((entry) => entry.counts.apps.failed > 0),
        catalogEntries(downCatalog).map((entry) => ({ status: entry.status, apps: entry.counts.apps })),
      );
      await tick("cron */1 (copy)");
      const readCopied = await capture();
      const readDiff = await diff(worker);
      check(
        "read: the next cron run copies the writes to APPS_DB",
        readCopied.changes === 0 && differences(readDiff) === 0,
        { capture: readCopied, diff: { ...readDiff } },
      );

      phase = "write-verify";
      await tick("cron */1 (sync mark)");
      await switchMode("write");
      const injected = `UPDATE marketplace_skills SET installs = installs + 7 WHERE id = '${SKILL_ID}'`;
      const restored = `UPDATE marketplace_skills SET installs = installs - 7 WHERE id = '${SKILL_ID}'`;
      await sql(worker, "apps", bypassed(injected));
      await tick("cron */1 (cutover, check fails)");
      const refused = await truthState();
      check(
        "write: a difference in the aggregate check stops the cutover and opens the main D1 again",
        refused.apps.truth === "main" &&
          refused.main.closed === 0 &&
          refused.main.enabled === 1 &&
          String(refused.main.last_failure).startsWith("verify:cutover:marketplace_skills"),
        refused,
      );
      await sql(worker, "apps", bypassed(restored));
      await tick("cron */1 (held after a failed check)");
      const held = await truthState();
      check(
        "write: after a failed check, the cron holds the cutover until an operator clears the hold",
        held.apps.truth === "main" &&
          held.main.closed === 0 &&
          String(held.apps.hold).startsWith("verify:cutover:marketplace_skills"),
        held,
      );
      await sql(worker, "apps", ["UPDATE apps_d1_state SET hold = NULL WHERE id = 1"]);

      phase = "write-cutover";
      const cutover = await burst("cutover", "Cutover burst");
      const cutoverState = await truthState();
      truthDatabase = "apps";
      const cutoverKept = await burstKept(truthDatabase, cutover.results);
      check(
        "write: the cutover under concurrent template publishes keeps every published template",
        cutover.tickStatus === 204 &&
          cutoverKept.every((entry) => entry.status !== 201 || entry.stored) &&
          cutoverKept.some((entry) => entry.status === 201),
        cutoverKept.map((entry) => ({ ...entry })),
      );
      check(
        "write: every template publish in the cutover answers 201",
        cutoverKept.every((entry) => entry.status === 201),
        cutoverKept.map((entry) => entry.status),
      );
      check(
        "write: after the cutover, APPS_DB is the truth and the main D1 is closed with no capture",
        cutoverState.apps.truth === "apps" &&
          cutoverState.apps.closed === 0 &&
          cutoverState.apps.reverse === 1 &&
          cutoverState.main.closed === 1 &&
          cutoverState.main.enabled === 0 &&
          cutoverState.main.changes === 0,
        cutoverState,
      );
      const fenced = await sqlError(worker, "main", [
        "INSERT INTO site_hostname_reservations(hostname, created_at) VALUES ('apps-dual-fenced', 1)",
      ]);
      check(
        "write: the main D1 refuses an apps write with apps_d1_moved",
        fenced.status === 409 && fenced.text.includes("apps_d1_moved"),
        fenced,
      );
      const titleBefore = await one(worker, "apps", `SELECT title FROM hosted_sites WHERE id = '${LINKED_SITE}'`);
      const nameBefore = await one(worker, "main", `SELECT name FROM users WHERE id = '${owner.userId}'`);
      const mixed = await failedPost(worker, MIXED_PATH, {
        apps: `UPDATE hosted_sites SET title = 'mixed' WHERE id = '${LINKED_SITE}'`,
        main: `UPDATE users SET name = 'mixed' WHERE id = '${owner.userId}'`,
      });
      const titleAfter = await one(worker, "apps", `SELECT title FROM hosted_sites WHERE id = '${LINKED_SITE}'`);
      const nameAfter = await one(worker, "main", `SELECT name FROM users WHERE id = '${owner.userId}'`);
      check(
        "write: a batch that mixes an apps statement and a main statement is refused and changes no row",
        mixed.status === 409 &&
          mixed.text.includes("apps_d1_mixed_batch") &&
          sameJson(titleBefore, titleAfter) &&
          sameJson(nameBefore, nameAfter),
        { mixed, title: titleAfter, name: nameAfter },
      );

      phase = "write";
      const writeStart = steps.length;
      const writeRoutes = await routeSet();
      const writeRequests = steps.slice(writeStart);
      check(
        "write: requests send 0 apps reads and 0 apps writes to the main D1",
        writeRequests.every((entry) => entry.counts.main.appsReads === 0 && entry.counts.main.appsWrites === 0) &&
          sumApps(writeRequests, "appsWrites") > 0,
        writeRequests.map((entry) => ({ name: entry.name, main: entry.counts.main, apps: entry.counts.apps })),
      );
      const registerReadded = async () =>
        await step("POST /v2/remote/hosts/register (second host)", "/v2/remote/hosts/register", {
          method: "POST",
          token: owner.token,
          json: { hostId: READDED_HOST_ID, name: "Apps dual second host", ownerMembershipId: "apps-dual-readded" },
        });
      const removeReadded = async () =>
        await step("DELETE /v2/remote/hosts/:id (second host)", `/v2/remote/hosts/${READDED_HOST_ID}`, {
          method: "DELETE",
          token: owner.token,
        });
      const readdedServer = async () =>
        await one(worker, "apps", `SELECT server_id FROM hosted_sites WHERE id = '${READDED_SITE}'`);
      const readdedFirst = await registerReadded();
      const readdedNow = Date.now() - 1_000;
      await sql(worker, "apps", [
        `INSERT INTO hosted_sites(id, user_id, hostname, title, description, framework, spa_fallback, status,
           current_deployment_id, created_at, updated_at, server_id)
         VALUES ('${READDED_SITE}', '${owner.userId}', 'apps-dual-readded', 'Second host site', 'A site on the second host',
           'vanilla', 0, 'active', NULL, ${readdedNow}, ${readdedNow}, '${READDED_HOST_ID}')`,
      ]);
      const readdedRemoved = await removeReadded();
      const readdedQueued = await capture();
      const readdedAgain = await registerReadded();
      const readdedTick = await tick("cron */1 (removal after a new registration)");
      const readdedKept = await readdedServer();
      const readdedLeft = await capture();
      check(
        "write: a queued host removal does not unlink the sites when the owner registered the host again",
        readdedFirst.status === 201 &&
          readdedRemoved.status === 204 &&
          Number(readdedQueued.host_changes) === 1 &&
          readdedAgain.status === 201 &&
          readdedTick.status === 204 &&
          readdedKept.server_id === READDED_HOST_ID &&
          Number(readdedLeft.host_changes) === 0,
        {
          statuses: [readdedFirst.status, readdedRemoved.status, readdedAgain.status, readdedTick.status],
          queued: Number(readdedQueued.host_changes),
          left: Number(readdedLeft.host_changes),
          site: readdedKept,
        },
      );
      const readdedRemovedAgain = await removeReadded();
      const readdedFinalTick = await tick("cron */1 (removal)");
      const readdedUnlinked = await readdedServer();
      check(
        "write: a queued host removal with no new registration unlinks the sites",
        readdedRemovedAgain.status === 204 && readdedFinalTick.status === 204 && readdedUnlinked.server_id === null,
        { statuses: [readdedRemovedAgain.status, readdedFinalTick.status], site: readdedUnlinked },
      );
      const late = await signIn(worker, LATE_CREATOR_EMAIL);
      await step("PATCH /v1/me/profile (late creator)", "/v1/me/profile", {
        method: "PATCH",
        token: late.token,
        json: { name: "Late Creator" },
      });
      const latePublished = await publishTemplate(
        late,
        "apps-dual-late",
        "A late template",
        "POST /v1/agent-templates/ (new creator)",
      );
      const lateTemplate = latePublished.status === 201 ? decodeTemplate(JSON.stringify(latePublished.body)).id : "";
      const lateRead = await step("GET /v1/agent-templates/:id (new creator)", `/v1/agent-templates/${lateTemplate}`);
      check(
        "write: a new creator's profile is copied to APPS_DB before the publish, and the template shows the name",
        latePublished.status === 201 &&
          lateRead.status === 200 &&
          decodeCreator(JSON.stringify(lateRead.body)).creatorName === "Late Creator",
        { publish: latePublished.status, read: lateRead.body },
      );
      await step("PATCH /v1/me/profile (rename)", "/v1/me/profile", {
        method: "PATCH",
        token: late.token,
        json: { name: "Late Creator Renamed" },
      });
      await tick("cron */1 (profile copy)");
      const renamed = await step("GET /v1/agent-templates/:id (after rename)", `/v1/agent-templates/${lateTemplate}`);
      check(
        "write: a creator rename on the main D1 reaches APPS_DB in the next cron run",
        renamed.status === 200 && decodeCreator(JSON.stringify(renamed.body)).creatorName === "Late Creator Renamed",
        renamed.body,
      );
      const writeTransfer = await transferHost(owner, recipient);
      const writeQueued = await capture();
      const writeTick = await tick("cron */1 (host change)");
      const writeHost = await hostRows("apps");
      const writeAfter = await capture();
      check(
        "write: one cron run applies an owner transfer to APPS_DB",
        writeTransfer.accepted === 200 &&
          writeQueued.host_changes === 1 &&
          writeTick.status === 204 &&
          writeHost.site_user === recipient.userId &&
          writeHost.limit_owner === recipient.userId &&
          writeAfter.host_changes === 0,
        { transfer: writeTransfer, queued: writeQueued, host: writeHost, after: writeAfter },
      );
      check(
        "write: the cron sends 0 apps or copy statements to the main D1",
        writeTick.counts.main.appsReads === 0 &&
          writeTick.counts.main.appsWrites === 0 &&
          writeTick.counts.main.copyWrites === 0,
        writeTick.counts,
      );
      const writeCheck = await checkAppsD1({
        config: configs.config("write"),
        env: null,
        local: true,
        persistTo: state,
      });
      check(
        "write: the check script shows truth apps, settled, and no compare against the frozen main D1",
        writeCheck.truth === "apps" && writeCheck.settled && writeCheck.same === null,
        { truth: writeCheck.truth, settled: writeCheck.settled, same: writeCheck.same },
      );
      const writeCatalog = await step("GET /v1/skills (write, final)", "/v1/skills");

      phase = "rollback";
      await switchMode("read");
      const rollbackCreator = await signIn(worker, ROLLBACK_CREATOR_EMAIL);
      await step("PATCH /v1/me/profile (rollback creator)", "/v1/me/profile", {
        method: "PATCH",
        token: rollbackCreator.token,
        json: { name: "Rollback Creator" },
      });
      const rollbackPublished = await publishTemplate(
        rollbackCreator,
        "apps-dual-rollback",
        "A rollback template",
        "POST /v1/agent-templates/ (read, before the drain)",
      );
      const rollbackTemplate =
        rollbackPublished.status === 201 ? decodeTemplate(JSON.stringify(rollbackPublished.body)).id : "";
      const rollbackCreatorRead = await step(
        "GET /v1/agent-templates/:id (read, before the drain)",
        `/v1/agent-templates/${rollbackTemplate}`,
      );
      check(
        "rollback: in read before the drain, a new creator's profile is copied to APPS_DB, and the template shows the name",
        rollbackPublished.status === 201 &&
          rollbackCreatorRead.status === 200 &&
          decodeCreator(JSON.stringify(rollbackCreatorRead.body)).creatorName === "Rollback Creator",
        { publish: rollbackPublished.status, read: rollbackCreatorRead.body },
      );
      const rollback = await burst("rollback", "Rollback burst");
      const rollbackState = await truthState();
      truthDatabase = "main";
      const rollbackKept = await burstKept(truthDatabase, rollback.results);
      check(
        "rollback: the copy back under concurrent template publishes keeps every published template",
        rollback.tickStatus === 204 &&
          rollbackKept.every((entry) => entry.status !== 201 || entry.stored) &&
          rollbackKept.some((entry) => entry.status === 201),
        rollbackKept.map((entry) => ({ ...entry })),
      );
      check(
        "rollback: the main D1 is the truth again with the same epoch, and APPS_DB is closed",
        rollbackState.apps.truth === "main" &&
          rollbackState.apps.closed === 1 &&
          rollbackState.apps.reverse === 0 &&
          rollbackState.apps.reverse_changes === 0 &&
          rollbackState.apps.epoch === cutoverState.apps.epoch &&
          rollbackState.main.closed === 0 &&
          rollbackState.main.enabled === 1,
        rollbackState,
      );
      const rolledBackHost = await hostRows("main");
      check(
        "rollback: the owner transfer made in write mode is on the main D1",
        rolledBackHost.site_user === recipient.userId && rolledBackHost.limit_owner === recipient.userId,
        rolledBackHost,
      );
      const rolledBackTemplate = await step(
        "GET /v1/agent-templates/:id (after rollback)",
        `/v1/agent-templates/${lateTemplate}`,
      );
      check(
        "rollback: a template published in write mode is on the main D1 with its creator name",
        rolledBackTemplate.status === 200 &&
          decodeCreator(JSON.stringify(rolledBackTemplate.body)).creatorName === "Late Creator Renamed" &&
          rolledBackTemplate.counts.main.appsReads > 0,
        rolledBackTemplate.body,
      );
      await tick("cron */1 (copy after rollback)");
      const rollbackDiff = await diff(worker);
      check(
        "rollback: after the next cron run, the two databases have the same rows",
        differences(rollbackDiff) === 0,
        {
          ...rollbackDiff,
        },
      );
      const misrouted = await sqlError(worker, "apps", [restored]);
      check(
        "rollback: APPS_DB refuses an apps write with apps_d1_moved",
        misrouted.status === 409 && misrouted.text.includes("apps_d1_moved"),
        misrouted,
      );
      await tick("cron */1 (sync mark)");
      const rollbackCatalog = await step("GET /v1/skills (read after rollback)", "/v1/skills");
      check(
        "rollback: the catalog is the same as in write mode",
        rollbackCatalog.status === 200 && sameJson(rollbackCatalog.body, writeCatalog.body),
        { write: writeCatalog.body, read: rollbackCatalog.body },
      );
      const rollbackCheck = await checkAppsD1({
        config: configs.config("read"),
        env: null,
        local: true,
        persistTo: state,
      });
      check(
        "rollback: the check script shows truth main, the same rows and settled",
        rollbackCheck.truth === "main" && rollbackCheck.same === true && rollbackCheck.settled,
        { truth: rollbackCheck.truth, settled: rollbackCheck.settled, differences: rollbackCheck.differences.length },
      );

      phase = "off-again";
      await switchMode("off");
      const offAgainStart = steps.length;
      await tick();
      const offAgainRoutes = await routeSet();
      await tick();
      const offAgainSteps = steps.slice(offAgainStart);
      const closed = await capture();
      check(
        "off again: the cron closes the gate, and requests and the cron send 0 statements to APPS_DB",
        closed.enabled === 0 &&
          closed.changes === 0 &&
          offAgainSteps.every((entry) => entry.counts.apps.statements === 0),
        { capture: closed, apps: offAgainSteps.map((entry) => entry.counts.apps.statements) },
      );

      const perRoute = (list: readonly Step[]) =>
        list.map((entry) => ({
          route: entry.name,
          status: entry.status,
          mainStatements: entry.counts.main.statements,
          mainAppsQueries: entry.counts.main.appsReads + entry.counts.main.appsWrites,
          mainRowsRead: entry.counts.main.rowsRead,
          mainRowsWritten: entry.counts.main.rowsWritten,
          appsStatements: entry.counts.apps.statements,
        }));
      const modeRoutes = {
        off: offRoutes.routeSteps,
        shadow: shadowRoutes.routeSteps,
        compare: compareRoutes.routeSteps,
        read: readRoutes.routeSteps,
        write: writeRoutes.routeSteps,
      };
      const offTotal = sumMain(modeRoutes.off, "statements");
      const offApps = sumMain(modeRoutes.off, "appsReads") + sumMain(modeRoutes.off, "appsWrites");
      const mainPrimarySaved = Object.fromEntries(
        Object.entries(modeRoutes).map(([mode, list]) => [
          mode,
          {
            mainStatements: sumMain(list, "statements"),
            mainStatementsSaved: offTotal - sumMain(list, "statements"),
            mainAppsQueries: sumMain(list, "appsReads") + sumMain(list, "appsWrites"),
            mainAppsQueriesSaved: offApps - sumMain(list, "appsReads") - sumMain(list, "appsWrites"),
            mainRowsWritten: sumMain(list, "rowsWritten"),
            appsStatements: list.reduce((total, entry) => total + entry.counts.apps.statements, 0),
          },
        ]),
      );
      const measurements = {
        routes: Object.fromEntries(Object.entries(modeRoutes).map(([mode, list]) => [mode, perRoute(list)])),
        mainPrimarySaved,
        offAgain: perRoute(offAgainRoutes.routeSteps),
        backfill: {
          ticks: backfillTicks.length,
          mainStatements: sumMain(backfillTicks, "statements"),
          appsStatements: backfillTicks.reduce((total, entry) => total + entry.counts.apps.statements, 0),
        },
        shadowCopyTick: shadowTick.counts,
        writeHostTick: writeTick.counts,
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
  console.log(JSON.stringify(result.measurements.mainPrimarySaved, null, 2));
  console.log(`Report: ${reportPath}`);
  if (!passed) process.exitCode = 1;
}

await main();

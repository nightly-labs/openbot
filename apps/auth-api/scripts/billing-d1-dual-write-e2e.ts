import { type ChildProcess, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { join, resolve } from "node:path";
import { formatCreditCode } from "@openbot/contracts/credits";
import { Schema } from "effect";
import { BILLING_D1_TABLES } from "../src/server/billing-d1-tables";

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
const JOB_CHARGED = "00000000-0000-4000-8000-00000000d0de";
const JOB_RELEASED = "00000000-0000-4000-8000-0000000fd11e";

const PROBE_TABLES = BILLING_D1_TABLES.map((entry) => ({ name: entry.name, columns: entry.columns }));

const PROBE_SOURCE = `import { env as globalEnv } from "cloudflare:workers";
import worker from "./index.js";
export * from "./index.js";

const TABLES = ${JSON.stringify(PROBE_TABLES)};
const emptyDatabase = () => ({ statements: 0, batches: 0, rowsRead: 0, rowsWritten: 0, failed: 0 });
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

function failing(tag, sqls) {
  if (tag !== "billing") return false;
  if (failure === "all") return true;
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
    const { tag, sqls, batch } = describe(this, args);
    const bucket = counts[tag];
    bucket.statements += sqls.length;
    if (batch) bucket.batches += 1;
    if (failing(tag, sqls)) {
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
      (self, [list]) => ({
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
      const results = await quietly(() => database.batch(body.statements.map((sql) => database.prepare(sql))));
      return Response.json(results.map((result) => result.results ?? []));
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

type Mode = "off" | "shadow" | "compare";
type Failure = "none" | "copy" | "all";

interface Worker {
  process: ChildProcess;
  origin: string;
}

const DatabaseCountsSchema = Schema.Struct({
  statements: Schema.Number,
  batches: Schema.Number,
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
    STRIPE_WEBHOOK_SECRET: "whsec_billing_dual_offline",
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

async function prepareConfigs(app: string, vars: Record<string, string>) {
  const modes: readonly Mode[] = ["off", "shadow", "compare"];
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
  const configs = new Map<Mode, string>();
  for (const mode of modes) {
    const config = join(directory, `worker-${mode}.json`);
    const modeVars = { ...vars, BILLING_D1_MODE: mode };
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
      await rm(directory, { recursive: true, force: true });
    },
  };
}

async function startWorker(app: string, config: string, gatewayConfig: string, state: string): Promise<Worker> {
  const port = await freePort();
  const inspectorPort = await freePort();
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
}

interface Session {
  token: string;
  userId: string;
}

async function request(
  worker: Worker,
  path: string,
  init: { method?: string; token?: string; json?: Json; form?: FormData } = {},
): Promise<{ status: number; body: Json }> {
  const headers = new Headers();
  if (init.token) headers.set("Authorization", `Bearer ${init.token}`);
  if (init.json !== undefined) headers.set("Content-Type", "application/json");
  const response = await fetch(`${worker.origin}${path}`, {
    method: init.method ?? "GET",
    headers,
    ...(init.json !== undefined ? { body: JSON.stringify(init.json) } : {}),
    ...(init.form ? { body: init.form } : {}),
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

interface Check {
  name: string;
  passed: boolean;
  detail?: Json;
}

function sumCounts(list: readonly Counts[], database: "main" | "billing", field: "statements" | "rowsWritten") {
  return list.reduce((total, entry) => total + entry[database][field], 0);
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
    const switchMode = async (mode: Mode) => {
      await stopWorker(worker);
      worker = await startWorker(app, configs.config(mode), configs.gatewayConfig, state);
      await expectMode(worker, mode);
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
        return result;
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
      const offTick = await tick();
      check("off: the cron answers", offTick.status === 204);
      const offSteps = steps.slice(offStart);
      check(
        "off: 0 BILLING_DB statements on requests and the cron",
        sumCounts(
          offSteps.map((entry) => entry.counts),
          "billing",
          "statements",
        ) === 0,
        offSteps.map((entry) => ({ name: entry.name, billing: entry.counts.billing.statements })),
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
      const shadowRequests = steps.slice(shadowStart);
      check(
        "shadow: requests send 0 statements to BILLING_DB",
        sumCounts(
          shadowRequests.map((entry) => entry.counts),
          "billing",
          "statements",
        ) === 0,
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

      phase = "compare";
      await sql(worker, "billing", ["DELETE FROM billing_d1_compare_counts", "DELETE FROM billing_d1_compare_pending"]);
      const compareStart = steps.length;
      statusOk("credits read", (await step("GET /v1/me/credits", "/v1/me/credits", ownerAuth)).status, 200);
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

      phase = "off-again";
      await switchMode("off");
      const closeTick = await tick();
      await step("POST /v1/me/credits/transfer", "/v1/me/credits/transfer", transfer);
      const closeTick2 = await tick();
      const closedCapture = await capture();
      check(
        "off again: the cron closes the gate, deletes the outbox, and sends 0 BILLING_DB statements",
        closedCapture.enabled === 0 &&
          closedCapture.changes === 0 &&
          closeTick.counts.billing.statements === 0 &&
          closeTick2.counts.billing.statements === 0 &&
          sumCounts(
            steps.filter((entry) => entry.phase === "off-again").map((entry) => entry.counts),
            "billing",
            "statements",
          ) === 0,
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

      const transferRows = (label: string) => {
        const entry = steps.find((item) => item.phase === label && item.name === "POST /v1/me/credits/transfer");
        return entry ? { main: entry.counts.main, billing: entry.counts.billing } : null;
      };
      const measurements = {
        transferRowsWritten: {
          off: transferRows("off"),
          shadow: transferRows("shadow"),
        },
        compareReads: compareReads.map((entry) => ({ name: entry.name, billing: entry.counts.billing })),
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

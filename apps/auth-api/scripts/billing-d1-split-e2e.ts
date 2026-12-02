import { type ChildProcess, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { formatCreditCode } from "@openbot/contracts/credits";
import { Schema } from "effect";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "billing-d1-split");
const KEY_ID = "billing-split-1";
const HOST_ID = "billing-split-host";
const OWNER_EMAIL = "billing-split-owner@example.test";
const MEMBER_EMAIL = "billing-split-member@example.test";
const PERSONAL_CODE = "AAAABBBBCCCCDDDD";
const SERVER_CODE = "EEEEFFFFGGGGHHHH";
const DAY_MS = 24 * 60 * 60 * 1_000;
const UUID_PATTERN = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;
const PROBE_MODULE = "billing-split-probe.js";
const GATEWAY_MODULE = "billing-split-gateway.js";
const PROBE_PATH = "/__billing-split/counts";
const SCHEDULED_CRON = "*/5 * * * *";
const SCHEDULED_PATH = "/__billing-split/scheduled";
const JOB_CHARGED = "00000000-0000-4000-8000-00000000c0de";
const JOB_RELEASED = "00000000-0000-4000-8000-0000000fa11e";

const PROBE_SOURCE = `import worker from "./index.js";
export * from "./index.js";

const empty = () => ({ requests: 0, statements: 0, batches: 0, reads: 0, writes: 0, blocked: [] });
let counts = empty();
const pending = new Set();
const statements = new WeakMap();
let depth = 0;
let patched = false;
const directFetch = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (url.hostname === "127.0.0.1" || url.hostname === "localhost") return directFetch(input, init);
  counts.blocked.push(url.host);
  return Promise.resolve(Response.json({ error: { code: "blocked", message: "blocked" } }, { status: 503 }));
};

function track(value) {
  if (!value || typeof value.then !== "function") return value;
  const settled = Promise.resolve(value).then(() => undefined, () => undefined);
  pending.add(settled);
  settled.then(() => pending.delete(settled));
  return value;
}

function count(statement) {
  const sql = statements.get(statement) ?? "";
  counts.statements += 1;
  if (/^\\s*(select|with|pragma)\\b/i.test(sql) && !/\\b(insert|update|delete|replace)\\b/i.test(sql)) counts.reads += 1;
  else counts.writes += 1;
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

function patchDatabase(database) {
  if (patched || !database) return;
  patched = true;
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
      counts.batches += 1;
      for (const statement of list) count(statement);
    });
  }
  const bind = statementProto.bind;
  statementProto.bind = function (...values) {
    const bound = bind.apply(this, values);
    statements.set(bound, statements.get(this));
    return bound;
  };
  for (const method of ["first", "all", "run", "raw"]) {
    statementProto[method] = guarded(statementProto[method], (self) => count(self));
  }
}

async function settle() {
  while (pending.size > 0) await Promise.all([...pending]);
}

export default {
  ...worker,
  async fetch(request, env, ctx) {
    patchDatabase(env.DB);
    if (new URL(request.url).pathname === "${PROBE_PATH}") {
      await settle();
      const result = counts;
      counts = empty();
      return Response.json(result);
    }
    if (new URL(request.url).pathname === "${SCHEDULED_PATH}") {
      counts.requests += 1;
      const cron = new URL(request.url).searchParams.get("cron") ?? "";
      const waits = [];
      await worker.scheduled(
        { cron, scheduledTime: Date.now(), noRetry() {} },
        env,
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
    return worker.fetch(request, env, context);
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

interface Options {
  before: string | null;
  build: boolean;
}

function readOptions(argv: readonly string[]): Options {
  const before = argv.find((argument) => argument.startsWith("--before="))?.slice("--before=".length) ?? null;
  return { before, build: !argv.includes("--no-build") };
}

interface Build {
  label: string;
  app: string;
}

interface Worker {
  process: ChildProcess;
  origin: string;
  config: string;
  state: string;
  app: string;
}

const CountsSchema = Schema.Struct({
  requests: Schema.Number,
  statements: Schema.Number,
  batches: Schema.Number,
  reads: Schema.Number,
  writes: Schema.Number,
  blocked: Schema.Array(Schema.String),
});
type Counts = typeof CountsSchema.Type;
const decodeCounts = Schema.decodeUnknownSync(Schema.fromJsonString(CountsSchema));
const decodeEmailStarted = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Struct({ challengeId: Schema.NonEmptyString, developmentCode: Schema.NonEmptyString })),
);
const decodeEmailVerified = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Struct({ sessionToken: Schema.NonEmptyString })),
);
const decodeMe = Schema.decodeUnknownSync(Schema.fromJsonString(Schema.Struct({ id: Schema.NonEmptyString })));
type Json = Schema.Json;
type JsonObject = Schema.JsonObject;

const decodeRows = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Array(Schema.Struct({ results: Schema.Array(Schema.Record(Schema.String, Schema.Json)) })),
  ),
);
const decodeJson = Schema.decodeUnknownSync(Schema.fromJsonString(Schema.Json));
const decodeHolds = Schema.decodeUnknownSync(
  Schema.Array(Schema.Struct({ job_id: Schema.String, status: Schema.String })),
);
const decodeWallets = Schema.decodeUnknownSync(
  Schema.Array(Schema.Struct({ wallet: Schema.String, ledger_tenths: Schema.Number })),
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
    STRIPE_SECRET_KEY: "sk_test_billing_split_offline",
    STRIPE_WEBHOOK_SECRET: "whsec_billing_split_offline",
    SKILLS_ADMIN_TOKEN: crypto.randomUUID(),
    SITE_REPORT_HASH_SECRET: crypto.randomUUID(),
    REMOTE_TICKET_KEY_ID: KEY_ID,
    REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({ ...privateJwk, kid: KEY_ID, alg: "ES256" }),
    REMOTE_TICKET_PUBLIC_JWKS: JSON.stringify({ keys: [{ ...publicJwk, kid: KEY_ID, alg: "ES256", use: "sig" }] }),
    REMOTE_AUTH_WEBHOOK_SECRET: crypto.randomUUID(),
    REMOTE_AUTH_WEBHOOK_URL: "",
    REMOTE_AUTH_WEBHOOK_URLS: "",
  };
}

async function prepareConfigs(app: string, vars: Record<string, string>) {
  const server = join(app, "dist", "server");
  const built = JSON.parse(await readFile(join(server, "wrangler.json"), "utf8"));
  if (built.main !== "index.js") throw new Error(`Unexpected Worker entry: ${built.main}`);
  const probe = join(server, PROBE_MODULE);
  const directory = await mkdtemp(join(OUT, "config-"));
  const gateway = join(directory, GATEWAY_MODULE);
  const config = join(directory, "worker.json");
  const gatewayConfig = join(directory, "gateway.json");
  await writeFile(probe, PROBE_SOURCE);
  await writeFile(gateway, GATEWAY_SOURCE);
  const required: string[] = built.secrets?.required ?? [];
  await writeFile(
    config,
    JSON.stringify({
      ...built,
      main: probe,
      assets: { ...built.assets, directory: resolve(server, built.assets.directory) },
      d1_databases: built.d1_databases.map((database: { migrations_dir: string }) => ({
        ...database,
        migrations_dir: resolve(server, database.migrations_dir),
      })),
      vars: { ...built.vars, ...vars },
      services: [{ binding: "MEDIA_GATEWAY", service: "openbot-media-gateway" }],
      secrets: { ...built.secrets, required: required.filter((name) => !(name in vars)) },
    }),
  );
  await writeFile(
    gatewayConfig,
    JSON.stringify({ name: "openbot-media-gateway", main: gateway, compatibility_date: built.compatibility_date }),
  );
  return {
    config,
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
    if (ready) return { process: child, origin, config, state, app };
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

async function takeCounts(worker: Worker): Promise<Counts> {
  return decodeCounts(await (await fetch(`${worker.origin}${PROBE_PATH}`)).text());
}

async function d1(worker: Worker, args: readonly string[]): Promise<string> {
  return await run(
    "bunx",
    ["wrangler", "d1", "execute", "DB", "--local", "--persist-to", worker.state, "--config", worker.config, ...args],
    worker.app,
    { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" },
  );
}

async function query(worker: Worker, sql: string): Promise<readonly JsonObject[]> {
  const output = await d1(worker, ["--json", "--command", sql]);
  return decodeRows(output.slice(output.indexOf("["))).flatMap((entry) => entry.results);
}

interface Step {
  name: string;
  status: number;
  counts: Counts;
  body: Json;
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

async function seedSql(owner: string, member: string, now: number): Promise<string> {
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
  return `
INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at)
VALUES ('billing-split-member', '${HOST_ID}', '${member}', 'member', 'active', ${now}, ${now});
INSERT INTO credit_ledger(entry_id, user_id, server_id, amount_tenths, kind, actor_user_id, reference, created_at)
VALUES ('seed:owner:1', '${owner}', NULL, 5000, 'grant', NULL, 'seed', ${old}),
       ('seed:owner:2', '${owner}', NULL, -400, 'expiry', NULL, 'seed', ${old + DAY_MS}),
       ('seed:member:1', '${member}', NULL, 300, 'grant', NULL, 'seed', ${old}),
       ('seed:server:1', NULL, '${HOST_ID}', 2000, 'grant', NULL, 'seed', ${old + 3_600_000});
INSERT INTO credit_codes(code_id, code_hash, credits_tenths, max_redemptions, grant_days, expires_at, note, campaign, created_at)
VALUES ('billing-split-personal', '${await hexSha256(PERSONAL_CODE)}', 250, 5, 30, NULL, 'split personal', 'split', ${now}),
       ('billing-split-server', '${await hexSha256(SERVER_CODE)}', 120, 5, 30, NULL, 'split server', 'split', ${now});
INSERT INTO credit_media_models(model_id, upstream_id, kind, name, maker, variant, position, enabled, specs, upstream_params, updated_at)
VALUES ('image-one', 'up-image-1', 'image', 'Image One', 'Maker', NULL, 1, 1, '${JSON.stringify(image)}', '{}', 1);
INSERT INTO credit_media_prices(model_id, resolution, unit, credits, silent_credits, updated_at)
VALUES ('image-one', '', 'item', 1.5, NULL, 1);
`;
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

function keptUuid(id: string): string {
  return id === JOB_CHARGED || id === JOB_RELEASED ? id : "<uuid>";
}

function normalized(value: Json, names: ReadonlyMap<string, string>): Json {
  if (typeof value === "string") return names.get(value) ?? value.replace(UUID_PATTERN, keptUuid);
  if (typeof value === "number") return value > 1_000_000_000_000 ? "<time>" : value;
  if (Array.isArray(value)) return value.map((item) => normalized(item, names));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, normalized(item, names)]));
  }
  return value;
}

async function scenario(build: Build) {
  const state = join(OUT, `state-${build.label}`);
  await rm(state, { recursive: true, force: true });
  const configs = await prepareConfigs(build.app, await testVars());
  try {
    await run(
      "bunx",
      ["wrangler", "d1", "migrations", "apply", "DB", "--local", "--persist-to", state, "--config", configs.config],
      build.app,
      { ...process.env, CI: "1" },
    );
    const worker = await startWorker(build.app, configs.config, configs.gatewayConfig, state);
    try {
      const owner = await signIn(worker, OWNER_EMAIL);
      const member = await signIn(worker, MEMBER_EMAIL);
      const registered = await request(worker, "/v2/remote/hosts/register", {
        method: "POST",
        token: owner.token,
        json: { hostId: HOST_ID, name: "Billing split host", ownerMembershipId: "billing-split-owner" },
      });
      if (registered.status !== 201) throw new Error(`Host registration answered ${registered.status}.`);
      const seedFile = join(OUT, `seed-${build.label}.sql`);
      await writeFile(seedFile, await seedSql(owner.userId, member.userId, Date.now()));
      await d1(worker, ["--file", seedFile]);
      const names = new Map([
        [owner.userId, "<owner>"],
        [member.userId, "<member>"],
      ]);
      const steps: Step[] = [];
      const step = async (name: string, path: string, init: Parameters<typeof request>[2] = {}) => {
        await takeCounts(worker);
        const result = await request(worker, path, init);
        const counts = await takeCounts(worker);
        steps.push({ name, status: result.status, counts, body: normalized(result.body, names) });
        console.log(
          `[${build.label}] ${name.padEnd(48)} ${result.status}  D1 ${counts.statements} (batches ${counts.batches})`,
        );
        return result;
      };
      const ownerAuth = { token: owner.token };
      const memberAuth = { token: member.token };
      await step("GET /v1/me/credits (owner)", "/v1/me/credits", ownerAuth);
      await step("GET /v1/me/credits (member)", "/v1/me/credits", memberAuth);
      await step("POST /v1/me/credits/redeem (personal)", "/v1/me/credits/redeem", {
        ...ownerAuth,
        method: "POST",
        json: { code: formatCreditCode(PERSONAL_CODE) },
      });
      await step("POST /v1/me/credits/redeem (server, member)", "/v1/me/credits/redeem", {
        ...memberAuth,
        method: "POST",
        json: { code: formatCreditCode(SERVER_CODE), serverId: HOST_ID },
      });
      await step("POST /v1/me/credits/redeem (server, not member)", "/v1/me/credits/redeem", {
        ...ownerAuth,
        method: "POST",
        json: { code: formatCreditCode(SERVER_CODE), serverId: "billing-split-other" },
      });
      await step("POST /v1/me/credits/transfer (to server)", "/v1/me/credits/transfer", {
        ...ownerAuth,
        method: "POST",
        json: { serverId: HOST_ID, direction: "to_server", credits: 30 },
      });
      await step("POST /v1/me/credits/transfer (member refused)", "/v1/me/credits/transfer", {
        ...memberAuth,
        method: "POST",
        json: { serverId: HOST_ID, direction: "to_personal", credits: 5 },
      });
      await step("GET /v1/media/balance (owner)", "/v1/media/balance", ownerAuth);
      await step("POST /v1/media/jobs (hold, completes)", "/v1/media/jobs", {
        ...ownerAuth,
        method: "POST",
        form: mediaForm(JOB_CHARGED, "a red square"),
      });
      await step("GET /v1/media/jobs/:id (charge)", `/v1/media/jobs/${JOB_CHARGED}`, ownerAuth);
      await step("POST /v1/media/jobs (hold, fails)", "/v1/media/jobs", {
        ...ownerAuth,
        method: "POST",
        form: mediaForm(JOB_RELEASED, "please fail"),
      });
      await step("GET /v1/media/jobs/:id (release)", `/v1/media/jobs/${JOB_RELEASED}`, ownerAuth);
      await step("GET /v1/me/credits/activity (owner)", "/v1/me/credits/activity", ownerAuth);
      await step("GET /v1/me/credits/activity (member)", "/v1/me/credits/activity", memberAuth);
      await step("GET /v1/me/license (owner)", "/v1/me/license", ownerAuth);
      await step("GET /v2/remote/hosts (entitlement)", "/v2/remote/hosts", ownerAuth);
      const beforeFold = await step("GET /v1/me/credits (owner, before cron)", "/v1/me/credits", ownerAuth);
      await takeCounts(worker);
      const cron = await fetch(`${worker.origin}${SCHEDULED_PATH}?cron=${encodeURIComponent(SCHEDULED_CRON)}`);
      await cron.arrayBuffer();
      const cronCounts = await takeCounts(worker);
      const afterFold = await step("GET /v1/me/credits (owner, after cron)", "/v1/me/credits", ownerAuth);
      await step("GET /v1/me/credits (member, after cron)", "/v1/me/credits", memberAuth);
      const rows = async (sql: string): Promise<Json> =>
        (await query(worker, sql))
          .map((row) => normalized(row, names))
          .toSorted((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right)));
      const data = [
        {
          name: "ledger",
          rows: await rows(
            `SELECT COALESCE(user_id, server_id) AS wallet, kind, amount_tenths, actor_user_id FROM credit_ledger
            ORDER BY wallet, kind, amount_tenths, actor_user_id`,
          ),
        },
        {
          name: "balances",
          rows: await rows(
            `SELECT COALESCE(user_id, server_id) AS wallet, SUM(amount_tenths) AS tenths FROM credit_ledger
            GROUP BY wallet ORDER BY wallet`,
          ),
        },
        {
          name: "holds",
          rows: await rows(
            `SELECT job_id, COALESCE(user_id, server_id) AS wallet, actor_user_id, credits_tenths, charged_tenths, status,
                  outcome FROM credit_holds ORDER BY job_id`,
          ),
        },
        {
          name: "grants",
          rows: await rows(
            `SELECT COALESCE(user_id, server_id) AS wallet, source, scope, credits_tenths, remaining_tenths, status
             FROM credit_grants ORDER BY wallet, source, credits_tenths`,
          ),
        },
        {
          name: "redemptions",
          rows: await rows("SELECT code_id, user_id, server_id FROM credit_code_redemptions ORDER BY code_id, user_id"),
        },
        { name: "welcomeInboxes", rows: await rows("SELECT user_id FROM credit_welcome_inboxes ORDER BY user_id") },
      ];
      const hasSnapshots =
        (
          await query(
            worker,
            "SELECT COUNT(*) AS count FROM sqlite_master WHERE name = 'credit_balance_snapshot_state'",
          )
        )[0]?.count === 1;
      const snapshot = hasSnapshots
        ? {
            state: await rows("SELECT through_at FROM credit_balance_snapshot_state"),
            wallets: await rows(
              `SELECT COALESCE(user_id, server_id) AS wallet, ledger_tenths FROM credit_balance_snapshots
                ORDER BY wallet`,
            ),
          }
        : null;
      return {
        label: build.label,
        steps,
        cron: { status: cron.status, counts: cronCounts },
        foldKeepsState: JSON.stringify(beforeFold.body) === JSON.stringify(afterFold.body),
        data,
        snapshot,
      };
    } finally {
      await stopWorker(worker);
    }
  } finally {
    await configs.cleanup();
  }
}

async function prepareBefore(commit: string): Promise<{ build: Build; cleanup: () => Promise<void> }> {
  const sha = (await run("git", ["rev-parse", "--verify", `${commit}^{commit}`], ROOT)).trim();
  const directory = await mkdtemp(join(tmpdir(), "openbot-billing-split-"));
  const checkout = join(directory, "checkout");
  await run("git", ["worktree", "add", "--detach", checkout, sha], ROOT);
  const cleanup = async () => {
    await run("git", ["worktree", "remove", "--force", checkout], ROOT).catch(() => undefined);
    await rm(directory, { recursive: true, force: true });
  };
  try {
    await run("bun", ["install", "--frozen-lockfile", "--ignore-scripts"], checkout);
    const app = join(checkout, "apps", "auth-api");
    await run("bun", ["run", "build"], app);
    return { build: { label: `before-${sha.slice(0, 10)}`, app }, cleanup };
  } catch (error) {
    await cleanup();
    throw error;
  }
}

type Result = Awaited<ReturnType<typeof scenario>>;

interface Check {
  name: string;
  passed: boolean;
  detail?: Json;
}

const EXPECTED_STATUS: Readonly<Record<string, number>> = {
  "POST /v1/me/credits/redeem (server, not member)": 403,
  "POST /v1/me/credits/transfer (member refused)": 403,
  "POST /v1/media/jobs (hold, completes)": 202,
  "POST /v1/media/jobs (hold, fails)": 202,
};

function dataRows(result: Result, name: string): Json {
  return result.data.find((entry) => entry.name === name)?.rows ?? null;
}

function stepOf(result: Result, name: string): Step | undefined {
  return result.steps.find((entry) => entry.name === name);
}

function afterChecks(after: Result): Check[] {
  const checks: Check[] = [];
  const check = (name: string, passed: boolean, detail?: Json) =>
    checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
  for (const entry of after.steps) {
    const expected = EXPECTED_STATUS[entry.name] ?? 200;
    check(`${entry.name}: answers ${expected}`, entry.status === expected, { status: entry.status, body: entry.body });
  }
  const holds = decodeHolds(dataRows(after, "holds"));
  check(
    "the completed job is charged and the failed job is released",
    holds.some((hold) => hold.job_id === JOB_CHARGED && hold.status === "charged") &&
      holds.some((hold) => hold.job_id === JOB_RELEASED && hold.status === "released"),
    dataRows(after, "holds"),
  );
  check("the cron runs", after.cron.status === 204, after.cron);
  check("the cron fold keeps every balance the same", after.foldKeepsState);
  const folded = decodeWallets(after.snapshot?.wallets ?? []);
  check(
    "the cron folds the ledger rows older than 7 days into one snapshot row per wallet",
    folded.length === 3 &&
      folded.some((row) => row.wallet === "<owner>" && row.ledger_tenths === 4600) &&
      folded.some((row) => row.wallet === "<member>" && row.ledger_tenths === 300) &&
      folded.some((row) => row.wallet === HOST_ID && row.ledger_tenths === 2000),
    after.snapshot,
  );
  return checks;
}

function comparisonChecks(before: Result, after: Result): Check[] {
  const checks: Check[] = [];
  for (const entry of after.data) {
    const base = dataRows(before, entry.name);
    checks.push({
      name: `${entry.name}: the same rows before and after`,
      passed: JSON.stringify(base) === JSON.stringify(entry.rows),
      detail: { before: base, after: entry.rows },
    });
  }
  for (const entry of after.steps) {
    const base = stepOf(before, entry.name);
    checks.push({
      name: `${entry.name}: the same status and response before and after`,
      passed:
        base !== undefined &&
        base.status === entry.status &&
        JSON.stringify(base.body) === JSON.stringify(entry.body) &&
        JSON.stringify(base.counts.blocked) === JSON.stringify(entry.counts.blocked),
      detail: {
        before: base ? { status: base.status, body: base.body } : null,
        after: { status: entry.status, body: entry.body },
      },
    });
  }
  return checks;
}

function queryTable(before: Result | null, after: Result) {
  return after.steps.map((entry) => {
    const base = before ? stepOf(before, entry.name) : undefined;
    return {
      request: entry.name,
      d1Statements: { before: base?.counts.statements ?? null, after: entry.counts.statements },
      d1Batches: { before: base?.counts.batches ?? null, after: entry.counts.batches },
      d1Reads: { before: base?.counts.reads ?? null, after: entry.counts.reads },
      d1Writes: { before: base?.counts.writes ?? null, after: entry.counts.writes },
      blockedOutboundCalls: entry.counts.blocked,
    };
  });
}

async function main() {
  const options = readOptions(process.argv.slice(2));
  await mkdir(OUT, { recursive: true });
  const app = join(ROOT, "apps", "auth-api");
  if (options.build) await run("bun", ["run", "build"], app);
  if (!existsSync(join(app, "dist", "server", "wrangler.json"))) {
    throw new Error("Build the Worker first: bun run api:build, or leave out --no-build.");
  }
  const before = options.before ? await prepareBefore(options.before) : null;
  try {
    const beforeResult = before ? await scenario(before.build) : null;
    const after = await scenario({ label: "after", app });
    const checks = [...afterChecks(after), ...(beforeResult ? comparisonChecks(beforeResult, after) : [])];
    const passed = checks.every((entry) => entry.passed);
    const report = {
      generatedAt: new Date().toISOString(),
      passed,
      checks,
      queries: queryTable(beforeResult, after),
      cron: { before: beforeResult?.cron ?? null, after: after.cron },
      after,
      ...(beforeResult ? { before: beforeResult } : {}),
    };
    const reportPath = join(OUT, "report.json");
    await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
    for (const entry of checks) console.log(`${entry.passed ? "ok" : "FAIL"} ${entry.name}`);
    console.log(`Report: ${reportPath}`);
    if (!passed) process.exitCode = 1;
  } finally {
    await before?.cleanup();
  }
}

await main();

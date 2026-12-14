import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { promisify } from "node:util";
import { ACCOUNT_BOOKMARK_HEADER } from "@openbot/contracts/account-bookmark";
import { CREDIT_MEDIA_REQUEST_PART } from "@openbot/contracts/credit-media";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { plugin } from "bun";
import { getPlatformProxy } from "wrangler";

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, "../../..");
const OUT_DIR = join(ROOT, ".openbot-build", "d1-replica-reads-all-e2e");
const WRANGLER = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");
const API = "https://account.openbot.test";
const GATEWAY = "https://openbot-media-gateway.internal";
const REQUESTS_PER_TYPE = 10;
const DAY_MS = 86_400_000;
const NOW = Date.now();
const READ_ONLY_SQL = /^\s*(SELECT|WITH)\b/iu;
const WRITE_KEYWORD = /\b(INSERT|UPDATE|DELETE|REPLACE|UPSERT)\b/iu;
const OWNER_TOKEN = "owner-session-token-0001";
const MEMBER_TOKEN = "member-session-token-0001";
const HOST_ID = "host-1";
const HOST_TOKEN = "host-machine-token-0001";
const SESSION_ID = "remote-session-1";
const WEBHOOK_SECRET = "remote-webhook-secret";
const LIVE_ACTIVITY_TOKEN = "a".repeat(64);
const REVOKED_TOKEN = "revoked-session-token-0001";
const SIGNAL_HOMES = "a=wss://a.signal.openbot.test, b=wss://b.signal.openbot.test";
const SESSION_CHANGES_SQL = /\bauth_session_changes\b/u;
const SESSION_USER_SQL = /FROM auth_sessions JOIN users ON users\.id = auth_sessions\.user_id/u;
const START_SESSION_SQL = /FROM remote_memberships m\s+LEFT JOIN remote_sessions s/u;
const HOMED_ELSEWHERE_SQL = /SELECT host_id, signal_home FROM remote_hosts/u;
const clock = { offset: 0 };
const systemNow = Date.now.bind(Date);
Date.now = () => systemNow() + clock.offset;
const PRODUCTION_REQUESTS_2026_11_27: Record<string, number> = {
  "Signal session ticket": 16_180,
  "host list": 7_877,
  "owner transfers": 5_612,
  "live activity": 3_986,
  "validate-batch": 3_533,
  "hosting servers": 2_725,
  "host ticket": 2_384,
  credits: 2_313,
  me: 2_308,
  "member list": 1_078,
  "host registration": 828,
};

type Instance = "primary" | "replica";
type Constraint = "none" | "first-primary" | "first-unconstrained" | "bookmark";

interface Statement {
  type: string;
  sql: string;
  constraint: Constraint;
  instance: Instance;
  write: boolean;
  ms: number;
}

interface TypeSummary {
  requests: number;
  statusCodes: Record<string, number>;
  primaryStatements: number;
  replicaStatements: number;
  primaryReads: number;
  writes: number;
  primaryMs: number;
  replicaMs: number;
  primaryTimeShare: number;
  constraints: Record<string, number>;
  primaryReadSql: Record<string, number>;
}

interface RunReport {
  source: string;
  passed: boolean;
  requestsPerType: number;
  types: Record<string, TypeSummary>;
  weighted: { primaryStatementShare: number; primaryTimeShare: number; types: string[] };
  checks: { name: string; passed: boolean; detail?: unknown }[];
}

await measure();

function percent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

async function measure() {
  const SOURCE = join(ROOT, "apps", "auth-api");
  const REPORT = join(OUT_DIR, "report.json");
  const MIGRATIONS = join(SOURCE, "migrations");
  const checks: RunReport["checks"] = [];
  const check = (name: string, passed: boolean, detail?: unknown) => {
    checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
  };

  const work = await mkdtemp(join(tmpdir(), "d1-replica-reads-all-e2e-"));
  const state = join(work, "state");
  const config = join(work, "wrangler.jsonc");
  const databases = [
    { binding: "PRIMARY", database_name: "openbot-auth-primary", database_id: "primary-e2e" },
    { binding: "REPLICA", database_name: "openbot-auth-replica", database_id: "replica-e2e" },
  ];
  await writeFile(
    config,
    JSON.stringify({
      name: "d1-replica-reads-all-e2e",
      compatibility_date: "2026-08-18",
      compatibility_flags: ["nodejs_compat"],
      d1_databases: databases.map((database) => ({ ...database, migrations_dir: MIGRATIONS })),
    }),
  );
  const wranglerEnv = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
  for (const database of databases)
    await run(
      WRANGLER,
      ["d1", "migrations", "apply", database.database_name, "--local", "--persist-to", state, "-c", config],
      { cwd: work, env: wranglerEnv, maxBuffer: 64 * 1024 * 1024 },
    );
  const proxy = await getPlatformProxy<{ PRIMARY: D1Database; REPLICA: D1Database }>({
    configPath: config,
    persist: { path: join(state, "v3") },
    envFiles: [],
  });
  const primary = proxy.env.PRIMARY;
  const replica = proxy.env.REPLICA;

  interface Write {
    sql: string;
    values: unknown[];
  }

  interface World {
    primaryVersion: number;
    replicaVersion: number;
    lag: boolean;
    feedDown: boolean;
    pending: Write[][];
    type: string;
    statements: Statement[];
  }

  const world: World = {
    primaryVersion: 1,
    replicaVersion: 1,
    lag: false,
    feedDown: false,
    pending: [],
    type: "setup",
    statements: [],
  };

  async function replay(group: Write[]) {
    await replica.batch(group.map((entry) => replica.prepare(entry.sql).bind(...entry.values)));
  }

  async function wrote(group: Write[]) {
    world.primaryVersion += 1;
    if (world.lag) {
      world.pending.push(group);
      return;
    }
    await replay(group);
    world.replicaVersion = world.primaryVersion;
  }

  async function catchUp() {
    for (const group of world.pending.splice(0)) await replay(group);
    world.replicaVersion = world.primaryVersion;
  }

  function isReadOnly(sql: string): boolean {
    return READ_ONLY_SQL.test(sql) && !WRITE_KEYWORD.test(sql);
  }

  function bookmarkAt(version: number): string {
    return `${version.toString(16).padStart(8, "0")}-00000000-00000000-${"0".repeat(32)}`;
  }

  function versionOf(bookmark: string): number {
    return Number.parseInt(bookmark.slice(0, 8), 16);
  }

  interface Router {
    constraint: Constraint;
    pick(write: boolean): Instance;
    reached(instance: Instance): void;
  }

  function record(sql: string, router: Router, instance: Instance, write: boolean, ms: number) {
    world.statements.push({
      type: world.type,
      sql: sql.trim().replace(/\s+/gu, " "),
      constraint: router.constraint,
      instance,
      write,
      ms,
    });
  }

  class RecordedStatement implements D1PreparedStatement {
    constructor(
      readonly sql: string,
      readonly values: unknown[],
      readonly router: Router,
    ) {}

    bind(...values: unknown[]): D1PreparedStatement {
      return new RecordedStatement(this.sql, values, this.router);
    }

    async #execute<T>(call: (prepared: D1PreparedStatement) => Promise<T>): Promise<T> {
      const write = !isReadOnly(this.sql);
      if (world.feedDown && SESSION_CHANGES_SQL.test(this.sql)) throw new Error("The session change feed is down");
      const instance = this.router.pick(write);
      const database = instance === "primary" ? primary : replica;
      const started = performance.now();
      const result = await call(database.prepare(this.sql).bind(...this.values));
      record(this.sql, this.router, instance, write, performance.now() - started);
      if (write) await wrote([{ sql: this.sql, values: this.values }]);
      this.router.reached(instance);
      return result;
    }

    first<T>(column?: string): Promise<T | null> {
      return this.#execute((prepared) => (column === undefined ? prepared.first<T>() : prepared.first<T>(column)));
    }

    all<T>(): Promise<D1Result<T>> {
      return this.#execute((prepared) => prepared.all<T>());
    }

    run<T>(): Promise<D1Result<T>> {
      return this.#execute((prepared) => prepared.run<T>());
    }

    raw<T = unknown[]>(options: { columnNames: true }): Promise<[string[], ...T[]]>;
    raw<T = unknown[]>(options?: { columnNames?: false }): Promise<T[]>;
    raw<T = unknown[]>(options?: { columnNames?: boolean }): Promise<[string[], ...T[]] | T[]> {
      if (options?.columnNames) return this.#execute((prepared) => prepared.raw<T>({ columnNames: true }));
      return this.#execute((prepared) => prepared.raw<T>());
    }
  }

  async function batch<T>(router: Router, statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
    const recorded = statements.map((statement) => {
      if (!(statement instanceof RecordedStatement)) throw new Error("A batch has a statement from another database");
      return statement;
    });
    const writes = recorded.filter((statement) => !isReadOnly(statement.sql));
    const instance = router.pick(writes.length > 0);
    const database = instance === "primary" ? primary : replica;
    const started = performance.now();
    const result = await database.batch<T>(
      recorded.map((statement) => database.prepare(statement.sql).bind(...statement.values)),
    );
    const ms = (performance.now() - started) / Math.max(1, recorded.length);
    for (const statement of recorded) record(statement.sql, router, instance, !isReadOnly(statement.sql), ms);
    if (writes.length > 0) await wrote(writes.map((statement) => ({ sql: statement.sql, values: statement.values })));
    router.reached(instance);
    return result;
  }

  function sessionRouter(constraintOrBookmark: string): Router & { bookmark(): string | null } {
    const constraint: Constraint =
      constraintOrBookmark === "first-primary" || constraintOrBookmark === "first-unconstrained"
        ? constraintOrBookmark
        : "bookmark";
    let reached = constraint === "bookmark" ? versionOf(constraintOrBookmark) : null;
    let first = true;
    return {
      constraint,
      pick(write) {
        if (write) return "primary";
        if (constraint === "first-primary" && first) return "primary";
        if (reached === null) return "replica";
        return world.replicaVersion >= reached ? "replica" : "primary";
      },
      reached(instance) {
        first = false;
        const version = instance === "primary" ? world.primaryVersion : world.replicaVersion;
        reached = Math.max(reached ?? 0, version);
      },
      bookmark: () => (reached === null ? null : bookmarkAt(reached)),
    };
  }

  const rawRouter: Router = { constraint: "none", pick: () => "primary", reached: () => undefined };

  const DB: D1Database = {
    prepare: (sql) => new RecordedStatement(sql, [], rawRouter),
    batch: (statements) => batch(rawRouter, statements),
    exec: () => Promise.reject(new Error("exec is not used by the Worker")),
    withSession: (constraintOrBookmark) => {
      const router = sessionRouter(constraintOrBookmark ?? "first-unconstrained");
      return {
        prepare: (sql) => new RecordedStatement(sql, [], router),
        batch: (statements) => batch(router, statements),
        getBookmark: () => router.bookmark(),
      };
    },
    dump: () => Promise.reject(new Error("dump is not used by the Worker")),
  };

  async function seed(sql: string, ...values: unknown[]) {
    await primary
      .prepare(sql)
      .bind(...values)
      .run();
    await replica
      .prepare(sql)
      .bind(...values)
      .run();
  }

  async function primaryOnly(sql: string, ...values: unknown[]) {
    await primary
      .prepare(sql)
      .bind(...values)
      .run();
    await wrote([{ sql, values }]);
  }

  function tokenHash(token: string): string {
    return createHash("sha256").update(token).digest("base64url");
  }

  const ticketKeys = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const apnsKeys = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const apnsPkcs8 = Buffer.from(await crypto.subtle.exportKey("pkcs8", apnsKeys.privateKey)).toString("base64");
  const bucket = { get: async () => null, put: async () => null, delete: async () => undefined };
  const limiter = { limit: async () => ({ success: true }) };
  const sourceIpKeys: string[] = [];
  const sourceIpLimits = { refuse: false, keys: sourceIpKeys };
  const sourceIpLimiter = {
    limit: async ({ key }: { key: string }) => {
      sourceIpLimits.keys.push(key);
      return { success: !sourceIpLimits.refuse };
    },
  };
  const gatewayJobs: string[] = [];
  const MEDIA_GATEWAY = {
    fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input instanceof Request ? input.url : input));
      if (url.origin !== GATEWAY) return Response.json({ error: { code: "wrong_origin" } }, { status: 421 });
      if (url.pathname === "/v1/models")
        return Response.json({ models: [{ id: "image-one", upstream: "router", specs: {} }] });
      if (url.pathname === "/v1/jobs" && init?.method === "POST") {
        const id = `router-job-${gatewayJobs.length + 1}`;
        gatewayJobs.push(id);
        return Response.json({ upstream: "router", id, status: "queued", pollAfterSeconds: 3 });
      }
      return Response.json({ error: { code: "not_found" } }, { status: 404 });
    },
  };
  const env = {
    DB,
    AVATARS: bucket,
    SKILLS: bucket,
    SITES: bucket,
    MARKETPLACE_INGRESS_RATE_LIMITER: limiter,
    MARKETPLACE_MUTATION_RATE_LIMITER: limiter,
    MARKETPLACE_UPLOAD_RATE_LIMITER: limiter,
    SITE_REPORT_RATE_LIMITER: limiter,
    GITHUB_TOKEN_RATE_LIMITER: limiter,
    LIVE_ACTIVITY_RATE_LIMITER: limiter,
    AUTH_IP_RATE_LIMITER: sourceIpLimiter,
    AUTH_TICKET_IP_RATE_LIMITER: sourceIpLimiter,
    CONTACT_IP_RATE_LIMITER: sourceIpLimiter,
    MEDIA_GATEWAY,
    AUTH_EXPOSE_DEVELOPMENT_CODE: "true",
    REMOTE_SIGNAL_URL: "wss://signal.openbot.test",
    REMOTE_SIGNAL_HOMES: SIGNAL_HOMES,
    REMOTE_AUTH_WEBHOOK_SECRET: WEBHOOK_SECRET,
    REMOTE_TICKET_KEY_ID: "ticket-1",
    REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({
      ...(await crypto.subtle.exportKey("jwk", ticketKeys.privateKey)),
      kid: "ticket-1",
    }),
    REMOTE_TICKET_PUBLIC_JWKS: JSON.stringify({
      keys: [{ ...(await crypto.subtle.exportKey("jwk", ticketKeys.publicKey)), kid: "ticket-1" }],
    }),
    STRIPE_SECRET_KEY: "sk_test_d1_replica_reads",
    HOSTED_SERVERS_ENABLED: "true",
    HOSTED_SERVER_TEMPLATE: "tpl_1",
    BOAT_API_KEY: "boat-key",
    BOAT_WEBHOOK_SECRET: "boat-webhook-secret",
    APNS_PRIVATE_KEY: `-----BEGIN PRIVATE KEY-----\n${apnsPkcs8}\n-----END PRIVATE KEY-----`,
    APNS_KEY_ID: "KEY1234567",
    APNS_TEAM_ID: "TEAM123456",
    APNS_TOPIC: "run.openbot.app",
    APNS_PROVIDER_TOKEN: {
      idFromName: (name: string) => name,
      get: () => ({ token: async () => ({ value: "provider-token", issuedAt: Math.floor(Date.now() / 1_000) }) }),
    },
  };

  const outbound: string[] = [];
  globalThis.fetch = Object.assign(
    async (input: RequestInfo | URL) => {
      const url = String(input instanceof Request ? input.url : input);
      outbound.push(new URL(url).host);
      if (url.startsWith("https://api.stripe.com/"))
        return Response.json({ object: "list", data: [], has_more: false, url: "/v1/prices" });
      return Response.json({});
    },
    { preconnect: () => undefined },
  );

  const background: Promise<unknown>[] = [];
  plugin({
    name: "worker-route-modules",
    setup(build) {
      build.module("cloudflare:workers", () => ({
        exports: {
          env,
          waitUntil: (promise: Promise<unknown>) => {
            background.push(promise.catch(() => undefined));
          },
        },
        loader: "object",
      }));
      build.module("@tanstack/solid-router", () => ({
        exports: { createFileRoute: (path: string) => (options: unknown) => ({ path, options }) },
        loader: "object",
      }));
    },
  });

  type Handler = (input: { request: Request; params: Record<string, string> }) => Promise<Response>;
  interface LoadedRoute {
    Route: { options: { server: { handlers: Record<string, Handler> } } };
  }
  const ROUTES: [method: string, pattern: RegExp, file: string, params: string[]][] = [
    ["GET", /^\/v1\/me$/u, "v1/me.ts", []],
    ["GET", /^\/v1\/me\/credits\/?$/u, "v1/me/credits/index.ts", []],
    ["GET", /^\/v2\/remote\/hosts\/?$/u, "v2/remote/hosts/index.ts", []],
    ["GET", /^\/v2\/remote\/owner-transfers\/?$/u, "v2/remote/owner-transfers/index.ts", []],
    [
      "POST",
      /^\/v2\/remote\/owner-transfers\/([^/]+)\/decline$/u,
      "v2/remote/owner-transfers/$transferId/decline.ts",
      ["transferId"],
    ],
    ["GET", /^\/v2\/hosting\/servers\/?$/u, "v2/hosting/servers/index.ts", []],
    ["GET", /^\/v2\/hosting\/servers\/([^/]+)\/status$/u, "v2/hosting/servers/$serverId/status.ts", ["serverId"]],
    ["GET", /^\/v2\/remote\/hosts\/([^/]+)\/members\/?$/u, "v2/remote/hosts/$hostId/members/index.ts", ["hostId"]],
    ["POST", /^\/v2\/remote\/sessions\/([^/]+)\/ticket$/u, "v2/remote/sessions/$sessionId/ticket.ts", ["sessionId"]],
    ["POST", /^\/v2\/remote\/sessions\/([^/]+)\/end$/u, "v2/remote/sessions/$sessionId/end.ts", ["sessionId"]],
    ["POST", /^\/v2\/remote\/sessions\/?$/u, "v2/remote/sessions/index.ts", []],
    ["POST", /^\/v2\/remote\/signal-hosts\/homed-elsewhere$/u, "v2/remote/signal-hosts/homed-elsewhere.ts", []],
    ["POST", /^\/v2\/remote\/route-wake$/u, "v2/remote/route-wake.ts", []],
    ["POST", /^\/v2\/remote\/hosts\/register$/u, "v2/remote/hosts/register.ts", []],
    ["POST", /^\/v2\/remote\/hosts\/([^/]+)\/ticket$/u, "v2/remote/hosts/$hostId/ticket.ts", ["hostId"]],
    ["POST", /^\/v2\/remote\/hosts\/([^/]+)\/live-activity$/u, "v2/remote/hosts/$hostId/live-activity.ts", ["hostId"]],
    ["POST", /^\/v2\/remote\/hosts\/([^/]+)\/invites$/u, "v2/remote/hosts/$hostId/invites.ts", ["hostId"]],
    ["POST", /^\/v2\/remote\/invites\/accept$/u, "v2/remote/invites/accept.ts", []],
    ["POST", /^\/v2\/remote\/resume\/validate-batch$/u, "v2/remote/resume/validate-batch.ts", []],
    ["POST", /^\/v1\/auth\/logout$/u, "v1/auth/logout.ts", []],
    ["POST", /^\/v1\/team-auth\/ticket$/u, "v1/team-auth/ticket.ts", []],
    ["POST", /^\/v1\/auth\/email\/start$/u, "v1/auth/email/start.ts", []],
    ["POST", /^\/v1\/auth\/email\/verify$/u, "v1/auth/email/verify.ts", []],
    ["POST", /^\/v1\/media\/jobs\/?$/u, "v1/media/jobs/index.ts", []],
    ["POST", /^\/v1\/auth\/company\/start$/u, "v1/auth/company/start.ts", []],
    ["POST", /^\/v2\/hosting\/claims\/redeem$/u, "v2/hosting/claims/redeem.ts", []],
    ["POST", /^\/v2\/server-claims\/redeem$/u, "v2/server-claims/redeem.ts", []],
    ["POST", /^\/v2\/remote\/invites\/preview$/u, "v2/remote/invites/preview.ts", []],
    ["POST", /^\/v1\/team-auth\/redeem$/u, "v1/team-auth/redeem.ts", []],
    ["POST", /^\/v1\/mobile-auth\/redeem$/u, "v1/mobile-auth/redeem.ts", []],
    ["POST", /^\/v1\/contact$/u, "v1/contact.ts", []],
  ];
  const loaded = new Map<string, LoadedRoute>();
  for (const [, , file] of ROUTES) loaded.set(file, await import(join(SOURCE, "src", "routes", file)));
  const { createWorkerHandler } = await import(join(SOURCE, "src", "server", "worker-handler.ts"));
  const { requestUser } = await import(join(SOURCE, "src", "server", "request-auth.ts"));
  const { Effect } = await import("effect");
  const upstream = { calls: 0 };
  const upstreamRefusal = async (request: Request) => {
    const user = await Effect.runPromise(requestUser(request));
    if (!user) return new Response(null, { status: 401 });
    upstream.calls += 1;
    return Response.json({ error: { code: "upstream_refused" } }, { status: 403 });
  };

  const app = createWorkerHandler((request: Request) => {
    const url = new URL(request.url);
    for (const [method, pattern, file, names] of ROUTES) {
      const match = pattern.exec(url.pathname);
      if (!match || method !== request.method) continue;
      const handler = loaded.get(file)?.Route.options.server.handlers[method];
      if (!handler) break;
      const params = Object.fromEntries(names.map((name, index) => [name, decodeURIComponent(match[index + 1] ?? "")]));
      return handler({ request, params });
    }
    if (request.method === "GET" && url.pathname === "/e2e/upstream-refusal") return upstreamRefusal(request);
    return new Response("not found", { status: 404 });
  });

  interface Answer {
    status: number;
    body: DynamicRecord;
    bookmark: string | null;
    statements: Statement[];
  }

  let sourceIp = 0;
  async function send(path: string, init: RequestInit & { token?: string; bookmark?: string | null }): Promise<Answer> {
    const from = world.statements.length;
    const headers = new Headers(init.headers);
    sourceIp += 1;
    headers.set("CF-Connecting-IP", `198.51.${Math.floor(sourceIp / 250) % 250}.${(sourceIp % 250) + 1}`);
    if (init.token) headers.set("Authorization", `Bearer ${init.token}`);
    if (init.bookmark) headers.set(ACCOUNT_BOOKMARK_HEADER, init.bookmark);
    const response = await app.fetch(new Request(new URL(path, API), { ...init, headers }), env, {
      waitUntil: (promise: Promise<unknown>) => background.push(promise.catch(() => undefined)),
      passThroughOnException: () => undefined,
    });
    const text = await response.text();
    while (background.length > 0) await Promise.all(background.splice(0));
    let body: DynamicRecord = {};
    try {
      const parsed = text ? JSON.parse(text) : {};
      if (isDynamicRecord(parsed)) body = parsed;
    } catch {
      body = { text: text.slice(0, 200) };
    }
    return {
      status: response.status,
      body,
      bookmark: response.headers.get(ACCOUNT_BOOKMARK_HEADER),
      statements: world.statements.slice(from),
    };
  }

  function json(method: string, body: unknown): RequestInit {
    return { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
  }

  async function serviceSigned(path: string, body: unknown): Promise<Answer> {
    const text = JSON.stringify(body);
    const timestamp = String(Math.floor(Date.now() / 1_000));
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(WEBHOOK_SECRET),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const signature = Buffer.from(
      await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${timestamp}.${text}`)),
    ).toString("base64url");
    return send(path, {
      method: "POST",
      headers: { "Content-Type": "application/json", "OpenBot-Timestamp": timestamp, "OpenBot-Signature": signature },
      body: text,
    });
  }

  function mediaJob(token: string, model: string): Promise<Answer> {
    const form = new FormData();
    form.set(
      CREDIT_MEDIA_REQUEST_PART,
      JSON.stringify({
        jobId: crypto.randomUUID(),
        model,
        prompt: "A red lighthouse on a cliff at dawn",
        aspect: null,
        resolution: null,
        duration: null,
        count: 1,
        audio: false,
      }),
    );
    return send("/v1/media/jobs", { method: "POST", body: form, token });
  }

  async function signIn(email: string): Promise<{ token: string | null; start: Answer; verify: Answer }> {
    const start = await send("/v1/auth/email/start", json("POST", { email }));
    const verify = await send(
      "/v1/auth/email/verify",
      json("POST", { challengeId: start.body.challengeId, code: start.body.developmentCode }),
    );
    const token = typeof verify.body.sessionToken === "string" ? verify.body.sessionToken : null;
    return { token, start, verify };
  }

  async function invite(): Promise<string | null> {
    const created = await send(`/v2/remote/hosts/${HOST_ID}/invites`, {
      ...json("POST", { role: "member" }),
      token: OWNER_TOKEN,
    });
    return typeof created.body.token === "string" ? created.body.token : null;
  }

  for (const [id, email, name] of [
    ["owner", "owner@example.test", "Owner"],
    ["member", "member@example.test", "Member"],
  ])
    await seed(
      "INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 1)",
      id,
      `email:${email}`,
      email,
      name,
    );
  for (const [id, user, token] of [
    ["auth-owner", "owner", OWNER_TOKEN],
    ["auth-member", "member", MEMBER_TOKEN],
  ])
    await seed(
      "INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at) VALUES (?, ?, ?, ?, ?, ?)",
      id,
      user,
      tokenHash(token ?? ""),
      NOW + 30 * DAY_MS,
      NOW,
      NOW,
    );
  await seed(
    `INSERT INTO remote_hosts(host_id, owner_user_id, name, auth_epoch, machine_token_hash, created_at, updated_at)
     VALUES (?, 'owner', 'Studio', 1, ?, 1, 1)`,
    HOST_ID,
    tokenHash(HOST_TOKEN),
  );
  for (const [user, role] of [
    ["owner", "owner"],
    ["member", "member"],
  ])
    await seed(
      `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'active', 1, 1)`,
      `${HOST_ID}:${user}`,
      HOST_ID,
      user,
      role,
    );
  await seed(
    `INSERT INTO remote_sessions(session_id, host_id, user_id, membership_id, started_at, expires_at, auth_session_hash)
     VALUES (?, ?, 'member', ?, 1, ?, ?)`,
    SESSION_ID,
    HOST_ID,
    `${HOST_ID}:member`,
    NOW + 30 * DAY_MS,
    tokenHash(MEMBER_TOKEN),
  );
  await seed(
    `INSERT INTO licenses(stripe_subscription_id, user_id, stripe_customer_id, users, currency, status, current_period_end, updated_at)
     VALUES ('sub_owner', 'owner', 'cus_owner', 1000, 'eur', 'active', ?, 1)`,
    NOW + 30 * DAY_MS,
  );
  await seed(
    `INSERT INTO credit_ledger(entry_id, user_id, server_id, amount_tenths, kind, actor_user_id, reference, created_at)
     VALUES ('purchase:owner', 'owner', NULL, 100000, 'purchase', 'owner', 'cs_owner', 1)`,
  );
  const imageSpecs = JSON.stringify({
    aspects: ["1:1"],
    defaultAspect: "1:1",
    resolutions: [],
    defaultResolution: null,
    durations: [],
    defaultDuration: null,
    frames: 0,
    references: 0,
    audio: false,
    maxCount: 1,
    promptRequired: true,
  });
  await seed(
    `INSERT INTO credit_media_models(model_id, upstream_id, kind, name, maker, variant, position, enabled, specs, upstream_params, updated_at)
     VALUES ('image-one', 'up-image-1', 'image', 'Image One', 'Maker', NULL, 1, 1, ?1, '{}', 1)`,
    imageSpecs,
  );
  await seed(
    `INSERT INTO credit_media_prices(model_id, resolution, unit, credits, silent_credits, updated_at)
     VALUES ('image-one', '', 'item', 1.5, NULL, 1)`,
  );

  let memberBookmark: string | null = null;
  const mix: [type: string, request: (index: number) => Promise<Answer>][] = [
    ["me", () => send("/v1/me", { token: OWNER_TOKEN })],
    ["host list", () => send("/v2/remote/hosts", { token: MEMBER_TOKEN })],
    ["owner transfers", () => send("/v2/remote/owner-transfers", { token: MEMBER_TOKEN })],
    ["credits", () => send("/v1/me/credits", { token: OWNER_TOKEN })],
    ["hosting servers", () => send("/v2/hosting/servers", { token: OWNER_TOKEN })],
    ["member list", () => send(`/v2/remote/hosts/${HOST_ID}/members`, { token: MEMBER_TOKEN })],
    [
      "Signal session ticket",
      () =>
        send(`/v2/remote/sessions/${SESSION_ID}/ticket`, {
          ...json("POST", { clientPublicKey: "client-public-key-0001" }),
          token: MEMBER_TOKEN,
        }),
    ],
    ["host ticket", () => send(`/v2/remote/hosts/${HOST_ID}/ticket`, json("POST", { machineToken: HOST_TOKEN }))],
    [
      "validate-batch",
      () =>
        serviceSigned("/v2/remote/resume/validate-batch", {
          claims: [
            {
              sessionId: SESSION_ID,
              hostId: HOST_ID,
              userId: "member",
              membershipId: `${HOST_ID}:member`,
              role: "member",
              authEpoch: 1,
              sessionExpiresAt: Math.floor((NOW + 30 * DAY_MS) / 1_000),
            },
            {
              sessionId: `host-${HOST_ID}`,
              hostId: HOST_ID,
              userId: "owner",
              membershipId: `${HOST_ID}:host`,
              role: "host",
              authEpoch: 1,
              sessionExpiresAt: Math.floor((NOW + 30 * DAY_MS) / 1_000),
            },
          ],
        }),
    ],
    [
      "live activity",
      () =>
        send(
          `/v2/remote/hosts/${HOST_ID}/live-activity`,
          json("POST", {
            machineToken: HOST_TOKEN,
            token: LIVE_ACTIVITY_TOKEN,
            environment: "development",
            event: "update",
            sealed: "c2VhbGVk",
            timestamp: Math.floor(Date.now() / 1_000),
            staleAt: null,
            priority: 5,
          }),
        ),
    ],
    [
      "sign-in",
      async (index) => {
        const { start, verify } = await signIn(`person-${index}@example.test`);
        return {
          ...verify,
          status: start.status === 200 ? verify.status : start.status,
          statements: [...start.statements, ...verify.statements],
        };
      },
    ],
    [
      "host registration",
      (index) =>
        send("/v2/remote/hosts/register", {
          ...json("POST", {
            hostId: `host-registered-${index}`,
            name: `Registered ${index}`,
            ownerMembershipId: `host-registered-${index}:owner`,
          }),
          token: OWNER_TOKEN,
        }),
    ],
    ["credit charge", () => mediaJob(OWNER_TOKEN, "image-one")],
    [
      "remote session start",
      async () => {
        const answer = await send("/v2/remote/sessions", {
          ...json("POST", { hostId: HOST_ID }),
          token: MEMBER_TOKEN,
          bookmark: memberBookmark,
        });
        memberBookmark = answer.bookmark ?? memberBookmark;
        return answer;
      },
    ],
  ];

  const answered: Record<string, Record<string, number>> = {};
  for (const [type, request] of mix) {
    answered[type] = {};
    for (let index = 0; index < REQUESTS_PER_TYPE; index += 1) {
      world.type = "setup";
      const sample = await request(index);
      const codes: Record<string, number> = answered[type] ?? {};
      codes[String(sample.status)] = (codes[String(sample.status)] ?? 0) + 1;
      answered[type] = codes;
      for (const statement of sample.statements) statement.type = type;
      world.type = type;
    }
  }

  const invitationTokens: string[] = [];
  const joiners: string[] = [];
  world.type = "setup";
  for (let index = 0; index < REQUESTS_PER_TYPE; index += 1) {
    const token = await invite();
    const joiner = await signIn(`joiner-${index}@example.test`);
    if (token) invitationTokens.push(token);
    if (joiner.token) joiners.push(joiner.token);
  }
  answered["invitation acceptance"] = {};
  for (let index = 0; index < REQUESTS_PER_TYPE; index += 1) {
    const sample = await send("/v2/remote/invites/accept", {
      ...json("POST", { token: invitationTokens[index] ?? "missing" }),
      token: joiners[index] ?? "missing",
    });
    const codes = answered["invitation acceptance"];
    codes[String(sample.status)] = (codes[String(sample.status)] ?? 0) + 1;
    for (const statement of sample.statements) statement.type = "invitation acceptance";
  }

  const types: Record<string, TypeSummary> = {};
  for (const [type, codes] of Object.entries(answered)) {
    const statements = world.statements.filter((statement) => statement.type === type);
    const primaryStatements = statements.filter((statement) => statement.instance === "primary");
    const primaryMs = primaryStatements.reduce((sum, statement) => sum + statement.ms, 0);
    const replicaMs = statements
      .filter((statement) => statement.instance === "replica")
      .reduce((sum, statement) => sum + statement.ms, 0);
    const constraints: Record<string, number> = {};
    const primaryReadSql: Record<string, number> = {};
    for (const statement of statements) {
      const key = `${statement.constraint}->${statement.instance}`;
      constraints[key] = (constraints[key] ?? 0) + 1;
      if (statement.instance === "primary" && !statement.write)
        primaryReadSql[statement.sql.slice(0, 90)] = (primaryReadSql[statement.sql.slice(0, 90)] ?? 0) + 1;
    }
    types[type] = {
      requests: REQUESTS_PER_TYPE,
      statusCodes: codes,
      primaryStatements: primaryStatements.length,
      replicaStatements: statements.length - primaryStatements.length,
      primaryReads: primaryStatements.filter((statement) => !statement.write).length,
      writes: statements.filter((statement) => statement.write).length,
      primaryMs: Math.round(primaryMs * 10) / 10,
      replicaMs: Math.round(replicaMs * 10) / 10,
      primaryTimeShare: primaryMs + replicaMs > 0 ? primaryMs / (primaryMs + replicaMs) : 0,
      constraints,
      primaryReadSql,
    };
  }

  const expected: Record<string, number> = {
    me: 200,
    "host list": 200,
    "owner transfers": 200,
    credits: 200,
    "hosting servers": 200,
    "member list": 200,
    "Signal session ticket": 200,
    "host ticket": 200,
    "validate-batch": 200,
    "live activity": 204,
    "sign-in": 200,
    "host registration": 201,
    "credit charge": 202,
    "remote session start": 201,
    "invitation acceptance": 200,
  };
  for (const [type, status] of Object.entries(expected))
    check(
      `${type}: all ${REQUESTS_PER_TYPE} requests answer ${status}`,
      answered[type]?.[String(status)] === REQUESTS_PER_TYPE,
      answered[type],
    );

  let weightedPrimary = 0;
  let weightedAll = 0;
  let weightedPrimaryMs = 0;
  let weightedAllMs = 0;
  for (const [type, requests] of Object.entries(PRODUCTION_REQUESTS_2026_11_27)) {
    const summary = types[type];
    if (!summary) continue;
    const scale = requests / summary.requests;
    weightedPrimary += summary.primaryStatements * scale;
    weightedAll += (summary.primaryStatements + summary.replicaStatements) * scale;
    weightedPrimaryMs += summary.primaryMs * scale;
    weightedAllMs += (summary.primaryMs + summary.replicaMs) * scale;
  }

  world.type = "lag";
  await catchUp();
  world.lag = true;
  const fresh = await signIn("fresh@example.test");
  const freshHosts = fresh.token ? await send("/v2/remote/hosts", { token: fresh.token }) : null;
  check(
    "a sign-in session that only the primary has passes the bearer check of a GET at once",
    freshHosts?.status === 200 && Array.isArray(freshHosts.body.hosts),
    { status: freshHosts?.status, statements: freshHosts?.statements.map(describe) },
  );
  const freshMe = fresh.token ? await send("/v1/me", { token: fresh.token }) : null;
  check(
    "GET /v1/me of a session that only the primary has answers the new account",
    freshMe?.status === 200 && freshMe.body.email === "fresh@example.test",
    { status: freshMe?.status },
  );
  const missingToken = await send("/v2/remote/hosts", { token: "unknown-session-token-0001" });
  check(
    "an unknown session is refused with 401 unauthorized after the primary check",
    missingToken.status === 401 &&
      isDynamicRecord(missingToken.body.error) &&
      missingToken.body.error.code === "unauthorized",
    { status: missingToken.status, statements: missingToken.statements.map(describe) },
  );

  await catchUp();
  const newcomer = await signIn("newcomer@example.test");
  await catchUp();
  const firstCredits = newcomer.token ? await send("/v1/me/credits", { token: newcomer.token }) : null;
  check(
    "read-after-write: the first credits request of an account shows the welcome credits that it wrote",
    firstCredits?.status === 200 && Number(firstCredits.body.balance) > 0,
    {
      status: firstCredits?.status,
      balance: firstCredits?.body.balance,
      statements: firstCredits?.statements.map(describe),
    },
  );

  await catchUp();
  const balanceSql = /credit_ledger|credit_holds|credit_grants/u;
  const charge = await mediaJob(OWNER_TOKEN, "image-one");
  const balanceReads = charge.statements.filter((statement) => balanceSql.test(statement.sql));
  check(
    "a credit charge reads and holds the balance on the primary",
    charge.status === 202 && balanceReads.length > 0 && balanceReads.every((entry) => entry.instance === "primary"),
    { status: charge.status, balanceReads: balanceReads.map(describe) },
  );

  await catchUp();
  const lateInvitation = await invite();
  const lateJoiner = await signIn("late-joiner@example.test");
  await catchUp();
  const accepted = await send("/v2/remote/invites/accept", {
    ...json("POST", { token: lateInvitation ?? "missing" }),
    token: lateJoiner.token ?? "missing",
  });
  const lateMembers = await send(`/v2/remote/hosts/${HOST_ID}/members`, { token: lateJoiner.token ?? "missing" });
  check(
    "a member who joined a moment ago reads the member list before the replica has the membership",
    accepted.status === 200 && lateMembers.status === 200 && Array.isArray(lateMembers.body.members),
    { accepted: accepted.status, members: lateMembers.status, statements: lateMembers.statements.map(describe) },
  );
  const removedProbe = await send("/v2/remote/hosts/host-missing/members", { token: OWNER_TOKEN });
  check(
    "a member list of an unknown server is still refused after the primary recheck",
    removedProbe.status === 403 || removedProbe.status === 404,
    { status: removedProbe.status, body: removedProbe.body },
  );

  await primaryOnly(
    `INSERT INTO hosted_servers(server_id, owner_user_id, name, size, plan, billing_interval, currency, desired_state,
       observed_state, idempotency_key, created_at, updated_at)
     VALUES ('hosted-late', 'owner', 'Late hosted', 'default', 'standard', 'month', 'eur', 'running', 'running',
       'hosted-late-key', 1, 1)`,
  );
  const lateStatus = await send("/v2/hosting/servers/hosted-late/status", { token: OWNER_TOKEN });
  check(
    "a GET that finds no row on the replica checks the primary again before it answers 404",
    lateStatus.status === 200 && lateStatus.body.serverId === "hosted-late" && lateStatus.body.state === "running",
    { status: lateStatus.status, body: lateStatus.body, statements: lateStatus.statements.map(describe) },
  );
  const missingStatus = await send("/v2/hosting/servers/hosted-missing/status", { token: OWNER_TOKEN });
  check("a GET for a row that the primary also does not have still answers 404", missingStatus.status === 404, {
    status: missingStatus.status,
    body: missingStatus.body,
  });
  check(
    "a GET whose replica read finds no row runs again on the primary before it answers 404",
    missingStatus.statements.some((statement) => statement.constraint === "first-primary" && !sessionChange(statement)),
    { statements: missingStatus.statements.map(describe) },
  );
  const callsBefore = upstream.calls;
  const refused = await send("/e2e/upstream-refusal", { token: OWNER_TOKEN });
  check(
    "a 403 from an upstream service, after replica reads that found their rows, calls the upstream only once",
    refused.status === 403 &&
      upstream.calls - callsBefore === 1 &&
      refused.statements.every((statement) => statement.constraint !== "first-primary" || sessionChange(statement)),
    { status: refused.status, calls: upstream.calls - callsBefore, statements: refused.statements.map(describe) },
  );

  await catchUp();
  const newHost = await send("/v2/remote/hosts/register", {
    ...json("POST", { hostId: "host-late", name: "Late", ownerMembershipId: "host-late:owner" }),
    token: OWNER_TOKEN,
  });
  const newHostToken = typeof newHost.body.machineToken === "string" ? newHost.body.machineToken : "missing";
  const newHostTicket = await send("/v2/remote/hosts/host-late/ticket", json("POST", { machineToken: newHostToken }));
  check(
    "a host registered a moment ago gets a host ticket before the replica has the host",
    newHost.status === 201 && newHostTicket.status === 200 && typeof newHostTicket.body.ticket === "string",
    { registered: newHost.status, ticket: newHostTicket.status, statements: newHostTicket.statements.map(describe) },
  );
  const hostCredentialReads = newHostTicket.statements.filter((statement) =>
    /\bFROM\s+remote_hosts\b/u.test(statement.sql),
  );
  check(
    "a host ticket reads the host credential and auth epoch on the primary",
    hostCredentialReads.length > 0 && hostCredentialReads.every((entry) => entry.instance === "primary"),
    { hostCredentialReads: hostCredentialReads.map(describe) },
  );
  const wrongHostTicket = await send(
    "/v2/remote/hosts/host-late/ticket",
    json("POST", { machineToken: "wrong-machine-token-0001" }),
  );
  check(
    "a host ticket with a wrong credential is refused with 401 host_unauthorized",
    wrongHostTicket.status === 401 &&
      isDynamicRecord(wrongHostTicket.body.error) &&
      wrongHostTicket.body.error.code === "host_unauthorized",
    { status: wrongHostTicket.status },
  );
  await catchUp();
  world.lag = false;

  const registered = await send("/v2/remote/hosts/register", {
    ...json("POST", { hostId: "host-bookmark", name: "Bookmark", ownerMembershipId: "host-bookmark:owner" }),
    token: OWNER_TOKEN,
  });
  world.lag = true;
  const listed = await send("/v2/remote/hosts", { token: OWNER_TOKEN, bookmark: registered.bookmark });
  check(
    "a host list with the bookmark of a registration shows the new host while the replica is late",
    registered.status === 201 &&
      registered.bookmark !== null &&
      Array.isArray(listed.body.hosts) &&
      listed.body.hosts.some((host) => isDynamicRecord(host) && host.hostId === "host-bookmark"),
    { registered: registered.status, bookmark: registered.bookmark, listed: listed.status },
  );
  await catchUp();
  world.lag = false;

  const keysBeforeSignIn = sourceIpLimits.keys.length;
  const allowedSignIn = await signIn("source-ip-allowed@example.test");
  const signInKeys = sourceIpLimits.keys.slice(keysBeforeSignIn);
  check(
    "a sign-in under the Cloudflare source IP limit still works and checks the limit once for each step, per IP",
    allowedSignIn.token !== null &&
      signInKeys.length === 2 &&
      /^start:ip:198\.51\.\d+\.\d+$/u.test(signInKeys[0] ?? "") &&
      /^verify:ip:198\.51\.\d+\.\d+$/u.test(signInKeys[1] ?? ""),
    { start: allowedSignIn.start.status, verify: allowedSignIn.verify.status, keys: signInKeys },
  );
  const sourceIpRefusals: [path: string, init: RequestInit, code: string][] = [
    ["/v1/auth/email/start", json("POST", { email: "flood@example.test" }), "rate_limited"],
    ["/v1/auth/email/verify", json("POST", { challengeId: "flood-challenge", code: "AAAAAA" }), "rate_limited"],
    [
      "/v1/auth/company/start",
      json("POST", {
        email: "flood@example.test",
        returnTo: "https://example.test/",
        clientState: "flood-state",
        clientChallenge: "flood-challenge",
      }),
      "rate_limited",
    ],
    ["/v2/hosting/claims/redeem", json("POST", { claim: "flood-claim-000000000000" }), "rate_limited"],
    ["/v2/server-claims/redeem", json("POST", { claim: "flood-claim-000000000000" }), "rate_limited"],
    ["/v2/remote/invites/preview", json("POST", { token: "flood-invite-token" }), "rate_limited"],
    [
      "/v1/team-auth/redeem",
      json("POST", { ticket: "flood-ticket", serverId: "00000000-0000-4000-8000-000000000001" }),
      "rate_limited",
    ],
    [
      "/v1/mobile-auth/redeem",
      json("POST", { ticket: "flood-ticket", deviceId: "flood-device", deviceName: "Flood", platform: "ios" }),
      "rate_limited",
    ],
    [
      "/v1/contact",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: API },
        body: JSON.stringify({ email: "flood@example.test", topic: "other", message: "Flood" }),
      },
      "contact_rate_limited",
    ],
  ];
  sourceIpLimits.refuse = true;
  for (const [path, init, code] of sourceIpRefusals) {
    const answer = await send(path, init);
    check(
      `${path} refuses a source IP over its Cloudflare limit with 429 ${code} and sends no D1 statement`,
      answer.status === 429 &&
        isDynamicRecord(answer.body.error) &&
        answer.body.error.code === code &&
        answer.statements.length === 0,
      { status: answer.status, body: answer.body, statements: answer.statements.map(describe) },
    );
  }
  sourceIpLimits.refuse = false;

  await catchUp();
  world.lag = false;
  world.type = "session changes";
  await seed(
    "INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at) VALUES (?, ?, ?, ?, ?, ?)",
    "auth-revoked",
    "member",
    tokenHash(REVOKED_TOKEN),
    NOW + 30 * DAY_MS,
    NOW,
    NOW,
  );
  clock.offset += 121_000;
  const feedPrimary = await send("/v2/remote/hosts", { token: REVOKED_TOKEN });
  const feedPrimaryReads = feedPrimary.statements.filter(sessionChange);
  check(
    "a session change poll with no recent primary read reads the primary",
    feedPrimary.status === 200 &&
      feedPrimaryReads.length > 0 &&
      feedPrimaryReads.every((entry) => entry.constraint === "first-primary" && entry.instance === "primary"),
    { status: feedPrimary.status, reads: feedPrimaryReads.map(describe) },
  );
  clock.offset += 31_000;
  world.lag = true;
  await primaryOnly("UPDATE auth_sessions SET revoked_at = ? WHERE id = 'auth-revoked'", Date.now());
  const feedReplica = await send("/v2/remote/hosts", { token: REVOKED_TOKEN });
  const feedReplicaReads = feedReplica.statements.filter(sessionChange);
  check(
    "the next session change poll within 120 s of the primary read reads a replica at the bookmark of that read",
    feedReplicaReads.length > 0 &&
      feedReplicaReads.every((entry) => entry.constraint === "bookmark" && entry.instance === "replica"),
    { status: feedReplica.status, reads: feedReplicaReads.map(describe) },
  );
  clock.offset += 90_000;
  const feedRecheck = await send("/v2/remote/hosts", { token: REVOKED_TOKEN });
  const feedRecheckReads = feedRecheck.statements.filter(sessionChange);
  check(
    "120 s after the last primary read the poll reads the primary again and a revoked session is refused",
    feedRecheck.status === 401 &&
      feedRecheckReads.length > 0 &&
      feedRecheckReads.every((entry) => entry.constraint === "first-primary" && entry.instance === "primary"),
    { status: feedRecheck.status, reads: feedRecheckReads.map(describe) },
  );
  await catchUp();
  world.lag = false;
  clock.offset += 31_000;
  const callsBeforePoll = upstream.calls;
  const refusedAfterPoll = await send("/e2e/upstream-refusal", { token: OWNER_TOKEN });
  const pollReads = refusedAfterPoll.statements.filter(sessionChange);
  check(
    "an empty session change poll on a replica does not run a refused GET again",
    refusedAfterPoll.status === 403 &&
      upstream.calls - callsBeforePoll === 1 &&
      pollReads.length > 0 &&
      pollReads.every((entry) => entry.instance === "replica"),
    { status: refusedAfterPoll.status, calls: upstream.calls - callsBeforePoll, reads: pollReads.map(describe) },
  );

  world.type = "session reads";
  const sessionReads = (answer: Answer) => answer.statements.filter((entry) => SESSION_USER_SQL.test(entry.sql));
  const insertSession =
    "INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at) VALUES (?, ?, ?, ?, ?, ?)";
  for (const id of ["reader", "revoker", "elsewhere", "minter"])
    await seed(
      "INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 1)",
      id,
      `email:${id}@example.test`,
      `${id}@example.test`,
      id,
    );
  const readerToken = "replica-reader-token-0001";
  await seed(insertSession, "auth-reader", "reader", tokenHash(readerToken), NOW + 30 * DAY_MS, Date.now(), Date.now());
  const readerMe = await send("/v1/me", { token: readerToken });
  const readerReads = sessionReads(readerMe);
  check(
    "GET /v1/me without a bookmark reads the session on a replica while the session change feed is fresh",
    readerMe.status === 200 &&
      readerMe.body.email === "reader@example.test" &&
      readerReads.length === 1 &&
      readerReads.every((entry) => entry.instance === "replica"),
    { status: readerMe.status, statements: readerMe.statements.map(describe) },
  );

  world.lag = true;
  const newReaderToken = "replica-reader-token-0002";
  await primaryOnly(
    insertSession,
    "auth-reader-new",
    "reader",
    tokenHash(newReaderToken),
    NOW + 30 * DAY_MS,
    Date.now(),
    Date.now(),
  );
  const newReaderMe = await send("/v1/me", { token: newReaderToken });
  const newReaderReads = sessionReads(newReaderMe);
  check(
    "GET /v1/me without a bookmark of a session that only the primary has reads the replica, then the primary",
    newReaderMe.status === 200 &&
      newReaderMe.body.email === "reader@example.test" &&
      newReaderReads.length === 2 &&
      newReaderReads[0]?.instance === "replica" &&
      newReaderReads[1]?.instance === "primary",
    { status: newReaderMe.status, statements: newReaderMe.statements.map(describe) },
  );
  await catchUp();
  world.lag = false;

  clock.offset += 121_000;
  world.feedDown = true;
  const unmarkedMe = await send("/v1/me", { token: readerToken });
  world.feedDown = false;
  const unmarkedReads = sessionReads(unmarkedMe);
  check(
    "GET /v1/me without a bookmark reads the session on the primary while the session change feed is not loaded",
    unmarkedMe.status === 200 &&
      unmarkedReads.length === 1 &&
      unmarkedReads.every((entry) => entry.instance === "primary"),
    { status: unmarkedMe.status, statements: unmarkedMe.statements.map(describe) },
  );

  const revokerToken = "replica-revoker-token-0001";
  await seed(
    insertSession,
    "auth-revoker",
    "revoker",
    tokenHash(revokerToken),
    NOW + 30 * DAY_MS,
    Date.now(),
    Date.now(),
  );
  world.lag = true;
  const loggedOut = await send("/v1/auth/logout", { method: "POST", token: revokerToken });
  const revokedHere = await send("/v1/me", { token: revokerToken });
  const revokedHereReads = sessionReads(revokedHere);
  check(
    "GET /v1/me of a session that this isolate revoked is refused at once while the replica still has the session",
    loggedOut.status === 204 &&
      revokedHere.status === 401 &&
      revokedHereReads.length === 2 &&
      revokedHereReads[0]?.instance === "replica" &&
      revokedHereReads[1]?.instance === "primary",
    { loggedOut: loggedOut.status, status: revokedHere.status, statements: revokedHere.statements.map(describe) },
  );
  await catchUp();
  world.lag = false;

  const elsewhereToken = "replica-elsewhere-token-0001";
  await seed(
    insertSession,
    "auth-elsewhere",
    "elsewhere",
    tokenHash(elsewhereToken),
    NOW + 30 * DAY_MS,
    Date.now(),
    Date.now(),
  );
  world.lag = true;
  await primaryOnly("UPDATE auth_sessions SET revoked_at = ? WHERE id = 'auth-elsewhere'", Date.now());
  clock.offset += 121_000;
  const revokedElsewhere = await send("/v1/me", { token: elsewhereToken });
  const revokedElsewhereReads = sessionReads(revokedElsewhere);
  const revokedElsewhereFeed = revokedElsewhere.statements.filter(sessionChange);
  check(
    "GET /v1/me of a session revoked in another isolate is refused once the session change feed lists the revocation",
    revokedElsewhere.status === 401 &&
      revokedElsewhereFeed.length > 0 &&
      revokedElsewhereFeed.every((entry) => entry.instance === "primary") &&
      revokedElsewhereReads.length === 2 &&
      revokedElsewhereReads[0]?.instance === "replica" &&
      revokedElsewhereReads[1]?.instance === "primary",
    { status: revokedElsewhere.status, statements: revokedElsewhere.statements.map(describe) },
  );
  await catchUp();
  world.lag = false;

  const minterToken = "replica-minter-token-0001";
  await seed(insertSession, "auth-minter", "minter", tokenHash(minterToken), NOW + 30 * DAY_MS, Date.now(), Date.now());
  await send("/v1/me", { token: minterToken });
  world.lag = true;
  await primaryOnly("UPDATE auth_sessions SET revoked_at = ? WHERE id = 'auth-minter'", Date.now());
  const minterMe = await send("/v1/me", { token: minterToken });
  const minterTicket = await send("/v1/team-auth/ticket", {
    ...json("POST", { serverId: "6f1c2b7e-4d3a-4e8b-9c1d-2a3b4c5d6e7f" }),
    token: minterToken,
  });
  const minterTicketReads = sessionReads(minterTicket);
  check(
    "POST /v1/team-auth/ticket of a session revoked on the primary is refused while the replica still has the session",
    minterMe.status === 200 &&
      minterTicket.status === 401 &&
      minterTicketReads.length > 0 &&
      minterTicketReads.every((entry) => entry.instance === "primary"),
    { me: minterMe.status, status: minterTicket.status, statements: minterTicket.statements.map(describe) },
  );
  await catchUp();
  world.lag = false;

  world.type = "session start";
  const bookmarked = await send("/v2/remote/hosts", { token: MEMBER_TOKEN });
  const startCopied = await send("/v2/remote/sessions", {
    ...json("POST", { hostId: HOST_ID }),
    token: MEMBER_TOKEN,
    bookmark: bookmarked.bookmark,
  });
  const startCopiedReads = startCopied.statements.filter((entry) => START_SESSION_SQL.test(entry.sql));
  check(
    "a session start with a client bookmark returns the active session from a replica and writes no session",
    startCopied.status === 201 &&
      startCopied.body.sessionId === SESSION_ID &&
      startCopiedReads.length === 1 &&
      startCopiedReads.every((entry) => entry.constraint === "bookmark" && entry.instance === "replica") &&
      startCopied.statements.every((entry) => !(entry.write && /remote_sessions/u.test(entry.sql))),
    { status: startCopied.status, body: startCopied.body, statements: startCopied.statements.map(describe) },
  );
  const startUnmarked = await send("/v2/remote/sessions", {
    ...json("POST", { hostId: HOST_ID }),
    token: MEMBER_TOKEN,
  });
  const startUnmarkedReads = startUnmarked.statements.filter((entry) => START_SESSION_SQL.test(entry.sql));
  check(
    "a session start without a client bookmark returns the active session from a replica and writes no session",
    startUnmarked.status === 201 &&
      startUnmarked.body.sessionId === SESSION_ID &&
      startUnmarkedReads.length === 1 &&
      startUnmarkedReads.every((entry) => entry.constraint === "first-unconstrained" && entry.instance === "replica") &&
      startUnmarked.statements.every((entry) => !(entry.write && /remote_sessions/u.test(entry.sql))),
    { status: startUnmarked.status, statements: startUnmarked.statements.map(describe) },
  );
  world.lag = true;
  const ended = await send(`/v2/remote/sessions/${SESSION_ID}/end`, { method: "POST", token: MEMBER_TOKEN });
  const restarted = await send("/v2/remote/sessions", {
    ...json("POST", { hostId: HOST_ID }),
    token: MEMBER_TOKEN,
    bookmark: ended.bookmark,
  });
  const restartedReads = restarted.statements.filter((entry) => START_SESSION_SQL.test(entry.sql));
  check(
    "a session start after the client ended its session makes a new session while the replica is late",
    ended.status < 300 &&
      ended.bookmark !== null &&
      restarted.status === 201 &&
      typeof restarted.body.sessionId === "string" &&
      restarted.body.sessionId !== SESSION_ID &&
      restartedReads.some((entry) => entry.instance === "primary"),
    {
      ended: ended.status,
      bookmark: ended.bookmark,
      restarted: restarted.status,
      body: restarted.body,
      statements: restarted.statements.map(describe),
    },
  );
  await catchUp();
  world.lag = false;

  world.type = "host list with transfers";
  for (const hostId of ["host-transfer-a", "host-transfer-b", "host-transfer-c"])
    await seed(
      `INSERT INTO remote_hosts(host_id, owner_user_id, name, auth_epoch, created_at, updated_at)
       VALUES (?, 'owner', ?, 1, 1, 1)`,
      hostId,
      `Transfer ${hostId.slice(-1).toUpperCase()}`,
    );
  for (const [transferId, hostId, toEmail, status, createdAt] of [
    ["transfer-old", "host-transfer-a", "member@example.test", "pending", NOW - 2_000],
    ["transfer-new", "host-transfer-b", "member@example.test", "pending", NOW - 1_000],
    ["transfer-declined", "host-transfer-c", "member@example.test", "declined", NOW - 500],
    ["transfer-serverless", "host-transfer-c", "serverless@example.test", "pending", NOW - 500],
  ] as const)
    await seed(
      `INSERT INTO remote_owner_transfers(transfer_id, host_id, from_user_id, to_email, status, created_at, expires_at, updated_at)
       VALUES (?, ?, 'owner', ?, ?, ?, ?, ?)`,
      transferId,
      hostId,
      toEmail,
      status,
      createdAt,
      NOW + 7 * DAY_MS,
      createdAt,
    );
  const transferIds = (answer: Answer, field: string) => {
    const list = answer.body[field];
    return Array.isArray(list) ? list.map((entry) => (isDynamicRecord(entry) ? entry.transferId : null)) : null;
  };
  const transferReads = (answer: Answer) =>
    answer.statements.filter((entry) => /\bincoming_owner_transfers\b/u.test(entry.sql));
  const senderReads = (answer: Answer) =>
    answer.statements.filter((entry) => /^SELECT id, email, name FROM users WHERE id IN/u.test(entry.sql));
  const replicaReads = (entries: readonly Statement[]) =>
    entries.length === 1 && entries.every((entry) => entry.instance === "replica" && !entry.write);
  const listedWithTransfers = await send("/v2/remote/hosts", { token: MEMBER_TOKEN });
  const listedTransferReads = transferReads(listedWithTransfers);
  const listedFirstTransfer = Array.isArray(listedWithTransfers.body.pendingIncomingTransfers)
    ? listedWithTransfers.body.pendingIncomingTransfers[0]
    : null;
  check(
    "a host list reads the servers and the pending owner transfers in one replica host statement, and the senders in one replica main statement",
    listedWithTransfers.status === 200 &&
      Array.isArray(listedWithTransfers.body.hosts) &&
      listedWithTransfers.body.hosts.some((host) => isDynamicRecord(host) && host.hostId === HOST_ID) &&
      JSON.stringify(transferIds(listedWithTransfers, "pendingIncomingTransfers")) ===
        JSON.stringify(["transfer-new", "transfer-old"]) &&
      isDynamicRecord(listedFirstTransfer) &&
      listedFirstTransfer.hostName === "Transfer B" &&
      listedFirstTransfer.fromEmail === "owner@example.test" &&
      listedFirstTransfer.fromName === "Owner" &&
      listedTransferReads.length === 1 &&
      listedTransferReads.every(
        (entry) => entry.instance === "replica" && /\bremote_memberships\b/u.test(entry.sql) && !entry.write,
      ) &&
      replicaReads(senderReads(listedWithTransfers)),
    {
      status: listedWithTransfers.status,
      body: listedWithTransfers.body,
      statements: listedWithTransfers.statements.map(describe),
    },
  );
  const transfersRoute = await send("/v2/remote/owner-transfers", { token: MEMBER_TOKEN });
  check(
    "the owner transfer route still answers the same pending transfers",
    transfersRoute.status === 200 &&
      JSON.stringify(transferIds(transfersRoute, "transfers")) === JSON.stringify(["transfer-new", "transfer-old"]),
    { status: transfersRoute.status, body: transfersRoute.body },
  );
  await catchUp();
  const serverless = await signIn("serverless@example.test");
  await catchUp();
  const serverlessList = serverless.token ? await send("/v2/remote/hosts", { token: serverless.token }) : null;
  check(
    "a host list of an account with no server answers its pending transfer from the same host statement and one sender read",
    serverlessList?.status === 200 &&
      Array.isArray(serverlessList.body.hosts) &&
      serverlessList.body.hosts.length === 0 &&
      JSON.stringify(transferIds(serverlessList, "pendingIncomingTransfers")) ===
        JSON.stringify(["transfer-serverless"]) &&
      replicaReads(transferReads(serverlessList)) &&
      replicaReads(senderReads(serverlessList)),
    {
      status: serverlessList?.status,
      body: serverlessList?.body,
      statements: serverlessList?.statements.map(describe),
    },
  );
  const declined = await send("/v2/remote/owner-transfers/transfer-old/decline", {
    method: "POST",
    token: MEMBER_TOKEN,
  });
  await catchUp();
  const afterDecline = await send("/v2/remote/hosts", { token: MEMBER_TOKEN });
  check(
    "a declined transfer leaves the host list at the next read",
    declined.status < 300 &&
      afterDecline.status === 200 &&
      JSON.stringify(transferIds(afterDecline, "pendingIncomingTransfers")) === JSON.stringify(["transfer-new"]),
    { declined: declined.status, status: afterDecline.status, body: afterDecline.body },
  );

  world.type = "session start";
  world.lag = true;
  await primaryOnly(
    `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at)
     VALUES ('host-transfer-a:member', 'host-transfer-a', 'member', 'member', 'active', 1, 1)`,
  );
  const joinedStart = await send("/v2/remote/sessions", {
    ...json("POST", { hostId: "host-transfer-a" }),
    token: MEMBER_TOKEN,
  });
  const joinedStartReads = joinedStart.statements.filter((entry) => START_SESSION_SQL.test(entry.sql));
  check(
    "a session start without a client bookmark reads the primary when the replica does not have the membership",
    joinedStart.status === 201 &&
      typeof joinedStart.body.sessionId === "string" &&
      joinedStartReads.length === 2 &&
      joinedStartReads[0]?.instance === "replica" &&
      joinedStartReads[1]?.instance === "primary",
    { status: joinedStart.status, body: joinedStart.body, statements: joinedStart.statements.map(describe) },
  );
  await catchUp();
  world.lag = false;

  world.type = "Signal home check";
  await seed("UPDATE remote_hosts SET signal_home = 'b' WHERE host_id = ?", HOST_ID);
  const homed = await serviceSigned("/v2/remote/signal-hosts/homed-elsewhere", {
    signal: "a",
    hostIds: [HOST_ID, "host-bookmark"],
  });
  const homedReads = homed.statements.filter((entry) => HOMED_ELSEWHERE_SQL.test(entry.sql));
  check(
    "a Signal home check reads a replica and checks only the named hosts on the primary",
    homed.status === 200 &&
      JSON.stringify(homed.body.hostIds) === JSON.stringify([HOST_ID]) &&
      homedReads.length === 2 &&
      homedReads[0]?.instance === "replica" &&
      homedReads[1]?.instance === "primary",
    { status: homed.status, body: homed.body, statements: homed.statements.map(describe) },
  );
  const homedHere = await serviceSigned("/v2/remote/signal-hosts/homed-elsewhere", {
    signal: "a",
    hostIds: ["host-bookmark"],
  });
  check(
    "a Signal home check that finds no host with another home reads only a replica",
    homedHere.status === 200 &&
      Array.isArray(homedHere.body.hostIds) &&
      homedHere.body.hostIds.length === 0 &&
      homedHere.statements.every((entry) => entry.instance === "replica"),
    { status: homedHere.status, body: homedHere.body, statements: homedHere.statements.map(describe) },
  );
  world.lag = true;
  await primaryOnly("UPDATE remote_hosts SET signal_home = 'a' WHERE host_id = ?", HOST_ID);
  const movedHere = await serviceSigned("/v2/remote/signal-hosts/homed-elsewhere", {
    signal: "a",
    hostIds: [HOST_ID],
  });
  check(
    "a host that moved to this Signal a moment ago is not named while the replica still has its old home",
    movedHere.status === 200 && Array.isArray(movedHere.body.hostIds) && movedHere.body.hostIds.length === 0,
    { status: movedHere.status, body: movedHere.body, statements: movedHere.statements.map(describe) },
  );
  await catchUp();
  world.lag = false;

  world.type = "route wake";
  await seed("UPDATE remote_hosts SET ingress_signal_home = 'b' WHERE host_id = ?", HOST_ID);
  await seed(
    `INSERT INTO slack_workspace_routes(team_id, host_id, account_id, app_id, bot_user_id, connected_at)
     VALUES ('T-known', ?, 'owner', 'A-app', 'U-bot', 1)`,
    HOST_ID,
  );
  await seed(
    `INSERT INTO hosted_servers(server_id, owner_user_id, name, size, plan, billing_interval, currency, desired_state,
       observed_state, idempotency_key, created_at, updated_at)
     VALUES (?, 'owner', 'Sleeping hosted', 'default', 'standard', 'month', 'eur', 'idle', 'stopped',
       'hosted-route-wake-key', 1, 1)`,
    HOST_ID,
  );
  const routeWake = (teamId: string) =>
    serviceSigned("/v2/remote/route-wake", {
      route: { platform: "slack", appId: "A-app", teamId },
      wake: false,
    });
  const known = await routeWake("T-known");
  const knownHome = isDynamicRecord(known.body.home) ? known.body.home : {};
  check(
    "a route wake for a linked route reads only a replica",
    known.status === 200 &&
      known.body.hostId === HOST_ID &&
      known.body.state === "sleeping" &&
      knownHome.id === "b" &&
      known.statements.length === 3 &&
      known.statements.every((entry) => entry.instance === "replica"),
    { status: known.status, body: known.body, statements: known.statements.map(describe) },
  );
  world.lag = true;
  await primaryOnly(
    `INSERT INTO slack_workspace_routes(team_id, host_id, account_id, app_id, bot_user_id, connected_at)
     VALUES ('T-new', ?, 'owner', 'A-app', 'U-bot', 2)`,
    HOST_ID,
  );
  const linkedNow = await routeWake("T-new");
  check(
    "a route wake for a route linked a moment ago finds the host on the primary while the replica lags",
    linkedNow.status === 200 && linkedNow.body.hostId === HOST_ID && linkedNow.body.state === "sleeping",
    { status: linkedNow.status, body: linkedNow.body, statements: linkedNow.statements.map(describe) },
  );
  await primaryOnly("UPDATE hosted_servers SET desired_state = 'stopped' WHERE server_id = ?", HOST_ID);
  await catchUp();
  await primaryOnly("UPDATE hosted_servers SET desired_state = 'idle' WHERE server_id = ?", HOST_ID);
  const resumed = await routeWake("T-known");
  check(
    "a route wake for a server that ended on the replica and sleeps on the primary answers sleeping",
    resumed.status === 200 && resumed.body.state === "sleeping",
    { status: resumed.status, body: resumed.body, statements: resumed.statements.map(describe) },
  );
  const unknown = await routeWake("T-unknown");
  check(
    "a route wake for an unknown route answers not_hosted after one primary check",
    unknown.status === 200 &&
      unknown.body.hostId === null &&
      unknown.body.state === "not_hosted" &&
      unknown.statements.filter((entry) => entry.instance === "primary").length === 1,
    { status: unknown.status, body: unknown.body, statements: unknown.statements.map(describe) },
  );
  await catchUp();
  world.lag = false;

  function sessionChange(statement: Statement): boolean {
    return SESSION_CHANGES_SQL.test(statement.sql);
  }

  function describe(statement: Statement): string {
    return `${statement.constraint}->${statement.instance}${statement.write ? ":write" : ""} ${statement.sql.slice(0, 90)}`;
  }

  await proxy.dispose();
  await rm(work, { recursive: true, force: true });

  const report: RunReport = {
    source: SOURCE,
    passed: checks.length > 0 && checks.every((entry) => entry.passed),
    requestsPerType: REQUESTS_PER_TYPE,
    types,
    weighted: {
      primaryStatementShare: weightedAll > 0 ? weightedPrimary / weightedAll : 0,
      primaryTimeShare: weightedAllMs > 0 ? weightedPrimaryMs / weightedAllMs : 0,
      types: Object.keys(PRODUCTION_REQUESTS_2026_11_27),
    },
    checks,
  };
  await mkdir(dirname(REPORT), { recursive: true });
  await writeFile(REPORT, `${JSON.stringify(report, null, 2)}\n`);
  for (const [type, summary] of Object.entries(types))
    console.log(
      `${type}: primary ${summary.primaryStatements}, replica ${summary.replicaStatements}, primary time ${percent(summary.primaryTimeShare)}`,
    );
  for (const entry of checks) console.log(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}`);
  console.log(`Report: ${REPORT}`);
  if (!report.passed) process.exitCode = 1;
}

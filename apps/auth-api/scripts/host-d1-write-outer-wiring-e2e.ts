import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { HOSTED_SITE_HOST_ID_HEADER, HOSTED_SITE_HOST_TOKEN_HEADER } from "@openbot/contracts/hosted-sites";
import { plugin } from "bun";
import { Effect, Exit, Schema } from "effect";
import { SIGNAL_ENTRY_CRON } from "../src/server/signal-entry-failover";
import { sqliteD1 } from "./sqlite-d1";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "host-d1-write-outer-wiring");
const BASELINE = join(ROOT, "apps", "auth-api", "scripts", "host-d1-write-outer-wiring.unset.json");
const MAIN_MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations");
const HOST_MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations-hosts");
const SRC = join(ROOT, "apps", "auth-api", "src");
const WRITE_BASELINE = process.argv.includes("--write-baseline");
const MODES = ["unset", "on"] as const;
type Mode = (typeof MODES)[number];
const MODE_VARIABLE = "HOST_D1_OUTER_WIRING_MODE";
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const HOST = "host-1";
const MACHINE_TOKEN = "outer-wiring-machine-token";
const SESSION_TOKEN = "outer-wiring-session-token";
const WEBHOOK_URL = "https://signal.test/internal/auth-events";
const HOST_TABLE_PATTERN =
  /\b(remote_hosts|remote_memberships|remote_sessions|company_sign_in_connections|company_sign_in_domains|company_sign_in_users|hosted_servers|custom_server_offers|host_auth_events|host_account_revoke_sweep)\b/u;
const DUE_PROBE = /^host session first-unconstrained: SELECT 1 FROM host_auth_events WHERE next_attempt_at <= \? /u;
const MAIN_COPY_PRUNE =
  /^main primary: DELETE FROM remote_sessions WHERE rowid IN \(SELECT rowid FROM remote_sessions WHERE /u;

const Part = Schema.Struct({
  checks: Schema.Array(
    Schema.Struct({ name: Schema.String, passed: Schema.Boolean, detail: Schema.optional(Schema.Unknown) }),
  ),
  results: Schema.Record(Schema.String, Schema.String),
});
const decodePart = Schema.decodeUnknownSync(Schema.fromJsonString(Part));
const decodeBaseline = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Record(Schema.String, Schema.Array(Schema.String))),
);

interface Check {
  name: string;
  passed: boolean;
  detail?: unknown;
}

const childMode = MODES.find((mode) => mode === process.env[MODE_VARIABLE]);

if (!childMode) {
  await mkdir(OUT, { recursive: true });
  const checks: Check[] = [];
  const results: Partial<Record<Mode, Record<string, string>>> = {};
  for (const mode of WRITE_BASELINE ? (["unset"] as const) : MODES) {
    const child = Bun.spawn([process.execPath, import.meta.path, ...process.argv.slice(2)], {
      env: { ...process.env, [MODE_VARIABLE]: mode },
      stdout: "inherit",
      stderr: "inherit",
    });
    const exitCode = await child.exited;
    if (WRITE_BASELINE) process.exit(exitCode);
    const part = decodePart(
      await readFile(join(OUT, `${mode}.json`), "utf8").catch(() => JSON.stringify({ checks: [], results: {} })),
    );
    checks.push(...part.checks, { name: `${mode}: the scenario process ends with code 0`, passed: exitCode === 0 });
    results[mode] = part.results;
  }
  const unset = results.unset ?? {};
  const on = results.on ?? {};
  for (const name of Object.keys(unset)) {
    check(`the gate on gives the same ${name} result as the gate off`, unset[name] === on[name], {
      unset: unset[name],
      on: on[name],
    });
  }
  function check(name: string, passed: boolean, detail?: unknown) {
    checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
  }
  const passed = checks.length > 0 && checks.every((entry) => entry.passed);
  await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, checks, results }, null, 2)}\n`);
  for (const entry of checks) console.log(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}`);
  if (!passed)
    console.error(
      JSON.stringify(
        checks.filter((entry) => !entry.passed),
        null,
        2,
      ),
    );
  console.log(`Report: ${join(OUT, "report.json")}`);
  process.exit(passed ? 0 : 1);
}

const MODE: Mode = childMode;
const GATE_ON = MODE === "on";
const NOW = Date.now();
const checks: Check[] = [];
const results: Record<string, string> = {};
function keepResult(name: string, value: unknown) {
  results[name] = String(JSON.stringify(value));
}
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name: `${MODE}: ${name}`, passed, ...(detail === undefined ? {} : { detail }) });
}

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}

function migrate(database: DatabaseSync, directory: string) {
  for (const name of readdirSync(directory).sort()) database.exec(readFileSync(join(directory, name), "utf8"));
}

const main = new DatabaseSync(":memory:");
main.exec("PRAGMA foreign_keys = ON");
migrate(main, MAIN_MIGRATIONS);
const host = new DatabaseSync(":memory:");
migrate(host, HOST_MIGRATIONS);

const insertUser = main.prepare(
  "INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 1)",
);
insertUser.run("owner", "email:owner@owner.test", "owner@owner.test", "Owner");
insertUser.run("member", "email:member@example.test", "member@example.test", "Member");
main
  .prepare(
    "INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at) VALUES ('auth-1', 'member', ?, ?, ?, ?)",
  )
  .run(tokenHash(SESSION_TOKEN), NOW + DAY_MS, NOW, NOW);
main
  .prepare(
    `INSERT INTO hosted_sites(id, user_id, hostname, title, description, framework, status, created_at, updated_at, expires_at, route_synced_at)
     VALUES ('site-1', 'owner', 'outer-wiring.openbot.test', 'Site', '', 'vanilla', 'active', 1, 1, ?, 1)`,
  )
  .run(NOW + DAY_MS);
main
  .prepare(
    `INSERT INTO billing_subscriptions(stripe_subscription_id, user_id, stripe_customer_id, server_id, plan, interval, currency, amount, status, current_period_end, updated_at)
     VALUES ('sub-1', 'owner', 'cus-1', ?, 'starter', 'month', 'usd', 500, 'active', ?, 1)`,
  )
  .run(HOST, NOW + DAY_MS);

const hostRows = GATE_ON ? host : main;
hostRows
  .prepare(
    "INSERT INTO remote_hosts(host_id, owner_user_id, name, machine_token_hash, created_at, updated_at) VALUES (?, 'owner', 'Studio', ?, 1, 1)",
  )
  .run(HOST, tokenHash(MACHINE_TOKEN));
const insertMembership = hostRows.prepare(
  "INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at) VALUES (?, ?, ?, ?, 'active', 1, 1)",
);
insertMembership.run("membership-owner", HOST, "owner", "owner");
insertMembership.run("membership-member", HOST, "member", "member");
hostRows
  .prepare(
    `INSERT INTO company_sign_in_connections(host_id, issuer, client_id, client_secret_ciphertext, enabled, updated_by_user_id, tested_at, created_at, updated_at)
     VALUES (?, 'https://issuer.example.test', 'client', 'sealed', 1, 'owner', 1, 1, 1)`,
  )
  .run(HOST);
hostRows.prepare("INSERT INTO company_sign_in_domains(domain, host_id) VALUES ('example.test', ?)").run(HOST);
hostRows
  .prepare(
    "INSERT INTO company_sign_in_users(host_id, user_id, external_id, active, updated_at) VALUES (?, 'member', 'external-member', 1, 1)",
  )
  .run(HOST);
hostRows
  .prepare(
    `INSERT INTO remote_sessions(session_id, host_id, user_id, membership_id, started_at, expires_at, auth_session_hash)
     VALUES ('remote-session-1', ?, 'member', 'membership-member', ?, ?, ?)`,
  )
  .run(HOST, NOW, NOW + DAY_MS, tokenHash(SESSION_TOKEN));

const log: string[] = [];
function recordedD1(database: DatabaseSync, label: string): D1Database {
  const base = sqliteD1(database);
  const sources = new WeakMap<D1PreparedStatement, { readonly query: string; readonly source: D1PreparedStatement }>();
  const record = (route: string, query: string) => {
    log.push(`${label} ${route}: ${query.replace(/\s+/gu, " ").trim()}`);
  };
  const wrap = (route: string, query: string, source: D1PreparedStatement): D1PreparedStatement => {
    const wrapped: D1PreparedStatement = {
      bind: (...values: unknown[]) => wrap(route, query, source.bind(...values)),
      async first<T>(column?: string): Promise<T | null> {
        record(route, query);
        return column === undefined ? source.first<T>() : source.first<T>(column);
      },
      async all<T>(): Promise<D1Result<T>> {
        record(route, query);
        return source.all<T>();
      },
      async run<T>(): Promise<D1Result<T>> {
        record(route, query);
        return source.run<T>();
      },
      raw: () => {
        throw new Error("Unused raw");
      },
    };
    sources.set(wrapped, { query, source });
    return wrapped;
  };
  const batch = <T>(route: string, statements: D1PreparedStatement[]) =>
    base.batch<T>(
      statements.map((statement) => {
        const entry = sources.get(statement);
        if (!entry) throw new Error("A batch statement is not from this database.");
        record(`${route} batch`, entry.query);
        return entry.source;
      }),
    );
  const routed = (route: string) => ({
    prepare: (query: string) => wrap(route, query, base.prepare(query)),
    batch: <T>(statements: D1PreparedStatement[]) => batch<T>(route, statements),
  });
  const primary = routed("primary");
  return {
    prepare: primary.prepare,
    batch: primary.batch,
    exec: (query) => base.exec(query),
    dump: () => base.dump(),
    withSession: (constraint) => ({ ...routed(`session ${String(constraint)}`), getBookmark: () => null }),
  };
}

const DB = recordedD1(main, "main");
const HOST_DB = recordedD1(host, "host");
const scheduled: Promise<unknown>[] = [];
const webhooks: string[] = [];
const fetched: string[] = [];
const originalFetch = globalThis.fetch;
const recordingFetch = async (input: string | URL | Request) => {
  const url = input instanceof Request ? input.url : String(input);
  fetched.push(url);
  if (url === WEBHOOK_URL) {
    webhooks.push(url);
    return new Response(null, { status: 204 });
  }
  return new Response(null, { status: 503 });
};
globalThis.fetch = Object.assign(recordingFetch, { preconnect: originalFetch.preconnect });

const limiter = { limit: async () => ({ success: true }) };
const bucket = {
  get: async () => null,
  put: async () => null,
  delete: async () => undefined,
  list: async () => ({ objects: [], truncated: false, delimitedPrefixes: [] }),
};
const ticketKeys = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const env = {
  DB,
  HOST_DB,
  ...(GATE_ON ? { TRUTH_ADD_BACK_CUTS: "host-d1-write" } : {}),
  AVATARS: bucket,
  SKILLS: bucket,
  SITES: bucket,
  MARKETPLACE_INGRESS_RATE_LIMITER: limiter,
  MARKETPLACE_MUTATION_RATE_LIMITER: limiter,
  MARKETPLACE_UPLOAD_RATE_LIMITER: limiter,
  SITE_REPORT_RATE_LIMITER: limiter,
  GITHUB_TOKEN_RATE_LIMITER: limiter,
  AUTH_EXPOSE_DEVELOPMENT_CODE: "true",
  SITE_REPORT_HASH_SECRET: "outer-wiring-site-secret",
  COMPANY_SIGN_IN_SECRET: "outer-wiring-company-secret",
  STRIPE_SECRET_KEY: "sk_test_outer_wiring",
  REMOTE_AUTH_WEBHOOK_URL: WEBHOOK_URL,
  REMOTE_AUTH_WEBHOOK_SECRET: "outer-wiring-webhook-secret",
  REMOTE_SIGNAL_URL: "wss://signal.test/v1/signal",
  SLACK_CLIENT_ID: "outer-wiring-slack-client",
  SLACK_CLIENT_SECRET: "outer-wiring-slack-secret",
  SLACK_STATE_SECRET: "outer-wiring-slack-state-secret-0123456789",
  DISCORD_CLIENT_ID: "outer-wiring-discord-client",
  DISCORD_CLIENT_SECRET: "outer-wiring-discord-secret",
  DISCORD_STATE_SECRET: "outer-wiring-discord-state-secret-0123456789",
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
  name: "host-d1-outer-wiring-modules",
  setup(build) {
    build.module("cloudflare:workers", () => ({
      exports: {
        env,
        waitUntil: (promise: Promise<unknown>) => {
          scheduled.push(promise.catch(() => undefined));
        },
      },
      loader: "object",
    }));
  },
});

interface RequestAuthModule {
  requestAccountDeletion(): {
    status(userId: string): Effect.Effect<unknown, unknown>;
  };
  requestHostedSiteScope(request: Request, userId: string): Effect.Effect<unknown, unknown>;
  requestAdoptUnlinkedHostedSites(userId: string, serverId: string): Effect.Effect<unknown, unknown>;
  requestHostedSiteService(): {
    list(scope: { kind: "server"; userId: string; serverId: string }): Effect.Effect<unknown, unknown>;
  };
  requestGoogleAppsCredits(): {
    credits: {
      buy(
        serverId: string,
        request: { month: string; requestId: string; credits: number },
      ): Effect.Effect<unknown, unknown>;
    };
  };
  requestCompanySignIn(): {
    scimUser(hostId: string, lookup: { userId: string }): Effect.Effect<unknown, unknown>;
  };
  requestHostedServerService(): {
    list(user: {
      id: string;
      email: string;
      name: string;
      avatarUrl: null;
      analyticsEnabled: null;
      chatColor: null;
    }): Effect.Effect<{ servers: readonly unknown[] }, unknown>;
  };
  requestBillingService(): {
    getState(userId: string): Effect.Effect<{ servers: readonly unknown[] }, unknown>;
  } | null;
  requestAuthService(): {
    logout(sessionToken: string): Effect.Effect<void, unknown>;
  };
  requestCreditMedia(): {
    balance(payer: { wallet: "server"; serverId: string }): Effect.Effect<unknown, unknown>;
  };
  requestSlackApp(): AppAuthorizer;
  requestDiscordApp(): AppAuthorizer;
}

interface AppAuthorizer {
  authorizeUrl(
    user: typeof owner,
    input: { hostId: string; hostNonce: string; hostPublicKey: string; redirectUri: string },
  ): Effect.Effect<string, unknown>;
}

interface WorkerHandlerModule {
  createWorkerHandler(
    fetchHandler: () => Response,
    prune: unknown,
    log: () => undefined,
  ): {
    scheduled(
      controller: { scheduledTime: number; cron?: string },
      bindings: typeof env & { OPENPANEL_CLIENT_ID?: string; OPENPANEL_CLIENT_SECRET?: string },
    ): Promise<void>;
  };
}

interface SessionModule {
  withD1RequestSession(
    request: Request,
    source: D1Database,
    handle: () => Promise<Response>,
    host?: D1Database,
  ): Promise<Response>;
}

const requestAuth: RequestAuthModule = await import(join(SRC, "server/request-auth.ts"));
const sessions: SessionModule = await import(join(SRC, "server/d1-request-session.ts"));
const retention: { pruneExpiredAuthData: unknown } = await import(join(SRC, "server/auth-data-retention.ts"));
const workerHandler: WorkerHandlerModule = await import(join(SRC, "server/worker-handler.ts"));
const { withRequestAuthEventLeases }: { withRequestAuthEventLeases<T>(run: () => T): T } = await import(
  join(SRC, "server/remote-control-plane.ts")
);

type Outcome = { readonly ok: true; readonly value: unknown } | { readonly ok: false; readonly error: string };

function failureOf(cause: unknown): string {
  const text = JSON.stringify(cause);
  const code = /"code":"([^"]+)"/u.exec(text);
  return code?.[1] ?? text.slice(0, 300);
}

const flowLogs: Record<string, string[]> = {};

async function flow(name: string, operation: () => Effect.Effect<unknown, unknown>): Promise<Outcome> {
  const start = log.length;
  let outcome: Outcome = { ok: false, error: "not run" };
  await withRequestAuthEventLeases(() =>
    sessions.withD1RequestSession(
      new Request("https://account.openbot.test/flow", { method: "POST" }),
      DB,
      async () => {
        const exit = await Effect.runPromiseExit(operation());
        outcome = Exit.isSuccess(exit) ? { ok: true, value: exit.value } : { ok: false, error: failureOf(exit.cause) };
        return new Response(null, { status: 204 });
      },
      HOST_DB,
    ),
  );
  while (scheduled.length > 0) await Promise.all(scheduled.splice(0));
  flowLogs[name] = log.slice(start);
  return outcome;
}

function hostTableStatements(entries: readonly string[], label: "main" | "host"): string[] {
  return entries.filter((entry) => entry.startsWith(`${label} `) && HOST_TABLE_PATTERN.test(entry));
}

function scalar(database: DatabaseSync, query: string): number | string | null {
  const row = database.prepare(query).get();
  const value = row ? Object.values(row)[0] : null;
  return typeof value === "number" || typeof value === "string" ? value : null;
}

const SiteList = Schema.Struct({
  sites: Schema.Array(Schema.Struct({ id: Schema.String, serverId: Schema.NullOr(Schema.String) })),
  limit: Schema.Number,
  used: Schema.Number,
  limitReason: Schema.optional(Schema.String),
});

function siteSlots(value: unknown) {
  return Schema.decodeUnknownSync(SiteList)(value);
}

const BillingServers = Schema.Struct({
  servers: Schema.Array(Schema.Struct({ serverName: Schema.NullOr(Schema.String) })),
});

function billingServers(value: unknown) {
  return Schema.decodeUnknownSync(BillingServers)(value);
}

const owner = {
  id: "owner",
  email: "owner@owner.test",
  name: "Owner",
  avatarUrl: null,
  analyticsEnabled: null,
  chatColor: null,
};

const deletionStatus = await flow("account deletion status", () =>
  requestAuth.requestAccountDeletion().status("owner"),
);
keepResult("account deletion status", deletionStatus);

const scopeRequest = new Request("https://account.openbot.test/v1/sites", {
  headers: { [HOSTED_SITE_HOST_ID_HEADER]: HOST, [HOSTED_SITE_HOST_TOKEN_HEADER]: MACHINE_TOKEN },
});
keepResult(
  "hosted site scope",
  await flow("hosted site scope", () => requestAuth.requestHostedSiteScope(scopeRequest, "owner")),
);

keepResult(
  "hosted site adoption",
  await flow("hosted site adoption", () => requestAuth.requestAdoptUnlinkedHostedSites("owner", HOST)),
);
keepResult("hosted site server", scalar(main, "SELECT server_id FROM hosted_sites WHERE id = 'site-1'"));

const siteList = await flow("hosted site list", () =>
  requestAuth.requestHostedSiteService().list({ kind: "server", userId: "owner", serverId: HOST }),
);
keepResult("hosted site list", siteList.ok ? siteSlots(siteList.value) : siteList);

keepResult(
  "Google apps credits",
  await flow("Google apps credits", () =>
    requestAuth
      .requestGoogleAppsCredits()
      .credits.buy(HOST, { month: new Date(NOW).toISOString().slice(0, 7), requestId: "request-1", credits: 1 }),
  ),
);

keepResult(
  "SCIM user",
  await flow("SCIM user", () => requestAuth.requestCompanySignIn().scimUser(HOST, { userId: "member" })),
);

const hostedList = await flow("hosted server list", () => requestAuth.requestHostedServerService().list(owner));
keepResult("hosted server list", hostedList.ok ? { ok: true } : hostedList);

const billing = requestAuth.requestBillingService();
const billingState = billing
  ? await flow("billing state", () => billing.getState("owner"))
  : ({ ok: false, error: "no billing service" } satisfies Outcome);
keepResult("billing state", billingState.ok ? billingServers(billingState.value) : billingState);

const webhooksBeforeLogout = webhooks.length;
keepResult("logout", await flow("logout", () => requestAuth.requestAuthService().logout(SESSION_TOKEN)));
keepResult(
  "remote session ended",
  scalar(hostRows, "SELECT ended_at IS NOT NULL FROM remote_sessions WHERE session_id = 'remote-session-1'") === 1,
);
keepResult("logout webhook", webhooks.length > webhooksBeforeLogout);

main.prepare("UPDATE users SET deletion_scheduled_at = 1 WHERE id = 'owner'").run();
const cronStart = log.length;
const handler = workerHandler.createWorkerHandler(
  () => new Response(null, { status: 404 }),
  retention.pruneExpiredAuthData,
  () => undefined,
);
const hour = Math.floor(NOW / HOUR_MS) * HOUR_MS;
await handler.scheduled({ scheduledTime: hour + 5 * 60_000 }, env);
while (scheduled.length > 0) await Promise.all(scheduled.splice(0));
flowLogs["five-minute cron"] = log.slice(cronStart);
keepResult("account deletion tick", scalar(main, "SELECT deletion_scheduled_at FROM users WHERE id = 'owner'"));

const outbox = GATE_ON ? "host_auth_events" : "remote_auth_events";
const outboxRows = GATE_ON ? host : main;
outboxRows
  .prepare(
    `INSERT INTO ${outbox}(event_id, payload, created_at, attempts, next_attempt_at) VALUES ('signal-cron-event', ?, ?, 0, ?)`,
  )
  .run(JSON.stringify({ type: "remote-session-ended", hostId: HOST, sessionId: "remote-session-1" }), NOW, NOW);
const signalCronStart = log.length;
const webhooksBeforeSignalCron = webhooks.length;
await handler.scheduled({ scheduledTime: NOW + 60_000, cron: SIGNAL_ENTRY_CRON }, env);
while (scheduled.length > 0) await Promise.all(scheduled.splice(0));
flowLogs["signal cron"] = log.slice(signalCronStart);
keepResult(
  "signal cron event delivered",
  scalar(
    outboxRows,
    `SELECT pending_targets IS NULL AND attempted_at IS NOT NULL FROM ${outbox} WHERE event_id = 'signal-cron-event'`,
  ) === 1,
);
keepResult("signal cron webhook", webhooks.length > webhooksBeforeSignalCron);

keepResult(
  "credit media balance",
  await flow("credit media balance", () =>
    requestAuth.requestCreditMedia().balance({ wallet: "server", serverId: HOST }),
  ),
);

const appKeys = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const appPublicKey = Buffer.from(await crypto.subtle.exportKey("raw", appKeys.publicKey)).toString("base64url");
const member = { ...owner, id: "member", email: "member@example.test", name: "Member" };
const apps: [string, () => AppAuthorizer, string][] = [
  ["Slack", () => requestAuth.requestSlackApp(), "https://slack.com/"],
  ["Discord", () => requestAuth.requestDiscordApp(), "https://discord.com/"],
];
for (const [app, service, origin] of apps) {
  for (const user of [owner, member]) {
    const name = `${app} authorize ${user.id}`;
    const outcome = await flow(name, () =>
      service().authorizeUrl(user, {
        hostId: HOST,
        hostNonce: "outer-wiring-nonce-0001",
        hostPublicKey: appPublicKey,
        redirectUri: "https://account.openbot.test/callback",
      }),
    );
    keepResult(name, outcome.ok ? String(outcome.value).startsWith(origin) : outcome);
  }
}

const insertExpiredSession = hostRows.prepare(
  `INSERT INTO remote_sessions(session_id, host_id, user_id, membership_id, started_at, expires_at, auth_session_hash)
   VALUES (?, ?, 'member', 'membership-member', 1, 2, ?)`,
);
const expiredSessions = (prefix: string) =>
  scalar(hostRows, `SELECT COUNT(*) FROM remote_sessions WHERE session_id LIKE '${prefix}%'`);
insertExpiredSession.run("expired-tick-session", HOST, tokenHash("expired-tick"));
main
  .prepare(
    `INSERT INTO credit_holds(job_id, server_id, model_id, credits_tenths, created_at, check_at, expires_at)
     VALUES ('abandoned-server-hold', ?, 'model-1', 10, 1, 2, 3)`,
  )
  .run(HOST);
main
  .prepare(
    `INSERT INTO credit_grants(grant_id, server_id, credits_tenths, remaining_tenths, source, starts_at, expires_at, created_at)
     VALUES ('expired-server-grant', ?, 10, 10, 'license', 1, 2, 1)`,
  )
  .run(HOST);
main
  .prepare(
    `INSERT INTO credit_ledger(entry_id, server_id, amount_tenths, kind, reference, created_at)
     VALUES ('grant:expired-server-grant', ?, 10, 'grant', 'expired-server-grant', 1)`,
  )
  .run(HOST);
const creditCronStart = log.length;
await handler.scheduled(
  { scheduledTime: hour + 10 * 60_000 },
  { ...env, OPENPANEL_CLIENT_ID: "outer-wiring-analytics", OPENPANEL_CLIENT_SECRET: "outer-wiring-analytics-secret" },
);
while (scheduled.length > 0) await Promise.all(scheduled.splice(0));
flowLogs["credit and session cron"] = log.slice(creditCronStart);
keepResult("expired tick session left", expiredSessions("expired-tick"));
keepResult(
  "abandoned server hold",
  scalar(main, "SELECT status || ':' || outcome FROM credit_holds WHERE job_id = 'abandoned-server-hold'"),
);
keepResult(
  "expired server grant",
  scalar(main, "SELECT status FROM credit_grants WHERE grant_id = 'expired-server-grant'"),
);

insertExpiredSession.run("expired-retention-session", HOST, tokenHash("expired-retention"));
const retentionCronStart = log.length;
await handler.scheduled({ scheduledTime: hour + 35 * 60_000 }, env);
while (scheduled.length > 0) await Promise.all(scheduled.splice(0));
flowLogs["retention cron"] = log.slice(retentionCronStart);
keepResult("expired retention session left", expiredSessions("expired-retention"));

if (!GATE_ON) {
  check("no flow sends a statement to HOST_DB", !log.some((entry) => entry.startsWith("host ")), {
    hostStatements: log.filter((entry) => entry.startsWith("host ")),
  });
  if (WRITE_BASELINE) {
    await writeFile(BASELINE, `${JSON.stringify(flowLogs, null, 2)}\n`);
    console.log(`Wrote ${Object.keys(flowLogs).length} flow statement logs to ${BASELINE}`);
    globalThis.fetch = originalFetch;
    process.exit(0);
  }
  const expected = decodeBaseline(readFileSync(BASELINE, "utf8"));
  for (const [name, baseline] of Object.entries(expected)) {
    const actual = flowLogs[name] ?? [];
    const firstDifference = actual.findIndex((statement, index) => statement !== baseline[index]);
    check(
      `${name}: the main D1 gets the same SQL, in the same order, on the same route as the code before this change`,
      baseline.length > 0 && actual.length === baseline.length && firstDifference === -1,
      {
        statements: actual.length,
        baseline: baseline.length,
        ...(firstDifference === -1
          ? {}
          : { index: firstDifference, actual: actual[firstDifference], expected: baseline[firstDifference] }),
      },
    );
  }
  check(
    "the baseline has the same flows as this run",
    JSON.stringify(Object.keys(expected)) === JSON.stringify(Object.keys(flowLogs)),
    { baseline: Object.keys(expected), run: Object.keys(flowLogs) },
  );
} else {
  const hostOnly: [string, RegExp][] = [
    ["account deletion status", /remote_memberships/u],
    ["hosted site scope", /remote_hosts/u],
    ["hosted site adoption", /remote_hosts|hosted_servers|custom_server_offers/u],
    ["hosted site list", /remote_hosts|hosted_servers|custom_server_offers/u],
    ["Google apps credits", /remote_hosts/u],
    ["SCIM user", /company_sign_in_users/u],
    ["hosted server list", /hosted_servers/u],
    ["billing state", /remote_hosts|hosted_servers/u],
    ["logout", /remote_sessions/u],
    ["five-minute cron", /remote_memberships/u],
    ["signal cron", /host_auth_events/u],
    ["credit media balance", /remote_hosts/u],
    ["Slack authorize owner", /remote_hosts/u],
    ["Slack authorize member", /remote_hosts/u],
    ["Discord authorize owner", /remote_hosts/u],
    ["Discord authorize member", /remote_hosts/u],
    ["credit and session cron", /remote_sessions/u],
    ["retention cron", /remote_sessions/u],
  ];
  for (const [name, table] of hostOnly) {
    const entries = flowLogs[name] ?? [];
    const onHost = hostTableStatements(entries, "host").filter((entry) => table.test(entry));
    const mainEntries = hostTableStatements(entries, "main");
    const mainCopyPrune = mainEntries.filter((entry) => MAIN_COPY_PRUNE.test(entry));
    const onMain = mainEntries.filter((entry) => !MAIN_COPY_PRUNE.test(entry));
    const offPrimary = hostTableStatements(entries, "host").filter(
      (entry) => !entry.startsWith("host primary") && !DUE_PROBE.test(entry),
    );
    check(
      `${name}: the host rows come from the HOST_DB primary, and the main D1 gets no host table statement`,
      onHost.length > 0 && onMain.length === 0 && offPrimary.length === 0,
      { onHost, onMain, offPrimary, mainCopyPrune },
    );
  }
  const signalCron = flowLogs["signal cron"] ?? [];
  const probe = signalCron.findIndex((entry) => DUE_PROBE.test(entry));
  const claim = signalCron.findIndex((entry) => entry.startsWith("host primary: UPDATE host_auth_events"));
  check(
    "signal cron: only the due probe reads host_auth_events on a new HOST_DB session, and the claim then runs on the HOST_DB primary",
    probe !== -1 && claim > probe,
    { probe, claim },
  );
  for (const name of ["credit and session cron", "retention cron"]) {
    const prunes = hostTableStatements(flowLogs[name] ?? [], "host").filter((entry) =>
      /^host primary: DELETE FROM remote_sessions WHERE rowid IN \(SELECT rowid FROM remote_sessions WHERE .+ LIMIT \?\) RETURNING 1$/u.test(
        entry,
      ),
    );
    check(
      `${name}: the host prune deletes old remote_sessions rows on the HOST_DB primary with a bounded LIMIT`,
      prunes.length >= 2,
      {
        prunes,
      },
    );
  }
  const creditOwners = hostTableStatements(flowLogs["credit and session cron"] ?? [], "host").filter((entry) =>
    /remote_hosts/u.test(entry),
  );
  check(
    "credit and session cron: the hold sweep and the grant sweep read the server owner on the HOST_DB primary",
    creditOwners.some((entry) => entry.includes("json_each")) &&
      creditOwners.some((entry) => entry.includes("SELECT owner_user_id FROM remote_hosts WHERE host_id = ?1")),
    { creditOwners },
  );
  const drain = (flowLogs.logout ?? []).filter((entry) => entry.includes("host_auth_events"));
  check(
    "logout: the flush drains the host outbox on the HOST_DB primary",
    drain.length > 0 && drain.every((entry) => entry.startsWith("host primary")),
    { drain },
  );
  check(
    "logout: the host outbox event is delivered on HOST_DB",
    scalar(host, "SELECT COUNT(*) FROM host_auth_events WHERE pending_targets IS NULL AND attempted_at IS NOT NULL") ===
      scalar(host, "SELECT COUNT(*) FROM host_auth_events") &&
      Number(scalar(host, "SELECT COUNT(*) FROM host_auth_events")) > 0,
    { events: host.prepare("SELECT * FROM host_auth_events").all() },
  );
}

globalThis.fetch = originalFetch;
await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, `${MODE}.json`), `${JSON.stringify({ checks, results, flowLogs, fetched }, null, 2)}\n`);
process.exit(0);

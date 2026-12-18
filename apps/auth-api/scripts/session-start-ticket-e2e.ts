import { createHash, generateKeyPairSync } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { plugin } from "bun";
import { Effect, Schema } from "effect";
import { issueAccessToken } from "../src/server/access-tokens";
import { sqliteD1 } from "./sqlite-d1";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "session-start-ticket-e2e");
const MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations");
const API = "https://account.openbot.test";
const NOW = Date.now();
const DAY_MS = 24 * 60 * 60 * 1000;
const TOKEN = "session-start-ticket-token-0001";
const HOST = "host-1";
const ACCESS_TOKEN_SECRET = "session-start-ticket-e2e-access-secret";
const SIGNAL_URL = "wss://signal.openbot.test";
const START_PATH = "/v2/remote/sessions/";
const TICKET_PATH = "/v2/remote/sessions/:id/ticket";
const OLD_START_KEYS = ["expiresAt", "hostId", "sessionId"];
const MODES = ["off", "on"] as const;
type Mode = (typeof MODES)[number];

type Result = (typeof Checks.Type.results)[string];

interface Check {
  name: string;
  passed: boolean;
  detail?: unknown;
}

const Checks = Schema.Struct({
  checks: Schema.Array(
    Schema.Struct({ name: Schema.String, passed: Schema.Boolean, detail: Schema.optional(Schema.Unknown) }),
  ),
  results: Schema.Record(Schema.String, Schema.Unknown),
});

const childMode = MODES.find((mode) => mode === process.env.SESSION_START_TICKET_MODE);

if (!childMode) {
  await mkdir(OUT, { recursive: true });
  const checks: Check[] = [];
  const results = new Map<string, Result>();
  for (const mode of MODES) {
    const child = Bun.spawn([process.execPath, import.meta.path], {
      env: { ...process.env, SESSION_START_TICKET_MODE: mode },
      stdout: "inherit",
      stderr: "inherit",
    });
    const exitCode = await child.exited;
    const part = Schema.decodeUnknownSync(Schema.fromJsonString(Checks))(
      await readFile(join(OUT, `${mode}.json`), "utf8").catch(() => JSON.stringify({ checks: [], results: {} })),
    );
    checks.push(...part.checks, {
      name: `switch ${mode}: the scenario process ends with code 0`,
      passed: exitCode === 0,
    });
    for (const [name, value] of Object.entries(part.results)) results.set(`switch ${mode}: ${name}`, value);
  }
  const report = {
    passed: checks.length > 0 && checks.every((entry) => entry.passed),
    checks,
    results: Object.fromEntries(results),
  };
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  for (const entry of checks) console.log(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}`);
  console.log(`Report: ${join(OUT, "report.json")}`);
  process.exit(report.passed ? 0 : 1);
}

const MODE: Mode = childMode;
const checks: Check[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name: `switch ${MODE}: ${name}`, passed, ...(detail === undefined ? {} : { detail }) });
}

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}

function clientPublicKey(): string {
  return generateKeyPairSync("ed25519").publicKey.export({ type: "spki", format: "pem" }).toString().trim();
}

let database = new DatabaseSync(":memory:");
let shim = sqliteD1(database);

function useDatabase(next: DatabaseSync): void {
  database = next;
  shim = sqliteD1(next);
}

function seededDatabase(): DatabaseSync {
  const next = new DatabaseSync(":memory:");
  next.exec("PRAGMA foreign_keys = ON");
  for (const name of readdirSync(MIGRATIONS).sort()) next.exec(readFileSync(join(MIGRATIONS, name), "utf8"));
  next.exec(
    "INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES ('user', 'email:user', 'user@example.test', 'User', 1, 1)",
  );
  next.exec(
    "INSERT INTO users(id, identity_key, email, created_at, updated_at) VALUES ('owner', 'email:owner', 'owner@example.test', 1, 1)",
  );
  next
    .prepare(
      "INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at) VALUES ('auth-1', 'user', ?, ?, ?, ?)",
    )
    .run(tokenHash(TOKEN), NOW + DAY_MS, NOW, NOW);
  next
    .prepare(
      "INSERT INTO remote_hosts(host_id, owner_user_id, name, auth_epoch, created_at, updated_at) VALUES (?, 'owner', 'Host', 3, 1, 1)",
    )
    .run(HOST);
  next
    .prepare(
      "INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at) VALUES ('membership-1', ?, 'user', 'member', 'active', 1, 1)",
    )
    .run(HOST);
  return next;
}

function activeSessions(): number {
  const row = database
    .prepare("SELECT COUNT(*) AS count FROM remote_sessions WHERE host_id = ? AND ended_at IS NULL")
    .get(HOST);
  return Number(row?.count ?? 0);
}

const DB: D1Database = {
  prepare: (sql) => shim.prepare(sql),
  batch: (statements) => shim.batch(statements),
  exec: (sql) => shim.exec(sql),
  withSession: (constraint) => shim.withSession(constraint),
  dump: () => shim.dump(),
};

const limiter = { limit: async () => ({ success: true }) };
const bucket = { get: async () => null, put: async () => null, delete: async () => undefined };
const ticketKeyPair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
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
  AUTH_EXPOSE_DEVELOPMENT_CODE: "true",
  SITE_REPORT_HASH_SECRET: ACCESS_TOKEN_SECRET,
  REMOTE_SIGNAL_URL: SIGNAL_URL,
  REMOTE_TICKET_KEY_ID: "ticket-1",
  REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({
    ...(await crypto.subtle.exportKey("jwk", ticketKeyPair.privateKey)),
    kid: "ticket-1",
  }),
  REMOTE_TICKET_PUBLIC_JWKS: JSON.stringify({
    keys: [{ ...(await crypto.subtle.exportKey("jwk", ticketKeyPair.publicKey)), kid: "ticket-1" }],
  }),
  SESSION_START_TICKET: MODE,
};

plugin({
  name: "worker-route-modules",
  setup(build) {
    build.module("cloudflare:workers", () => ({
      exports: { env, waitUntil: (promise: Promise<unknown>) => void promise.catch(() => undefined) },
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
interface Bootstrap {
  sessionId: string;
  signalUrl: string;
  ticket: string;
}
interface DirectoryClient {
  createBootstrap(hostId: string, key: string, existingSessionId?: string | null): Effect.Effect<Bootstrap, unknown>;
  startSession(hostId: string): Effect.Effect<string, unknown>;
}
interface DirectoryModule {
  RemoteTeamDirectoryClient: new (
    input: {
      apiUrl: string;
      fetch: (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
      verifyHostKeySignature: () => Effect.Effect<boolean>;
    } & ({ token: string } | { authentication: { kind: "browser" } }),
  ) => DirectoryClient;
}
interface DesktopStart {
  sessionId: string;
  ticket: { ticket: string; signalUrl: string } | null;
}
interface DesktopManager {
  initialize(): Effect.Effect<{ status: string }, unknown>;
  startRemoteSession(hostId: string, key?: string | null): Effect.Effect<DesktopStart, unknown>;
  issueRemoteSessionTicket(sessionId: string, key: string): Effect.Effect<{ ticket: string }, unknown>;
}
interface DesktopModule {
  CentralAuthManager: new (options: {
    apiUrl: string;
    storagePath: string;
    fetch: (input: string, init: RequestInit) => Promise<Response>;
    encrypt: (value: string) => Buffer;
    decrypt: (value: Buffer) => string;
  }) => DesktopManager;
}

const SRC = join(ROOT, "apps", "auth-api", "src");
const sessions: LoadedRoute = await import(join(SRC, "routes/v2/remote/sessions/index.ts"));
const v2Ticket: LoadedRoute = await import(join(SRC, "routes/v2/remote/sessions/$sessionId/ticket.ts"));
const v2End: LoadedRoute = await import(join(SRC, "routes/v2/remote/sessions/$sessionId/end.ts"));
const browser: LoadedRoute = await import(join(SRC, "routes/api/browser/$.ts"));
const me: LoadedRoute = await import(join(SRC, "routes/v1/me.ts"));
const accessTokenRoute: LoadedRoute = await import(join(SRC, "routes/v1/auth/access-token.ts"));
const { createWorkerHandler } = await import(join(SRC, "server/worker-handler.ts"));
const directoryModule: DirectoryModule = await import(join(ROOT, "packages/team-client/src/remote-directory.ts"));
const desktopModule: DesktopModule = await import(join(ROOT, "src/main/central-auth-manager.ts"));

function handlerOf(route: LoadedRoute, method: string): Handler {
  const handler = route.Route.options.server.handlers[method];
  if (!handler) throw new Error(`Missing ${method} handler`);
  return handler;
}

const app = createWorkerHandler((request: Request) => {
  const url = new URL(request.url);
  const params = {};
  if (url.pathname === START_PATH && request.method === "POST") return handlerOf(sessions, "POST")({ request, params });
  const ticket = /^\/v2\/remote\/sessions\/([^/]+)\/ticket$/u.exec(url.pathname);
  if (ticket?.[1] && request.method === "POST")
    return handlerOf(v2Ticket, "POST")({ request, params: { sessionId: decodeURIComponent(ticket[1]) } });
  const end = /^\/v2\/remote\/sessions\/([^/]+)\/end$/u.exec(url.pathname);
  if (end?.[1] && request.method === "POST")
    return handlerOf(v2End, "POST")({ request, params: { sessionId: decodeURIComponent(end[1]) } });
  if (url.pathname.startsWith("/api/browser/")) return handlerOf(browser, "ANY")({ request, params });
  if (url.pathname === "/v1/me" && request.method === "GET") return handlerOf(me, "GET")({ request, params });
  if (url.pathname === "/v1/auth/access-token" && request.method === "POST")
    return handlerOf(accessTokenRoute, "POST")({ request, params });
  return Promise.resolve(Response.json({ error: { code: "not_found" } }, { status: 404 }));
});

type Credential = "session" | "access" | "cookie" | "none";
interface Sent {
  method: string;
  path: string;
  credential: Credential;
  status: number;
}
let sent: Sent[] = [];

function credentialOf(headers: Headers): Credential {
  const bearer = /^Bearer (.+)$/u.exec(headers.get("Authorization") ?? "")?.[1];
  if (bearer) return bearer.startsWith("oba1.") ? "access" : "session";
  return headers.has("Cookie") ? "cookie" : "none";
}

async function workerFetch(request: Request): Promise<Response> {
  const response = await app.fetch(request, env);
  const path = new URL(request.url).pathname.replace(/^\/api\/browser(?=\/)/u, "");
  sent.push({ method: request.method, path, credential: credentialOf(request.headers), status: response.status });
  return response;
}

function bearerFetch(input: string | URL | Request, init?: RequestInit): Promise<Response> {
  return workerFetch(new Request(input, init));
}

function browserFetch(input: string | URL | Request, init?: RequestInit): Promise<Response> {
  const request = new Request(input, init);
  request.headers.set("Origin", API);
  request.headers.set("Cookie", `__Host-openbot-web=${TOKEN}`);
  return workerFetch(request);
}

const verifyHostKeySignature = () => Effect.succeed(false);

function bearerDirectory(): DirectoryClient {
  return new directoryModule.RemoteTeamDirectoryClient({
    apiUrl: API,
    token: TOKEN,
    fetch: bearerFetch,
    verifyHostKeySignature,
  });
}

function browserDirectory(): DirectoryClient {
  return new directoryModule.RemoteTeamDirectoryClient({
    apiUrl: API,
    authentication: { kind: "browser" },
    fetch: browserFetch,
    verifyHostKeySignature,
  });
}

const Claims = Schema.Struct({
  sessionId: Schema.String,
  hostId: Schema.String,
  userId: Schema.String,
  clientPublicKey: Schema.optional(Schema.String),
});

function ticketClaims(ticket: string): typeof Claims.Type | null {
  const payload = ticket.split(".")[1];
  return payload
    ? Schema.decodeUnknownSync(Schema.fromJsonString(Claims))(Buffer.from(payload, "base64url").toString())
    : null;
}

function ticketMatches(bootstrap: Bootstrap, key: string): boolean {
  const claims = ticketClaims(bootstrap.ticket);
  return (
    bootstrap.signalUrl === SIGNAL_URL &&
    claims?.sessionId === bootstrap.sessionId &&
    claims.hostId === HOST &&
    claims.userId === "user" &&
    claims.clientPublicKey === key
  );
}

function shape(entries: Sent[]): string[] {
  return entries.map((entry) => `${entry.method} ${entry.path} ${entry.credential} ${entry.status}`);
}

function countsByPath(entries: Sent[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const entry of entries) {
    const path = entry.path.replace(/^\/v2\/remote\/sessions\/[^/]+\//u, "/v2/remote/sessions/:id/");
    const key = `${entry.method} ${path}`;
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}

const results = new Map<string, Result>();
const expectedRequests = MODE === "on" ? 1 : 2;
const requestWord = expectedRequests === 1 ? "1 request" : "2 requests";

async function connect(directory: DirectoryClient) {
  useDatabase(seededDatabase());
  const runs: { requests: Sent[]; ticketValid: boolean }[] = [];
  for (let index = 0; index < 2; index += 1) {
    sent = [];
    const key = clientPublicKey();
    const bootstrap = await Effect.runPromise(directory.createBootstrap(HOST, key, null));
    runs.push({ requests: sent, ticketValid: ticketMatches(bootstrap, key) });
  }
  const [cold, warm] = runs.map((run) => run.requests);
  return {
    ticketsValid: runs.map((run) => run.ticketValid),
    coldRequests: cold?.length ?? 0,
    warmRequests: warm?.length ?? 0,
    coldByPath: countsByPath(cold ?? []),
    warmByPath: countsByPath(warm ?? []),
    coldSent: shape(cold ?? []),
    warmSent: shape(warm ?? []),
    activeSessions: activeSessions(),
  };
}

async function directoryCases() {
  for (const [client, directory, credential] of [
    ["bearer", bearerDirectory, "session"],
    ["browser", browserDirectory, "cookie"],
  ] as const) {
    const report = await connect(directory());
    results.set(`${client} client connect`, report);
    check(
      `${client} client: a connect uses ${requestWord} when the access token is warm`,
      report.ticketsValid.every(Boolean) &&
        (MODE === "off" || report.coldRequests === 1) &&
        report.warmRequests === expectedRequests &&
        report.warmByPath[`POST ${START_PATH}`] === 1 &&
        (report.warmByPath[`POST ${TICKET_PATH}`] ?? 0) === expectedRequests - 1 &&
        report.activeSessions === 1,
      report,
    );
    const starts = [...report.coldSent, ...report.warmSent].filter((line) => line.startsWith(`POST ${START_PATH} `));
    check(
      `${client} client: each session start goes once, with the ${credential} credential and no refused try`,
      starts.length === 2 && starts.every((line) => line === `POST ${START_PATH} ${credential} 201`),
      starts,
    );
  }
}

const StartBody = Schema.Record(Schema.String, Schema.Unknown);

interface StartRequest {
  hostId?: string;
  clientPublicKey?: string | number;
}

async function rawStart(client: "bearer" | "browser", body: StartRequest, credential: string = TOKEN) {
  sent = [];
  const response =
    client === "bearer"
      ? await bearerFetch(new URL(START_PATH, API), {
          method: "POST",
          headers: { Authorization: `Bearer ${credential}`, "Content-Type": "application/json" },
          body: JSON.stringify(body),
        })
      : await browserFetch(new URL(`/api/browser${START_PATH}`, API), {
          method: "POST",
          headers: { "X-OpenBot-Browser": "1", "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
  const decoded = Schema.decodeUnknownSync(Schema.fromJsonString(StartBody))(await response.text());
  return { status: response.status, keys: Object.keys(decoded).sort(), body: decoded };
}

function sameKeys(keys: string[], expected: string[]): boolean {
  return keys.length === expected.length && keys.every((key, index) => key === expected[index]);
}

const SessionTicketField = Schema.Struct({
  sessionId: Schema.String,
  sessionTicket: Schema.Struct({ ticket: Schema.String, expiresAt: Schema.Number, signalUrl: Schema.String }),
});

async function shapeCases() {
  for (const client of ["bearer", "browser"] as const) {
    useDatabase(seededDatabase());
    const oldBody = await rawStart(client, { hostId: HOST });
    results.set(`${client} start, old client body`, oldBody);
    check(
      `${client} start: an old client body gives the old response shape`,
      oldBody.status === 201 && sameKeys(oldBody.keys, OLD_START_KEYS),
      oldBody,
    );

    const key = clientPublicKey();
    const withKey = await rawStart(client, { hostId: HOST, clientPublicKey: key });
    results.set(`${client} start, new client body`, withKey);
    if (MODE === "off") {
      check(
        `${client} start: a new client body gives the old response shape`,
        withKey.status === 201 && sameKeys(withKey.keys, OLD_START_KEYS),
        withKey,
      );
    } else {
      const decoded = Schema.decodeUnknownOption(SessionTicketField)(withKey.body);
      check(
        `${client} start: a new client body gives the old fields and a ticket bound to the key`,
        withKey.status === 201 &&
          sameKeys(withKey.keys, [...OLD_START_KEYS, "sessionTicket"].sort()) &&
          decoded._tag === "Some" &&
          ticketMatches(
            {
              sessionId: decoded.value.sessionId,
              signalUrl: decoded.value.sessionTicket.signalUrl,
              ticket: decoded.value.sessionTicket.ticket,
            },
            key,
          ),
        withKey,
      );
    }

    if (MODE === "off") continue;

    useDatabase(seededDatabase());
    const failed = await rawStart(client, { hostId: HOST, clientPublicKey: "x".repeat(8_193) });
    results.set(`${client} start, ticket failure`, { ...failed, activeSessions: activeSessions() });
    check(
      `${client} start: a ticket failure still starts the session, with no ticket field`,
      failed.status === 201 && sameKeys(failed.keys, OLD_START_KEYS) && activeSessions() === 1,
      { ...failed, activeSessions: activeSessions() },
    );

    const wrongType = await rawStart(client, { hostId: HOST, clientPublicKey: 7 });
    results.set(`${client} start, key that is not text`, wrongType);
    check(
      `${client} start: a key that is not text gives the old response shape`,
      wrongType.status === 201 && sameKeys(wrongType.keys, OLD_START_KEYS),
      wrongType,
    );

    const missingHost = await rawStart(client, { clientPublicKey: clientPublicKey() });
    check(`${client} start: a missing host ID is still refused with 400`, missingHost.status === 400, missingHost);
  }

  if (MODE === "off") return;

  useDatabase(seededDatabase());
  const accessToken = await Effect.runPromise(
    issueAccessToken(ACCESS_TOKEN_SECRET, { sessionId: "auth-1", userId: "user", expiresAt: NOW + DAY_MS }, NOW),
  );
  const accessKey = clientPublicKey();
  const withAccess = await rawStart("bearer", { hostId: HOST, clientPublicKey: accessKey }, accessToken.accessToken);
  const withSession = await rawStart("bearer", { hostId: HOST }, TOKEN);
  const decodedAccess = Schema.decodeUnknownOption(SessionTicketField)(withAccess.body);
  const decodedSession = Schema.decodeUnknownOption(Schema.Struct({ sessionId: Schema.String }))(withSession.body);
  const missingSessionAccess = await Effect.runPromise(
    issueAccessToken(ACCESS_TOKEN_SECRET, { sessionId: "auth-missing", userId: "user", expiresAt: NOW + DAY_MS }, NOW),
  );
  const withMissingSession = await rawStart("bearer", { hostId: HOST }, missingSessionAccess.accessToken);
  results.set("bearer start with an access token", { withAccess, withSession, withMissingSession });
  check(
    "bearer start: a valid access token starts the same account-bound remote session and gets a ticket",
    withAccess.status === 201 &&
      sameKeys(withAccess.keys, [...OLD_START_KEYS, "sessionTicket"].sort()) &&
      decodedAccess._tag === "Some" &&
      ticketMatches(
        {
          sessionId: decodedAccess.value.sessionId,
          signalUrl: decodedAccess.value.sessionTicket.signalUrl,
          ticket: decodedAccess.value.sessionTicket.ticket,
        },
        accessKey,
      ) &&
      withSession.status === 201 &&
      decodedSession._tag === "Some" &&
      decodedAccess.value.sessionId === decodedSession.value.sessionId &&
      withMissingSession.status === 401,
    { withAccess, withSession, withMissingSession },
  );
}

async function startFirstCase() {
  useDatabase(seededDatabase());
  sent = [];
  const directory = bearerDirectory();
  const sessionId = await Effect.runPromise(directory.startSession(HOST));
  const key = clientPublicKey();
  const bootstrap = await Effect.runPromise(directory.createBootstrap(HOST, key, sessionId));
  const report = { sent: shape(sent), byPath: countsByPath(sent) };
  results.set("start first, then ticket", report);
  check(
    "a client that starts the session first still gets its ticket from the ticket route",
    ticketMatches(bootstrap, key) &&
      report.byPath[`POST ${START_PATH}`] === 1 &&
      report.byPath[`POST ${TICKET_PATH}`] === 1 &&
      report.sent[0] === `POST ${START_PATH} session 201`,
    report,
  );
}

async function desktopCase() {
  useDatabase(seededDatabase());
  const storagePath = join(await mkdtemp(join(tmpdir(), "openbot-session-start-ticket-")), "auth.bin");
  await writeFile(storagePath, Buffer.from(JSON.stringify({ version: 2, sessionToken: TOKEN })).toString("base64"));
  const manager = new desktopModule.CentralAuthManager({
    apiUrl: API,
    storagePath,
    fetch: (input, init) => bearerFetch(input, init),
    encrypt: (value) => Buffer.from(value),
    decrypt: (value) => value.toString(),
  });
  const state = await Effect.runPromise(manager.initialize());
  const runs: { requests: string[]; ticketValid: boolean }[] = [];
  for (let index = 0; index < 2; index += 1) {
    sent = [];
    const key = clientPublicKey();
    const started = await Effect.runPromise(manager.startRemoteSession(HOST, key));
    const ticket =
      started.ticket ?? (await Effect.runPromise(manager.issueRemoteSessionTicket(started.sessionId, key)));
    runs.push({
      requests: shape(sent),
      ticketValid: ticketMatches({ sessionId: started.sessionId, signalUrl: SIGNAL_URL, ticket: ticket.ticket }, key),
    });
  }
  const [cold, warm] = runs;
  const report = {
    state: state.status,
    coldRequests: cold?.requests.length ?? 0,
    warmRequests: warm?.requests.length ?? 0,
    runs,
  };
  results.set("desktop connect", report);
  check(
    `desktop: a connect uses ${requestWord} when the access token is warm`,
    state.status === "signed_in" &&
      runs.every((run) => run.ticketValid) &&
      warm?.requests.length === expectedRequests &&
      warm.requests[0] === `POST ${START_PATH} session 201` &&
      (MODE === "off" || cold?.requests.length === 1),
    report,
  );
}

try {
  await directoryCases();
  await shapeCases();
  if (MODE === "on") await startFirstCase();
  await desktopCase();
} catch (error) {
  check("scenario", false, { error: error instanceof Error ? (error.stack ?? error.message) : String(error) });
}

await mkdir(OUT, { recursive: true });
await writeFile(
  join(OUT, `${MODE}.json`),
  `${JSON.stringify({ checks, results: Object.fromEntries(results) }, null, 2)}\n`,
);
process.exit(checks.length > 0 && checks.every((entry) => entry.passed) ? 0 : 1);

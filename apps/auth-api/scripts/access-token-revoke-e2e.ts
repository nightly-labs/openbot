import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { promisify } from "node:util";
import { type Unstable_DevWorker, unstable_dev } from "wrangler";
import WebSocket from "ws";
import type { RevokeProbeRequest, RevokeProbeResult } from "./access-token-revoke-worker";

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, "../../..");
const APP = join(ROOT, "apps", "auth-api");
const PROBE_WORKER = join(APP, "scripts", "access-token-revoke-worker.ts");
const FILE_ROUTE_SHIM = join(APP, "scripts", "file-route-shim.ts");
const MIGRATIONS = join(APP, "migrations");
const WRANGLER = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");
const OUT = join(ROOT, ".openbot-build", "access-token-revoke");
const FAR_FUTURE = 4_102_444_800_000;
const LIFETIME_MINUTES = 60;
const LIFETIME_MS = LIFETIME_MINUTES * 60_000;
const DEFAULT_LIFETIME_MS = 10 * 60_000;
const REVOKE_LIMIT_MS = 60_000;
const POLL_MS = 1_000;
const MESSAGE_LIMIT_MS = 10_000;
const CLOSE_HANDSHAKE_MS = 1_000;
const CLOCK_SLACK_MS = 5_000;
const SESSION_ENDED_CLOSE_CODE = 4001;
const MINUTE_CRON = "*/1 * * * *";
const HOST_ID = "host-revoke";
const SIGNAL_URL = "wss://signal.access-token-revoke.test";
const CLIENT_PUBLIC_KEY = "client-public-key-0123456789";
const TICKET_KEY_ID = "ticket-revoke-1";
const RATE_LIMITERS = [
  "MARKETPLACE_INGRESS_RATE_LIMITER",
  "MARKETPLACE_MUTATION_RATE_LIMITER",
  "MARKETPLACE_UPLOAD_RATE_LIMITER",
  "SITE_REPORT_RATE_LIMITER",
  "GITHUB_TOKEN_RATE_LIMITER",
  "LIVE_ACTIVITY_RATE_LIMITER",
  "FEEDBACK_RATE_LIMITER",
  "WATCH_TICKET_RATE_LIMITER",
  "NEAR_RELAY_RATE_LIMITER",
  "NEAR_CREATE_RATE_LIMITER",
  "AUTH_IP_RATE_LIMITER",
  "AUTH_TICKET_IP_RATE_LIMITER",
  "CONTACT_IP_RATE_LIMITER",
];
const SESSIONS = [
  { id: "auth-alice", userId: "alice" },
  { id: "auth-alice-2", userId: "alice" },
  { id: "auth-bob", userId: "bob" },
  { id: "auth-carol", userId: "carol" },
] as const;
const USERS = ["alice", "bob", "carol"] as const;

const steps: { name: string; passed: boolean; detail?: unknown }[] = [];
const timings: Record<string, number | null> = {};
function check(name: string, passed: boolean, detail?: unknown) {
  steps.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
  console.log(`${passed ? "ok" : "FAIL"} ${name}${passed ? "" : ` ${JSON.stringify(detail ?? null)}`}`);
}

const sessionToken = (sessionId: string) => `revoke-session-token-${sessionId}-0123456789`;

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}

const remoteSession = (authSessionId: string) => `remote-${authSessionId}`;

function quote(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

function seedSql(): string {
  const now = Date.now();
  return [
    ...USERS.map(
      (userId) =>
        `INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (${quote(userId)}, ${quote(`email:${userId}@example.test`)}, ${quote(`${userId}@example.test`)}, ${quote(userId)}, 1, 1);`,
    ),
    ...SESSIONS.map(
      (session) =>
        `INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at, revoked_at) VALUES (${quote(session.id)}, ${quote(session.userId)}, ${quote(tokenHash(sessionToken(session.id)))}, ${FAR_FUTURE}, 1, ${now}, NULL);`,
    ),
    `INSERT INTO hosted_servers(server_id, owner_user_id, name, size, plan, billing_interval, currency, desired_state, observed_state, auth_session_id, idempotency_key, created_at, updated_at)
     VALUES (${quote(HOST_ID)}, 'alice', 'Hosted server', 'small', 'starter', 'month', 'eur', 'running', 'running', 'auth-alice', 'activity', 1, 1);`,
    `INSERT INTO remote_hosts(host_id, owner_user_id, name, machine_token_hash, device_public_key, auth_epoch, created_at, updated_at) VALUES (${quote(HOST_ID)}, 'alice', ${quote(HOST_ID)}, ${quote(tokenHash("host-revoke-machine-token"))}, 'host-revoke-device-key', 1, 1, 1);`,
    ...USERS.map(
      (userId) =>
        `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at) VALUES (${quote(`${HOST_ID}:${userId}`)}, ${quote(HOST_ID)}, ${quote(userId)}, ${quote(userId === "alice" ? "owner" : "member")}, 'active', 1, 1);`,
    ),
    ...SESSIONS.map(
      (session) =>
        `INSERT INTO remote_sessions(session_id, host_id, user_id, membership_id, started_at, ended_at, expires_at, auth_session_hash) VALUES (${quote(remoteSession(session.id))}, ${quote(HOST_ID)}, ${quote(session.userId)}, ${quote(`${HOST_ID}:${session.userId}`)}, 1, NULL, ${FAR_FUTURE}, ${quote(tokenHash(sessionToken(session.id)))});`,
    ),
  ].join("\n");
}

async function ticketVars() {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const privateJwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  const publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  return {
    REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({ ...privateJwk, kid: TICKET_KEY_ID }),
    REMOTE_TICKET_PUBLIC_JWKS: JSON.stringify({ keys: [{ ...publicJwk, kid: TICKET_KEY_ID }] }),
    REMOTE_TICKET_KEY_ID: TICKET_KEY_ID,
  };
}

async function startWorker(): Promise<Unstable_DevWorker> {
  const work = join(OUT, "worker");
  await rm(work, { recursive: true, force: true });
  await mkdir(work, { recursive: true });
  const state = join(work, "state");
  const config = join(work, "wrangler.jsonc");
  await writeFile(
    config,
    JSON.stringify({
      name: "access-token-revoke-e2e",
      main: PROBE_WORKER,
      compatibility_date: "2026-08-18",
      compatibility_flags: ["nodejs_compat"],
      alias: { "@tanstack/solid-router": FILE_ROUTE_SHIM },
      define: { "import.meta.env.PROD": "false", "import.meta.env.DEV": "true", "import.meta.env.SSR": "true" },
      d1_databases: [
        {
          binding: "DB",
          database_name: "openbot-auth",
          database_id: "access-token-revoke-e2e",
          migrations_dir: MIGRATIONS,
        },
      ],
      durable_objects: { bindings: [{ name: "ACCOUNT_LIVE", class_name: "MeasuredAccountLive" }] },
      migrations: [{ tag: "access-token-revoke-v1", new_sqlite_classes: ["MeasuredAccountLive"] }],
      r2_buckets: ["AVATARS", "SKILLS", "SITES"].map((binding) => ({
        binding,
        bucket_name: `access-token-revoke-e2e-${binding.toLowerCase()}`,
      })),
      ratelimits: RATE_LIMITERS.map((binding, index) => ({
        name: binding,
        namespace_id: String(9_400 + index),
        simple: { limit: 100_000, period: 60 },
      })),
      triggers: { crons: [MINUTE_CRON] },
      vars: {
        ACCOUNT_LIVE_TICKETS: "on",
        SESSION_TRUTH_MODE: "read",
        REMOTE_SIGNAL_URL: SIGNAL_URL,
        ...(await ticketVars()),
        SITE_REPORT_HASH_SECRET: "access-token-revoke-e2e-secret-not-for-production",
        AUTH_EXPOSE_DEVELOPMENT_CODE: "true",
      },
    }),
  );
  const env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
  const wrangler = (args: string[]) => run(WRANGLER, args, { cwd: work, env, maxBuffer: 64 * 1024 * 1024 });
  await wrangler(["d1", "migrations", "apply", "openbot-auth", "--local", "--persist-to", state, "-c", config]);
  const seed = join(work, "seed.sql");
  await writeFile(seed, seedSql());
  await wrangler(["d1", "execute", "openbot-auth", "--local", "--persist-to", state, "-c", config, "--file", seed]);
  return unstable_dev(PROBE_WORKER, {
    config,
    persistTo: state,
    local: true,
    logLevel: "error",
    experimental: { disableExperimentalWarning: true, testScheduled: true },
  });
}

interface LiveMessage {
  type?: string;
  id?: string;
  status?: number;
  code?: string;
}

interface LiveClient {
  socket: WebSocket;
  next(): Promise<LiveMessage | string>;
  closed: Promise<{ code: number; at: number }>;
  closedAt(): number | null;
}

function liveClient(url: string, credential: string): Promise<LiveClient> {
  return new Promise((resolveOpen, rejectOpen) => {
    const options = { headers: { Authorization: `Bearer ${credential}` }, closeTimeout: CLOSE_HANDSHAKE_MS };
    const socket = new WebSocket(url, options);
    const queue: (LiveMessage | string)[] = [];
    const waiters: ((message: LiveMessage | string) => void)[] = [];
    let closedAt: number | null = null;
    socket.on("message", (data) => {
      const text = data.toString();
      let message: LiveMessage | string = text;
      try {
        message = JSON.parse(text);
      } catch {}
      const waiter = waiters.shift();
      if (waiter) waiter(message);
      else queue.push(message);
    });
    const closed = new Promise<{ code: number; at: number }>((resolveClose) => {
      socket.on("close", (code) => {
        closedAt = Date.now();
        resolveClose({ code, at: closedAt });
      });
    });
    socket.on("unexpected-response", (_request, response) => rejectOpen(new Error(`status ${response.statusCode}`)));
    socket.on("error", rejectOpen);
    socket.on("open", () =>
      resolveOpen({
        socket,
        closed,
        closedAt: () => closedAt,
        next: () => {
          const queued = queue.shift();
          if (queued !== undefined) return Promise.resolve(queued);
          return new Promise((resolveMessage, rejectMessage) => {
            const timer = setTimeout(() => rejectMessage(new Error("No message.")), MESSAGE_LIMIT_MS);
            waiters.push((message) => {
              clearTimeout(timer);
              resolveMessage(message);
            });
          });
        },
      }),
    );
  });
}

function upgradeStatus(url: string, credential: string): Promise<number> {
  return new Promise((resolveStatus) => {
    const socket = new WebSocket(url, { headers: { Authorization: `Bearer ${credential}` } });
    socket.on("unexpected-response", (_request, response) => {
      resolveStatus(response.statusCode ?? 0);
      socket.terminate();
    });
    socket.on("open", () => {
      resolveStatus(101);
      socket.close();
    });
    socket.on("error", () => resolveStatus(0));
  });
}

function closedWithin(client: LiveClient, limitMs: number): Promise<{ code: number; at: number } | null> {
  const timeout = new AbortController();
  return Promise.race([client.closed, delay(limitMs, null, { signal: timeout.signal })]).finally(() => timeout.abort());
}

async function waitFor(probe: () => Promise<boolean>, limitMs: number): Promise<number | null> {
  const started = Date.now();
  while (Date.now() - started <= limitMs) {
    if (await probe()) return Date.now() - started;
    await new Promise((wake) => setTimeout(wake, POLL_MS));
  }
  return null;
}

const worker = await startWorker();
const origin = `http://${worker.address}:${worker.port}`;
const liveUrl = `ws://${worker.address}:${worker.port}/v1/live`;
const opened: LiveClient[] = [];

async function probe(request: RevokeProbeRequest): Promise<RevokeProbeResult> {
  const response = await worker.fetch(`${origin}/__probe`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(request),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Probe failed with ${response.status}: ${text.slice(0, 2_000)}`);
  return JSON.parse(text);
}

async function issue(sessionId: string): Promise<{ accessToken: string; expiresAt: number; requestedAt: number }> {
  const requestedAt = Date.now();
  const response = await worker.fetch(`${origin}/v1/auth/access-token`, {
    method: "POST",
    headers: { Authorization: `Bearer ${sessionToken(sessionId)}` },
  });
  const text = await response.text();
  if (response.status !== 200) throw new Error(`Access token failed with ${response.status}: ${text.slice(0, 500)}`);
  return { ...JSON.parse(text), requestedAt };
}

async function runMinuteJob(): Promise<void> {
  const response = await worker.fetch(`${origin}/__scheduled?cron=${encodeURIComponent(MINUTE_CRON)}`);
  await response.arrayBuffer();
}

async function meStatus(credential: string): Promise<number> {
  const response = await worker.fetch(`${origin}/v1/me`, { headers: { Authorization: `Bearer ${credential}` } });
  await response.arrayBuffer();
  return response.status;
}

async function ticketRouteStatus(credential: string, remoteSessionId: string): Promise<number> {
  const response = await worker.fetch(`${origin}/v2/remote/sessions/${remoteSessionId}/ticket`, {
    method: "POST",
    headers: { Authorization: `Bearer ${credential}`, "content-type": "application/json" },
    body: JSON.stringify({ clientPublicKey: CLIENT_PUBLIC_KEY }),
  });
  await response.arrayBuffer();
  return response.status;
}

async function activityStatus(credential: string): Promise<number> {
  const response = await worker.fetch(`${origin}/v2/hosting/servers/${HOST_ID}/activity`, {
    method: "POST",
    headers: { Authorization: `Bearer ${credential}`, "content-type": "application/json" },
    body: JSON.stringify({ inUse: true, nextRunAt: null }),
  });
  await response.arrayBuffer();
  return response.status;
}

async function open(credential: string): Promise<LiveClient> {
  const client = await liveClient(liveUrl, credential);
  opened.push(client);
  await client.next();
  return client;
}

let ticketCount = 0;
async function liveTicket(client: LiveClient, remoteSessionId: string): Promise<LiveMessage | string> {
  ticketCount += 1;
  const id = `ticket-${ticketCount}`;
  client.socket.send(
    JSON.stringify({ type: "ticket-request", id, sessionId: remoteSessionId, clientPublicKey: CLIENT_PUBLIC_KEY }),
  );
  for (;;) {
    const reply = await client.next();
    if (typeof reply === "object" && reply.id === id) return reply;
  }
}

const isTicket = (reply: LiveMessage | string) => typeof reply === "object" && reply.type === "ticket";
const isSignInRequired = (reply: LiveMessage | string) =>
  typeof reply === "object" &&
  reply.type === "ticket-error" &&
  reply.status === 401 &&
  reply.code === "sign_in_required";

try {
  const { profile } = await probe({ op: "profile-upgrade" });
  check(
    "An old profile keeps its session and private preferences when an older Worker sends a later snapshot",
    profile?.legacy === true && profile.preserved && profile.revoked,
    profile,
  );
  check(
    "Reads and stale snapshots write no rows. The upgrade and revoke each write two rows. A profile sync writes one.",
    profile?.legacyReadRows === 0 &&
      profile.readRows === 0 &&
      profile.upgradeRows === 2 &&
      profile.oldWorkerRows === 1 &&
      profile.staleRows === 0 &&
      profile.revokeRows === 2,
    profile,
  );
  await runMinuteJob();
  const lifetimes = await Promise.all(
    [null, "", "9", "10", "17", "30", "60", "61", "15.5", "abc", " 60 "].map(async (minutes) => ({
      minutes,
      ...(await probe({ op: "lifetime", minutes })),
    })),
  );
  const expectedLifetime = (minutes: string | null) =>
    minutes?.trim() === "60"
      ? 3_600_000
      : minutes === "30"
        ? 1_800_000
        : minutes === "17"
          ? 1_020_000
          : DEFAULT_LIFETIME_MS;
  check(
    "without read mode or AccountLive, the default is 10 min and whole minutes from 10 to 60 override it",
    lifetimes.every(
      ({ minutes, lifetimeMs, withoutLiveMs }) =>
        lifetimeMs === expectedLifetime(minutes) && withoutLiveMs === expectedLifetime(minutes),
    ),
    lifetimes,
  );
  check(
    "with both safeguards, only an unset value selects the 60 min default and invalid values give 10 min",
    lifetimes.every(
      ({ minutes, readLifetimeMs }) => readLifetimeMs === (minutes === null ? LIFETIME_MS : expectedLifetime(minutes)),
    ),
    lifetimes,
  );

  const aliceAccess = await issue("auth-alice");
  const aliceOtherAccess = await issue("auth-alice-2");
  const bobAccess = await issue("auth-bob");
  const carolAccess = await issue("auth-carol");
  const issuedLifetime = aliceAccess.expiresAt - aliceAccess.requestedAt;
  check(
    "the Worker uses 60 min when AccountLive checks sessions in read mode",
    Math.abs(issuedLifetime - LIFETIME_MS) <= CLOCK_SLACK_MS && aliceAccess.accessToken.startsWith("oba1."),
    { issuedLifetime },
  );

  check(
    "before the revoke the access token works on /v1/me, the ticket route and the live upgrade",
    (await meStatus(aliceAccess.accessToken)) === 200 &&
      (await ticketRouteStatus(aliceAccess.accessToken, remoteSession("auth-alice"))) === 200 &&
      (await upgradeStatus(liveUrl, aliceAccess.accessToken)) === 101,
  );

  const aliceAccessSocket = await open(aliceAccess.accessToken);
  const aliceSessionSocket = await open(sessionToken("auth-alice"));
  const aliceOtherSocket = await open(aliceOtherAccess.accessToken);
  check(
    "an access-token socket gets a ticket",
    isTicket(await liveTicket(aliceAccessSocket, remoteSession("auth-alice"))),
  );

  const activity = {
    access: await activityStatus(aliceAccess.accessToken),
    otherSession: await activityStatus(sessionToken("auth-alice-2")),
    hostSession: await activityStatus(sessionToken("auth-alice")),
  };
  check(
    "only the hosted server's own session can report activity",
    activity.access === 401 && activity.otherSession === 404 && activity.hostSession === 204,
    activity,
  );
  const logoutAt = Date.now();
  const logout = await worker.fetch(`${origin}/v1/auth/logout`, {
    method: "POST",
    headers: { Authorization: `Bearer ${sessionToken("auth-alice")}` },
  });
  await logout.arrayBuffer();
  check("sign-out answers 204", logout.status === 204, logout.status);
  const meAfterLogout = await meStatus(aliceAccess.accessToken);
  timings.signOutMeRefusedMs = Date.now() - logoutAt;
  check("after sign-out /v1/me refuses the old access token at once", meAfterLogout === 401, meAfterLogout);
  const activityAfterLogout = await activityStatus(sessionToken("auth-alice"));
  check("sign-out stops activity reports from that session", activityAfterLogout === 404, activityAfterLogout);
  const ticketAfterLogout = await ticketRouteStatus(aliceAccess.accessToken, remoteSession("auth-alice"));
  check("after sign-out the ticket route refuses the old access token", ticketAfterLogout === 401, ticketAfterLogout);
  const upgradeAfterLogout = await upgradeStatus(liveUrl, aliceAccess.accessToken);
  check("after sign-out the live upgrade refuses the old access token", upgradeAfterLogout === 401, upgradeAfterLogout);
  const [accessClosed, sessionClosed] = await Promise.all([
    closedWithin(aliceAccessSocket, REVOKE_LIMIT_MS),
    closedWithin(aliceSessionSocket, REVOKE_LIMIT_MS),
  ]);
  timings.signOutAccessSocketClosedMs = accessClosed ? accessClosed.at - logoutAt : null;
  timings.signOutSessionSocketClosedMs = sessionClosed ? sessionClosed.at - logoutAt : null;
  check(
    "after sign-out the live sockets of that session close with 4001 in 60 s (access token and session token)",
    accessClosed?.code === SESSION_ENDED_CLOSE_CODE && sessionClosed?.code === SESSION_ENDED_CLOSE_CODE,
    { accessClosed, sessionClosed },
  );
  aliceOtherSocket.socket.send("ping");
  const otherPong = await aliceOtherSocket.next();
  const otherTicket = await liveTicket(aliceOtherSocket, remoteSession("auth-alice-2"));
  const otherMe = await meStatus(aliceOtherAccess.accessToken);
  check(
    "the socket of another session of the same user stays open and works",
    otherPong === "pong" && aliceOtherSocket.closedAt() === null && isTicket(otherTicket) && otherMe === 200,
    { otherPong, closedAt: aliceOtherSocket.closedAt(), otherTicket, otherMe },
  );

  const bobSocket = await open(bobAccess.accessToken);
  check(
    "before the revoke bob's socket gets a ticket",
    isTicket(await liveTicket(bobSocket, remoteSession("auth-bob"))),
  );
  const foreignAt = Date.now();
  await probe({ op: "foreign-revoke", sessionId: "auth-bob" });
  const bobTicketRoute = await ticketRouteStatus(bobAccess.accessToken, remoteSession("auth-bob"));
  check(
    "a revoke by another D1 writer: the ticket route refuses the access token at once",
    bobTicketRoute === 401,
    bobTicketRoute,
  );
  const bobLiveTicket = await liveTicket(bobSocket, remoteSession("auth-bob"));
  check(
    "a revoke by another D1 writer: the open socket gets no ticket",
    isSignInRequired(bobLiveTicket) || bobSocket.closedAt() !== null,
    bobLiveTicket,
  );
  timings.foreignMeRefusedMs = await waitFor(
    async () => (await meStatus(bobAccess.accessToken)) === 401,
    REVOKE_LIMIT_MS,
  );
  check(
    "a revoke by another D1 writer: /v1/me refuses the access token in 60 s",
    timings.foreignMeRefusedMs !== null,
    timings.foreignMeRefusedMs,
  );
  timings.foreignUpgradeRefusedMs = await waitFor(
    async () => (await upgradeStatus(liveUrl, bobAccess.accessToken)) === 401,
    REVOKE_LIMIT_MS,
  );
  check(
    "a revoke by another D1 writer: the live upgrade refuses the access token in 60 s",
    timings.foreignUpgradeRefusedMs !== null,
    timings.foreignUpgradeRefusedMs,
  );
  timings.foreignSocketClosedBeforeCronMs =
    bobSocket.closedAt() === null ? null : (bobSocket.closedAt() ?? 0) - foreignAt;
  const cronAt = Date.now();
  if (bobSocket.closedAt() === null) await runMinuteJob();
  const bobClosed = await closedWithin(bobSocket, REVOKE_LIMIT_MS);
  timings.foreignSocketClosedAfterCronMs =
    bobClosed && timings.foreignSocketClosedBeforeCronMs === null ? bobClosed.at - cronAt : null;
  check(
    "a revoke by another D1 writer: the minute job (or a repair sync) closes the socket with 4001",
    bobClosed?.code === SESSION_ENDED_CLOSE_CODE,
    { bobClosed, timings },
  );

  const carolSocket = await open(carolAccess.accessToken);
  const push = await probe({
    op: "stale-sync",
    userId: "carol",
    sessionId: "auth-carol",
    tokenHash: tokenHash(sessionToken("auth-carol")),
  });
  const carolClosed = await closedWithin(carolSocket, MESSAGE_LIMIT_MS);
  check(
    "the revoke push closes the socket and writes 0 rows (a stale snapshot that the store skips)",
    push.pushRowsWritten === 0 && carolClosed?.code === SESSION_ENDED_CLOSE_CODE,
    { push, carolClosed },
  );
  check(
    "the push does not revoke: carol's access token still works",
    (await meStatus(carolAccess.accessToken)) === 200,
  );
} catch (error) {
  check("run completed", false, error instanceof Error ? (error.stack ?? error.message) : String(error));
} finally {
  for (const client of opened) client.socket.terminate();
  await worker.stop();
}

await mkdir(OUT, { recursive: true });
const passed = steps.every((step) => step.passed);
const report = {
  passed,
  setup: {
    worker:
      "wrangler unstable_dev (workerd) with the real routes, the real live route, the real AccountLive object and the real minute job",
    accessTokenLifetimeMinutes: LIFETIME_MINUTES,
    sessionTruthMode: "read",
    revokeLimitMs: REVOKE_LIMIT_MS,
  },
  timings,
  steps,
};
await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(
  `${passed ? "PASS" : "FAIL"} access token revoke (${steps.length} checks), report ${join(OUT, "report.json")}`,
);
process.exitCode = passed ? 0 : 1;

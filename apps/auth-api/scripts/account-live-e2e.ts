import { execFile, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { decodeProtectedHeader, importJWK, jwtVerify } from "jose";
import { type Unstable_DevWorker, unstable_dev } from "wrangler";
import WebSocket from "ws";
import type { ProbeRequest, ProbeResult } from "./account-live-worker";

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, "../../..");
const APP = join(ROOT, "apps", "auth-api");
const PROBE_WORKER = join(APP, "scripts", "account-live-worker.ts");
const CLIENT_PROBE = join(ROOT, "scripts", "account-live-client-probe.ts");
const MIGRATIONS = join(APP, "migrations");
const WRANGLER = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");
const OUT = join(ROOT, ".openbot-build", "account-live");
const FAR_FUTURE = 4_102_444_800_000;
const MESSAGE_LIMIT_MS = 10_000;
const SOCKETS_PER_USER = 32;
const CLOSE_HANDSHAKE_MS = 1_000;
const ACCESS_TOKEN_TEST_MS = 3_000;
const CLOCK_SLACK_MS = 1_000;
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
];
const USERS = ["alice", "bob", "carol", "dave", "erin", "frank", "gina", "hana", "ivan"] as const;
const LARGE_HOST_COUNT = 1_500;
const LARGE_NAME_LENGTH = 40;
const TOO_LARGE_HOST_COUNT = 4_000;
const TOO_LARGE_NAME_LENGTH = 200;
const HOSTS_MAX_BYTES = 1_000_000;
const HOSTS_BURST = 8;
const HOSTS_IN_FLIGHT = 4;
const HOST_ID = "host-live";
const SIGNAL_URL = "wss://signal.account-live.test";
const CLIENT_PUBLIC_KEY = "client-public-key-0123456789";
const TICKET_KEY_ID = "ticket-live-1";

const steps: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  steps.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
  console.log(`${passed ? "ok" : "FAIL"} ${name}${passed ? "" : ` ${JSON.stringify(detail ?? null)}`}`);
}

const sessionToken = (userId: string) => `live-session-token-${userId}-0123456789`;

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}

function quote(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

function remoteSessionSql(sessionId: string, userId: string, endedAt: number | null, authSessionHash?: string): string {
  return `INSERT INTO remote_sessions(session_id, host_id, user_id, membership_id, started_at, ended_at, expires_at, auth_session_hash) VALUES (${quote(sessionId)}, ${quote(HOST_ID)}, ${quote(userId)}, ${quote(`${HOST_ID}:${userId}`)}, 1, ${endedAt ?? "NULL"}, ${FAR_FUTURE}, ${authSessionHash ? quote(authSessionHash) : "NULL"});`;
}

function seedSql(): string {
  return [
    ...USERS.flatMap((userId) => [
      `INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (${quote(userId)}, ${quote(`email:${userId}@example.test`)}, ${quote(`${userId}@example.test`)}, ${quote(userId)}, 1, 1);`,
      `INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at, revoked_at) VALUES (${quote(`auth-${userId}`)}, ${quote(userId)}, ${quote(tokenHash(sessionToken(userId)))}, ${FAR_FUTURE}, 1, ${Date.now()}, NULL);`,
    ]),
    `INSERT INTO remote_hosts(host_id, owner_user_id, name, machine_token_hash, device_public_key, auth_epoch, created_at, updated_at) VALUES (${quote(HOST_ID)}, 'alice', ${quote(HOST_ID)}, ${quote(tokenHash("host-live-machine-token"))}, 'host-live-device-key', 1, 1, 1);`,
    `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at) VALUES (${quote(`${HOST_ID}:alice`)}, ${quote(HOST_ID)}, 'alice', 'owner', 'active', 1, 1);`,
    ...["bob", "erin", "hana", "ivan"].map(
      (userId) =>
        `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at) VALUES (${quote(`${HOST_ID}:${userId}`)}, ${quote(HOST_ID)}, ${quote(userId)}, 'member', 'active', 1, 1);`,
    ),
    remoteSessionSql("session-alice", "alice", null),
    remoteSessionSql("session-alice-web", "alice", null, tokenHash(sessionToken("alice"))),
    remoteSessionSql("session-bob", "bob", null),
    remoteSessionSql("session-bob-ended", "bob", 1),
    remoteSessionSql("session-erin", "erin", null),
    remoteSessionSql("session-hana", "hana", null),
    remoteSessionSql("session-ivan", "ivan", null),
  ].join("\n");
}

async function ticketKeys() {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const privateJwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  const publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  return {
    publicJwk,
    vars: {
      REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({ ...privateJwk, kid: TICKET_KEY_ID }),
      REMOTE_TICKET_PUBLIC_JWKS: JSON.stringify({ keys: [{ ...publicJwk, kid: TICKET_KEY_ID }] }),
      REMOTE_TICKET_KEY_ID: TICKET_KEY_ID,
    },
  };
}

const keys = await ticketKeys();

async function startProbe(): Promise<Unstable_DevWorker> {
  const work = join(OUT, "probe");
  await rm(work, { recursive: true, force: true });
  await mkdir(work, { recursive: true });
  const state = join(work, "state");
  const config = join(work, "wrangler.jsonc");
  await writeFile(
    config,
    JSON.stringify({
      name: "account-live-e2e",
      main: PROBE_WORKER,
      compatibility_date: "2026-08-18",
      compatibility_flags: ["nodejs_compat"],
      define: { "import.meta.env.PROD": "false", "import.meta.env.DEV": "true", "import.meta.env.SSR": "true" },
      rules: [
        { type: "Text", globs: ["**/*.md?raw"], fallthrough: true },
        { type: "Data", globs: ["**/*.webp"], fallthrough: true },
      ],
      d1_databases: [
        { binding: "DB", database_name: "openbot-auth", database_id: "account-live-e2e", migrations_dir: MIGRATIONS },
      ],
      durable_objects: {
        bindings: [
          { name: "ACCOUNT_LIVE", class_name: "MeasuredAccountLive" },
          { name: "ACCOUNT_LIVE_WRITES", class_name: "MeasuredAccountLive" },
          { name: "ACCOUNT_LIVE_TICKETS_OFF", class_name: "TicketsOffAccountLive" },
          { name: "ACCOUNT_LIVE_HOSTS_OFF", class_name: "HostsOffAccountLive" },
          { name: "ACCOUNT_LIVE_SIGN_IN", class_name: "SignInStateAccountLive" },
          { name: "ACCOUNT_LIVE_TRUTH", class_name: "TruthAccountLive" },
          { name: "ACCOUNT_LIVE_TRUTH_DOWN", class_name: "DownTruthAccountLive" },
          { name: "ACCOUNT_LIVE_THROWS", class_name: "ThrowingAccountLive" },
          { name: "HOST_STATE_TRUTH", class_name: "SourceHostState" },
          { name: "HOST_STATE_DOWN", class_name: "DownHostState" },
        ],
      },
      migrations: [
        {
          tag: "account-live-v1",
          new_sqlite_classes: [
            "MeasuredAccountLive",
            "TicketsOffAccountLive",
            "HostsOffAccountLive",
            "SignInStateAccountLive",
            "TruthAccountLive",
            "DownTruthAccountLive",
            "ThrowingAccountLive",
            "SourceHostState",
            "DownHostState",
          ],
        },
      ],
      r2_buckets: ["AVATARS", "SKILLS", "SITES"].map((binding) => ({
        binding,
        bucket_name: `account-live-e2e-${binding.toLowerCase()}`,
      })),
      ratelimits: RATE_LIMITERS.map((binding, index) => ({
        name: binding,
        namespace_id: String(9_300 + index),
        simple: { limit: 100_000, period: 60 },
      })),
      vars: {
        ACCOUNT_LIVE_TICKETS: "on",
        ACCOUNT_LIVE_HOSTS: "on",
        REMOTE_SIGNAL_URL: SIGNAL_URL,
        ...keys.vars,
        SITE_REPORT_HASH_SECRET: "account-live-e2e-secret-not-for-production",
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
    experimental: { disableExperimentalWarning: true },
  });
}

interface LiveMessage {
  type: string;
  version?: number;
  topics?: string[];
  features?: string[];
  bookmark?: string | null;
  id?: string;
  ticket?: string;
  expiresAt?: number;
  signalUrl?: string;
  status?: number;
  code?: string;
  body?: unknown;
}

interface LiveClient {
  socket: WebSocket;
  next(): Promise<LiveMessage | string>;
  closed: Promise<{ code: number; reason: string }>;
}

function liveClient(url: string, headers: Record<string, string>): Promise<LiveClient> {
  return new Promise((resolveOpen, rejectOpen) => {
    const options = { headers, closeTimeout: CLOSE_HANDSHAKE_MS };
    const socket = new WebSocket(url, options);
    const queue: (LiveMessage | string)[] = [];
    const waiters: ((message: LiveMessage | string) => void)[] = [];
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
    const closed = new Promise<{ code: number; reason: string }>((resolveClose) => {
      socket.on("close", (code, reason) => resolveClose({ code, reason: reason.toString() }));
    });
    socket.on("unexpected-response", (_request, response) => {
      rejectOpen(new Error(`status ${response.statusCode}`));
    });
    socket.on("error", rejectOpen);
    socket.on("open", () =>
      resolveOpen({
        socket,
        closed,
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

async function upgradeStatus(url: string, headers: Record<string, string>): Promise<number> {
  return (await upgradeReply(url, headers)).status;
}

function upgradeReply(url: string, headers: Record<string, string>): Promise<{ status: number; retryAfter?: string }> {
  return new Promise((resolveStatus) => {
    const socket = new WebSocket(url, { headers });
    socket.on("unexpected-response", (_request, response) => {
      const retryAfter = response.headers["retry-after"];
      resolveStatus({ status: response.statusCode ?? 0, ...(retryAfter === undefined ? {} : { retryAfter }) });
      socket.terminate();
    });
    socket.on("open", () => {
      resolveStatus({ status: 101 });
      socket.close();
    });
    socket.on("error", () => resolveStatus({ status: 0 }));
  });
}

interface ClientProbeStep {
  name: string;
  passed: boolean;
  detail?: unknown;
}

function clientProbe(input: Record<string, string>): Promise<ClientProbeStep[]> {
  return new Promise((resolveSteps, rejectSteps) => {
    const child = spawn("bun", [CLIENT_PROBE], { cwd: ROOT, stdio: ["pipe", "pipe", "inherit"] });
    let output = "";
    child.stdout.on("data", (chunk) => {
      output += chunk.toString();
    });
    child.on("error", rejectSteps);
    child.on("close", (code) => {
      if (code !== 0) rejectSteps(new Error(`Client probe exited with ${code}.`));
      else resolveSteps(JSON.parse(output));
    });
    child.stdin.end(JSON.stringify(input));
  });
}

function bearer(userId: string): Record<string, string> {
  return { Authorization: `Bearer ${sessionToken(userId)}` };
}

const worker = await startProbe();
const origin = `http://${worker.address}:${worker.port}`;
const liveUrl = `ws://${worker.address}:${worker.port}/v1/live`;
const browserUrl = `ws://${worker.address}:${worker.port}/api/browser/live`;
const browserHeaders = (userId: string, from = origin) => ({
  Origin: from,
  Cookie: `__Host-openbot-web=${sessionToken(userId)}`,
});

async function probe(request: ProbeRequest): Promise<ProbeResult> {
  const response = await worker.fetch(`${origin}/__probe`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(request),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Probe failed with ${response.status}: ${text.slice(0, 2_000)}`);
  return JSON.parse(text);
}

const opened: LiveClient[] = [];
const listRequests = { socket: 0, http: 0 };
interface HostListSize {
  hosts: number;
  httpBytes: number;
  socketBytes?: number;
  reply?: LiveMessage | string;
}
const hostList: {
  large?: HostListSize;
  tooLarge?: HostListSize;
  burst?: { requests: number; listed: number; rateLimited: number };
} = {};
async function open(url: string, headers: Record<string, string>): Promise<LiveClient> {
  const client = await liveClient(url, headers);
  opened.push(client);
  return client;
}

try {
  check(
    "no binding answers 404",
    (await upgradeStatus(liveUrl, { ...bearer("alice"), "x-probe-live": "unbound" })) === 404,
  );
  check("no credential answers 401", (await upgradeStatus(liveUrl, {})) === 401);
  check(
    "bad credential answers 401",
    (await upgradeStatus(liveUrl, { Authorization: "Bearer not-a-session-token-0123456789" })) === 401,
  );
  check(
    "wrong browser origin answers 403",
    (await upgradeStatus(browserUrl, browserHeaders("alice", "https://evil.test"))) === 403,
  );
  const plain = await worker.fetch(`${origin}/v1/live`, { headers: bearer("alice") });
  check("plain GET answers 426", plain.status === 426, plain.status);
  const post = await worker.fetch(`${origin}/v1/live`, { method: "POST", headers: bearer("alice") });
  check("POST answers 405", post.status === 405, post.status);

  const alice = await open(liveUrl, bearer("alice"));
  const aliceState = await alice.next();
  check(
    "bearer socket gets state version 0",
    typeof aliceState === "object" && aliceState.type === "state" && aliceState.version === 0,
    aliceState,
  );
  alice.socket.send("ping");
  const pong = await alice.next();
  check("ping gets pong", pong === "pong", pong);

  await probe({ op: "profile", userId: "alice" });
  const profile = await alice.next();
  check(
    "profile change sends changed profile with a bookmark",
    typeof profile === "object" &&
      profile.type === "changed" &&
      profile.version === 1 &&
      profile.topics?.join(",") === "profile" &&
      typeof profile.bookmark === "string",
    profile,
  );

  const aliceBrowser = await open(browserUrl, browserHeaders("alice"));
  const browserState = await aliceBrowser.next();
  check(
    "browser cookie socket gets the current version",
    typeof browserState === "object" && browserState.type === "state" && browserState.version === 1,
    browserState,
  );
  const bob = await open(liveUrl, bearer("bob"));
  const bobState = await bob.next();
  check("other user starts at version 0", typeof bobState === "object" && bobState.version === 0, bobState);

  await probe({ op: "servers", userIds: ["alice", "bob"] });
  const aliceServers = await alice.next();
  const browserServers = await aliceBrowser.next();
  const bobServers = await bob.next();
  check(
    "servers change reaches the bearer socket",
    typeof aliceServers === "object" && aliceServers.version === 2 && aliceServers.topics?.join(",") === "servers",
    aliceServers,
  );
  check(
    "servers change reaches the browser socket",
    typeof browserServers === "object" &&
      browserServers.version === 2 &&
      browserServers.topics?.join(",") === "servers",
    browserServers,
  );
  check(
    "servers change reaches each member",
    typeof bobServers === "object" && bobServers.version === 1 && bobServers.topics?.join(",") === "servers",
    bobServers,
  );

  await probe({ op: "credits", userId: "alice" });
  const credits = await alice.next();
  check(
    "credit change sends changed credits",
    typeof credits === "object" && credits.version === 3 && credits.topics?.join(",") === "credits",
    credits,
  );
  await aliceBrowser.next();

  const outbox = await probe({ op: "outbox" });
  const events = outbox.events ?? [];
  check(
    "outbox rows for live are delivered",
    events.length === 3 &&
      events.some((event) => event.type === "account-profile-changed") &&
      events.every((event) => event.delivered),
    events,
  );

  alice.socket.close(1000);
  await alice.closed;
  const again = await open(liveUrl, bearer("alice"));
  const againState = await again.next();
  check(
    "reconnect gets the last version",
    typeof againState === "object" && againState.type === "state" && againState.version === 3,
    againState,
  );

  const carol: LiveClient[] = [];
  for (let index = 0; index < SOCKETS_PER_USER; index += 1) {
    const client = await open(liveUrl, bearer("carol"));
    await client.next();
    carol.push(client);
  }
  const extra = await open(liveUrl, bearer("carol"));
  await extra.next();
  const first = carol[0];
  const replaced = first
    ? await Promise.race([
        first.closed,
        new Promise<null>((resolveTimeout) => setTimeout(() => resolveTimeout(null), MESSAGE_LIMIT_MS)),
      ])
    : null;
  check("socket above the limit closes the oldest with 4000", replaced?.code === 4000, replaced);
  const stillOpen = carol.slice(1).every((client) => client.socket.readyState === WebSocket.OPEN);
  check("other sockets stay open", stillOpen && extra.socket.readyState === WebSocket.OPEN);

  const rowsWritten = async (userId: string) => (await probe({ op: "writes", userId })).rowsWritten ?? -1;
  const dave = await open(liveUrl, bearer("dave"));
  await dave.next();
  dave.socket.send("ping");
  await dave.next();
  dave.socket.close(1000);
  await dave.closed;
  const daveAgain = await open(liveUrl, bearer("dave"));
  await daveAgain.next();
  const idleRows = await rowsWritten("dave");
  check("upgrade, ping and reconnect write 0 rows", idleRows === 0, idleRows);
  await probe({ op: "sign-in-requests", userId: "dave" });
  const signInNotice = await daveAgain.next();
  check(
    "sign-in request notice reaches the socket",
    typeof signInNotice === "object" && signInNotice.type === "sign-in-requests",
    signInNotice,
  );
  const signInRows = await rowsWritten("dave");
  check("sign-in request notice writes 0 rows", signInRows === 0, signInRows);
  await probe({ op: "profile", userId: "dave" });
  await daveAgain.next();
  const firstChangeRows = await rowsWritten("dave");
  check("first change writes 3 rows: the table once and the version", firstChangeRows === 3, firstChangeRows);
  await probe({ op: "profile", userId: "dave" });
  await daveAgain.next();
  const secondChangeRows = await rowsWritten("dave");
  check("next change writes 1 row", secondChangeRows - firstChangeRows === 1, secondChangeRows);

  const cold = await probe({ op: "cold-presence", userId: "carol" });
  check(
    "presence after restart uses no SQL and writes no rows",
    cold.restarted === true && cold.queries === 0 && cold.rowsWritten === 0,
    cold,
  );
  const coldHeaders = { ...bearer("carol"), "x-probe-live": "sign-in-state" };
  const failedNotice = await upgradeReply(liveUrl, coldHeaders);
  const failure = await probe({ op: "notice-failure", userId: "carol" });
  check(
    "a notice read failure returns 503 before the object accepts the socket",
    failedNotice.status === 503 && failedNotice.retryAfter === "5" && failure.socketsAtFailure === 0,
    { failedNotice, failure },
  );
  const recovered = await open(liveUrl, coldHeaders);
  const recoveredState = await recovered.next();
  const recoveredNotice = await recovered.next();
  const recoveredRows = await probe({ op: "writes", userId: "carol", objects: "sign-in-state" });
  check(
    "recovery sends the stored version before the notice and writes no rows",
    typeof recoveredState === "object" &&
      recoveredState.type === "state" &&
      recoveredState.version === 1 &&
      typeof recoveredNotice === "object" &&
      recoveredNotice.type === "sign-in-requests" &&
      recoveredRows.rowsWritten === 0,
    { recoveredState, recoveredNotice, recoveredRows },
  );

  const signInHeaders = { ...bearer("dave"), "x-probe-live": "sign-in-state" };
  const noticeRows = async () =>
    (await probe({ op: "writes", userId: "dave", objects: "sign-in-state" })).rowsWritten ?? -1;
  const signInState = await open(liveUrl, signInHeaders);
  const signInStateMessage = await signInState.next();
  check(
    "the object list cache enables the sign-in-requests feature by default",
    typeof signInStateMessage === "object" &&
      signInStateMessage.type === "state" &&
      signInStateMessage.features?.join(",") === "tickets,hosts,sign-in-requests",
    signInStateMessage,
  );
  signInState.socket.send("ping");
  const noWaitingNotice = await signInState.next();
  check("no waiting request sends no notice after state", noWaitingNotice === "pong", noWaitingNotice);
  const signInIdleRows = await noticeRows();
  check("sign-in state upgrade writes 0 rows", signInIdleRows === 0, signInIdleRows);
  await probe({ op: "sign-in-requests", userId: "dave", objects: "sign-in-state" });
  const signInStateNotice = await signInState.next();
  check(
    "sign-in state notice reaches the open socket",
    typeof signInStateNotice === "object" && signInStateNotice.type === "sign-in-requests",
    signInStateNotice,
  );
  const firstNoticeRows = await noticeRows();
  check("first notice writes 3 rows: the table once and the time", firstNoticeRows === 3, firstNoticeRows);
  signInState.socket.close(1000);
  await signInState.closed;
  const signInReconnect = await open(liveUrl, signInHeaders);
  const reconnectState = await signInReconnect.next();
  const reconnectNotice = await signInReconnect.next();
  check(
    "a reconnect within the request time gets state, then the notice",
    typeof reconnectState === "object" &&
      reconnectState.type === "state" &&
      typeof reconnectNotice === "object" &&
      reconnectNotice.type === "sign-in-requests",
    { reconnectState, reconnectNotice },
  );
  const reconnectRows = await noticeRows();
  check("sign-in state reconnect writes 0 rows", reconnectRows === firstNoticeRows, reconnectRows);
  await probe({ op: "sign-in-requests", userId: "dave", objects: "sign-in-state" });
  await signInReconnect.next();
  const secondNoticeRows = await noticeRows();
  check("next notice writes 1 row", secondNoticeRows - firstNoticeRows === 1, secondNoticeRows);
  const otherUser = await open(liveUrl, { ...bearer("alice"), "x-probe-live": "sign-in-state" });
  await otherUser.next();
  otherUser.socket.send("ping");
  const otherUserNext = await otherUser.next();
  check("a notice of one user is not sent to another user", otherUserNext === "pong", otherUserNext);

  const ticketKey = await importJWK(keys.publicJwk, "ES256");
  let requestCount = 0;
  const requestTicket = async (client: LiveClient, sessionId: string) => {
    requestCount += 1;
    const id = `ticket-${requestCount}`;
    client.socket.send(JSON.stringify({ type: "ticket-request", id, sessionId, clientPublicKey: CLIENT_PUBLIC_KEY }));
    const reply = await client.next();
    return { id, reply };
  };
  const isError = (reply: LiveMessage | string, id: string, status: number, code: string) =>
    typeof reply === "object" &&
    reply.type === "ticket-error" &&
    reply.id === id &&
    reply.status === status &&
    reply.code === code;

  const bobRowsBefore = await rowsWritten("bob");
  const bobTickets = await open(liveUrl, bearer("bob"));
  const ticketState = await bobTickets.next();
  check(
    "state lists the tickets and hosts features",
    typeof ticketState === "object" &&
      ticketState.type === "state" &&
      ticketState.features?.join(",") === "tickets,hosts",
    ticketState,
  );
  const issued = await requestTicket(bobTickets, "session-bob");
  const issuedReply = issued.reply;
  if (typeof issuedReply === "object" && issuedReply.type === "ticket" && typeof issuedReply.ticket === "string") {
    const verified = await jwtVerify(issuedReply.ticket, ticketKey, { audience: "openbot-remote" });
    check(
      "member gets a signed ticket for their session",
      issuedReply.id === issued.id &&
        issuedReply.signalUrl === SIGNAL_URL &&
        typeof issuedReply.expiresAt === "number" &&
        decodeProtectedHeader(issuedReply.ticket).kid === TICKET_KEY_ID &&
        verified.payload.sessionId === "session-bob" &&
        verified.payload.userId === "bob" &&
        verified.payload.hostId === HOST_ID &&
        verified.payload.clientPublicKey === CLIENT_PUBLIC_KEY,
      { reply: { ...issuedReply, ticket: "<ticket>" }, payload: verified.payload },
    );
  } else check("member gets a signed ticket for their session", false, issuedReply);
  const other = await requestTicket(bobTickets, "session-alice");
  check(
    "session of another user answers 403 session_inactive",
    isError(other.reply, other.id, 403, "session_inactive"),
    other,
  );
  const ended = await requestTicket(bobTickets, "session-bob-ended");
  check("ended session answers 403 session_inactive", isError(ended.reply, ended.id, 403, "session_inactive"), ended);
  bobTickets.socket.send(JSON.stringify({ type: "ticket-request", id: "no-session" }));
  const afterMalformed = await requestTicket(bobTickets, "session-bob");
  check(
    "malformed request gets no reply",
    typeof afterMalformed.reply === "object" && afterMalformed.reply.id === afterMalformed.id,
    afterMalformed.reply,
  );
  const bobRowsAfter = await rowsWritten("bob");
  check("ticket requests write 0 object rows", bobRowsAfter - bobRowsBefore === 0, { bobRowsBefore, bobRowsAfter });

  const spoofed = await open(liveUrl, {
    ...bearer("erin"),
    "x-openbot-live-account": JSON.stringify({ authSessionHash: tokenHash(sessionToken("bob")) }),
  });
  await spoofed.next();
  const spoofedTicket = await requestTicket(spoofed, "session-bob");
  check(
    "client account header is replaced by the route",
    isError(spoofedTicket.reply, spoofedTicket.id, 403, "session_inactive"),
    spoofedTicket,
  );
  const erinTicket = await requestTicket(spoofed, "session-erin");
  check(
    "socket keeps its own account",
    typeof erinTicket.reply === "object" && erinTicket.reply.type === "ticket",
    erinTicket.reply,
  );

  const access = await probe({ op: "access-token", userId: "erin", expiresInMs: ACCESS_TOKEN_TEST_MS });
  const accessExpiresAt = Date.now() + ACCESS_TOKEN_TEST_MS;
  const accessSocket = await open(liveUrl, { Authorization: `Bearer ${access.accessToken ?? ""}` });
  await accessSocket.next();
  const accessTicket = await requestTicket(accessSocket, "session-erin");
  check(
    "access token socket gets a ticket",
    typeof accessTicket.reply === "object" && accessTicket.reply.type === "ticket",
    accessTicket.reply,
  );
  let expiredReply: Awaited<ReturnType<typeof requestTicket>> | null = null;
  while (Date.now() < accessExpiresAt + MESSAGE_LIMIT_MS) {
    const attempt = await requestTicket(accessSocket, "session-erin");
    if (typeof attempt.reply === "object" && attempt.reply.type === "ticket-error") {
      expiredReply = attempt;
      break;
    }
  }
  check(
    "access token socket stops at the token expiry",
    expiredReply !== null &&
      isError(expiredReply.reply, expiredReply.id, 401, "sign_in_required") &&
      Date.now() >= accessExpiresAt - CLOCK_SLACK_MS,
    expiredReply,
  );

  await probe({ op: "revoke", userId: "erin" });
  const revoked = await requestTicket(spoofed, "session-erin");
  check(
    "revoked sign-in answers 401 sign_in_required",
    isError(revoked.reply, revoked.id, 401, "sign_in_required"),
    revoked,
  );

  let hostsRequestCount = 0;
  const requestHosts = async (client: LiveClient, bookmark: string | null = null) => {
    hostsRequestCount += 1;
    listRequests.socket += 1;
    const id = `hosts-${hostsRequestCount}`;
    client.socket.send(JSON.stringify({ type: "hosts-request", id, bookmark }));
    const reply = await client.next();
    return { id, reply };
  };
  const httpHosts = async (headers: Record<string, string>) => {
    listRequests.http += 1;
    const response = await worker.fetch(`${origin}/v2/remote/hosts/`, { headers });
    const text = await response.text();
    return { status: response.status, bytes: Buffer.byteLength(text), body: JSON.parse(text) };
  };
  const hostCount = (body: unknown) =>
    typeof body === "object" && body !== null && "hosts" in body && Array.isArray(body.hosts) ? body.hosts.length : -1;
  const listsBody = (reply: LiveMessage | string, id: string, body: unknown) =>
    typeof reply === "object" &&
    reply.type === "hosts" &&
    reply.id === id &&
    JSON.stringify(reply.body) === JSON.stringify(body);
  const isHostsError = (reply: LiveMessage | string, id: string, status: number, code: string) =>
    typeof reply === "object" &&
    reply.type === "hosts-error" &&
    reply.id === id &&
    reply.status === status &&
    reply.code === code;
  const replyType = (reply: LiveMessage | string) => (typeof reply === "object" ? reply.type : reply);

  const aliceHttp = await httpHosts(bearer("alice"));
  check("HTTP lists the servers", aliceHttp.status === 200 && hostCount(aliceHttp.body) === 1, aliceHttp.status);
  const aliceRowsBefore = await rowsWritten("alice");
  const aliceHosts = await open(liveUrl, bearer("alice"));
  await aliceHosts.next();
  const bearerHosts = await requestHosts(aliceHosts);
  check(
    "bearer socket lists the same servers as HTTP with a bookmark",
    listsBody(bearerHosts.reply, bearerHosts.id, aliceHttp.body) &&
      typeof bearerHosts.reply === "object" &&
      typeof bearerHosts.reply.bookmark === "string",
    replyType(bearerHosts.reply),
  );
  const replyBookmark = typeof bearerHosts.reply === "object" ? (bearerHosts.reply.bookmark ?? null) : null;
  const bookmarkHosts = await requestHosts(aliceHosts, replyBookmark);
  check(
    "request with the reply bookmark lists the same servers",
    listsBody(bookmarkHosts.reply, bookmarkHosts.id, aliceHttp.body),
    replyType(bookmarkHosts.reply),
  );
  const aliceBrowserHosts = await open(browserUrl, browserHeaders("alice"));
  await aliceBrowserHosts.next();
  const browserHosts = await requestHosts(aliceBrowserHosts);
  check(
    "browser socket lists the same servers as HTTP",
    listsBody(browserHosts.reply, browserHosts.id, aliceHttp.body),
    replyType(browserHosts.reply),
  );
  const aliceAccess = await probe({ op: "access-token", userId: "alice", expiresInMs: 10 * 60_000 });
  const aliceAccessSocket = await open(liveUrl, { Authorization: `Bearer ${aliceAccess.accessToken ?? ""}` });
  await aliceAccessSocket.next();
  const accessHosts = await requestHosts(aliceAccessSocket);
  check(
    "access token socket lists the same servers as HTTP",
    listsBody(accessHosts.reply, accessHosts.id, aliceHttp.body),
    replyType(accessHosts.reply),
  );
  const aliceRowsAfter = await rowsWritten("alice");
  check("server list requests write 0 object rows", aliceRowsAfter - aliceRowsBefore === 0, {
    aliceRowsBefore,
    aliceRowsAfter,
  });
  aliceHosts.socket.send(JSON.stringify({ type: "hosts-request" }));
  const afterMalformedHosts = await requestHosts(aliceHosts);
  check(
    "malformed server list request gets no reply",
    typeof afterMalformedHosts.reply === "object" && afterMalformedHosts.reply.id === afterMalformedHosts.id,
    afterMalformedHosts.reply,
  );

  const revokedHosts = await requestHosts(spoofed);
  check(
    "revoked sign-in gets hosts-error 401 unauthorized",
    isHostsError(revokedHosts.reply, revokedHosts.id, 401, "unauthorized"),
    revokedHosts.reply,
  );

  const hostsOff = await open(liveUrl, { ...bearer("bob"), "x-probe-live": "hosts-off" });
  const hostsOffState = await hostsOff.next();
  check(
    "with the object list cache, explicit hosts and sign-in state off leave only the tickets feature",
    typeof hostsOffState === "object" &&
      hostsOffState.type === "state" &&
      hostsOffState.features?.join(",") === "tickets",
    hostsOffState,
  );
  hostsOff.socket.send(JSON.stringify({ type: "hosts-request", id: "hosts-off", bookmark: null }));
  hostsOff.socket.send("ping");
  const hostsOffReply = await hostsOff.next();
  check("hosts off gives no server list reply", hostsOffReply === "pong", hostsOffReply);

  await probe({ op: "many-hosts", userId: "frank", count: LARGE_HOST_COUNT, nameLength: LARGE_NAME_LENGTH });
  await probe({ op: "many-hosts", userId: "gina", count: TOO_LARGE_HOST_COUNT, nameLength: TOO_LARGE_NAME_LENGTH });
  const frankHttp = await httpHosts(bearer("frank"));
  const frank = await open(liveUrl, bearer("frank"));
  await frank.next();
  const frankHosts = await requestHosts(frank);
  const frankBytes = Buffer.byteLength(JSON.stringify(frankHosts.reply));
  hostList.large = { hosts: hostCount(frankHttp.body), httpBytes: frankHttp.bytes, socketBytes: frankBytes };
  check(
    "large server list fits in one message and equals HTTP",
    hostCount(frankHttp.body) === LARGE_HOST_COUNT &&
      frankBytes < HOSTS_MAX_BYTES &&
      listsBody(frankHosts.reply, frankHosts.id, frankHttp.body),
    hostList.large,
  );
  const ginaHttp = await httpHosts(bearer("gina"));
  const gina = await open(liveUrl, bearer("gina"));
  await gina.next();
  const ginaHosts = await requestHosts(gina);
  hostList.tooLarge = { hosts: hostCount(ginaHttp.body), httpBytes: ginaHttp.bytes, reply: ginaHosts.reply };
  check(
    "too large server list gets hosts-error 413 while HTTP lists it",
    ginaHttp.status === 200 &&
      hostCount(ginaHttp.body) === TOO_LARGE_HOST_COUNT &&
      ginaHttp.bytes > HOSTS_MAX_BYTES &&
      isHostsError(ginaHosts.reply, ginaHosts.id, 413, "too_large"),
    hostList.tooLarge,
  );

  const burstIds = Array.from({ length: HOSTS_BURST }, (_, index) => `hosts-burst-${index}`);
  for (const id of burstIds) frank.socket.send(JSON.stringify({ type: "hosts-request", id, bookmark: null }));
  listRequests.socket += HOSTS_BURST;
  const burstReplies: (LiveMessage | string)[] = [];
  for (const _id of burstIds) burstReplies.push(await frank.next());
  const listed = burstReplies.filter((reply) =>
    listsBody(reply, typeof reply === "object" ? (reply.id ?? "") : "", frankHttp.body),
  );
  const limited = burstReplies.filter(
    (reply) => typeof reply === "object" && isHostsError(reply, reply.id ?? "", 429, "rate_limited"),
  );
  const repliedIds = new Set(burstReplies.map((reply) => (typeof reply === "object" ? reply.id : reply)));
  hostList.burst = { requests: HOSTS_BURST, listed: listed.length, rateLimited: limited.length };
  check(
    "a burst gets a list or 429 rate_limited for each request",
    listed.length + limited.length === HOSTS_BURST &&
      listed.length >= HOSTS_IN_FLIGHT &&
      burstIds.every((id) => repliedIds.has(id)),
    hostList.burst,
  );

  const ticketsOff = await open(liveUrl, { ...bearer("bob"), "x-probe-live": "tickets-off" });
  const offState = await ticketsOff.next();
  check(
    "tickets off lists only the hosts feature",
    typeof offState === "object" && offState.type === "state" && offState.features?.join(",") === "hosts",
    offState,
  );
  ticketsOff.socket.send(
    JSON.stringify({ type: "ticket-request", id: "off", sessionId: "session-bob", clientPublicKey: CLIENT_PUBLIC_KEY }),
  );
  const onAfterOff = await requestTicket(bobTickets, "session-bob");
  ticketsOff.socket.send("ping");
  const offReply = await ticketsOff.next();
  check(
    "tickets off gives no reply while the same request on gets one",
    offReply === "pong" && typeof onAfterOff.reply === "object" && onAfterOff.reply.type === "ticket",
    { offReply, onAfterOff: typeof onAfterOff.reply === "object" ? onAfterOff.reply.type : onAfterOff.reply },
  );

  const aliceTickets = await open(liveUrl, bearer("alice"));
  await aliceTickets.next();
  const bearerLegacy = await requestTicket(aliceTickets, "session-alice");
  check(
    "bearer socket gets a ticket for a session of another sign-in of its user",
    typeof bearerLegacy.reply === "object" && bearerLegacy.reply.type === "ticket",
    bearerLegacy.reply,
  );
  const aliceWeb = await open(browserUrl, browserHeaders("alice"));
  await aliceWeb.next();
  const webBound = await requestTicket(aliceWeb, "session-alice-web");
  check(
    "browser socket gets a ticket for a session of its sign-in",
    typeof webBound.reply === "object" && webBound.reply.type === "ticket",
    webBound.reply,
  );
  const webLegacy = await requestTicket(aliceWeb, "session-alice");
  check(
    "browser socket refuses a session of another sign-in",
    isError(webLegacy.reply, webLegacy.id, 403, "session_inactive"),
    webLegacy,
  );

  await probe({ op: "truth-sync", userId: "hana", hostId: HOST_ID, objects: "truth" });
  const hanaTruth = await open(liveUrl, { ...bearer("hana"), "x-probe-live": "truth" });
  await hanaTruth.next();
  const truthTicket = await requestTicket(hanaTruth, "session-hana");
  const truthTicketAgain = await requestTicket(hanaTruth, "session-hana");
  check(
    "with the object truth, a valid session gets a ticket on /v1/live",
    typeof truthTicket.reply === "object" &&
      truthTicket.reply.type === "ticket" &&
      typeof truthTicketAgain.reply === "object" &&
      truthTicketAgain.reply.type === "ticket",
    { first: truthTicket.reply, again: truthTicketAgain.reply },
  );
  const truthCalls = await probe({ op: "truth-calls", userId: "hana", hostId: HOST_ID, objects: "truth" });
  const repeatTicket = await requestTicket(hanaTruth, "session-hana");
  const repeatCalls = await probe({ op: "truth-calls", userId: "hana", hostId: HOST_ID, objects: "truth" });
  check(
    "with the object truth, a ticket reads the account copy in the object and writes 0 object rows",
    typeof repeatTicket.reply === "object" &&
      repeatTicket.reply.type === "ticket" &&
      repeatCalls.ticketCalls === 0 &&
      repeatCalls.rowsWritten === truthCalls.rowsWritten &&
      repeatCalls.hostRowsWritten === truthCalls.hostRowsWritten,
    { reply: repeatTicket.reply, before: truthCalls, after: repeatCalls },
  );
  const truthEnded = await probe({ op: "truth-end", userId: "hana", hostId: HOST_ID, sessionId: "session-hana" });
  const endedTicket = await requestTicket(hanaTruth, "session-hana");
  check(
    "with the object truth, an ended session is refused at once while D1 still has the old row",
    truthEnded.copiedToD1 === true && isError(endedTicket.reply, endedTicket.id, 403, "session_inactive"),
    { truthEnded, reply: endedTicket.reply },
  );

  await probe({ op: "truth-sync", userId: "ivan", hostId: HOST_ID, objects: "truth-down" });
  const ivanDown = await open(liveUrl, { ...bearer("ivan"), "x-probe-live": "truth-down" });
  await ivanDown.next();
  const downTicket = await requestTicket(ivanDown, "session-ivan");
  check(
    "with the object truth, a host object outage gives a retryable 503, not a sign-in refusal",
    typeof downTicket.reply === "object" &&
      downTicket.reply.type === "ticket-error" &&
      downTicket.reply.id === downTicket.id &&
      downTicket.reply.status === 503,
    downTicket.reply,
  );

  const fetchThrows = await upgradeReply(liveUrl, { ...bearer("alice"), "x-probe-live": "fetch-throws" });
  check(
    "a failed account socket upgrade gives HTTP 503 with a five-second retry delay",
    fetchThrows.status === 503 && fetchThrows.retryAfter === "5",
    fetchThrows,
  );
  const overloaded = await upgradeReply(liveUrl, { ...bearer("alice"), "x-probe-live": "overload" });
  check(
    "the account upgrade keeps HTTP 500 and the D1 overload delay",
    overloaded.status === 500 && Number(overloaded.retryAfter) >= 10 && Number(overloaded.retryAfter) <= 30,
    overloaded,
  );

  const clientSteps = await clientProbe({
    origin,
    liveUrl,
    bearer: sessionToken("bob"),
    hostId: HOST_ID,
    signalUrl: SIGNAL_URL,
    clientPublicKey: CLIENT_PUBLIC_KEY,
    session: "session-bob",
    endedSession: "session-bob-ended",
    tooLargeBearer: sessionToken("gina"),
    userId: "bob",
  });
  check("client probe ran its steps", clientSteps.length > 0, clientSteps.length);
  for (const step of clientSteps) check(`client: ${step.name}`, step.passed, step.detail);
} catch (error) {
  check("run completed", false, error instanceof Error ? error.message : String(error));
} finally {
  for (const client of opened) client.socket.terminate();
  await worker.stop();
}

await mkdir(OUT, { recursive: true });
const passed = steps.every((step) => step.passed);
await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, listRequests, hostList, steps }, null, 2)}\n`);
console.log(`${passed ? "PASS" : "FAIL"} account live (${steps.length} checks), report ${join(OUT, "report.json")}`);
process.exitCode = passed ? 0 : 1;

import { type ChildProcess, spawn } from "node:child_process";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { createServer as createNetServer } from "node:net";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { plugin } from "bun";
import { sqliteD1 } from "./sqlite-d1";

const ROOT = resolve(import.meta.dirname, "../../..");
const SOURCE = join(ROOT, "apps", "auth-api");
const OUT = join(ROOT, ".openbot-build", "revocation-latency-e2e");
const MIGRATIONS = join(SOURCE, "migrations");
const GATE_MS = 2_000;
const WAIT_MS = 10_000;
const CRON_PERIOD_MS = 300_000;
const HOST_ID = "host-latency";
const OTHER_HOST_ID = "host-unrelated";
const OWNER = "owner";
const WEBHOOK_SECRET = randomBytes(32).toString("base64url");
const TICKET_KEY_ID = "ticket-1";

interface Check {
  name: string;
  passed: boolean;
  detail?: unknown;
}

const checks: Check[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

function freePort(): Promise<number> {
  return new Promise((resolvePort, reject) => {
    const server = createNetServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() =>
        typeof address === "object" && address ? resolvePort(address.port) : reject(new Error("No port.")),
      );
    });
  });
}

function tokenHash(token: string) {
  return createHash("sha256").update(token).digest("base64url");
}

async function migratedDatabase() {
  const database = new DatabaseSync(":memory:");
  database.exec("PRAGMA foreign_keys = ON");
  for (const name of (await readdir(MIGRATIONS)).sort()) database.exec(await readFile(join(MIGRATIONS, name), "utf8"));
  return database;
}

function deadline<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([promise, new Promise<T>((done) => setTimeout(() => done(fallback), ms))]);
}

async function waitForReady(url: string, child: ChildProcess) {
  const limit = Date.now() + 30_000;
  while (Date.now() < limit) {
    if (child.exitCode !== null) throw new Error(`Signal exited with code ${child.exitCode}.`);
    const ready = await fetch(url).then(
      (response) => response.ok,
      () => false,
    );
    if (ready) return;
    await new Promise((wake) => setTimeout(wake, 200));
  }
  throw new Error("Signal did not become ready.");
}

interface Peer {
  label: string;
  socket: WebSocket;
  frames: string[];
  closedAt: number | null;
  closeCode: number | null;
  closed: Promise<number>;
  next(predicate: (frame: string) => boolean): Promise<string | null>;
}

function connect(url: string, label: string): Promise<Peer> {
  return new Promise((resolvePeer, reject) => {
    const socket = new WebSocket(url);
    const frames: string[] = [];
    const waiters: Array<{ predicate: (frame: string) => boolean; resolve: (frame: string | null) => void }> = [];
    let markClosed: (code: number) => void = () => {};
    const peer: Peer = {
      label,
      socket,
      frames,
      closedAt: null,
      closeCode: null,
      closed: new Promise<number>((done) => {
        markClosed = done;
      }),
      next: (predicate) => {
        const seen = frames.find(predicate);
        if (seen) return Promise.resolve(seen);
        if (peer.closedAt !== null) return Promise.resolve(null);
        return deadline(
          new Promise<string | null>((done) => waiters.push({ predicate, resolve: done })),
          WAIT_MS,
          null,
        );
      },
    };
    socket.addEventListener("message", (event) => {
      const frame = event.data instanceof ArrayBuffer ? Buffer.from(event.data).toString() : String(event.data);
      frames.push(frame);
      for (const waiter of waiters.splice(0)) {
        if (waiter.predicate(frame)) waiter.resolve(frame);
        else waiters.push(waiter);
      }
    });
    socket.addEventListener("close", (event) => {
      peer.closedAt = Date.now();
      peer.closeCode = event.code;
      for (const waiter of waiters.splice(0)) waiter.resolve(null);
      markClosed(event.code);
    });
    socket.addEventListener("error", () => reject(new Error(`The WebSocket of ${label} failed.`)));
    socket.addEventListener("open", () => resolvePeer(peer));
  });
}

const frameType = (type: string) => (frame: string) => frame.includes(`"type":"${type}"`);

const ticketKeys = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const publicJwk = { ...(await crypto.subtle.exportKey("jwk", ticketKeys.publicKey)), kid: TICKET_KEY_ID };
const clientKeys = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const clientPublicKey = Buffer.from(await crypto.subtle.exportKey("spki", clientKeys.publicKey)).toString("base64");

const [signalPort, healthPort, workerPort, proxyPort] = await Promise.all([
  freePort(),
  freePort(),
  freePort(),
  freePort(),
]);
const signalBase = `http://127.0.0.1:${signalPort}`;
const signalUrl = `ws://127.0.0.1:${signalPort}/v1/signal`;
const webhookUrl = `http://127.0.0.1:${proxyPort}/internal/auth-events`;

const database = await migratedDatabase();
const limiter = { limit: async () => ({ success: true }) };
const bucket = { get: async () => null, put: async () => null, delete: async () => undefined };
const env = {
  DB: sqliteD1(database),
  AVATARS: bucket,
  SKILLS: bucket,
  SITES: bucket,
  MARKETPLACE_INGRESS_RATE_LIMITER: limiter,
  MARKETPLACE_MUTATION_RATE_LIMITER: limiter,
  MARKETPLACE_UPLOAD_RATE_LIMITER: limiter,
  SITE_REPORT_RATE_LIMITER: limiter,
  GITHUB_TOKEN_RATE_LIMITER: limiter,
  LIVE_ACTIVITY_RATE_LIMITER: limiter,
  AUTH_IP_RATE_LIMITER: limiter,
  AUTH_TICKET_IP_RATE_LIMITER: limiter,
  CONTACT_IP_RATE_LIMITER: limiter,
  REMOTE_SIGNAL_URL: signalUrl.replace("ws://", "wss://"),
  REMOTE_AUTH_WEBHOOK_URLS: webhookUrl,
  REMOTE_AUTH_WEBHOOK_SECRET: WEBHOOK_SECRET,
  REMOTE_TICKET_KEY_ID: TICKET_KEY_ID,
  REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({
    ...(await crypto.subtle.exportKey("jwk", ticketKeys.privateKey)),
    kid: TICKET_KEY_ID,
  }),
  REMOTE_TICKET_PUBLIC_JWKS: JSON.stringify({ keys: [publicJwk] }),
};

const outbound: string[] = [];
const systemFetch = globalThis.fetch;
globalThis.fetch = Object.assign(
  (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input instanceof Request ? input.url : input));
    if (url.hostname !== "127.0.0.1") {
      outbound.push(url.host);
      return Promise.reject(new Error("The E2E test refuses requests that leave this computer."));
    }
    return systemFetch(input, init);
  },
  { preconnect: () => undefined },
);

const background: Promise<unknown>[] = [];
const keepInBackground = (promise: Promise<unknown>) => {
  background.push(promise.catch(() => undefined));
};
plugin({
  name: "revocation-latency-worker",
  setup(build) {
    build.module("cloudflare:workers", () => ({
      exports: { env, waitUntil: keepInBackground },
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
  ["POST", /^\/v2\/remote\/sessions\/?$/u, "v2/remote/sessions/index.ts", []],
  ["POST", /^\/v2\/remote\/sessions\/([^/]+)\/ticket$/u, "v2/remote/sessions/$sessionId/ticket.ts", ["sessionId"]],
  ["POST", /^\/v2\/remote\/sessions\/([^/]+)\/end$/u, "v2/remote/sessions/$sessionId/end.ts", ["sessionId"]],
  [
    "DELETE",
    /^\/v2\/remote\/hosts\/([^/]+)\/members\/([^/]+)$/u,
    "v2/remote/hosts/$hostId/members/$membershipId.ts",
    ["hostId", "membershipId"],
  ],
  ["POST", /^\/v1\/auth\/logout$/u, "v1/auth/logout.ts", []],
  ["DELETE", /^\/v1\/mobile-auth\/devices\/([^/]+)$/u, "v1/mobile-auth/devices/$sessionId.ts", ["sessionId"]],
  ["POST", /^\/v2\/remote\/auth-events$/u, "v2/remote/auth-events.ts", []],
  ["POST", /^\/v2\/remote\/resume\/validate-batch$/u, "v2/remote/resume/validate-batch.ts", []],
  ["POST", /^\/v2\/remote\/resume\/validate$/u, "v2/remote/resume/validate.ts", []],
  ["POST", /^\/v2\/remote\/route-wake$/u, "v2/remote/route-wake.ts", []],
];
const loaded = new Map<string, LoadedRoute>();
for (const [, , file] of ROUTES) loaded.set(file, await import(join(SOURCE, "src", "routes", file)));
const { createWorkerHandler } = await import(join(SOURCE, "src", "server", "worker-handler.ts"));
const { REMOTE_AUTH_EVENT_DELIVERED } = await import(join(SOURCE, "src", "server", "remote-control-plane.ts"));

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
  return new Response("not found", { status: 404 });
});

const context = { waitUntil: keepInBackground, passThroughOnException: () => undefined };
const callWorker = (request: Request) => {
  const headers = new Headers(request.headers);
  headers.set("CF-Connecting-IP", "198.51.100.7");
  return app.fetch(new Request(request, { headers }), env, context);
};

interface Delivery {
  at: number;
  status: number;
  events: { type: string; sessionId?: string; userId?: string }[];
  refused: boolean;
}

const deliveries: Delivery[] = [];
const proxyFailures = { remaining: 0 };
const workerServer = Bun.serve({ hostname: "127.0.0.1", port: workerPort, fetch: callWorker });
const proxyServer = Bun.serve({
  hostname: "127.0.0.1",
  port: proxyPort,
  async fetch(request) {
    const at = Date.now();
    const body = await request.text();
    const parsed = JSON.parse(body);
    const events = (Array.isArray(parsed) ? parsed : [parsed]).map((event) => ({
      type: String(event.type),
      ...(typeof event.sessionId === "string" ? { sessionId: event.sessionId } : {}),
      ...(typeof event.userId === "string" ? { userId: event.userId } : {}),
    }));
    if (proxyFailures.remaining > 0) {
      proxyFailures.remaining -= 1;
      deliveries.push({ at, status: 503, events, refused: true });
      return new Response(null, { status: 503 });
    }
    const forwarded = await systemFetch(`${signalBase}/internal/auth-events`, {
      method: "POST",
      headers: request.headers,
      body,
    });
    deliveries.push({ at, status: forwarded.status, events, refused: false });
    return new Response(null, { status: forwarded.status });
  },
});

const serviceOutput: string[] = [];
const child = spawn("bun", [resolve(ROOT, "remote/api/src/index.ts")], {
  cwd: resolve(ROOT, "remote/api"),
  env: {
    PATH: process.env.PATH ?? "",
    HOME: process.env.HOME ?? "",
    REMOTE_SIGNAL_HOST: "127.0.0.1",
    REMOTE_SIGNAL_PORT: String(signalPort),
    REMOTE_HEALTH_PORT: String(healthPort),
    REMOTE_TLS_DISABLED: "true",
    REMOTE_TICKET_PUBLIC_KEYS: JSON.stringify({ keys: [publicJwk] }),
    REMOTE_CONTROL_PLANE_URL: `http://127.0.0.1:${workerPort}`,
    REMOTE_SESSION_SECRET: randomBytes(32).toString("base64url"),
    REMOTE_AUTH_WEBHOOK_SECRET: WEBHOOK_SECRET,
    TURN_SHARED_SECRET: randomBytes(32).toString("base64url"),
    TURN_HOST: "127.0.0.1",
    REMOTE_METRICS_TOKEN: randomBytes(32).toString("base64url"),
    SIGNAL_ID: "a",
  },
  stdio: ["ignore", "pipe", "pipe"],
});
child.stdout?.on("data", (chunk: Buffer) => serviceOutput.push(chunk.toString()));
child.stderr?.on("data", (chunk: Buffer) => serviceOutput.push(chunk.toString()));

const seededAt = Date.now();
const insertUser = database.prepare(
  "INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 1)",
);
const insertSession = database.prepare(
  "INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at) VALUES (?, ?, ?, ?, ?, ?)",
);
const insertMembership = database.prepare(
  `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at)
   VALUES (?, ?, ?, ?, 'active', 1, 1)`,
);
const tokens = new Map<string, { token: string; authSessionId: string }>();
function seedAccountSession(userId: string, label: string) {
  const token = `${label}-${randomBytes(16).toString("base64url")}`;
  const authSessionId = randomUUID();
  insertSession.run(authSessionId, userId, tokenHash(token), seededAt + 86_400_000, seededAt, seededAt);
  tokens.set(label, { token, authSessionId });
  return { token, authSessionId };
}
const MEMBERS = ["ender", "removed", "leaver", "device", "retry"] as const;
for (const userId of [OWNER, ...MEMBERS, "bystander"])
  insertUser.run(userId, `identity:${userId}`, `${userId}@openbot.test`, userId);
const insertHost = database.prepare(
  `INSERT INTO remote_hosts(host_id, owner_user_id, name, auth_epoch, machine_token_hash, created_at, updated_at)
   VALUES (?, ?, ?, 1, ?, 1, 1)`,
);
for (const hostId of [HOST_ID, OTHER_HOST_ID]) {
  insertHost.run(hostId, OWNER, hostId, tokenHash(`machine-token-${hostId}`));
  insertMembership.run(`${hostId}:${OWNER}`, hostId, OWNER, "owner");
}
for (const userId of MEMBERS) insertMembership.run(`${HOST_ID}:${userId}`, HOST_ID, userId, "member");
insertMembership.run(`${OTHER_HOST_ID}:bystander`, OTHER_HOST_ID, "bystander", "member");
database
  .prepare(
    `INSERT INTO licenses(stripe_subscription_id, user_id, stripe_customer_id, users, currency, status, current_period_end, updated_at)
     VALUES ('sub_owner', ?, 'cus_owner', 1000, 'eur', 'active', ?, 1)`,
  )
  .run(OWNER, seededAt + 30 * 86_400_000);
seedAccountSession(OWNER, "owner");
for (const userId of [...MEMBERS, "bystander"]) seedAccountSession(userId, userId);
seedAccountSession("device", "device-keeper");

interface Timed {
  status: number;
  body: string;
  startedAt: number;
  respondedAt: number;
}

async function send(path: string, init: RequestInit & { token: string }): Promise<Timed> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${init.token}`);
  if (init.body) headers.set("Content-Type", "application/json");
  const startedAt = Date.now();
  const response = await callWorker(new Request(new URL(path, "https://account.openbot.test"), { ...init, headers }));
  const respondedAt = Date.now();
  const body = await response.text();
  return { status: response.status, body, startedAt, respondedAt };
}

async function settleBackground() {
  while (background.length > 0) await Promise.all(background.splice(0));
}

interface Client {
  label: string;
  hostId: string;
  sessionId: string;
  peer: Peer;
  resumeToken: string;
}

async function openClient(label: string, hostId = HOST_ID): Promise<Client> {
  const account = tokens.get(label);
  if (!account) throw new Error(`No account session for ${label}.`);
  const started = await send("/v2/remote/sessions", {
    method: "POST",
    token: account.token,
    body: JSON.stringify({ hostId }),
  });
  if (started.status !== 201) throw new Error(`Session start for ${label}: ${started.status} ${started.body}`);
  const sessionId = String(JSON.parse(started.body).sessionId);
  const issued = await send(`/v2/remote/sessions/${encodeURIComponent(sessionId)}/ticket`, {
    method: "POST",
    token: account.token,
    body: JSON.stringify({ clientPublicKey }),
  });
  if (issued.status !== 200) throw new Error(`Ticket for ${label}: ${issued.status} ${issued.body}`);
  const ticket = String(JSON.parse(issued.body).ticket);
  const peer = await connect(signalUrl, label);
  peer.socket.send(JSON.stringify({ type: "hello", version: 1, peer: "client", token: ticket, waitForHost: true }));
  const waiting = await peer.next(frameType("host-waiting"));
  if (!waiting) throw new Error(`No host-waiting frame for ${label}: ${peer.frames.join(" ").slice(0, 300)}`);
  return { label, hostId, sessionId, peer, resumeToken: String(JSON.parse(waiting).resumeToken) };
}

async function resumeRefused(client: Client) {
  const peer = await connect(signalUrl, `${client.label}-resume`);
  peer.socket.send(
    JSON.stringify({ type: "hello", version: 1, peer: "client", token: client.resumeToken, waitForHost: true }),
  );
  const accepted = await deadline(
    Promise.race([peer.next(frameType("host-waiting")), peer.closed.then(() => null)]),
    WAIT_MS,
    null,
  );
  const refused = accepted === null;
  if (peer.closedAt === null) peer.socket.close();
  return { refused, closeCode: peer.closeCode, frames: peer.frames.map((frame) => frame.slice(0, 160)) };
}

async function ticketRefused(client: Client, label: string) {
  const account = tokens.get(label);
  if (!account) throw new Error(`No account session for ${label}.`);
  const answer = await send(`/v2/remote/sessions/${encodeURIComponent(client.sessionId)}/ticket`, {
    method: "POST",
    token: account.token,
    body: JSON.stringify({ clientPublicKey }),
  });
  return { refused: answer.status >= 400, status: answer.status };
}

function arrivalFor(sessionId: string, after: number) {
  return deliveries.find(
    (delivery) =>
      !delivery.refused &&
      delivery.status === 204 &&
      delivery.at >= after &&
      delivery.events.some((event) => event.type === "remote-session-ended" && event.sessionId === sessionId),
  );
}

async function waitForArrival(sessionId: string, after: number) {
  const limit = Date.now() + WAIT_MS;
  while (Date.now() < limit) {
    const arrival = arrivalFor(sessionId, after);
    if (arrival) return arrival;
    await new Promise((wake) => setTimeout(wake, 5));
  }
  return null;
}

interface KindResult {
  kind: string;
  route: string;
  status: number;
  responseMs: number;
  eventAfterResponseMs: number | null;
  socketClosedAfterResponseMs: number | null;
  closeCode: number | null;
  sessionRevokedFrame: boolean;
  resume: Awaited<ReturnType<typeof resumeRefused>>;
  ticket: Awaited<ReturnType<typeof ticketRefused>>;
}

const results: KindResult[] = [];
const bystanders: Client[] = [];
const sameHostReconnects: { kind: string; sessions: unknown[] }[] = [];

async function measureKind(
  kind: string,
  route: string,
  client: Client,
  ticketLabel: string,
  revoke: () => Promise<Timed>,
  hostEpochChanges = false,
): Promise<KindResult> {
  const answer = await revoke();
  const arrival = await waitForArrival(client.sessionId, answer.startedAt);
  await deadline(client.peer.closed, WAIT_MS, -1);
  await settleBackground();
  const result: KindResult = {
    kind,
    route,
    status: answer.status,
    responseMs: answer.respondedAt - answer.startedAt,
    eventAfterResponseMs: arrival ? arrival.at - answer.respondedAt : null,
    socketClosedAfterResponseMs: client.peer.closedAt === null ? null : client.peer.closedAt - answer.respondedAt,
    closeCode: client.peer.closeCode,
    sessionRevokedFrame: client.peer.frames.some((frame) => frame.includes("session_revoked")),
    resume: await resumeRefused(client),
    ticket: await ticketRefused(client, ticketLabel),
  };
  results.push(result);
  check(`${kind}: the route answers with 204`, answer.status === 204, { status: answer.status, body: answer.body });
  check(
    `${kind}: Signal gets the signed auth event within ${GATE_MS} ms of the response`,
    result.eventAfterResponseMs !== null && result.eventAfterResponseMs <= GATE_MS,
    { eventAfterResponseMs: result.eventAfterResponseMs },
  );
  check(
    `${kind}: the revoked Signal socket closes within ${GATE_MS} ms of the response`,
    result.socketClosedAfterResponseMs !== null && result.socketClosedAfterResponseMs <= GATE_MS,
    {
      socketClosedAfterResponseMs: result.socketClosedAfterResponseMs,
      closeCode: result.closeCode,
      sessionRevokedFrame: result.sessionRevokedFrame,
    },
  );
  check(`${kind}: Signal refuses the resume token of the revoked session`, result.resume.refused, result.resume);
  check(`${kind}: the Worker refuses a new ticket for the revoked session`, result.ticket.refused, result.ticket);
  const unrelated = bystanders.filter((bystander) => !hostEpochChanges || bystander.hostId !== HOST_ID);
  check(
    `${kind}: the unrelated sessions stay connected`,
    unrelated.every((bystander) => bystander.peer.closedAt === null),
    unrelated.map((bystander) => ({
      label: bystander.label,
      hostId: bystander.hostId,
      closeCode: bystander.peer.closeCode,
    })),
  );
  if (hostEpochChanges) {
    const sameHost = bystanders.filter((bystander) => bystander.hostId === HOST_ID);
    const reconnected: { label: string; closeCode: number | null; reconnected: boolean; error?: string }[] = [];
    for (const bystander of sameHost) {
      await deadline(bystander.peer.closed, WAIT_MS, -1);
      const entry = { label: bystander.label, closeCode: bystander.peer.closeCode, reconnected: false };
      try {
        const fresh = await openClient(bystander.label, HOST_ID);
        bystanders[bystanders.indexOf(bystander)] = fresh;
        reconnected.push({ ...entry, reconnected: true });
      } catch (error) {
        reconnected.push({ ...entry, error: error instanceof Error ? error.message : String(error) });
      }
    }
    sameHostReconnects.push({ kind, sessions: reconnected });
    check(
      `${kind}: the other members of the host get a new ticket and connect again after the auth epoch change`,
      reconnected.every((entry) => entry.reconnected),
      reconnected,
    );
  }
  return result;
}

interface EventRow {
  eventId: string;
  attempts: number;
  nextAttemptAt: number;
  pendingTargets: string | null;
}

function eventRow(sessionId: string): EventRow | null {
  const row = database
    .prepare(
      `SELECT event_id, attempts, next_attempt_at, pending_targets FROM remote_auth_events
       WHERE json_extract(payload, '$.type') = 'remote-session-ended' AND json_extract(payload, '$.sessionId') = ?`,
    )
    .get(sessionId);
  if (!isDynamicRecord(row)) return null;
  return {
    eventId: String(row.event_id),
    attempts: Number(row.attempts),
    nextAttemptAt: Number(row.next_attempt_at),
    pendingTargets: typeof row.pending_targets === "string" ? row.pending_targets : null,
  };
}

interface RetryResult {
  status: number;
  firstDeliveryStatus: number | null;
  pendingAfterFailure: EventRow | null;
  backoffMs: number | null;
  cronBeforeDueDelivered: boolean;
  socketOpenAfterFailedDelivery: boolean;
  ticketAfterFailure: Awaited<ReturnType<typeof ticketRefused>>;
  cronDeliveredMsAfterCron: number | null;
  socketClosedMsAfterCron: number | null;
  closeCode: number | null;
  deliveredRow: EventRow | null;
  worstCaseMs: number | null;
  worstCase: string;
}

const runCron = (scheduledTime: number) => app.scheduled({ scheduledTime, cron: "*/5 * * * *" }, env);

let retry: RetryResult | null = null;
try {
  await waitForReady(`http://127.0.0.1:${healthPort}/health/ready`, child);

  bystanders.push(await openClient("bystander", OTHER_HOST_ID));
  bystanders.push(await openClient("owner", OTHER_HOST_ID));
  bystanders.push(await openClient("device-keeper"));
  bystanders.push(await openClient("owner"));

  const ender = await openClient("ender");
  await measureKind("end session", "POST /v2/remote/sessions/:sessionId/end", ender, "ender", () =>
    send(`/v2/remote/sessions/${encodeURIComponent(ender.sessionId)}/end`, {
      method: "POST",
      token: tokens.get("ender")?.token ?? "",
    }),
  );

  const leaver = await openClient("leaver");
  await measureKind("sign out", "POST /v1/auth/logout", leaver, "leaver", () =>
    send("/v1/auth/logout", { method: "POST", token: tokens.get("leaver")?.token ?? "" }),
  );

  const device = await openClient("device");
  await measureKind(
    "sign out a device",
    "DELETE /v1/mobile-auth/devices/:sessionId?includeDesktop=true",
    device,
    "device",
    () =>
      send(`/v1/mobile-auth/devices/${tokens.get("device")?.authSessionId}?includeDesktop=true`, {
        method: "DELETE",
        token: tokens.get("device-keeper")?.token ?? "",
      }),
  );

  const removed = await openClient("removed");
  await measureKind(
    "remove member",
    "DELETE /v2/remote/hosts/:hostId/members/:membershipId",
    removed,
    "removed",
    () =>
      send(`/v2/remote/hosts/${HOST_ID}/members/${encodeURIComponent(`${HOST_ID}:removed`)}`, {
        method: "DELETE",
        token: tokens.get("owner")?.token ?? "",
      }),
    true,
  );

  const retried = await openClient("retry");
  proxyFailures.remaining = 1;
  const answer = await send(`/v2/remote/sessions/${encodeURIComponent(retried.sessionId)}/end`, {
    method: "POST",
    token: tokens.get("retry")?.token ?? "",
  });
  await settleBackground();
  const failedDelivery = deliveries.find(
    (delivery) => delivery.refused && delivery.events.some((event) => event.sessionId === retried.sessionId),
  );
  const pending = eventRow(retried.sessionId);
  const ticketAfterFailure = await ticketRefused(retried, "retry");
  const earlyCronAt = Date.now();
  await runCron(earlyCronAt);
  await settleBackground();
  const deliveredEarly = arrivalFor(retried.sessionId, answer.startedAt) !== undefined;
  const openAfterFailure = retried.peer.closedAt === null;
  const dueAt = pending?.nextAttemptAt ?? Date.now();
  const cronAt = Date.now();
  await runCron(Math.max(dueAt, cronAt));
  const arrival = await waitForArrival(retried.sessionId, answer.startedAt);
  await deadline(retried.peer.closed, WAIT_MS, -1);
  const delivered = eventRow(retried.sessionId);
  const backoffMs = pending ? pending.nextAttemptAt - (failedDelivery?.at ?? answer.respondedAt) : null;
  retry = {
    status: answer.status,
    firstDeliveryStatus: failedDelivery?.status ?? null,
    pendingAfterFailure: pending,
    backoffMs,
    cronBeforeDueDelivered: deliveredEarly,
    socketOpenAfterFailedDelivery: openAfterFailure,
    ticketAfterFailure,
    cronDeliveredMsAfterCron: arrival ? arrival.at - cronAt : null,
    socketClosedMsAfterCron: retried.peer.closedAt === null ? null : retried.peer.closedAt - cronAt,
    closeCode: retried.peer.closeCode,
    deliveredRow: delivered,
    worstCaseMs: backoffMs === null ? null : backoffMs + CRON_PERIOD_MS,
    worstCase:
      "A failed first delivery leaves the revoked socket open until the first cron tick at or after next_attempt_at: up to the backoff plus one cron period.",
  };
  check("retry: the first delivery fails with 503", failedDelivery?.status === 503, retry.firstDeliveryStatus);
  check(
    "retry: the event stays pending with one attempt and the failed target",
    pending?.attempts === 1 && pending.pendingTargets?.includes(webhookUrl) === true,
    pending,
  );
  check("retry: the Worker refuses a new ticket before Signal knows", ticketAfterFailure.refused, ticketAfterFailure);
  check("retry: a cron run before next_attempt_at does not send the event", !deliveredEarly);
  check("retry: the cron drain at next_attempt_at delivers the event to Signal", arrival !== null, {
    cronDeliveredMsAfterCron: retry.cronDeliveredMsAfterCron,
  });
  check(
    `retry: the revoked socket closes within ${GATE_MS} ms of the cron drain`,
    retried.peer.closedAt !== null && retried.peer.closedAt - cronAt <= GATE_MS,
    { socketClosedMsAfterCron: retry.socketClosedMsAfterCron, closeCode: retried.peer.closeCode },
  );
  check(
    "retry: the delivered event is marked delivered",
    delivered !== null && delivered.nextAttemptAt === REMOTE_AUTH_EVENT_DELIVERED && delivered.pendingTargets === null,
    delivered,
  );
  check(
    "the unrelated sessions stay connected to the end",
    bystanders.every((bystander) => bystander.peer.closedAt === null && bystander.peer.socket.readyState === 1),
    bystanders.map((bystander) => ({ label: bystander.label, readyState: bystander.peer.socket.readyState })),
  );
  check("the test sends no request that leaves this computer", outbound.length === 0, outbound);
} catch (error) {
  check("the E2E test runs to the end", false, error instanceof Error ? error.message : String(error));
} finally {
  for (const bystander of bystanders) if (bystander.peer.closedAt === null) bystander.peer.socket.close();
  child.kill("SIGTERM");
  await deadline(new Promise<void>((done) => child.once("exit", () => done())), 5_000, undefined);
  workerServer.stop(true);
  proxyServer.stop(true);
}

const passed = checks.every((entry) => entry.passed);
const report = {
  passed,
  gateMs: GATE_MS,
  kinds: results,
  sameHostReconnects,
  retry,
  checks,
  ...(passed ? {} : { signalOutput: serviceOutput.join("").slice(-4_000) }),
};
await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
for (const entry of checks)
  console.log(
    `${entry.passed ? "PASS" : "FAIL"} ${entry.name}${entry.passed ? "" : `: ${JSON.stringify(entry.detail ?? null)}`}`,
  );
for (const result of results)
  console.log(
    `${result.kind}: event ${result.eventAfterResponseMs} ms, socket closed ${result.socketClosedAfterResponseMs} ms after the response`,
  );
console.log(`Retry worst case: ${retry?.worstCaseMs ?? "not measured"} ms.`);
console.log(`Report: ${join(OUT, "report.json")}`);
if (!passed) process.exitCode = 1;

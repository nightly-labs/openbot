import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { exportPKCS8, generateKeyPair } from "jose";
import { type Unstable_DevWorker, unstable_dev } from "wrangler";
import WebSocket from "ws";
import type { ProbeRequest, ProbeResult } from "./host-live-worker";

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, "../../..");
const APP = join(ROOT, "apps", "auth-api");
const PROBE_WORKER = join(APP, "scripts", "host-live-worker.ts");
const MIGRATIONS = join(APP, "migrations");
const WRANGLER = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");
const OUT = join(ROOT, ".openbot-build", "host-live");
const FAR_FUTURE = 4_102_444_800_000;
const MESSAGE_LIMIT_MS = 10_000;
const OFFLINE_LIMIT_MS = 5_000;
const STATE_POLL_MS = 100;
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
const READ_CASES = [
  { id: "slow-read", kinds: ["host", "account"], expected: 101 },
  { id: "timeout", kinds: ["host", "account"], expected: 503 },
  { id: "after-accept", kinds: ["host", "account"], expected: 503 },
  { id: "wrong-credential", kinds: ["host"], expected: 401 },
  { id: "expired-access", kinds: ["account"], expected: 401 },
  { id: "expired-session", kinds: ["account"], expected: 401 },
  { id: "expired-cache", kinds: ["account"], expected: 401 },
  { id: "idle-session", kinds: ["account"], expected: 503 },
] as const;
const OUTAGE_HOST = "outage-rotation";
const DELETED_HOST = "outage-deletion";
const PROBE_IDS = [OUTAGE_HOST, DELETED_HOST, ...READ_CASES.map(({ id }) => id)];
const USERS = ["alice", "bob", "dave", "erin", ...PROBE_IDS] as const;
const MEMBERS = [
  ["alice", "owner"],
  ["bob", "member"],
  ["erin", "member"],
] as const;
const HOST_ID = "host-presence";
const MACHINE_TOKEN = "host-presence-machine-token-0123456789";
const TICKET_KEY_ID = "ticket-presence-1";
const SIGNAL_URL = "wss://signal.host-live.test";
const PUSH_HOST_ID = "host-push";
const STRICT_LIMIT_HOST_ID = "host-push-limited";
const PUSH_TOKEN = "host-push-machine-token-0123456789";
const PUSH_NEW_TOKEN = "host-push-new-machine-token-0123456789";
const LIMITED_TOKEN = "host-push-limited-machine-token-0123456789";
const ROTATED_HOST_ID = "host-push-rotated";
const ROTATED_TOKEN = "host-push-rotated-machine-token-0123456789";
const PUSH_HOSTS = [
  [PUSH_HOST_ID, PUSH_TOKEN],
  [STRICT_LIMIT_HOST_ID, LIMITED_TOKEN],
  [ROTATED_HOST_ID, ROTATED_TOKEN],
] as const;
const HOST_LIVE_CREDENTIAL_CLOSE_CODE = 4003;
const STRICT_LIMIT = 2;
const PUSH_CONCURRENCY_LIMIT = 6;
const SLOW_PUSHES = 10;
const SLOW_APNS_MS = 300;
const DEVICES = {
  sent: "a".repeat(64),
  gone: "b".repeat(64),
  rejected: "c".repeat(64),
  unavailable: "d".repeat(64),
  slow: "e".repeat(64),
} as const;

const steps: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  steps.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
  console.log(`${passed ? "ok" : "FAIL"} ${name}${passed ? "" : ` ${JSON.stringify(detail ?? null)}`}`);
}

const sessionToken = (userId: string) => `presence-session-token-${userId}-0123456789`;
const readToken = (id: string) => `presence-machine-token-${id}-0123456789`;

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}

function quote(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

function seedSql(): string {
  return [
    ...USERS.flatMap((userId) => [
      `INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (${quote(userId)}, ${quote(`email:${userId}@example.test`)}, ${quote(`${userId}@example.test`)}, ${quote(userId)}, 1, 1);`,
      `INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at, revoked_at) VALUES (${quote(`auth-${userId}`)}, ${quote(userId)}, ${quote(tokenHash(sessionToken(userId)))}, ${FAR_FUTURE}, 1, ${Date.now()}, NULL);`,
    ]),
    `INSERT INTO remote_hosts(host_id, owner_user_id, name, machine_token_hash, device_public_key, auth_epoch, created_at, updated_at) VALUES (${quote(HOST_ID)}, 'alice', ${quote(HOST_ID)}, ${quote(tokenHash(MACHINE_TOKEN))}, 'host-presence-device-key', 1, 1, 1);`,
    ...[...PUSH_HOSTS, ...PROBE_IDS.map((id) => [id, readToken(id)] as const)].map(
      ([hostId, token]) =>
        `INSERT INTO remote_hosts(host_id, owner_user_id, name, machine_token_hash, device_public_key, auth_epoch, created_at, updated_at) VALUES (${quote(hostId)}, 'alice', ${quote(hostId)}, ${quote(tokenHash(token))}, ${quote(`${hostId}-device-key`)}, 1, 1, 1);`,
    ),
    ...MEMBERS.map(
      ([userId, role]) =>
        `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at) VALUES (${quote(`${HOST_ID}:${userId}`)}, ${quote(HOST_ID)}, ${quote(userId)}, ${quote(role)}, 'active', 1, 1);`,
    ),
  ].join("\n");
}

async function ticketVars(): Promise<Record<string, string>> {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const privateJwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  const publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  return {
    REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({ ...privateJwk, kid: TICKET_KEY_ID }),
    REMOTE_TICKET_PUBLIC_JWKS: JSON.stringify({ keys: [{ ...publicJwk, kid: TICKET_KEY_ID }] }),
    REMOTE_TICKET_KEY_ID: TICKET_KEY_ID,
  };
}

interface FakeApns {
  requests: Map<string, number>;
  inFlight: number;
  maxInFlight: number;
}

const fakeApns: FakeApns = { requests: new Map(), inFlight: 0, maxInFlight: 0 };

function apnsAnswer(device: string): { status: number; reason: string | null } {
  if (device === DEVICES.gone) return { status: 410, reason: "Unregistered" };
  if (device === DEVICES.rejected) return { status: 400, reason: "BadTopic" };
  if (device === DEVICES.unavailable) return { status: 503, reason: "ServiceUnavailable" };
  return { status: 200, reason: null };
}

const apns = createServer((request, response) => {
  const device = request.url?.split("/").at(-1) ?? "";
  fakeApns.requests.set(device, (fakeApns.requests.get(device) ?? 0) + 1);
  fakeApns.inFlight += 1;
  fakeApns.maxInFlight = Math.max(fakeApns.maxInFlight, fakeApns.inFlight);
  request.resume();
  request.on("end", () => {
    const answer = apnsAnswer(device);
    const reply = () => {
      fakeApns.inFlight -= 1;
      response.writeHead(answer.status, { "content-type": "application/json" });
      response.end(answer.reason ? JSON.stringify({ reason: answer.reason }) : "");
    };
    if (device === DEVICES.slow) setTimeout(reply, SLOW_APNS_MS);
    else reply();
  });
});
await new Promise<void>((done) => apns.listen(0, "127.0.0.1", done));
const apnsAddress = apns.address();
if (!apnsAddress || typeof apnsAddress === "string") throw new Error("The fake APNs server has no port.");
const apnsPort = apnsAddress.port;

async function apnsVars(): Promise<Record<string, string>> {
  const { privateKey } = await generateKeyPair("ES256", { extractable: true });
  return {
    APNS_PRIVATE_KEY: await exportPKCS8(privateKey),
    APNS_KEY_ID: "HOSTLIVE01",
    APNS_TEAM_ID: "HOSTLIVETM",
    APNS_TOPIC: "run.openbot.test",
    APNS_ORIGIN: `http://127.0.0.1:${apnsPort}/__dev/apns`,
  };
}

async function prepareProbe(): Promise<() => Promise<Unstable_DevWorker>> {
  const work = join(OUT, "probe");
  await rm(work, { recursive: true, force: true });
  await mkdir(work, { recursive: true });
  const state = join(work, "state");
  const config = join(work, "wrangler.jsonc");
  await writeFile(
    config,
    JSON.stringify({
      name: "host-live-e2e",
      main: PROBE_WORKER,
      compatibility_date: "2026-08-18",
      compatibility_flags: ["nodejs_compat"],
      define: { "import.meta.env.PROD": "false", "import.meta.env.DEV": "true", "import.meta.env.SSR": "true" },
      d1_databases: [
        { binding: "DB", database_name: "openbot-auth", database_id: "host-live-e2e", migrations_dir: MIGRATIONS },
      ],
      durable_objects: {
        bindings: [
          { name: "HOST_STATE", class_name: "MeasuredHostState" },
          { name: "HOST_STATE_PUSH", class_name: "PushHostState" },
          { name: "HOST_STATE_THROWS", class_name: "ThrowingHostState" },
          { name: "ACCOUNT_LIVE", class_name: "MeasuredAccountLive" },
          { name: "APNS_PROVIDER_TOKEN", class_name: "ApnsProviderToken" },
        ],
      },
      migrations: [
        {
          tag: "host-live-v1",
          new_sqlite_classes: [
            "MeasuredHostState",
            "PushHostState",
            "ThrowingHostState",
            "MeasuredAccountLive",
            "ApnsProviderToken",
          ],
        },
      ],
      r2_buckets: ["AVATARS", "SKILLS", "SITES"].map((binding) => ({
        binding,
        bucket_name: `host-live-e2e-${binding.toLowerCase()}`,
      })),
      ratelimits: [
        ...RATE_LIMITERS.map((binding, index) => ({
          name: binding,
          namespace_id: String(9_400 + index),
          simple: { limit: 100_000, period: 60 },
        })),
        {
          name: "STRICT_LIVE_ACTIVITY_RATE_LIMITER",
          namespace_id: String(9_400 + RATE_LIMITERS.length),
          simple: { limit: STRICT_LIMIT, period: 60 },
        },
      ],
      vars: {
        REMOTE_SIGNAL_URL: SIGNAL_URL,
        ...(await ticketVars()),
        ...(await apnsVars()),
        PROBE_STRICT_LIMIT_HOST_ID: STRICT_LIMIT_HOST_ID,
        SITE_REPORT_HASH_SECRET: "host-live-e2e-secret-not-for-production",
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
  return () =>
    unstable_dev(PROBE_WORKER, {
      config,
      persistTo: state,
      local: true,
      logLevel: "error",
      experimental: { disableExperimentalWarning: true },
    });
}

interface LiveClient {
  socket: WebSocket;
  next(): Promise<string>;
  closed: Promise<{ code: number; reason: string }>;
}

function liveClient(url: string, headers: Record<string, string>): Promise<LiveClient> {
  return new Promise((resolveOpen, rejectOpen) => {
    const socket = new WebSocket(url, { headers });
    const queue: string[] = [];
    const waiters: ((message: string) => void)[] = [];
    socket.on("message", (data) => {
      const text = data.toString();
      const waiter = waiters.shift();
      if (waiter) waiter(text);
      else queue.push(text);
    });
    const closed = new Promise<{ code: number; reason: string }>((resolveClose) => {
      socket.on("close", (code, reason) => resolveClose({ code, reason: reason.toString() }));
    });
    socket.on("unexpected-response", (_request, response) => rejectOpen(new Error(`status ${response.statusCode}`)));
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

interface PresenceMessage {
  type?: string;
  host?: string;
  online?: boolean;
  at?: number;
  version?: number;
}

function parsed(text: string): PresenceMessage {
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}

const startProbe = await prepareProbe();
const worker = await startProbe();
const origin = `http://${worker.address}:${worker.port}`;
const accountUrl = (caps: boolean) => `ws://${worker.address}:${worker.port}/v1/live${caps ? "?caps=presence" : ""}`;
const hostUrl = `ws://${worker.address}:${worker.port}/v2/remote/hosts/${HOST_ID}/live`;
const hostHeaders = (token = MACHINE_TOKEN) => ({ Authorization: `Bearer ${token}` });
const bearer = (userId: string) => ({ Authorization: `Bearer ${sessionToken(userId)}` });

async function probe(request: ProbeRequest, service = worker): Promise<ProbeResult> {
  const response = await service.fetch(`http://${service.address}:${service.port}/__probe`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(request),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Probe failed with ${response.status}: ${text.slice(0, 2_000)}`);
  return JSON.parse(text);
}

const opened: LiveClient[] = [];
async function open(url: string, headers: Record<string, string>): Promise<LiveClient> {
  const client = await liveClient(url, headers);
  opened.push(client);
  return client;
}

async function hostState(hostId = HOST_ID, push = false): Promise<{ rowsWritten: number; alarms: number }> {
  const result = await probe({ op: "host", hostId, push });
  return { rowsWritten: result.rowsWritten ?? -1, alarms: result.alarms ?? -1 };
}

async function alarmRan(after: number): Promise<boolean> {
  const until = Date.now() + MESSAGE_LIMIT_MS;
  while (Date.now() < until) {
    if ((await hostState()).alarms > after) return true;
    await new Promise((resolveWait) => setTimeout(resolveWait, STATE_POLL_MS));
  }
  return false;
}

async function nextIsPong(client: LiveClient): Promise<string> {
  client.socket.send("ping");
  return client.next();
}

const pushHostUrl = (hostId: string) => `ws://${worker.address}:${worker.port}/v2/remote/hosts/${hostId}/live`;
const pushOn = { "x-probe-push": "on" };

interface HostLiveActivityResult {
  type: "live-activity-result";
  id: string;
  status: number;
  code: string | null;
}

function liveActivityResult(text: string): HostLiveActivityResult | null {
  const value: { type?: unknown; id?: unknown; status?: unknown; code?: unknown } = parsed(text);
  if (value.type !== "live-activity-result" || typeof value.id !== "string" || typeof value.status !== "number")
    return null;
  return {
    type: "live-activity-result",
    id: value.id,
    status: value.status,
    code: typeof value.code === "string" ? value.code : null,
  };
}

function helloFeatures(text: string): unknown[] | null {
  const value: { type?: unknown; features?: unknown } = parsed(text);
  return value.type === "state" && Array.isArray(value.features) ? value.features : null;
}

function sendPush(client: LiveClient, id: string, device: string) {
  client.socket.send(
    JSON.stringify({
      token: device,
      environment: "development",
      event: "update",
      sealed: "c2VhbGVkLXN0YXRl",
      timestamp: Math.floor(Date.now() / 1000),
      staleAt: null,
      priority: 10,
      alert: null,
      type: "live-activity",
      id,
    }),
  );
}

async function results(client: LiveClient, count: number): Promise<Map<string, HostLiveActivityResult>> {
  const found = new Map<string, HostLiveActivityResult>();
  while (found.size < count) {
    const result = liveActivityResult(await client.next());
    if (result) found.set(result.id, result);
  }
  return found;
}

async function pushResult(client: LiveClient, id: string, device: string): Promise<HostLiveActivityResult | null> {
  sendPush(client, id, device);
  return (await results(client, 1)).get(id) ?? null;
}

function isOutcome(result: HostLiveActivityResult | null, status: number, code: string | null): boolean {
  return result?.status === status && result.code === code;
}

async function livePushChecks() {
  const quiet = await open(pushHostUrl(PUSH_HOST_ID), hostHeaders(PUSH_TOKEN));
  sendPush(quiet, "push-off", DEVICES.sent);
  const quietReply = await nextIsPong(quiet);
  check("an object with push off sends no hello and does not answer a push", quietReply === "pong", quietReply);
  check("push off does not reach APNs", (fakeApns.requests.get(DEVICES.sent) ?? 0) === 0, [...fakeApns.requests]);

  const hostFetchThrows = await upgradeReply(pushHostUrl(PUSH_HOST_ID), {
    ...hostHeaders(PUSH_TOKEN),
    "x-probe-live": "fetch-throws",
  });
  check(
    "a failed host socket upgrade gives HTTP 503 with a five-second retry delay",
    hostFetchThrows.status === 503 && hostFetchThrows.retryAfter === "5",
    hostFetchThrows,
  );
  const overloaded = await upgradeReply(pushHostUrl(PUSH_HOST_ID), {
    ...hostHeaders(PUSH_TOKEN),
    "x-probe-live": "overload",
  });
  check(
    "the host upgrade keeps HTTP 500 and the D1 overload delay",
    overloaded.status === 500 && Number(overloaded.retryAfter) >= 10 && Number(overloaded.retryAfter) <= 30,
    overloaded,
  );

  const pusher = await open(pushHostUrl(PUSH_HOST_ID), { ...hostHeaders(PUSH_TOKEN), ...pushOn });
  const hello = helloFeatures(await pusher.next());
  check(
    "an object with push on sends the hello through the same route",
    hello?.includes("live-activity") === true,
    hello,
  );

  const sent = await pushResult(pusher, "push-sent", DEVICES.sent);
  check("socket push answers 204 when APNs takes it", isOutcome(sent, 204, null), sent);
  check("socket push reaches APNs once", fakeApns.requests.get(DEVICES.sent) === 1, [...fakeApns.requests]);
  const gone = await pushResult(pusher, "push-gone", DEVICES.gone);
  check("socket push answers 410 for a gone token", isOutcome(gone, 410, "live_activity_gone"), gone);
  const rejected = await pushResult(pusher, "push-rejected", DEVICES.rejected);
  check("socket push answers 400 when APNs rejects it", isOutcome(rejected, 400, "live_activity_rejected"), rejected);
  const unavailable = await pushResult(pusher, "push-unavailable", DEVICES.unavailable);
  check(
    "socket push answers 503 when APNs is unavailable",
    isOutcome(unavailable, 503, "live_activity_unavailable"),
    unavailable,
  );
  pusher.socket.send(JSON.stringify({ type: "live-activity", id: "push-invalid", token: "not-a-token" }));
  const invalid = (await results(pusher, 1)).get("push-invalid") ?? null;
  check("invalid socket push answers 400", isOutcome(invalid, 400, "invalid_live_activity"), invalid);

  const slowIds = Array.from({ length: SLOW_PUSHES }, (_, index) => `push-slow-${index}`);
  for (const id of slowIds) sendPush(pusher, id, DEVICES.slow);
  const slow = await results(pusher, SLOW_PUSHES);
  check(
    `at most ${PUSH_CONCURRENCY_LIMIT} APNs requests run at the same time`,
    slowIds.every((id) => isOutcome(slow.get(id) ?? null, 204, null)) &&
      fakeApns.maxInFlight <= PUSH_CONCURRENCY_LIMIT &&
      fakeApns.requests.get(DEVICES.slow) === SLOW_PUSHES,
    { maxInFlight: fakeApns.maxInFlight, replies: slow.size },
  );
  const pushRows = await hostState(PUSH_HOST_ID, true);
  check("socket pushes write 0 rows", pushRows.rowsWritten === 0, pushRows);

  const limited = await open(pushHostUrl(STRICT_LIMIT_HOST_ID), { ...hostHeaders(LIMITED_TOKEN), ...pushOn });
  await limited.next();
  const limitedResults: (HostLiveActivityResult | null)[] = [];
  for (let index = 0; index <= STRICT_LIMIT; index += 1)
    limitedResults.push(await pushResult(limited, `push-limited-${index}`, DEVICES.sent));
  check(
    "the per-host rate limit answers 429",
    limitedResults.slice(0, STRICT_LIMIT).every((result) => isOutcome(result, 204, null)) &&
      isOutcome(limitedResults[STRICT_LIMIT] ?? null, 429, "rate_limited"),
    limitedResults,
  );

  const rotated = await open(pushHostUrl(ROTATED_HOST_ID), { ...hostHeaders(ROTATED_TOKEN), ...pushOn });
  await rotated.next();
  await probe({ op: "rotate", hostId: ROTATED_HOST_ID, hash: tokenHash("host-push-rotated-new-token-0123456789") });
  const refused = await pushResult(rotated, "push-rotated", DEVICES.sent);
  const rotatedClose = await rotated.closed;
  check(
    "a push after a credential change answers 401 and closes the socket with 4003",
    isOutcome(refused, 401, "host_unauthorized") && rotatedClose.code === HOST_LIVE_CREDENTIAL_CLOSE_CODE,
    { refused, rotatedClose },
  );

  await probe({ op: "rotate", hostId: PUSH_HOST_ID, hash: tokenHash(PUSH_NEW_TOKEN) });
  const fresh = await open(pushHostUrl(PUSH_HOST_ID), { ...hostHeaders(PUSH_NEW_TOKEN), ...pushOn });
  await fresh.next();
  const kept = await probe({ op: "close", hostId: PUSH_HOST_ID, keep: tokenHash(PUSH_NEW_TOKEN), push: true });
  const oldClose = await pusher.closed;
  const stillOpen = await nextIsPong(fresh);
  check(
    "a credential change closes the other sockets with 4003 and keeps the new credential",
    kept.closed === 1 && oldClose.code === HOST_LIVE_CREDENTIAL_CLOSE_CODE && stillOpen === "pong",
    { kept, oldClose, stillOpen },
  );
  const revoked = await probe({ op: "close", hostId: PUSH_HOST_ID, keep: null, push: true });
  const revokedClose = await fresh.closed;
  check(
    "a revoke closes each host socket with 4003",
    revoked.closed === 1 && revokedClose.code === HOST_LIVE_CREDENTIAL_CLOSE_CODE,
    { revoked, revokedClose },
  );
  const afterClose = await hostState(PUSH_HOST_ID, true);
  check("credential close writes 0 rows", afterClose.rowsWritten === 0, afterClose);
}

async function checkCredentialOutage(service: Unstable_DevWorker) {
  const id = OUTAGE_HOST;
  const original = readToken(id);
  const replacement = readToken("replacement");
  const attempt = async (name: string, hostId: string, token: string, mode: "direct" | "outage", expected: number) => {
    const rows = async () => (await probe({ op: "host", hostId }, service)).rowsWritten;
    const before = await rows();
    const reply = await upgradeReply(`ws://${service.address}:${service.port}/v2/remote/hosts/${hostId}/live`, {
      Authorization: `Bearer ${token}`,
      "x-probe-live": mode,
    });
    const { calls } = await probe({ op: "live-calls" }, service);
    const after = await rows();
    check(
      name,
      reply.status === expected &&
        reply.retryAfter === (expected === 503 ? "5" : undefined) &&
        calls?.join(",") === (expected === 101 ? "readTruth,fetch" : "readTruth") &&
        before !== undefined &&
        before === after,
      { reply, calls, before, after },
    );
  };
  await probe({ op: "sync", id }, service);
  const before = await probe({ op: "user", userId: id }, service);
  const first = await probe({ op: "read-session", id }, service);
  const second = await probe({ op: "read-session", id }, service);
  check(
    "repeated account session reads return the same state and write no rows",
    before.rowsWritten !== undefined &&
      [first, second].every((reply) => reply.reads?.[0] === "valid" && reply.rowsWritten === before.rowsWritten),
    { before, first, second },
  );
  await attempt("a fresh answer rejects a wrong host token", id, MACHINE_TOKEN, "direct", 401);
  await attempt("an outage permits a matching recent host token", id, original, "outage", 101);
  await probe({ op: "rotate", hostId: id, hash: tokenHash(replacement) }, service);
  await probe({ op: "sync", id }, service);
  await attempt("an outage asks a host with a new token to retry", id, replacement, "outage", 503);
  await attempt("a recalled answer cannot extend the old host token", id, original, "direct", 401);
  await attempt("a fresh answer accepts the new host token", id, replacement, "direct", 101);

  const lastToken = readToken(DELETED_HOST);
  await probe({ op: "sync", id: DELETED_HOST }, service);
  await attempt("a different token cannot open the host before deletion", DELETED_HOST, MACHINE_TOKEN, "direct", 401);
  await attempt("the last token works during an outage before deletion", DELETED_HOST, lastToken, "outage", 101);
  await probe({ op: "delete", hostId: DELETED_HOST }, service);
  await probe({ op: "sync", id: DELETED_HOST }, service);
  await attempt("a fresh deletion rejects the last valid token", DELETED_HOST, lastToken, "direct", 401);
  await attempt("an outage cannot confirm an old deletion", DELETED_HOST, lastToken, "outage", 503);
}

async function rowsWhilePending(
  pending: Promise<unknown>,
  rows: () => Promise<number | undefined>,
): Promise<(number | undefined)[]> {
  const samples: (number | undefined)[] = [];
  const done = pending.then(
    () => true,
    () => true,
  );
  for (;;) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = new Promise<false>((resolve) => {
      timer = setTimeout(() => resolve(false), 3_000);
    });
    const settled = await Promise.race([done, tick]);
    clearTimeout(timer);
    if (settled) return samples;
    samples.push(await rows());
  }
}

async function checkCredentialWait(service: Unstable_DevWorker) {
  const base = `ws://${service.address}:${service.port}`;
  for (const { id, kinds, expected } of READ_CASES) {
    const { accessToken } = await probe({ op: "sync", id }, service);
    for (const kind of kinds) {
      const host = kind === "host";
      const token = host
        ? id === "wrong-credential"
          ? MACHINE_TOKEN
          : readToken(id)
        : (accessToken ?? sessionToken(id));
      const rows = async () =>
        (await probe(host ? { op: "host", hostId: id } : { op: "user", userId: id }, service)).rowsWritten;
      const before = await rows();
      const start = Date.now();
      const pending = upgradeReply(host ? `${base}/v2/remote/hosts/${id}/live` : `${base}/v1/live`, {
        Authorization: `Bearer ${token}`,
        "x-probe-live": id === "expired-cache" ? "expire-on-store" : "measure",
      }).then((reply) => ({ reply, elapsedMs: Date.now() - start }));
      const during = id === "timeout" ? await rowsWhilePending(pending, rows) : [];
      const { reply, elapsedMs } = await pending;
      const { calls } = await probe({ op: "live-calls" }, service);
      const after = await rows();
      const read = host ? "readTruth" : id === "expired-cache" ? "sessionTruthRead,store" : "sessionTruthRead";
      const dispatched = expected === 101 || id === "after-accept";
      check(
        `${kind} ${id} returns ${expected} without a second read or upgrade`,
        reply.status === expected &&
          (expected !== 503 || reply.retryAfter === "5") &&
          calls?.join(",") === (dispatched ? `${read},fetch` : read) &&
          before !== undefined &&
          before === after &&
          during.every((count) => count === before) &&
          (id !== "timeout" || (elapsedMs >= 9_900 && elapsedMs < 12_500)),
        { reply, elapsedMs, calls, before, during, after },
      );
    }
  }
}

try {
  check(
    "no binding answers 404",
    (await upgradeStatus(hostUrl, { ...hostHeaders(), "x-probe-live": "unbound" })) === 404,
  );
  check("no machine token answers 401", (await upgradeStatus(hostUrl, {})) === 401);
  check(
    "bad machine token answers 401",
    (await upgradeStatus(hostUrl, hostHeaders("not-the-machine-token-0123456789"))) === 401,
  );
  check("session token of the owner answers 401", (await upgradeStatus(hostUrl, bearer("alice"))) === 401);
  const plain = await worker.fetch(`${origin}/v2/remote/hosts/${HOST_ID}/live`, { headers: hostHeaders() });
  check("plain GET answers 426", plain.status === 426, plain.status);

  const alice = await open(accountUrl(true), bearer("alice"));
  const bob = await open(accountUrl(true), bearer("bob"));
  const erin = await open(accountUrl(false), bearer("erin"));
  const dave = await open(accountUrl(true), bearer("dave"));
  const states = await Promise.all([alice, bob, erin, dave].map(async (client) => parsed(await client.next())));
  check(
    "account sockets get state version 0",
    states.every((state) => state.type === "state" && state.version === 0),
    states,
  );

  const host = await open(hostUrl, hostHeaders());
  const hostPong = await nextIsPong(host);
  check("host ping gets pong", hostPong === "pong", hostPong);
  const connected = await hostState();
  check("host connect writes 0 rows, KV writes counted", connected.rowsWritten === 0, connected);
  const repeated = await probe({ op: "repeat-reads", hostId: HOST_ID });
  const afterReads = await hostState();
  check(
    "repeated host and session reads give the same answer and write no rows",
    repeated.reads?.length === 8 &&
      repeated.reads.every((state) => state === "unsynced") &&
      afterReads.rowsWritten === connected.rowsWritten,
    { reads: repeated.reads, afterReads },
  );

  host.socket.close(1000);
  await host.closed;
  const again = await open(hostUrl, hostHeaders());
  const reconnected = await alarmRan(connected.alarms);
  const quiet = await Promise.all([alice, bob].map(nextIsPong));
  check(
    "reconnect within 3 s sends nothing after the alarm ran",
    reconnected && quiet.every((reply) => reply === "pong"),
    { reconnected, quiet },
  );
  const afterReconnect = await hostState();
  check(
    "a close and a reconnect within 3 s write 0 rows, KV writes counted",
    afterReconnect.rowsWritten === 0,
    afterReconnect,
  );

  const closedAt = Date.now();
  again.socket.terminate();
  const offlineText = await alice.next();
  const offlineMs = Date.now() - closedAt;
  const offline = parsed(offlineText);
  check(
    "member with presence gets offline in under 5 s",
    offline.type === "presence" &&
      offline.host === HOST_ID &&
      offline.online === false &&
      typeof offline.at === "number" &&
      offlineMs < OFFLINE_LIMIT_MS,
    { offline, offlineMs },
  );
  const bobOffline = parsed(await bob.next());
  check(
    "each member with presence gets offline",
    bobOffline.type === "presence" && bobOffline.online === false && bobOffline.at === offline.at,
    bobOffline,
  );
  const decoded = await probe({ op: "decode", text: offlineText });
  check(
    "released decoder drops presence and the new decoder reads it",
    decoded.releasedDecoderDrops === true && decoded.presenceDecoded === true,
    decoded,
  );
  const erinReply = await nextIsPong(erin);
  check("member without presence cap gets nothing", erinReply === "pong", erinReply);
  const daveReply = await nextIsPong(dave);
  check("user who is not a member gets nothing", daveReply === "pong", daveReply);
  const afterOffline = await hostState();
  check(
    "offline writes 3 rows the first time: the table once and the flag",
    afterOffline.rowsWritten - afterReconnect.rowsWritten === 3,
    { afterReconnect, afterOffline },
  );

  const cold = await probe({ op: "restart-host", hostId: HOST_ID });
  check(
    "a socket close after restart uses no SQL and a truth read skips presence and generation",
    cold.restarted === true && cold.closed === 0 && cold.closeQueries === 0 && cold.truthQueries === 1,
    cold,
  );
  check(
    "a restarted host rejects an old generation and writes no rows",
    cold.generationKept === true && cold.rowsWritten === 0,
    cold,
  );
  const back = await open(hostUrl, hostHeaders());
  const online = parsed(await alice.next());
  check(
    "host return after offline sends online",
    online.type === "presence" &&
      online.host === HOST_ID &&
      online.online === true &&
      typeof online.at === "number" &&
      typeof offline.at === "number" &&
      online.at >= offline.at,
    online,
  );
  const bobOnline = parsed(await bob.next());
  check("each member gets online", bobOnline.type === "presence" && bobOnline.online === true, bobOnline);
  const afterOnline = await hostState();
  check("online after restart writes 1 row", afterOnline.rowsWritten === 1, {
    cold,
    afterOnline,
  });

  const second = await open(hostUrl, hostHeaders());
  const secondQuiet = await nextIsPong(alice);
  check("second host socket sends nothing", secondQuiet === "pong", secondQuiet);
  const afterSecond = await hostState();
  check("second host socket writes 0 rows", afterSecond.rowsWritten === afterOnline.rowsWritten, afterSecond);
  second.socket.close(1000);
  await second.closed;
  const oneLeft = await alarmRan(afterSecond.alarms);
  const oneLeftQuiet = await nextIsPong(alice);
  check("closing one of two host sockets sends nothing", oneLeft === false && oneLeftQuiet === "pong", {
    alarmRan: oneLeft,
    oneLeftQuiet,
  });

  const secondOutageAt = Date.now();
  back.socket.terminate();
  const secondOffline = parsed(await alice.next());
  const secondOfflineMs = Date.now() - secondOutageAt;
  const afterSecondOffline = await hostState();
  check(
    "next offline writes 1 row",
    secondOffline.type === "presence" &&
      secondOffline.online === false &&
      secondOfflineMs < OFFLINE_LIMIT_MS &&
      afterSecondOffline.rowsWritten - afterSecond.rowsWritten === 1,
    { secondOffline, secondOfflineMs, afterSecond, afterSecondOffline },
  );
  await bob.next();

  const erinAgain = await open(accountUrl(false), bearer("erin"));
  const erinState = parsed(await erinAgain.next());
  check("old client version does not change", erinState.type === "state" && erinState.version === 0, erinState);
  const aliceAgain = await open(accountUrl(true), bearer("alice"));
  const aliceState = parsed(await aliceAgain.next());
  check("presence does not change the version", aliceState.type === "state" && aliceState.version === 0, aliceState);
  const aliceRows = (await probe({ op: "user", userId: "alice" })).rowsWritten;
  check("presence writes 0 account live rows", aliceRows === 0, aliceRows);
  await livePushChecks();
} catch (error) {
  check("run completed", false, error instanceof Error ? error.message : String(error));
} finally {
  for (const client of opened) client.socket.terminate();
  await worker.stop();
  apns.close();
}

const delayed = await startProbe();
try {
  await checkCredentialOutage(delayed);
  await checkCredentialWait(delayed);
} catch (error) {
  check("credential checks completed", false, error instanceof Error ? error.message : String(error));
} finally {
  await delayed.stop();
}

await mkdir(OUT, { recursive: true });
const passed = steps.every((step) => step.passed);
await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, steps }, null, 2)}\n`);
console.log(`${passed ? "PASS" : "FAIL"} host live (${steps.length} checks), report ${join(OUT, "report.json")}`);
process.exitCode = passed ? 0 : 1;

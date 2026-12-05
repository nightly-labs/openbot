import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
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
const USERS = ["alice", "bob", "dave", "erin"] as const;
const MEMBERS = [
  ["alice", "owner"],
  ["bob", "member"],
  ["erin", "member"],
] as const;
const HOST_ID = "host-presence";
const MACHINE_TOKEN = "host-presence-machine-token-0123456789";
const TICKET_KEY_ID = "ticket-presence-1";
const SIGNAL_URL = "wss://signal.host-live.test";

const steps: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  steps.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
  console.log(`${passed ? "ok" : "FAIL"} ${name}${passed ? "" : ` ${JSON.stringify(detail ?? null)}`}`);
}

const sessionToken = (userId: string) => `presence-session-token-${userId}-0123456789`;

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

async function startProbe(): Promise<Unstable_DevWorker> {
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
          { name: "ACCOUNT_LIVE", class_name: "MeasuredAccountLive" },
        ],
      },
      migrations: [{ tag: "host-live-v1", new_sqlite_classes: ["MeasuredHostState", "MeasuredAccountLive"] }],
      r2_buckets: ["AVATARS", "SKILLS", "SITES"].map((binding) => ({
        binding,
        bucket_name: `host-live-e2e-${binding.toLowerCase()}`,
      })),
      ratelimits: RATE_LIMITERS.map((binding, index) => ({
        name: binding,
        namespace_id: String(9_400 + index),
        simple: { limit: 100_000, period: 60 },
      })),
      vars: {
        ACCOUNT_LIVE_MODE: "on",
        HOST_LIVE_MODE: "on",
        REMOTE_SIGNAL_URL: SIGNAL_URL,
        ...(await ticketVars()),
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
  return unstable_dev(PROBE_WORKER, {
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

function upgradeStatus(url: string, headers: Record<string, string>): Promise<number> {
  return new Promise((resolveStatus) => {
    const socket = new WebSocket(url, { headers });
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

const worker = await startProbe();
const origin = `http://${worker.address}:${worker.port}`;
const accountUrl = (caps: boolean) => `ws://${worker.address}:${worker.port}/v1/live${caps ? "?caps=presence" : ""}`;
const hostUrl = `ws://${worker.address}:${worker.port}/v2/remote/hosts/${HOST_ID}/live`;
const hostHeaders = (token = MACHINE_TOKEN) => ({ Authorization: `Bearer ${token}` });
const bearer = (userId: string) => ({ Authorization: `Bearer ${sessionToken(userId)}` });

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
async function open(url: string, headers: Record<string, string>): Promise<LiveClient> {
  const client = await liveClient(url, headers);
  opened.push(client);
  return client;
}

async function hostState(): Promise<{ rowsWritten: number; alarms: number }> {
  const result = await probe({ op: "host", hostId: HOST_ID });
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

try {
  check("mode off answers 404", (await upgradeStatus(hostUrl, { ...hostHeaders(), "x-probe-live": "off" })) === 404);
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
  check("online writes 1 row", afterOnline.rowsWritten - afterOffline.rowsWritten === 1, {
    afterOffline,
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
} catch (error) {
  check("run completed", false, error instanceof Error ? error.message : String(error));
} finally {
  for (const client of opened) client.socket.terminate();
  await worker.stop();
}

await mkdir(OUT, { recursive: true });
const passed = steps.every((step) => step.passed);
await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, steps }, null, 2)}\n`);
console.log(`${passed ? "PASS" : "FAIL"} host live (${steps.length} checks), report ${join(OUT, "report.json")}`);
process.exitCode = passed ? 0 : 1;

import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { type Unstable_DevWorker, unstable_dev } from "wrangler";
import type { ReadCutsProbeRequest, ReadCutsProbeResult } from "./session-read-cuts-worker";

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, "../../..");
const APP = join(ROOT, "apps", "auth-api");
const PROBE_WORKER = join(APP, "scripts", "session-read-cuts-worker.ts");
const FILE_ROUTE_SHIM = join(APP, "scripts", "file-route-shim.ts");
const MIGRATIONS = join(APP, "migrations");
const WRANGLER = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");
const OUT = join(ROOT, ".openbot-build", "session-read-cuts");
const FAR_FUTURE = 4_102_444_800_000;
const REVOKE_LIMIT_MS = 60_000;
const POLL_MS = 1_000;
const HOLD_MS = 600;
const CONCURRENT_READS = 6;
const HOST_ID = "host-read-cuts";
const SIGNAL_URL = "wss://signal.session-read-cuts.test";
const CLIENT_PUBLIC_KEY = "client-public-key-0123456789";
const TICKET_KEY_ID = "ticket-read-cuts-1";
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
const USERS = ["alice", "bob", "carol", "dave", "erin"] as const;
const SESSIONS = USERS.flatMap((userId) =>
  ["warm", "1", "2"].map((suffix) => ({ id: `auth-${userId}-${suffix}`, userId })),
);

const steps: { name: string; passed: boolean; detail?: unknown }[] = [];
const timings: Record<string, number | null> = {};
function check(name: string, passed: boolean, detail?: unknown) {
  steps.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
  console.log(`${passed ? "ok" : "FAIL"} ${name}${passed ? "" : ` ${JSON.stringify(detail ?? null)}`}`);
}

const sessionToken = (sessionId: string) => `read-cuts-session-token-${sessionId}-0123456789`;

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}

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
    `INSERT INTO remote_hosts(host_id, owner_user_id, name, machine_token_hash, device_public_key, auth_epoch, created_at, updated_at) VALUES (${quote(HOST_ID)}, 'carol', ${quote(HOST_ID)}, ${quote(tokenHash("host-read-cuts-machine-token"))}, 'host-read-cuts-device-key', 1, 1, 1);`,
    `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at) VALUES (${quote(`${HOST_ID}:carol`)}, ${quote(HOST_ID)}, 'carol', 'owner', 'active', 1, 1);`,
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
      name: "session-read-cuts-e2e",
      main: PROBE_WORKER,
      compatibility_date: "2026-08-18",
      compatibility_flags: ["nodejs_compat"],
      alias: { "@tanstack/solid-router": FILE_ROUTE_SHIM },
      define: { "import.meta.env.PROD": "false", "import.meta.env.DEV": "true", "import.meta.env.SSR": "true" },
      d1_databases: [
        {
          binding: "DB",
          database_name: "openbot-auth",
          database_id: "session-read-cuts-e2e",
          migrations_dir: MIGRATIONS,
        },
      ],
      durable_objects: {
        bindings: [
          { name: "ACCOUNT_LIVE", class_name: "CountedAccountLive" },
          { name: "HOST_STATE", class_name: "HostState" },
        ],
      },
      migrations: [{ tag: "session-read-cuts-v1", new_sqlite_classes: ["CountedAccountLive", "HostState"] }],
      r2_buckets: ["AVATARS", "SKILLS", "SITES"].map((binding) => ({
        binding,
        bucket_name: `session-read-cuts-e2e-${binding.toLowerCase()}`,
      })),
      ratelimits: RATE_LIMITERS.map((binding, index) => ({
        name: binding,
        namespace_id: String(9_600 + index),
        simple: { limit: 100_000, period: 60 },
      })),
      vars: {
        SESSION_TRUTH_MODE: "read",
        SESSION_TRUTH_SOURCE: "object",
        HOST_STATE_MODE: "read",
        HOST_TRUTH_MODE: "read",
        HOST_TRUTH_SOURCE: "object",
        TICKET_TRUTH_MODE: "read",
        TOKEN_OWNER_READS: "on",
        TRUTH_ADD_BACK_CUTS: "start,owner",
        SESSION_START_TICKET: "off",
        REMOTE_SIGNAL_URL: SIGNAL_URL,
        ...(await ticketVars()),
        SITE_REPORT_HASH_SECRET: "session-read-cuts-e2e-secret-not-for-production",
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

async function probe(request: ReadCutsProbeRequest): Promise<ReadCutsProbeResult> {
  const response = await worker.fetch(`${origin}/__probe`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(request),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Probe failed with ${response.status}: ${text.slice(0, 2_000)}`);
  return JSON.parse(text);
}

async function reads(userId: string): Promise<number> {
  return (await probe({ op: "reads", userIds: [userId] })).reads ?? -1;
}

async function status(path: string, credential: string, init: { method?: string; body?: unknown } = {}) {
  const response = await worker.fetch(`${origin}${path}`, {
    method: init.method ?? "GET",
    headers: { Authorization: `Bearer ${credential}`, "content-type": "application/json" },
    ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
  });
  const text = await response.text();
  return { status: response.status, text: text.slice(0, 500) };
}

const meStatus = async (credential: string) => (await status("/v1/me", credential)).status;
const strictStatus = async (credential: string) => (await status("/__strict", credential, { method: "POST" })).status;

async function issue(sessionId: string): Promise<string> {
  const reply = await status("/v1/auth/access-token", sessionToken(sessionId), { method: "POST" });
  if (reply.status !== 200) throw new Error(`Access token failed with ${reply.status}: ${reply.text}`);
  const issued: { accessToken: string } = JSON.parse(reply.text);
  return issued.accessToken;
}

async function measured<T>(userId: string, action: () => Promise<T>): Promise<{ result: T; reads: number }> {
  const before = await reads(userId);
  const result = await action();
  return { result, reads: (await reads(userId)) - before };
}

try {
  const warm = await Promise.all(USERS.map((userId) => meStatus(sessionToken(`auth-${userId}-warm`))));
  check(
    "each user object is synced before the measured reads",
    warm.every((code) => code === 200),
    warm,
  );

  const aliceIssue = await measured("alice", () => issue("auth-alice-1"));
  const aliceAccess = aliceIssue.result;
  check("a session-token auth miss reads the object 1 time", aliceIssue.reads === 1, aliceIssue);
  const aliceAccessMe = await measured("alice", () => meStatus(aliceAccess));
  check(
    "change 1: the next request by access token makes 0 more object reads",
    aliceAccessMe.result === 200 && aliceAccessMe.reads === 0,
    aliceAccessMe,
  );
  const aliceTokenMe = await measured("alice", () => meStatus(sessionToken("auth-alice-1")));
  check(
    "change 1: the next request by session token makes 0 more object reads",
    aliceTokenMe.result === 200 && aliceTokenMe.reads === 0,
    aliceTokenMe,
  );

  const bobToken = sessionToken("auth-bob-1");
  const joined = await measured("bob", async () => {
    await probe({ op: "hold", userId: "bob", ms: HOLD_MS });
    return await Promise.all(Array.from({ length: CONCURRENT_READS }, () => meStatus(bobToken)));
  });
  check(
    `change 2: ${CONCURRENT_READS} concurrent identical cached reads make 1 object read`,
    joined.result.every((code) => code === 200) && joined.reads === 1,
    joined,
  );
  const afterJoin = await measured("bob", async () => {
    await probe({ op: "object-revoke", userId: "bob", sessionId: "auth-bob-1", tokenHash: tokenHash(bobToken) });
    return await strictStatus(bobToken);
  });
  check(
    "change 2: a revoke after the joined read settles is seen by the next read at once",
    afterJoin.result === 401 && afterJoin.reads === 1,
    afterJoin,
  );
  const bobOther = await strictStatus(sessionToken("auth-bob-2"));
  check("change 2: the revoke does not change the other session of the same user", bobOther === 200, bobOther);

  const erinToken = sessionToken("auth-erin-1");
  await probe({ op: "hold", userId: "erin", ms: HOLD_MS });
  const sharedRead = meStatus(erinToken);
  await new Promise((settle) => setTimeout(settle, HOLD_MS / 6));
  const revoke = probe({
    op: "object-revoke",
    userId: "erin",
    sessionId: "auth-erin-1",
    tokenHash: tokenHash(erinToken),
  });
  await new Promise((settle) => setTimeout(settle, HOLD_MS / 6));
  const strictDuringRead = await strictStatus(erinToken);
  await Promise.all([sharedRead, revoke]);
  check(
    "change 2: a strict read during a shared read does not join it and sees a revoke made after that read started",
    strictDuringRead === 401,
    strictDuringRead,
  );

  const startBody = { hostId: HOST_ID, clientPublicKey: CLIENT_PUBLIC_KEY };
  const carolToken = sessionToken("auth-carol-1");
  const startMiss = await measured("carol", () =>
    status("/v2/remote/sessions/", carolToken, { method: "POST", body: startBody }),
  );
  check(
    "change 3: POST /v2/remote/sessions/ after an auth cache miss makes exactly 1 object read",
    startMiss.result.status === 201 && startMiss.reads === 1,
    startMiss,
  );
  const startHit = await measured("carol", () =>
    status("/v2/remote/sessions/", carolToken, { method: "POST", body: startBody }),
  );
  check(
    "change 3: after an auth cache hit the start keeps its own object read",
    startHit.result.status === 201 && startHit.reads === 1,
    startHit,
  );
  const startOther = await measured("carol", () =>
    status("/v2/remote/sessions/", sessionToken("auth-carol-2"), { method: "POST", body: startBody }),
  );
  check(
    "change 3: the answer is kept per request, so a new request with another session reads again",
    startOther.result.status === 201 && startOther.reads === 1,
    startOther,
  );
  const carolAccess = await issue("auth-carol-1");
  const startAccess = await measured("carol", () =>
    status("/v2/remote/sessions/", carolAccess, { method: "POST", body: startBody }),
  );
  check(
    "change 3: POST /v2/remote/sessions/ with an access token succeeds and keeps its object read",
    startAccess.result.status === 201 && startAccess.reads === 1,
    startAccess,
  );

  const daveAccess = await issue("auth-dave-1");
  const daveBefore = [await meStatus(daveAccess), await meStatus(sessionToken("auth-dave-1"))];
  check(
    "revocation: before sign-out both keys answer from the cache",
    daveBefore.every((code) => code === 200),
    daveBefore,
  );
  const logout = await status("/v1/auth/logout", sessionToken("auth-dave-1"), { method: "POST" });
  const daveAfter = {
    access: await meStatus(daveAccess),
    token: await meStatus(sessionToken("auth-dave-1")),
    accessStart: (await status("/v2/remote/sessions/", daveAccess, { method: "POST", body: startBody })).status,
  };
  check(
    "revocation: after sign-out the access token and the session token are refused at once",
    logout.status === 204 && daveAfter.access === 401 && daveAfter.token === 401 && daveAfter.accessStart === 401,
    { logout: logout.status, ...daveAfter },
  );

  const daveOtherAccess = await issue("auth-dave-2");
  const daveOtherBefore = [await meStatus(daveOtherAccess), await meStatus(sessionToken("auth-dave-2"))];
  check(
    "revocation: before a revoke by another D1 writer both keys answer",
    daveOtherBefore.every((code) => code === 200),
    daveOtherBefore,
  );
  await probe({ op: "foreign-revoke", sessionId: "auth-dave-2" });
  timings.foreignTokenRefusedMs = await waitFor(
    async () => (await meStatus(sessionToken("auth-dave-2"))) === 401,
    REVOKE_LIMIT_MS,
  );
  const foreignAccess = await meStatus(daveOtherAccess);
  check(
    "revocation: after a revoke by another D1 writer the session token is refused in 60 s and the access token at the same time",
    timings.foreignTokenRefusedMs !== null && foreignAccess === 401,
    { timings, foreignAccess },
  );
} catch (error) {
  check("run completed", false, error instanceof Error ? (error.stack ?? error.message) : String(error));
} finally {
  await worker.stop();
}

await mkdir(OUT, { recursive: true });
const passed = steps.every((step) => step.passed);
const report = {
  passed,
  setup: {
    worker:
      "wrangler unstable_dev (workerd) with the real routes, the real AccountLive object with a read counter, and the real HostState object",
    sessionTruthSource: "object",
    concurrentReads: CONCURRENT_READS,
    holdMs: HOLD_MS,
    revokeLimitMs: REVOKE_LIMIT_MS,
  },
  timings,
  steps,
};
await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(
  `${passed ? "PASS" : "FAIL"} session read cuts (${steps.length} checks), report ${join(OUT, "report.json")}`,
);
process.exitCode = passed ? 0 : 1;

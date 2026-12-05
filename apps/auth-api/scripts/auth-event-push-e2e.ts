import { type ChildProcess, spawn } from "node:child_process";
import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server } from "node:http";
import { createServer as createNetServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { AUTH_EVENT_STORE_HEADER, AUTH_EVENT_STORE_VERSION } from "@openbot/contracts/signal-protocol/auth-events";
import { REMOTE_TICKET_AUDIENCE, REMOTE_TICKET_PROTOCOL_VERSION } from "@openbot/contracts/signal-protocol/ticket";
import { Effect } from "effect";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { D1AuthRepository } from "../src/server/d1-auth-repository";
import {
  deliverPendingRemoteAuthEvents,
  REMOTE_AUTH_EVENT_DELIVERED,
  RemoteControlPlane,
  remoteSessionEndPush,
} from "../src/server/remote-control-plane";
import { sqliteD1 } from "./sqlite-d1";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "auth-event-push");
const MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations");
const WAIT_MS = 20_000;
const RETRY_MS = 60_000;
const SIGNAL_ID = "push";
const HOST_ID = "host-push";
const OWNER_ID = "user-owner";
const AUTH_WEBHOOK_SECRET = randomBytes(32).toString("base64url");
const SESSION_SECRET = randomBytes(32).toString("base64url");
const TURN_SECRET = randomBytes(32).toString("base64url");
const HANDOFF_TOKEN = randomBytes(32).toString("base64url");
const STATE_DIR = mkdtempSync(join(tmpdir(), "openbot-auth-event-push-"));
const SNAPSHOT_FILE = join(STATE_DIR, "signal-state.json");
const JOURNAL_DIR = join(STATE_DIR, "auth-events");

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
  console.log(`${passed ? "PASS" : "FAIL"} ${name}`);
}

function hmac(secret: string, text: string) {
  return createHmac("sha256", secret).update(text).digest("base64url");
}

function tokenHash(token: string) {
  return createHash("sha256").update(token).digest("base64url");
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

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolveBody, reject) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => resolveBody(Buffer.concat(chunks).toString()));
    request.on("error", reject);
  });
}

function listen(server: Server, port: number) {
  return new Promise<Server>((resolveServer) => server.listen(port, "127.0.0.1", () => resolveServer(server)));
}

function closeServer(server: Server) {
  const closed = new Promise<void>((resolveClose) => server.close(() => resolveClose()));
  server.closeAllConnections();
  return closed;
}

async function waitFor(done: () => boolean, label: string) {
  const deadline = Date.now() + WAIT_MS;
  while (!done()) {
    if (Date.now() > deadline) throw new Error(`Timed out: ${label}.`);
    await new Promise((wake) => setTimeout(wake, 25));
  }
}

async function migratedDatabase() {
  const database = new DatabaseSync(":memory:");
  database.exec("PRAGMA foreign_keys = ON");
  for (const name of (await readdir(MIGRATIONS)).sort()) database.exec(await readFile(join(MIGRATIONS, name), "utf8"));
  database.exec(`
    CREATE TEMP TABLE auth_event_writes(kind TEXT NOT NULL);
    CREATE TEMP TRIGGER count_auth_event_inserts AFTER INSERT ON main.remote_auth_events
      BEGIN INSERT INTO auth_event_writes(kind) VALUES ('insert'); END;
    CREATE TEMP TRIGGER count_auth_event_updates AFTER UPDATE ON main.remote_auth_events
      BEGIN INSERT INTO auth_event_writes(kind) VALUES ('update'); END;
    CREATE TEMP TRIGGER count_auth_event_deletes AFTER DELETE ON main.remote_auth_events
      BEGIN INSERT INTO auth_event_writes(kind) VALUES ('delete'); END;
  `);
  return database;
}

function authEventWrites(database: DatabaseSync) {
  return Number(database.prepare("SELECT COUNT(*) AS count FROM auth_event_writes").get()?.count ?? 0);
}

interface AuthEventRow {
  readonly payload: string;
  readonly attempts: number;
  readonly next_attempt_at: number;
  readonly attempted_at: number | null;
  readonly pending_targets: string | null;
}

interface ScenarioWrites {
  readonly writes: number;
  readonly rows: number;
}

interface NonCapableResult {
  readonly writes: number;
  readonly rows: readonly AuthEventRow[];
}

function authEventRows(database: DatabaseSync): AuthEventRow[] {
  return database
    .prepare(
      "SELECT payload, attempts, next_attempt_at, attempted_at, pending_targets FROM remote_auth_events ORDER BY created_at, event_id",
    )
    .all()
    .map((row) => ({
      payload: String(row.payload),
      attempts: Number(row.attempts),
      next_attempt_at: Number(row.next_attempt_at),
      attempted_at: row.attempted_at === null ? null : Number(row.attempted_at),
      pending_targets: row.pending_targets === null ? null : String(row.pending_targets),
    }));
}

function addUser(database: DatabaseSync, userId: string, authToken: string) {
  database
    .prepare("INSERT INTO users(id, identity_key, email, created_at, updated_at) VALUES (?, ?, ?, 1, 1)")
    .run(userId, `identity-${userId}`, `${userId}@example.test`);
  database
    .prepare(
      "INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at, revoked_at) VALUES (?, ?, ?, ?, 1, ?, NULL)",
    )
    .run(`auth-${userId}`, userId, tokenHash(authToken), Date.now() + 86_400_000, Date.now());
}

function addRemoteSession(database: DatabaseSync, userId: string, sessionId: string, authToken: string | null) {
  database
    .prepare(
      `INSERT OR IGNORE INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'active', 1, 1)`,
    )
    .run(`${HOST_ID}:${userId}`, HOST_ID, userId, userId === OWNER_ID ? "owner" : "member");
  database
    .prepare(
      `INSERT INTO remote_sessions(session_id, host_id, user_id, membership_id, started_at, ended_at, expires_at, auth_session_hash)
       VALUES (?, ?, ?, ?, 1, NULL, ?, ?)`,
    )
    .run(
      sessionId,
      HOST_ID,
      userId,
      `${HOST_ID}:${userId}`,
      Date.now() + 86_400_000,
      authToken ? tokenHash(authToken) : null,
    );
}

function endedSessions(database: DatabaseSync, sessionIds: readonly string[]) {
  return sessionIds.filter((sessionId) => {
    const row = database.prepare("SELECT ended_at FROM remote_sessions WHERE session_id = ?").get(sessionId);
    return row !== undefined && row.ended_at !== null;
  }).length;
}

async function ticketKeys() {
  const { publicKey, privateKey } = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
    "sign",
    "verify",
  ]);
  return {
    REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({ ...(await crypto.subtle.exportKey("jwk", privateKey)), kid: "t-1" }),
    REMOTE_TICKET_PUBLIC_JWKS: JSON.stringify({
      keys: [{ ...(await crypto.subtle.exportKey("jwk", publicKey)), kid: "t-1" }],
    }),
    REMOTE_TICKET_KEY_ID: "t-1",
  };
}

interface FakeTarget {
  readonly url: string;
  readonly received: { body: string; askedToStore: boolean; signed: boolean }[];
  up: boolean;
  readonly server: Server;
}

async function fakeTarget(name: string, up: boolean): Promise<FakeTarget> {
  const port = await freePort();
  const target: FakeTarget = {
    url: `http://127.0.0.1:${port}/internal/auth-events`,
    received: [],
    up,
    server: createServer(async (request, response) => {
      const body = await readBody(request);
      const timestamp = String(request.headers["openbot-timestamp"] ?? "");
      target.received.push({
        body,
        askedToStore: request.headers[AUTH_EVENT_STORE_HEADER.toLowerCase()] === AUTH_EVENT_STORE_VERSION,
        signed: request.headers["openbot-signature"] === hmac(AUTH_WEBHOOK_SECRET, `${timestamp}.${body}`),
      });
      response.writeHead(target.up ? 204 : 503).end();
    }),
  };
  await listen(target.server, port);
  console.log(`${name} listens at ${target.url}`);
  return target;
}

let activePlane: RemoteControlPlane | null = null;
const controlPlaneCalls = { resumeChecks: 0, authEventPages: 0 };

async function startControlPlane(port: number) {
  const server = createServer(async (request, response) => {
    const body = await readBody(request);
    const timestamp = String(request.headers["openbot-timestamp"] ?? "");
    const answer = (status: number, value?: unknown) => {
      response.writeHead(status, { "Content-Type": "application/json" });
      response.end(value === undefined ? "" : JSON.stringify(value));
    };
    if (request.headers["openbot-signature"] !== hmac(AUTH_WEBHOOK_SECRET, `${timestamp}.${body}`)) return answer(401);
    const payload = body ? JSON.parse(body) : {};
    if (request.url === "/v2/remote/resume/validate") {
      controlPlaneCalls.resumeChecks += 1;
      return answer(200, { valid: true });
    }
    if (request.url === "/v2/remote/resume/validate-batch") {
      controlPlaneCalls.resumeChecks += payload.claims.length;
      return answer(200, { valid: payload.claims.map(() => true) });
    }
    if (request.url === "/v2/remote/auth-events") {
      controlPlaneCalls.authEventPages += 1;
      if (!activePlane) return answer(200, { events: [], more: false });
      return answer(200, await Effect.runPromise(activePlane.authEventsAfter(payload.after, payload.limit)));
    }
    return answer(404);
  });
  return listen(server, port);
}

const { publicKey: signalTicketPublic, privateKey: signalTicketPrivate } = await generateKeyPair("ES256", {
  extractable: true,
});
const signalTicketJwk = { ...(await exportJWK(signalTicketPublic)), kid: "signal-1", alg: "ES256", use: "sig" };

function signalTicket(role: "host" | "owner", sessionId: string) {
  const now = Math.floor(Date.now() / 1_000);
  return new SignJWT({
    jti: randomUUID(),
    sessionId,
    hostId: HOST_ID,
    userId: OWNER_ID,
    membershipId: `${HOST_ID}:${role}`,
    role,
    authEpoch: 1,
    protocolMinimum: REMOTE_TICKET_PROTOCOL_VERSION,
    protocolMaximum: REMOTE_TICKET_PROTOCOL_VERSION,
    sessionExpiresAt: now + 86_400,
  })
    .setProtectedHeader({ alg: "ES256", kid: "signal-1" })
    .setAudience(REMOTE_TICKET_AUDIENCE)
    .setIssuedAt(now - 5)
    .setExpirationTime(now + 300)
    .sign(signalTicketPrivate);
}

interface Hello {
  readonly socket: WebSocket | null;
  readonly resumeToken: string | null;
  readonly closeCode: number | null;
}

function hello(port: number, peer: "host" | "client", token: string): Promise<Hello> {
  return new Promise((resolveHello, reject) => {
    const socket = new WebSocket(`ws://127.0.0.1:${port}/v1/signal`);
    const timer = setTimeout(() => reject(new Error(`No answer to the ${peer} hello.`)), WAIT_MS);
    socket.addEventListener("open", () => socket.send(JSON.stringify({ type: "hello", version: 1, peer, token })));
    socket.addEventListener("message", (event) => {
      const frame: { type?: string; resumeToken?: string } = JSON.parse(String(event.data));
      if (frame.type !== "ready") return;
      clearTimeout(timer);
      resolveHello({ socket, resumeToken: frame.resumeToken ?? null, closeCode: null });
    });
    socket.addEventListener("close", (event) => {
      clearTimeout(timer);
      resolveHello({ socket: null, resumeToken: null, closeCode: event.code });
    });
  });
}

interface SignalProcess {
  readonly child: ChildProcess;
  readonly output: string[];
  readonly exited: Promise<number | null>;
  readonly port: number;
  readonly healthPort: number;
}
const processes: SignalProcess[] = [];

async function startSignal(controlPlanePort: number, stateDirectory: string | null): Promise<SignalProcess> {
  const [port, healthPort, peerPort] = await Promise.all([freePort(), freePort(), freePort()]);
  const output: string[] = [];
  const child = spawn("bun", [resolve(ROOT, "remote/api/src/index.ts")], {
    cwd: resolve(ROOT, "remote/api"),
    env: {
      PATH: process.env.PATH ?? "",
      HOME: process.env.HOME ?? "",
      REMOTE_SIGNAL_HOST: "127.0.0.1",
      REMOTE_SIGNAL_PORT: String(port),
      REMOTE_HEALTH_PORT: String(healthPort),
      REMOTE_TLS_DISABLED: "true",
      REMOTE_TICKET_PUBLIC_KEYS: JSON.stringify({ keys: [signalTicketJwk] }),
      REMOTE_CONTROL_PLANE_URL: `http://127.0.0.1:${controlPlanePort}`,
      REMOTE_SESSION_SECRET: SESSION_SECRET,
      REMOTE_AUTH_WEBHOOK_SECRET: AUTH_WEBHOOK_SECRET,
      TURN_SHARED_SECRET: TURN_SECRET,
      TURN_HOST: "127.0.0.1",
      REMOTE_HANDOFF_TOKEN: HANDOFF_TOKEN,
      REMOTE_HANDOFF_PEER_PORT: String(peerPort),
      REMOTE_STATE_SNAPSHOT_SECONDS: "1",
      SIGNAL_ID,
      ...(stateDirectory ? { REMOTE_STATE_DIR: stateDirectory } : {}),
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout?.on("data", (chunk: Buffer) => output.push(chunk.toString()));
  child.stderr?.on("data", (chunk: Buffer) => output.push(chunk.toString()));
  const exited = new Promise<number | null>((resolveExit) => child.once("exit", (code) => resolveExit(code)));
  const started = { child, output, exited, port, healthPort };
  processes.push(started);
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Signal exited: ${output.join("").slice(-800)}`);
    const ready = await fetch(`http://127.0.0.1:${healthPort}/health/ready`).then(
      (response) => response.ok,
      () => false,
    );
    if (ready) return started;
    await new Promise((wake) => setTimeout(wake, 100));
  }
  throw new Error("Signal did not become ready.");
}

const signalUrl = (signal: SignalProcess) => `http://127.0.0.1:${signal.port}/internal/auth-events`;

function journalBodies(): string[] {
  let names: string[];
  try {
    names = readdirSync(JOURNAL_DIR);
  } catch {
    return [];
  }
  return names.flatMap((name) =>
    readFileSync(join(JOURNAL_DIR, name), "utf8")
      .split("\n")
      .filter((line) => line.length > 0)
      .map((line) => {
        const entry: { body: string } = JSON.parse(line);
        return entry.body;
      }),
  );
}

const journalCount = (sessionId: string) =>
  journalBodies().filter((body) => body.includes(`"sessionId":"${sessionId}"`)).length;

function sealedSnapshot(): { payload: string } | null {
  try {
    const sealed: { payload: string } = JSON.parse(readFileSync(SNAPSHOT_FILE, "utf8"));
    return sealed;
  } catch {
    return null;
  }
}

interface SnapshotRefusals {
  revokedSessions: [string, number][];
  endedHostSessions: [string, [string, number][]][];
}

function resealWithout(sessionId: string) {
  const sealed = sealedSnapshot();
  if (!sealed) throw new Error("No snapshot.");
  const payload: { refusals: SnapshotRefusals } = JSON.parse(sealed.payload);
  payload.refusals.revokedSessions = payload.refusals.revokedSessions.filter(([id]) => id !== sessionId);
  payload.refusals.endedHostSessions = payload.refusals.endedHostSessions.map(([hostId, sessions]) => [
    hostId,
    sessions.filter(([id]) => id !== sessionId),
  ]);
  const text = JSON.stringify(payload);
  writeFileSync(
    SNAPSHOT_FILE,
    JSON.stringify({ payload: text, signature: hmac(SESSION_SECRET, `openbot-signal-state-v1.${text}`) }),
  );
  return text.includes(sessionId) && !JSON.stringify(payload.refusals).includes(sessionId);
}

async function harness(mode: "on" | "off", webhookUrls: readonly string[]) {
  const database = await migratedDatabase();
  const d1 = sqliteD1(database);
  const ownerToken = randomUUID();
  addUser(database, OWNER_ID, ownerToken);
  database
    .prepare("INSERT INTO remote_hosts(host_id, owner_user_id, name, created_at, updated_at) VALUES (?, ?, ?, 1, 1)")
    .run(HOST_ID, OWNER_ID, HOST_ID);
  const bindings = {
    DB: d1,
    ...(await ticketKeys()),
    REMOTE_AUTH_WEBHOOK_URLS: webhookUrls.join(","),
    REMOTE_AUTH_WEBHOOK_SECRET: AUTH_WEBHOOK_SECRET,
    AUTH_EVENT_PUSH: mode,
  };
  const plane = new RemoteControlPlane(bindings, { now: Date.now });
  const scheduled: Promise<unknown>[] = [];
  const repository = new D1AuthRepository(d1, {
    remoteSessionEnds: remoteSessionEndPush(bindings, (work) => {
      scheduled.push(Effect.runPromise(work));
    }),
  });
  activePlane = plane;
  return { database, bindings, plane, repository, ownerToken, settle: () => Promise.all(scheduled.splice(0)) };
}

async function capableSignalTakesEachEndWithNoD1Write(signal: SignalProcess) {
  const { database, plane, repository, ownerToken, settle } = await harness("on", [signalUrl(signal)]);
  const tokens = { owner: ownerToken, user: randomUUID(), account: randomUUID(), revoke: randomUUID() };
  addUser(database, "user-all", tokens.user);
  addUser(database, "user-account", tokens.account);
  addUser(database, "user-revoke", tokens.revoke);
  const host = await hello(signal.port, "host", await signalTicket("host", `session-host-${randomUUID()}`));
  const clientSession = `session-client-${randomUUID()}`;
  const client = await hello(signal.port, "client", await signalTicket("owner", clientSession));
  const sessions = {
    end: clientSession,
    allFirst: `session-all-1-${randomUUID()}`,
    allSecond: `session-all-2-${randomUUID()}`,
    account: `session-account-${randomUUID()}`,
    accountOther: `session-account-other-${randomUUID()}`,
    revoke: `session-revoke-${randomUUID()}`,
  };
  addRemoteSession(database, OWNER_ID, sessions.end, tokens.owner);
  addRemoteSession(database, "user-all", sessions.allFirst, tokens.user);
  addRemoteSession(database, "user-all", sessions.allSecond, null);
  addRemoteSession(database, "user-account", sessions.account, tokens.account);
  addRemoteSession(database, "user-account", sessions.accountOther, randomUUID());
  addRemoteSession(database, "user-revoke", sessions.revoke, tokens.revoke);
  await waitFor(() => sealedSnapshot()?.payload.includes(clientSession) === true, "a snapshot with the client session");

  const before = authEventWrites(database);
  await Effect.runPromise(plane.endSession(OWNER_ID, sessions.end));
  const afterEnd = authEventWrites(database);
  await Effect.runPromise(plane.endUserSessions("user-all"));
  await Effect.runPromise(plane.endAccountSession("user-account", tokenHash(tokens.account)));
  await Effect.runPromise(repository.revokeSession(tokens.revoke, Date.now()));
  await settle();
  const after = authEventWrites(database);
  const journal = Object.fromEntries(Object.entries(sessions).map(([name, id]) => [name, journalCount(id)]));
  check(
    "with the mode on and a capable Signal, a host session end makes 0 remote_auth_events writes",
    afterEnd === before,
    {
      writes: afterEnd - before,
    },
  );
  check(
    "with the mode on and a capable Signal, all session ends and an account revoke make 0 remote_auth_events writes",
    after === 0 && authEventRows(database).length === 0,
    { writes: after, rows: authEventRows(database).length },
  );
  check(
    "each ended session reaches the Signal journal once, and the session that stays is not sent",
    journal.end === 1 &&
      journal.allFirst === 1 &&
      journal.allSecond === 1 &&
      journal.account === 1 &&
      journal.revoke === 1 &&
      journal.accountOther === 0,
    journal,
  );
  check(
    "the D1 sessions end as before",
    endedSessions(database, [
      sessions.end,
      sessions.allFirst,
      sessions.allSecond,
      sessions.account,
      sessions.revoke,
    ]) === 5 && endedSessions(database, [sessions.accountOther]) === 0,
  );
  const revokedAuth = database
    .prepare("SELECT COUNT(*) AS count FROM auth_sessions WHERE revoked_at IS NOT NULL")
    .get()?.count;
  check("the account session revoke and the sign-out revoke stay in D1", Number(revokedAuth) === 2, { revokedAuth });
  const page = await Effect.runPromise(plane.authEventsAfter({ attemptedAt: 0, eventId: "" }, 500));
  check("the catch-up page has no row for the pushed events", page.events.length === 0, { events: page.events.length });
  const refusedAfterEnd = client.resumeToken ? await hello(signal.port, "client", client.resumeToken) : null;
  check(
    "the running Signal refuses the resume token of the ended session",
    refusedAfterEnd !== null && refusedAfterEnd.socket === null,
    { closeCode: refusedAfterEnd?.closeCode },
  );
  refusedAfterEnd?.socket?.close();
  return { host, client, clientSession, writes: after };
}

async function crashRestartReplaysTheJournal(
  controlPlanePort: number,
  signal: SignalProcess,
  admitted: Awaited<ReturnType<typeof capableSignalTakesEachEndWithNoD1Write>>,
) {
  const hostClosed = new Promise<void>((resolveClosed) =>
    admitted.host.socket ? admitted.host.socket.addEventListener("close", () => resolveClosed()) : resolveClosed(),
  );
  admitted.client.socket?.close();
  signal.child.kill("SIGKILL");
  await signal.exited;
  await hostClosed;
  const resealed = resealWithout(admitted.clientSession);
  check("the snapshot before the crash trusts the ended session and has no refusal for it", resealed);
  const pagesBefore = controlPlaneCalls.authEventPages;
  const restarted = await startSignal(controlPlanePort, STATE_DIR);
  const restored = restarted.output.join("").includes("restored its state snapshot");
  check("the restarted Signal restores its snapshot after a complete catch-up", restored, {
    catchUpPages: controlPlaneCalls.authEventPages - pagesBefore,
  });
  const checksBefore = controlPlaneCalls.resumeChecks;
  const host = admitted.host.resumeToken ? await hello(restarted.port, "host", admitted.host.resumeToken) : null;
  check(
    "the host resumes from the trusted snapshot with no account service check",
    host?.socket !== null && host !== null && controlPlaneCalls.resumeChecks === checksBefore,
    { resumeChecks: controlPlaneCalls.resumeChecks - checksBefore },
  );
  const client = admitted.client.resumeToken
    ? await hello(restarted.port, "client", admitted.client.resumeToken)
    : null;
  check(
    "after a crash restart, the journal keeps the ended session refused although D1 has no row for it",
    client !== null && client.socket === null,
    { closeCode: client?.closeCode },
  );
  host?.socket?.close();
  client?.socket?.close();
  return restarted;
}

async function nonCapableSignalGetsADeliveredRow(signal: SignalProcess, controlPlanePort: number) {
  const old = await fakeTarget("old Signal", true);
  const stateless = await startSignal(controlPlanePort, null);
  const results: Record<string, NonCapableResult> = {};
  for (const [name, url] of [
    ["an older Signal", old.url],
    ["a Signal with no state directory", signalUrl(stateless)],
  ] as const) {
    const { database, plane } = await harness("on", [signalUrl(signal), url]);
    const sessionId = `session-${randomUUID()}`;
    addRemoteSession(database, OWNER_ID, sessionId, null);
    const now = Date.now();
    await Effect.runPromise(plane.endSession(OWNER_ID, sessionId));
    const rows = authEventRows(database);
    const row = rows[0];
    const page = await Effect.runPromise(plane.authEventsAfter({ attemptedAt: 0, eventId: "" }, 500));
    results[name] = { writes: authEventWrites(database), rows };
    check(
      `with ${name} as a target, the push writes one delivered D1 row`,
      rows.length === 1 &&
        authEventWrites(database) === 1 &&
        row?.next_attempt_at === REMOTE_AUTH_EVENT_DELIVERED &&
        row.attempts === 0 &&
        row.pending_targets === null &&
        (row.attempted_at ?? 0) >= now,
      results[name],
    );
    check(
      `with ${name} as a target, the catch-up page returns the row and the capable Signal journals the event`,
      page.events.length === 1 && page.events[0]?.payload.includes(sessionId) === true && journalCount(sessionId) === 1,
      { events: page.events.length, journal: journalCount(sessionId) },
    );
  }
  check(
    "the older Signal gets a signed event with the store request, as an older Signal ignores it",
    old.received.length === 1 && old.received.every((entry) => entry.signed && entry.askedToStore),
    old.received,
  );
  await closeServer(old.server);
  stateless.child.kill("SIGTERM");
  await stateless.exited;
  return results;
}

async function failedPushWritesAPendingRow(signal: SignalProcess) {
  const failing = await fakeTarget("failing Signal", false);
  const { database, bindings, plane, repository, settle } = await harness("on", [signalUrl(signal), failing.url]);
  const revokeToken = randomUUID();
  addUser(database, "user-revoke", revokeToken);
  const sessions = { end: `session-${randomUUID()}`, revoke: `session-${randomUUID()}` };
  addRemoteSession(database, OWNER_ID, sessions.end, null);
  addRemoteSession(database, "user-revoke", sessions.revoke, revokeToken);
  const now = Date.now();
  await Effect.runPromise(plane.endSession(OWNER_ID, sessions.end));
  await Effect.runPromise(repository.revokeSession(revokeToken, Date.now()));
  await settle();
  const rows = authEventRows(database);
  check(
    "a failed push writes one pending row per event with only the failed Signal as its target",
    rows.length === 2 &&
      rows.every(
        (row) =>
          row.attempts === 1 &&
          row.pending_targets === JSON.stringify([failing.url]) &&
          row.next_attempt_at >= now + RETRY_MS &&
          row.next_attempt_at <= Date.now() + RETRY_MS,
      ),
    rows,
  );
  check(
    "the capable Signal still journals each event of the failed push",
    journalCount(sessions.end) === 1 && journalCount(sessions.revoke) === 1,
  );
  failing.up = true;
  const retryAt = Date.now() + RETRY_MS + 1_000;
  await Effect.runPromise(deliverPendingRemoteAuthEvents(bindings, retryAt));
  const delivered = authEventRows(database);
  check(
    "the existing delivery sends the pending rows only to the failed Signal and marks them delivered",
    delivered.every((row) => row.next_attempt_at === REMOTE_AUTH_EVENT_DELIVERED && row.pending_targets === null) &&
      failing.received.length === 4 &&
      failing.received.slice(2).every((entry) => entry.signed && !entry.askedToStore) &&
      journalCount(sessions.end) === 1 &&
      journalCount(sessions.revoke) === 1,
    { rows: delivered, failingReceived: failing.received.length },
  );
  await closeServer(failing.server);
  return { rows: rows.length, writes: authEventWrites(database) };
}

async function modeOffWritesRowsAsToday(signal: SignalProcess) {
  const { database, plane, repository, settle } = await harness("off", [signalUrl(signal)]);
  const revokeToken = randomUUID();
  addUser(database, "user-revoke", revokeToken);
  const sessions = { end: `session-${randomUUID()}`, revoke: `session-${randomUUID()}` };
  addRemoteSession(database, OWNER_ID, sessions.end, null);
  addRemoteSession(database, "user-revoke", sessions.revoke, revokeToken);
  await Effect.runPromise(plane.endSession(OWNER_ID, sessions.end));
  await Effect.runPromise(repository.revokeSession(revokeToken, Date.now()));
  await settle();
  const rows = authEventRows(database);
  const ended = rows.find((row) => row.payload.includes(sessions.end));
  const revoked = rows.find((row) => row.payload.includes(sessions.revoke));
  check(
    "with the mode off, a host session end writes its D1 row and the existing delivery marks it delivered",
    ended?.next_attempt_at === REMOTE_AUTH_EVENT_DELIVERED && ended.attempts === 0,
    ended,
  );
  check(
    "with the mode off, a sign-out revoke writes its D1 row through the database trigger",
    revoked !== undefined && revoked.attempts === 0,
    revoked,
  );
  check(
    "with the mode off, the Worker does not ask Signal to store the event",
    journalCount(sessions.end) === 0 && journalCount(sessions.revoke) === 0,
  );
  return { rows: rows.length, writes: authEventWrites(database) };
}

const controlPlanePort = await freePort();
const controlPlane = await startControlPlane(controlPlanePort);
const report: {
  platform: string;
  capable?: { writes: number };
  nonCapable?: Record<string, NonCapableResult>;
  failedPush?: ScenarioWrites;
  modeOff?: ScenarioWrites;
} = { platform: process.platform };
let fatal: string | null = null;
try {
  const signal = await startSignal(controlPlanePort, STATE_DIR);
  const admitted = await capableSignalTakesEachEndWithNoD1Write(signal);
  report.capable = { writes: admitted.writes };
  const restarted = await crashRestartReplaysTheJournal(controlPlanePort, signal, admitted);
  report.nonCapable = await nonCapableSignalGetsADeliveredRow(restarted, controlPlanePort);
  report.failedPush = await failedPushWritesAPendingRow(restarted);
  report.modeOff = await modeOffWritesRowsAsToday(restarted);
} catch (error) {
  fatal = error instanceof Error ? (error.stack ?? error.message) : String(error);
  console.error(fatal);
} finally {
  for (const started of processes) if (started.child.exitCode === null) started.child.kill("SIGKILL");
  await Promise.all(processes.map((started) => started.exited));
  await closeServer(controlPlane);
  rmSync(STATE_DIR, { recursive: true, force: true });
}

const passed = fatal === null && checks.length > 0 && checks.every((entry) => entry.passed);
await mkdir(OUT, { recursive: true });
await writeFile(
  join(OUT, "report.json"),
  `${JSON.stringify({ passed, fatal, generatedAt: new Date().toISOString(), report, checks }, null, 2)}\n`,
);
console.log(`Report: ${join(OUT, "report.json")}`);
if (!passed) process.exit(1);

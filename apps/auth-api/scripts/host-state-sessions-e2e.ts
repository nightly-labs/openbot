import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { isAccountBookmark } from "@openbot/contracts/account-bookmark";
import type { Effect } from "effect";
import { type Unstable_DevWorker, unstable_dev } from "wrangler";
import type { RemoteControlPlane, RemoteResumeClaims } from "../src/server/remote-control-plane";
import type { ProbeRequest } from "./host-state-object-worker";

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, "../../..");
const APP = join(ROOT, "apps", "auth-api");
const PROBE_WORKER = join(APP, "scripts", "host-state-object-worker.ts");
const MIGRATIONS = join(APP, "migrations");
const HOST_MIGRATIONS = join(APP, "migrations-hosts");
const WRANGLER = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");

type Mode = "off" | "write" | "read";

interface D1Call {
  session: string;
  sql: string;
}

type ListedHost = Effect.Success<ReturnType<RemoteControlPlane["listHosts"]>>[number];

interface ProbeResult {
  ok: boolean;
  code?: string;
  status?: number | null;
  authEpoch?: number;
  machineToken?: string | null;
  generation?: number;
  cached?: boolean;
  pending?: number;
  bookmark?: string | null;
  rowsWritten?: number;
  sessionId?: string;
  expiresAt?: number;
  valid?: boolean[];
  open?: boolean;
  hosts?: ListedHost[];
  rowsRead: number;
  d1: D1Call[];
  hostD1: D1Call[];
  hostDisplay: boolean;
  hostDbRows?: { hosts: number; memberships: number; sessions: number };
  listingCalls?: { reads: number; fills: number };
}

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}

function quote(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

async function ticketKeys() {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const privateJwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  const publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  return {
    REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({ ...privateJwk, kid: "ticket-1" }),
    REMOTE_TICKET_PUBLIC_JWKS: JSON.stringify({ keys: [{ ...publicJwk, kid: "ticket-1" }] }),
    REMOTE_TICKET_KEY_ID: "ticket-1",
  };
}

async function startProbe(input: { out: string; name: string; vars: Record<string, string>; seed: string }) {
  const work = join(input.out, `probe-${input.name}`);
  await rm(work, { recursive: true, force: true });
  await mkdir(work, { recursive: true });
  const state = join(work, "state");
  const config = join(work, "wrangler.jsonc");
  await writeFile(
    config,
    JSON.stringify({
      name: `host-state-object-${input.name}`,
      main: PROBE_WORKER,
      compatibility_date: "2026-08-18",
      compatibility_flags: ["nodejs_compat"],
      define: { "import.meta.env.PROD": "false", "import.meta.env.DEV": "true", "import.meta.env.SSR": "true" },
      d1_databases: [
        {
          binding: "DB",
          database_name: "openbot-auth",
          database_id: `host-state-${input.name}`,
          migrations_dir: MIGRATIONS,
        },
        {
          binding: "HOST_DB",
          database_name: "openbot-hosts",
          database_id: `host-state-hosts-${input.name}`,
          migrations_dir: HOST_MIGRATIONS,
        },
      ],
      durable_objects: {
        bindings: [
          { name: "HOST_STATE", class_name: "MeasuredHostState" },
          { name: "BROKEN_HOST_STATE", class_name: "BrokenHostState" },
        ],
      },
      migrations: [{ tag: "host-state-v1", new_sqlite_classes: ["MeasuredHostState", "BrokenHostState"] }],
      vars: input.vars,
    }),
  );
  const env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
  const wrangler = (args: string[]) => run(WRANGLER, args, { cwd: work, env, maxBuffer: 64 * 1024 * 1024 });
  await wrangler(["d1", "migrations", "apply", "openbot-auth", "--local", "--persist-to", state, "-c", config]);
  await wrangler(["d1", "migrations", "apply", "openbot-hosts", "--local", "--persist-to", state, "-c", config]);
  const seed = join(work, "seed.sql");
  await writeFile(seed, input.seed);
  await wrangler(["d1", "execute", "openbot-auth", "--local", "--persist-to", state, "-c", config, "--file", seed]);
  return unstable_dev(PROBE_WORKER, {
    config,
    persistTo: state,
    local: true,
    logLevel: "error",
    experimental: { disableExperimentalWarning: true },
  });
}

function caller(worker: Unstable_DevWorker, clock: { now: number }) {
  return async (
    mode: Mode,
    request: ProbeRequest,
    broken = false,
    failInvalidate = false,
    laggingReplica = false,
    hostReads = false,
    listings = false,
  ): Promise<ProbeResult> => {
    const response = await worker.fetch("http://probe.test/", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        options: {
          mode,
          broken,
          clock: clock.now,
          failInvalidate,
          laggingReplica,
          hostReads,
          ...(listings ? { listings: "d1" } : {}),
        },
        request,
      }),
    });
    const text = await response.text();
    if (!response.headers.get("content-type")?.includes("application/json")) {
      throw new Error(`Probe failed with ${response.status}: ${text.slice(0, 2_000)}`);
    }
    return JSON.parse(text);
  };
}

const OUT = join(ROOT, ".openbot-build", "host-state-sessions-e2e");
const MINUTE = 60_000;
const SIGN_IN_LIMIT_MS = MINUTE;
const FAR_FUTURE = 4_102_444_800_000;
const MODES = ["off", "write", "read"] as const satisfies readonly Mode[];
const MEMBERS = Array.from({ length: 10 }, (_, index) => `m${index}`);
const LIST_HOSTS = Array.from({ length: 5 }, (_, index) => `h-list-${index}`);
const TICKET_HOSTS = { off: "h-ticket-off", read: "h-ticket-read" } as const;
const OWNER = { id: "owner", email: "owner@example.test", name: "Owner" };
const AUTH_USER = { ...OWNER, avatarUrl: null, analyticsEnabled: null, chatColor: null };
const LISTER = "lister";
const BOOKMARK_HOST = "h-bookmark";
const SPLIT_HOST = "h-split";
const SPLIT_NEW_HOST = "h-split-new";
const PRIMARY_SESSIONS: readonly string[] = ["primary", "first-primary"];

const steps: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  steps.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

const signInToken = (userId: string) => `signin-${userId}`;
const otherBrowserToken = (userId: string) => `signin-other-${userId}`;
const hostToken = (hostId: string) => `token-${hostId}`;
const revocationHost = (mode: Mode) => `h-rev-${mode}`;
const revocationUser = (mode: Mode) => `r-${mode}`;

function seedSql(start: number, periodEnd: number): string {
  const users = [OWNER.id, LISTER, ...MEMBERS, ...MODES.map(revocationUser)];
  const hosts = [
    ...Object.values(TICKET_HOSTS),
    ...LIST_HOSTS,
    ...MODES.map(revocationHost),
    "h-retry",
    "h-broken",
    BOOKMARK_HOST,
    SPLIT_HOST,
    SPLIT_NEW_HOST,
  ];
  const members = new Map<string, string[]>([
    ...Object.values(TICKET_HOSTS).map((hostId): [string, string[]] => [hostId, MEMBERS]),
    ...LIST_HOSTS.map((hostId): [string, string[]] => [hostId, [LISTER]]),
    ...MODES.map((mode): [string, string[]] => [revocationHost(mode), ["m0", "m1", revocationUser(mode)]]),
    ["h-retry", ["m0"]],
    ["h-broken", MEMBERS],
    [BOOKMARK_HOST, ["m0", "m1"]],
    [SPLIT_HOST, ["m0", "m1"]],
    [SPLIT_NEW_HOST, ["m0"]],
  ]);
  const rows = users.flatMap((userId) => [
    `INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (${quote(userId)}, ${quote(`email:${userId}@example.test`)}, ${quote(`${userId}@example.test`)}, ${quote(userId)}, 1, 1);`,
    `INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at, revoked_at) VALUES (${quote(`auth-${userId}`)}, ${quote(userId)}, ${quote(tokenHash(signInToken(userId)))}, ${FAR_FUTURE}, 1, 1, NULL);`,
    `INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at, revoked_at) VALUES (${quote(`auth-other-${userId}`)}, ${quote(userId)}, ${quote(tokenHash(otherBrowserToken(userId)))}, ${FAR_FUTURE}, 1, 1, NULL);`,
  ]);
  for (const hostId of hosts) {
    rows.push(
      `INSERT INTO remote_hosts(host_id, owner_user_id, name, machine_token_hash, device_public_key, auth_epoch, created_at, updated_at) VALUES (${quote(hostId)}, 'owner', ${quote(hostId)}, ${quote(tokenHash(hostToken(hostId)))}, ${quote(`key-${hostId}`)}, 1, 1, 1);`,
      `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at) VALUES (${quote(`${hostId}:owner`)}, ${quote(hostId)}, 'owner', 'owner', 'active', 1, 1);`,
    );
    for (const userId of members.get(hostId) ?? []) {
      rows.push(
        `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at) VALUES (${quote(`${hostId}:${userId}`)}, ${quote(hostId)}, ${quote(userId)}, 'member', 'active', 1, 1);`,
      );
    }
  }
  LIST_HOSTS.forEach((hostId, index) => {
    rows.push(
      `INSERT INTO server_member_limits(server_id, owner_user_id, member_limit, created_at, updated_at) VALUES (${quote(hostId)}, 'owner', ${4 + index}, 1, 1);`,
      `INSERT INTO billing_subscriptions(stripe_subscription_id, user_id, stripe_customer_id, server_id, plan, interval, currency, amount, status, current_period_end, cancel_at_period_end, updated_at) VALUES (${quote(`sub-plan-${hostId}`)}, 'owner', 'cus-owner', ${quote(hostId)}, 'pro', 'month', 'eur', 900, 'active', ${FAR_FUTURE}, 0, 1);`,
      `INSERT INTO remote_host_key_handovers(handover_id, host_id, issued_at, previous_public_key, public_key, previous_signature, signature, created_at) VALUES (${quote(`handover-${hostId}`)}, ${quote(hostId)}, ${start - MINUTE}, ${quote(`old-key-${hostId}`)}, ${quote(`key-${hostId}`)}, 'old-signature', 'new-signature', 1);`,
    );
  });
  rows.push(
    `INSERT INTO licenses(stripe_subscription_id, user_id, stripe_customer_id, users, currency, status, current_period_end, cancel_at_period_end, updated_at) VALUES ('sub-license-active', 'owner', 'cus-owner', 50, 'eur', 'active', ${FAR_FUTURE}, 0, 1);`,
    `INSERT INTO licenses(stripe_subscription_id, user_id, stripe_customer_id, users, currency, status, current_period_end, cancel_at_period_end, updated_at) VALUES ('sub-license-late', 'owner', 'cus-owner', 2, 'eur', 'past_due', ${periodEnd}, 0, 2);`,
  );
  return rows.join("\n");
}

interface QueryCount {
  calls: number;
  primary: number;
  total: number;
  rowsRead: number;
}

function counter(): QueryCount {
  return { calls: 0, primary: 0, total: 0, rowsRead: 0 };
}

function count(into: QueryCount, result: ProbeResult) {
  into.calls += 1;
  into.total += result.d1.length;
  into.primary += result.d1.filter((call) => PRIMARY_SESSIONS.includes(call.session)).length;
  into.rowsRead += result.rowsRead;
}

const answer = (result: ProbeResult) => ({
  ok: result.ok,
  code: result.code ?? null,
  authEpoch: result.authEpoch ?? null,
  valid: result.valid ?? null,
  open: result.open ?? null,
  hosts: result.hosts ?? null,
});

const readTarget = (call: D1Call) => (isAccountBookmark(call.session) ? "bookmark" : call.session);
const sessionCopyReads = (result: ProbeResult) =>
  result.d1
    .filter((call) => call.sql.includes("WHERE s.session_id IN (SELECT value FROM json_each(?))"))
    .map(readTarget);
const credentialCopyReads = (result: ProbeResult) =>
  result.d1
    .filter(
      (call) =>
        call.sql.startsWith("SELECT host_id, owner_user_id") &&
        call.sql.includes("WHERE host_id IN (SELECT value FROM json_each(?))"),
    )
    .map(readTarget);
const onlyReads = (reads: string[], target: string) => reads.length > 0 && reads.every((read) => read === target);

const same = (left: ProbeResult, right: ProbeResult) => JSON.stringify(answer(left)) === JSON.stringify(answer(right));

interface RevocationDetail {
  passed: boolean;
  endedTicket: string | undefined;
  endedValid: boolean[] | undefined;
  endedOpen: boolean | undefined;
  removedTicket: string | undefined;
  removedValid: boolean[] | undefined;
  epochBefore: number;
  rotatedTicketEpoch: number | undefined;
  rotatedOld: boolean[] | undefined;
  rotatedNew: boolean[] | undefined;
  signInAtOnce: string;
  signInAfter60s: string | undefined;
  signInValid: boolean[] | undefined;
  signInOpen: boolean | undefined;
}

interface MeasuredModes {
  off: QueryCount;
  read: QueryCount;
}

interface SessionsReport {
  tickets?: MeasuredModes & { sessions: number; ticketsPerMode: number; simulatedMinutes: number };
  hostList?: MeasuredModes & { hosts: number; callsPerMode: number };
  validateBatch?: MeasuredModes & { claims: number; callsPerMode: number };
  revocation?: Partial<Record<Mode, RevocationDetail>>;
}

interface StartedSession {
  userId: string;
  hostId: string;
  sessionId: string;
  expiresAt: number;
}

const clock = { now: Date.now() };
const start = clock.now;
const periodEnd = start + 3 * 60 * MINUTE;
const workers: Unstable_DevWorker[] = [];
const report: SessionsReport = {};

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });

try {
  const worker = await startProbe({
    out: OUT,
    name: "sessions",
    vars: await ticketKeys(),
    seed: seedSql(start, periodEnd),
  });
  workers.push(worker);
  const call = caller(worker, clock);

  const startSession = async (mode: Mode, userId: string, hostId: string): Promise<StartedSession> => {
    const result = await call(mode, {
      op: "session-start",
      userId,
      hostId,
      authSessionHash: tokenHash(signInToken(userId)),
    });
    if (!result.ok || !result.sessionId || result.expiresAt === undefined) {
      throw new Error(`Session start failed for ${userId} on ${hostId}: ${result.code}`);
    }
    return { userId, hostId, sessionId: result.sessionId, expiresAt: result.expiresAt };
  };
  const ticket = (
    mode: Mode,
    session: StartedSession,
    callerHash = tokenHash(signInToken(session.userId)),
    broken = false,
  ) => call(mode, { op: "session-ticket", sessionId: session.sessionId, signedInTokenHash: callerHash }, broken);
  const sessionClaims = (session: StartedSession, authEpoch: number): RemoteResumeClaims => ({
    sessionId: session.sessionId,
    hostId: session.hostId,
    userId: session.userId,
    membershipId: `${session.hostId}:${session.userId}`,
    role: "member",
    authEpoch,
    sessionExpiresAt: Math.floor(session.expiresAt / 1_000),
  });
  const hostClaims = (hostId: string, authEpoch: number): RemoteResumeClaims => ({
    sessionId: `host-${hostId}`,
    hostId,
    userId: OWNER.id,
    membershipId: `${hostId}:host`,
    role: "host",
    authEpoch,
    sessionExpiresAt: Math.floor(FAR_FUTURE / 1_000),
  });
  const validate = (mode: Mode, claims: RemoteResumeClaims[], broken = false) =>
    call(mode, { op: "validate-batch", claims }, broken);
  const listHosts = (mode: Mode, broken = false) => call(mode, { op: "list-hosts", userId: LISTER }, broken);

  const ticketSessions = {
    off: await Promise.all(MEMBERS.map((userId) => startSession("off", userId, TICKET_HOSTS.off))),
    read: await Promise.all(MEMBERS.map((userId) => startSession("read", userId, TICKET_HOSTS.read))),
  };
  const ticketCounts = { off: counter(), read: counter() };
  const ticketFailures: unknown[] = [];
  const epochs = new Map<string, number>();
  for (let round = 0; round < 10; round += 1) {
    for (let index = 0; index < MEMBERS.length; index += 1) {
      for (const mode of ["off", "read"] as const) {
        const session = ticketSessions[mode][index];
        if (!session) continue;
        const result = await ticket(mode, session);
        count(ticketCounts[mode], result);
        if (!result.ok) ticketFailures.push({ mode, round, index, code: result.code });
        if (result.authEpoch !== undefined) epochs.set(session.sessionId, result.authEpoch);
      }
      clock.now += 18_000;
    }
  }
  report.tickets = {
    sessions: MEMBERS.length,
    ticketsPerMode: ticketCounts.read.calls,
    simulatedMinutes: (100 * 18_000) / MINUTE,
    ...ticketCounts,
  };
  check(
    "100 session tickets over 30 min on the production ticket route: every ticket is issued, and flag read adds no D1 primary query",
    ticketFailures.length === 0 &&
      ticketCounts.off.calls === 100 &&
      ticketCounts.read.calls === 100 &&
      ticketCounts.read.primary <= ticketCounts.off.primary,
    { ...ticketCounts, failures: ticketFailures },
  );

  const listCounts = { off: counter(), read: counter() };
  const listMismatches: unknown[] = [];
  for (let index = 0; index < 10; index += 1) {
    const off = await listHosts("off");
    const read = await listHosts("read");
    count(listCounts.off, off);
    count(listCounts.read, read);
    if (!off.ok || off.hosts?.length !== LIST_HOSTS.length || !same(off, read)) {
      listMismatches.push({ index, off: answer(off), read: answer(read) });
    }
    clock.now += 30_000;
  }
  report.hostList = { hosts: LIST_HOSTS.length, callsPerMode: listCounts.read.calls, ...listCounts };
  check(
    "host list of 5 hosts, 10 calls: flag read gives the same answer and reads fewer D1 rows than flag off",
    listMismatches.length === 0 && listCounts.read.rowsRead < listCounts.off.rowsRead,
    { ...listCounts, mismatches: listMismatches },
  );

  const batchClaims = [
    ...LIST_HOSTS.map((hostId) => hostClaims(hostId, 1)),
    ...Object.values(TICKET_HOSTS).map((hostId) => hostClaims(hostId, 1)),
    ...[...ticketSessions.off, ...ticketSessions.read].map((session) =>
      sessionClaims(session, epochs.get(session.sessionId) ?? 1),
    ),
  ];
  const batchCounts = { off: counter(), read: counter() };
  const batchMismatches: unknown[] = [];
  for (let index = 0; index < 10; index += 1) {
    const off = await validate("off", batchClaims);
    const read = await validate("read", batchClaims);
    count(batchCounts.off, off);
    count(batchCounts.read, read);
    if (!off.ok || off.valid?.some((valid) => !valid) || !same(off, read)) {
      batchMismatches.push({ index, off: answer(off), read: answer(read) });
    }
    clock.now += 30_000;
  }
  report.validateBatch = { claims: batchClaims.length, callsPerMode: batchCounts.read.calls, ...batchCounts };
  check(
    "validate-batch of 27 claims, 10 calls: flag read gives the same answer with fewer D1 primary queries",
    batchMismatches.length === 0 && batchCounts.read.primary < batchCounts.off.primary,
    { ...batchCounts, mismatches: batchMismatches },
  );

  const revocation: Partial<Record<Mode, RevocationDetail>> = {};
  for (const mode of MODES) {
    const hostId = revocationHost(mode);
    const [ended, removed, signedOut] = await Promise.all(
      ["m0", "m1", revocationUser(mode)].map((userId) => startSession(mode, userId, hostId)),
    );
    if (!ended || !removed || !signedOut) throw new Error(`Session start failed on ${hostId}`);
    const first = await Promise.all([ended, removed, signedOut].map((session) => ticket(mode, session)));
    const firstEpoch = first[0]?.authEpoch ?? 1;
    const before = await validate(mode, [
      ...[ended, removed, signedOut].map((session) => sessionClaims(session, firstEpoch)),
      hostClaims(hostId, firstEpoch),
    ]);

    await call(mode, { op: "end-session", userId: ended.userId, sessionId: ended.sessionId });
    const endedTicket = await ticket(mode, ended);
    const endedValid = await validate(mode, [sessionClaims(ended, firstEpoch)]);
    const endedOpen = await call(mode, { op: "session-open", hostId, sessionId: ended.sessionId });

    const removal = await call(mode, {
      op: "revoke-member",
      hostId,
      actorUserId: OWNER.id,
      membershipId: `${hostId}:${removed.userId}`,
    });
    const removedTicket = await ticket(mode, removed);
    const removedValid = await validate(mode, [sessionClaims(removed, firstEpoch)]);

    const rotationBefore = await ticket(mode, signedOut);
    const epochBefore = rotationBefore.authEpoch ?? 0;
    const rotation = await call(mode, {
      op: "rotate",
      hostId,
      token: hostToken(hostId),
      user: AUTH_USER,
      ownerMembershipId: `${hostId}:owner`,
    });
    const rotatedOld = await validate(mode, [hostClaims(hostId, epochBefore), sessionClaims(signedOut, epochBefore)]);
    const rotatedTicket = await ticket(mode, signedOut);
    const rotatedNew = await validate(mode, [hostClaims(hostId, epochBefore + 1)]);

    const revokedAt = clock.now;
    await call(mode, { op: "revoke-sign-in", tokenHash: tokenHash(signInToken(signedOut.userId)), at: revokedAt });
    const otherCaller = tokenHash(otherBrowserToken(signedOut.userId));
    const signInAtOnce = await ticket(mode, signedOut, otherCaller);
    clock.now = revokedAt + SIGN_IN_LIMIT_MS;
    const signInTicket = await ticket(mode, signedOut, otherCaller);
    const signInValid = await validate(mode, [sessionClaims(signedOut, epochBefore + 1)]);
    const signInOpen = await call(mode, { op: "session-open", hostId, sessionId: signedOut.sessionId });
    clock.now += 1_000;

    const passed =
      first.every((result) => result.ok) &&
      before.valid?.every(Boolean) === true &&
      endedTicket.code === "session_inactive" &&
      endedValid.valid?.[0] === false &&
      endedOpen.open === false &&
      removal.ok &&
      removedTicket.code === "session_inactive" &&
      removedValid.valid?.[0] === false &&
      rotation.ok &&
      rotatedOld.valid?.every((valid) => !valid) === true &&
      rotatedTicket.authEpoch === epochBefore + 1 &&
      rotatedNew.valid?.[0] === true &&
      signInTicket.code === "session_inactive" &&
      signInValid.valid?.[0] === false &&
      signInOpen.open === false;
    revocation[mode] = {
      passed,
      endedTicket: endedTicket.code,
      endedValid: endedValid.valid,
      endedOpen: endedOpen.open,
      removedTicket: removedTicket.code,
      removedValid: removedValid.valid,
      epochBefore,
      rotatedTicketEpoch: rotatedTicket.authEpoch,
      rotatedOld: rotatedOld.valid,
      rotatedNew: rotatedNew.valid,
      signInAtOnce: signInAtOnce.code ?? "ticket issued",
      signInAfter60s: signInTicket.code,
      signInValid: signInValid.valid,
      signInOpen: signInOpen.open,
    };
    check(
      `flag ${mode}: an ended session, a removed member and a rotated host key are refused at once, and a revoked sign-in within 60 s`,
      passed,
      revocation[mode],
    );
  }
  report.revocation = revocation;

  const retrySession = await startSession("read", "m0", "h-retry");
  const retryFilled = await ticket("read", retrySession);
  await call("read", { op: "end-session", userId: "m0", sessionId: retrySession.sessionId }, false, true);
  const retryStale = await ticket("read", retrySession);
  const retryQueued = await call("read", { op: "state", hostId: "h-retry" });
  clock.now += MINUTE;
  const retried = await call("read", { op: "minute-cron" });
  const retryApplied = await call("read", { op: "state", hostId: "h-retry" });
  const retryTicket = await ticket("read", retrySession);
  const retryOpen = await call("read", { op: "session-open", hostId: "h-retry", sessionId: retrySession.sessionId });
  check(
    "flag read: a failed invalidation after a session end is queued, retried by the 1 min cron, and applied",
    retryFilled.ok &&
      retryQueued.pending === 1 &&
      retried.ok &&
      retried.pending === 0 &&
      (retryApplied.generation ?? 0) > (retryQueued.generation ?? 0) &&
      retryTicket.code === "session_inactive" &&
      retryOpen.open === false,
    {
      retryStale: answer(retryStale),
      retryQueued: { generation: retryQueued.generation, pending: retryQueued.pending },
      retried: { ok: retried.ok, pending: retried.pending },
      retryApplied: { generation: retryApplied.generation, pending: retryApplied.pending },
      retryTicket: answer(retryTicket),
      retryOpen: retryOpen.open,
    },
  );

  const bookmarkCall = (request: ProbeRequest, laggingReplica = false) =>
    call("read", request, false, false, laggingReplica);
  const bookmarkState = async () => (await bookmarkCall({ op: "state", hostId: BOOKMARK_HOST })).bookmark ?? null;
  const objectWrites = async () => (await bookmarkCall({ op: "writes", hostId: BOOKMARK_HOST })).rowsWritten ?? -1;
  const bookmarkOpen = (session: StartedSession, laggingReplica = false) =>
    bookmarkCall({ op: "session-open", hostId: BOOKMARK_HOST, sessionId: session.sessionId }, laggingReplica);
  const hostTicket = (laggingReplica = false) =>
    bookmarkCall({ op: "ticket", hostId: BOOKMARK_HOST, token: hostToken(BOOKMARK_HOST) }, laggingReplica);
  const opened = (result: ProbeResult) => ({ open: result.open ?? null, reads: sessionCopyReads(result) });

  const keptSession = await startSession("read", "m0", BOOKMARK_HOST);
  const firstFill = await bookmarkOpen(keptSession);
  const firstBookmark = await bookmarkState();
  const writesAfterFill = await objectWrites();
  const freshOpen = await bookmarkOpen(keptSession);
  const writesAfterFresh = await objectWrites();
  clock.now += 11 * MINUTE;
  const expiredOpen = await bookmarkOpen(keptSession);
  const writesAfterRefill = await objectWrites();
  const refillBookmark = await bookmarkState();
  check(
    "flag read: the first copy fill reads the D1 primary and keeps a bookmark; a copy that expires with no invalidation refills from a replica at that bookmark",
    firstFill.open === true &&
      onlyReads(sessionCopyReads(firstFill), "first-primary") &&
      isAccountBookmark(firstBookmark) &&
      freshOpen.open === true &&
      sessionCopyReads(freshOpen).length === 0 &&
      expiredOpen.open === true &&
      onlyReads(sessionCopyReads(expiredOpen), "bookmark") &&
      isAccountBookmark(refillBookmark) &&
      refillBookmark >= firstBookmark,
    {
      firstFill: opened(firstFill),
      firstBookmark,
      freshOpen: opened(freshOpen),
      expiredOpen: opened(expiredOpen),
      refillBookmark,
    },
  );
  check(
    "flag read: a session check from a fresh copy writes 0 object rows, and a refill writes 2 (the session copy and the bookmark)",
    writesAfterFresh - writesAfterFill === 0 && writesAfterRefill - writesAfterFresh === 2,
    {
      freshCheckRows: writesAfterFresh - writesAfterFill,
      refillRows: writesAfterRefill - writesAfterFresh,
    },
  );

  clock.now += 11 * MINUTE;
  const laggingExpired = await bookmarkOpen(keptSession, true);
  const newSession = await startSession("read", "m1", BOOKMARK_HOST);
  const laggingNew = await bookmarkOpen(newSession, true);
  const recheckReads = JSON.stringify(["bookmark", "first-primary"]);
  check(
    "flag read: when the replica at the bookmark does not have a session, the refill reads it again on the D1 primary",
    laggingExpired.open === true &&
      JSON.stringify(sessionCopyReads(laggingExpired)) === recheckReads &&
      laggingNew.open === true &&
      JSON.stringify(sessionCopyReads(laggingNew)) === recheckReads,
    { laggingExpired: opened(laggingExpired), laggingNew: opened(laggingNew) },
  );

  await bookmarkCall({ op: "end-session", userId: "m0", sessionId: keptSession.sessionId });
  const endedBookmark = await bookmarkState();
  const endedOpen = await bookmarkOpen(keptSession);
  check(
    "flag read: after a session end clears the copies, the next refill reads the D1 primary and refuses the ended session",
    endedBookmark === null && endedOpen.open === false && onlyReads(sessionCopyReads(endedOpen), "first-primary"),
    { endedBookmark, endedOpen: opened(endedOpen) },
  );

  const hostAtBookmark = await hostTicket();
  clock.now += 11 * MINUTE;
  const hostLagging = await hostTicket(true);
  const removal = await bookmarkCall({
    op: "revoke-member",
    hostId: BOOKMARK_HOST,
    actorUserId: OWNER.id,
    membershipId: `${BOOKMARK_HOST}:m1`,
  });
  const removedBookmark = await bookmarkState();
  const hostAfterRemoval = await hostTicket();
  check(
    "flag read: the host credential copy fills at the bookmark, rechecks a replica miss on the D1 primary, and reads the primary after an invalidation",
    hostAtBookmark.ok &&
      onlyReads(credentialCopyReads(hostAtBookmark), "bookmark") &&
      hostLagging.ok &&
      JSON.stringify(credentialCopyReads(hostLagging)) === recheckReads &&
      removal.ok &&
      removedBookmark === null &&
      hostAfterRemoval.ok &&
      onlyReads(credentialCopyReads(hostAfterRemoval), "first-primary"),
    {
      hostAtBookmark: { ok: hostAtBookmark.ok, reads: credentialCopyReads(hostAtBookmark) },
      hostLagging: { ok: hostLagging.ok, reads: credentialCopyReads(hostLagging) },
      removedBookmark,
      hostAfterRemoval: { ok: hostAfterRemoval.ok, reads: credentialCopyReads(hostAfterRemoval) },
    },
  );

  const splitRemoved = await startSession("read", "m1", SPLIT_HOST);
  const copied = await call("read", { op: "copy-to-hosts", hostId: SPLIT_HOST });
  const splitCall = (request: ProbeRequest) => call("read", request, false, false, false, true);
  const warmUp = await splitCall({ op: "state", hostId: SPLIT_HOST });
  const newHostTicket = await splitCall({ op: "ticket", hostId: SPLIT_NEW_HOST, token: hostToken(SPLIT_NEW_HOST) });
  const newSessionStart = await splitCall({
    op: "session-start",
    userId: "m0",
    hostId: SPLIT_NEW_HOST,
    authSessionHash: tokenHash(signInToken("m0")),
  });
  const newSessionId = newSessionStart.sessionId ?? "";
  const newSessionTicket = await splitCall({
    op: "session-ticket",
    sessionId: newSessionId,
    signedInTokenHash: tokenHash(signInToken("m0")),
  });
  const newSessionOpen = await splitCall({ op: "session-open", hostId: SPLIT_NEW_HOST, sessionId: newSessionId });
  const splitRemoval = await splitCall({
    op: "revoke-member",
    hostId: SPLIT_HOST,
    actorUserId: OWNER.id,
    membershipId: `${SPLIT_HOST}:m1`,
  });
  const removedTicket = await splitCall({
    op: "session-ticket",
    sessionId: splitRemoved.sessionId,
    signedInTokenHash: tokenHash(signInToken("m1")),
  });
  const removedOpen = await splitCall({ op: "session-open", hostId: SPLIT_HOST, sessionId: splitRemoved.sessionId });
  const behindNew = await call("read", {
    op: "host-db-rows",
    hostId: SPLIT_NEW_HOST,
    membershipId: `${SPLIT_NEW_HOST}:m0`,
    sessionId: newSessionId,
  });
  const behindRemoved = await call("read", {
    op: "host-db-rows",
    hostId: SPLIT_HOST,
    membershipId: `${SPLIT_HOST}:m1`,
    sessionId: splitRemoved.sessionId,
  });
  const splitResults = [
    newHostTicket,
    newSessionStart,
    newSessionTicket,
    newSessionOpen,
    splitRemoval,
    removedTicket,
    removedOpen,
  ];
  const hostTableReads = splitResults.flatMap((result) =>
    result.hostD1.filter((entry) => !entry.sql.includes("host_d1_backfill")).map((entry) => entry.sql),
  );
  check(
    "host D1 read with a copy that is behind: a new host ticket, a new session ticket and a membership removal see the main D1 at once, and only display reads use HOST_DB",
    copied.ok &&
      warmUp.hostDisplay === false &&
      splitResults.every((result) => result.hostDisplay) &&
      behindNew.hostDbRows?.hosts === 0 &&
      behindNew.hostDbRows.memberships === 0 &&
      behindNew.hostDbRows.sessions === 0 &&
      behindRemoved.hostDbRows?.memberships === 1 &&
      behindRemoved.hostDbRows.sessions === 1 &&
      newHostTicket.ok &&
      newSessionStart.ok &&
      newSessionTicket.ok &&
      newSessionOpen.open === true &&
      splitRemoval.ok &&
      removedTicket.code === "session_inactive" &&
      removedOpen.open === false &&
      hostTableReads.length === 0,
    {
      copied: copied.ok,
      display: { warmUp: warmUp.hostDisplay, after: splitResults.map((result) => result.hostDisplay) },
      hostDb: { newHost: behindNew.hostDbRows ?? null, removed: behindRemoved.hostDbRows ?? null },
      newHostTicket: newHostTicket.ok ? "issued" : newHostTicket.code,
      newSession: {
        start: newSessionStart.ok,
        ticket: newSessionTicket.ok ? "issued" : newSessionTicket.code,
        open: newSessionOpen.open ?? null,
      },
      removal: { ok: splitRemoval.ok, ticket: removedTicket.code ?? "issued", open: removedOpen.open ?? null },
      hostTableReads,
    },
  );

  const brokenSessions = await Promise.all(MEMBERS.map((userId) => startSession("off", userId, "h-broken")));
  const brokenMismatches: unknown[] = [];
  const compareBroken = (name: string, off: ProbeResult, broken: ProbeResult) => {
    if (!same(off, broken)) brokenMismatches.push({ name, off: answer(off), broken: answer(broken) });
  };
  for (const session of brokenSessions) {
    compareBroken(
      `ticket ${session.userId}`,
      await ticket("off", session),
      await ticket("read", session, undefined, true),
    );
    compareBroken(
      `open ${session.userId}`,
      await call("off", { op: "session-open", hostId: "h-broken", sessionId: session.sessionId }),
      await call("read", { op: "session-open", hostId: "h-broken", sessionId: session.sessionId }, true),
    );
  }
  const brokenClaims = [
    hostClaims("h-broken", 1),
    hostClaims("h-broken", 2),
    ...brokenSessions.map((session) => sessionClaims(session, 1)),
    ...brokenSessions.map((session) => sessionClaims(session, 99)),
  ];
  compareBroken("validate-batch", await validate("off", brokenClaims), await validate("read", brokenClaims, true));
  compareBroken("list-hosts", await listHosts("off"), await listHosts("read", true));
  check(
    "flag read with the object down: tickets, validate-batch, session-open and the host list equal flag off",
    brokenMismatches.length === 0,
    {
      compared: brokenSessions.length * 2 + 2,
      mismatches: brokenMismatches,
    },
  );

  clock.now = Math.max(clock.now, periodEnd - MINUTE);
  const beforeEnd = { off: await listHosts("off"), read: await listHosts("read") };
  clock.now = periodEnd + MINUTE;
  const afterEnd = { off: await listHosts("off"), read: await listHosts("read") };
  const limits = (result: ProbeResult) => result.hosts?.map((host) => host.memberLimit) ?? [];
  check(
    "flag read: a license period end inside the 10 min copy changes the host list as flag off does",
    same(beforeEnd.off, beforeEnd.read) &&
      same(afterEnd.off, afterEnd.read) &&
      JSON.stringify(limits(beforeEnd.off)) !== JSON.stringify(limits(afterEnd.off)),
    {
      before: limits(beforeEnd.off),
      beforeRead: limits(beforeEnd.read),
      after: limits(afterEnd.off),
      afterRead: limits(afterEnd.read),
    },
  );

  const licenseBefore = await listHosts("read");
  const licenseChange = await call("read", { op: "license-changed", ownerUserId: OWNER.id, users: 3 });
  const licenseRead = await listHosts("read");
  const licenseOff = await listHosts("off");
  check(
    "flag read: a license change is seen in the host list at once",
    licenseChange.ok &&
      same(licenseOff, licenseRead) &&
      JSON.stringify(limits(licenseBefore)) !== JSON.stringify(limits(licenseRead)),
    { before: limits(licenseBefore), read: limits(licenseRead), off: limits(licenseOff) },
  );

  const listingReads = (result: ProbeResult) =>
    result.d1.filter((call) => call.sql.includes("AS key_handovers")).map((call) => call.session);
  const listerSession = await startSession("read", LISTER, LIST_HOSTS[0] ?? "h-list-0");
  const listedBeforeEnd = await listHosts("read");
  const listerEnd = await call("read", { op: "end-session", userId: LISTER, sessionId: listerSession.sessionId });
  const listedAfterEnd = await listHosts("read");
  const listedOff = await listHosts("off");
  const listerOpen = await call("read", {
    op: "session-open",
    hostId: listerSession.hostId,
    sessionId: listerSession.sessionId,
  });
  check(
    "flag read: a session end keeps the listing copy, so the next host list reads no listing from D1, and the ended session is refused",
    listedBeforeEnd.ok &&
      listerEnd.ok &&
      listedAfterEnd.ok &&
      same(listedOff, listedAfterEnd) &&
      listingReads(listedAfterEnd).length === 0 &&
      listerOpen.open === false,
    {
      listingReadsBefore: listingReads(listedBeforeEnd),
      listingReadsAfter: listingReads(listedAfterEnd),
      endedOpen: listerOpen.open ?? null,
    },
  );

  const listFromD1 = () => call("read", { op: "list-hosts", userId: LISTER }, false, false, false, false, true);
  const objectListings = (result: ProbeResult) => result.listingCalls ?? { reads: -1, fills: -1 };
  const copiedList = await listHosts("read");
  const d1List = await listFromD1();
  const offList = await listHosts("off");
  const d1LicenseChange = await call("read", { op: "license-changed", ownerUserId: OWNER.id, users: 5 });
  const d1ListAfter = await listFromD1();
  const offListAfter = await listHosts("off");
  check(
    "flag read with HOST_LIST_LISTINGS d1: the host list equals flag off, makes no HostState listing read or fill, and shows a license change at once",
    d1List.ok &&
      same(offList, d1List) &&
      objectListings(copiedList).reads > 0 &&
      objectListings(d1List).reads === 0 &&
      objectListings(d1List).fills === 0 &&
      d1LicenseChange.ok &&
      same(offListAfter, d1ListAfter) &&
      objectListings(d1ListAfter).reads === 0 &&
      JSON.stringify(limits(d1List)) !== JSON.stringify(limits(d1ListAfter)),
    {
      copiedListing: objectListings(copiedList),
      d1Listing: objectListings(d1List),
      d1ListingAfter: objectListings(d1ListAfter),
      limitsBefore: limits(d1List),
      limitsAfter: limits(d1ListAfter),
    },
  );
} finally {
  for (const worker of workers) await worker.stop();
}

const passed = steps.length > 0 && steps.every((step) => step.passed);
await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, ...report, steps }, null, 2)}\n`);
for (const step of steps) console.log(`${step.passed ? "PASS" : "FAIL"} ${step.name}`);
console.log(`Report: ${join(OUT, "report.json")}`);
if (!passed) process.exitCode = 1;

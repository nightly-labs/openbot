import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { promisify } from "node:util";
import { type Unstable_DevWorker, unstable_dev } from "wrangler";
import type {
  D1Session,
  ProbeClaimSession,
  ProbeObjectState,
  ProbeOptions,
  ProbeRequest,
} from "./host-truth-source-worker";

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, "../../..");
const APP = join(ROOT, "apps", "auth-api");
const OUT = join(ROOT, ".openbot-build", "host-truth-source");
const MIGRATIONS = join(APP, "migrations");
const ENTRY = join(APP, "scripts", "host-truth-source-worker.ts");
const WRANGLER = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");
const FAR_FUTURE = 4_102_444_800_000;
const OUTBOX_GAP_MS = 5 * 60_000;
const ANSWER_MAX_AGE_MS = 60_000;
const ALARM_WAIT_MS = 30_000;
const POLL_MS = 250;
const COLO_TTL_MS = 30_000;
const COLO_CHECKS = 10;
const TICKETS = 3;

interface D1Call {
  session: string;
  sql: string;
}

interface ProbeResult {
  ok: boolean;
  code?: string;
  status?: number;
  retryAfter?: string | null;
  sessionId?: string;
  object?: ProbeObjectState;
  sessions?: D1Session[];
  endedSessions?: string[];
  open?: boolean;
  revoked?: boolean | null;
  valid?: boolean[];
  objectCalls: string[];
  background: number;
  d1: D1Call[];
  backgroundD1: D1Call[];
}

const steps: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  steps.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}

const signInHash = (userId: string) => tokenHash(`sign-in-${userId}`);
const membershipId = (hostId: string, userId: string) => `${hostId}:${userId}`;

const USERS = ["owner", "a", "b", "c", "d"] as const;
const HOSTS = [
  "h-quiet",
  "h-fast",
  "h-down",
  "h-switch",
  "h-revoke",
  "h-member",
  "h-delete",
  "h-fresh",
  "h-elsewhere",
  "h-joined",
  "h-old",
  "h-colo",
  "h-colo-off",
  "h-colo-delete",
  "h-colo-ticket",
  "h-colo-session",
] as const;

function seedSql(usedAt: number): string {
  const quote = (value: string) => `'${value.replaceAll("'", "''")}'`;
  const rows = USERS.flatMap((userId) => [
    `INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (${quote(userId)}, ${quote(`email:${userId}@example.test`)}, ${quote(`${userId}@example.test`)}, ${quote(userId)}, 1, 1);`,
    `INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at, revoked_at) VALUES (${quote(`auth-${userId}`)}, ${quote(userId)}, ${quote(signInHash(userId))}, ${FAR_FUTURE}, 1, ${usedAt}, NULL);`,
  ]);
  for (const hostId of HOSTS) {
    rows.push(
      `INSERT INTO remote_hosts(host_id, owner_user_id, name, machine_token_hash, device_public_key, auth_epoch, created_at, updated_at) VALUES (${quote(hostId)}, 'owner', ${quote(hostId)}, ${quote(tokenHash(`token-${hostId}`))}, ${quote(`key-${hostId}`)}, 1, 1, 1);`,
    );
    for (const userId of USERS) {
      const role = userId === "owner" ? "owner" : "member";
      rows.push(
        `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at) VALUES (${quote(membershipId(hostId, userId))}, ${quote(hostId)}, ${quote(userId)}, ${quote(role)}, 'active', 1, 1);`,
      );
    }
  }
  rows.push(
    `INSERT INTO licenses(stripe_subscription_id, user_id, stripe_customer_id, users, currency, status, current_period_end, cancel_at_period_end, updated_at) VALUES ('sub-license', 'owner', 'cus-owner', 50, 'eur', 'active', ${FAR_FUTURE}, 0, 1);`,
  );
  return rows.join("\n");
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

const OBJECT_CLASSES = [
  "SourceHostState",
  "FastOutboxHostState",
  "SwitchHostState",
  "DownHostState",
  "OldHostState",
] as const;

async function startProbe(vars: Record<string, string>) {
  const work = join(OUT, "probe");
  await mkdir(work, { recursive: true });
  const state = join(work, "state");
  const config = join(work, "wrangler.jsonc");
  await writeFile(
    config,
    JSON.stringify({
      name: "host-truth-source",
      main: ENTRY,
      compatibility_date: "2026-08-18",
      compatibility_flags: ["nodejs_compat"],
      define: { "import.meta.env.PROD": "false", "import.meta.env.DEV": "true", "import.meta.env.SSR": "true" },
      d1_databases: [
        { binding: "DB", database_name: "openbot-auth", database_id: "host-truth-source", migrations_dir: MIGRATIONS },
      ],
      durable_objects: {
        bindings: [
          { name: "HOST_STATE", class_name: "SourceHostState" },
          { name: "FAST_HOST_STATE", class_name: "FastOutboxHostState" },
          { name: "SWITCH_HOST_STATE", class_name: "SwitchHostState" },
          { name: "DOWN_HOST_STATE", class_name: "DownHostState" },
          { name: "OLD_HOST_STATE", class_name: "OldHostState" },
          { name: "ACCOUNT_LIVE", class_name: "ProbeAccountLive" },
        ],
      },
      migrations: [{ tag: "host-truth-source-v1", new_sqlite_classes: [...OBJECT_CLASSES, "ProbeAccountLive"] }],
      vars: { ...vars, HOST_TRUTH_SOURCE: "object" },
    }),
  );
  const env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
  const wrangler = (args: string[]) => run(WRANGLER, args, { cwd: work, env, maxBuffer: 64 * 1024 * 1024 });
  await wrangler(["d1", "migrations", "apply", "openbot-auth", "--local", "--persist-to", state, "-c", config]);
  const seed = join(work, "seed.sql");
  await writeFile(seed, seedSql(Date.now()));
  await wrangler(["d1", "execute", "openbot-auth", "--local", "--persist-to", state, "-c", config, "--file", seed]);
  return unstable_dev(ENTRY, {
    config,
    persistTo: state,
    local: true,
    logLevel: "error",
    experimental: { disableExperimentalWarning: true },
  });
}

function caller(worker: Unstable_DevWorker) {
  return async (options: ProbeOptions, request: ProbeRequest): Promise<ProbeResult> => {
    const response = await worker.fetch("http://probe.test/", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ options, request }),
    });
    const text = await response.text();
    if (!response.headers.get("content-type")?.includes("application/json")) {
      throw new Error(`Probe failed with ${response.status}: ${text.slice(0, 2_000)}`);
    }
    return JSON.parse(text);
  };
}

const WRITE_SQL = /^(?:WITH\b[\s\S]*?\b)?(?:INSERT|UPDATE|DELETE|REPLACE)\b/i;

function writesOf(result: ProbeResult): string[] {
  return [...result.d1, ...result.backgroundD1].map((call) => call.sql).filter((sql) => WRITE_SQL.test(sql));
}

const summary = (result: ProbeResult) => ({
  ok: result.ok,
  code: result.code,
  status: result.status,
  retryAfter: result.retryAfter,
  d1: result.d1.length + result.backgroundD1.length,
  d1Writes: writesOf(result).map((sql) => sql.slice(0, 120)),
});

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const worker = await startProbe(await ticketKeys());
const call = caller(worker);
const OBJECT: ProbeOptions = { source: "object", object: "object" };

const start = (options: ProbeOptions, userId: string, hostId: string) =>
  call(options, { op: "start", userId, hostId, authSessionHash: signInHash(userId) });
const ticket = (options: ProbeOptions, userId: string, sessionId: string) =>
  call(options, { op: "ticket", sessionId, authSessionHash: signInHash(userId) });
const end = (options: ProbeOptions, userId: string, sessionId: string) =>
  call(options, { op: "end", userId, sessionId, authSessionHash: signInHash(userId) });
const host = (options: ProbeOptions, hostId: string) => call(options, { op: "host", hostId, token: `token-${hostId}` });

async function objectState(options: ProbeOptions, hostId: string): Promise<ProbeObjectState> {
  const result = await call(options, { op: "object", hostId });
  if (!result.object) throw new Error(`No object state for ${hostId}.`);
  return result.object;
}

async function d1Sessions(hostId: string): Promise<D1Session[]> {
  return (await call(OBJECT, { op: "d1-sessions", hostId })).sessions ?? [];
}

async function untilDrained(options: ProbeOptions, hostId: string): Promise<ProbeObjectState | null> {
  const deadline = Date.now() + ALARM_WAIT_MS;
  while (Date.now() < deadline) {
    const state = await objectState(options, hostId);
    if (state.pending.count === 0 && state.pending.flushed_at !== null) return state;
    await delay(POLL_MS);
  }
  return null;
}

async function endedEvents(hostId: string): Promise<string[]> {
  return (await call(OBJECT, { op: "d1-events", hostId })).endedSessions ?? [];
}

const once = (events: string[], sessionId: string | undefined) =>
  sessionId !== undefined && events.filter((id) => id === sessionId).length === 1;

const open = (sessions: D1Session[]) =>
  sessions.filter((session) => session.ended_at === null).map((s) => s.session_id);

const READ_CALLS = new Set(["readTruth", "readTruthSession", "readTruthHostSessions"]);
const reads = (result: ProbeResult) => result.objectCalls.filter((name) => READ_CALLS.has(name));

const hostSession = (
  options: ProbeOptions,
  hostId: string,
  sessionId: string,
  path: "joined" | "split",
  extra: { token?: string; revokeBetween?: string } = {},
) =>
  call(options, {
    op: "host-session",
    hostId,
    token: extra.token ?? `token-${hostId}`,
    sessionId,
    path,
    ...(extra.revokeBetween === undefined ? {} : { revokeBetween: extra.revokeBetween }),
  });

const validateBatch = (options: ProbeOptions, hostIds: string[], sessions: ProbeClaimSession[]) =>
  call(options, { op: "validate-batch", hostIds, sessions });

const answerOf = (result: ProbeResult) => ({
  ok: result.ok,
  status: result.status,
  code: result.code,
  open: result.open,
  valid: result.valid,
});

const sameAnswer = (left: ProbeResult, right: ProbeResult) =>
  JSON.stringify(answerOf(left)) === JSON.stringify(answerOf(right));

const counted = (result: ProbeResult) => ({ ...answerOf(result), objectReads: reads(result) });

const COLO: ProbeOptions = { source: "object", object: "object", localCache: "on" };
const truthReads = async (hostId: string) => (await objectState(OBJECT, hostId)).truthReads;
const credential = (options: ProbeOptions, hostId: string, token = `token-${hostId}`) =>
  call(options, { op: "credential", hostId, token });

async function repeat(times: number, action: () => Promise<ProbeResult>): Promise<ProbeResult[]> {
  const results: ProbeResult[] = [];
  for (let index = 0; index < times; index += 1) results.push(await action());
  return results;
}

async function measured(hostId: string, action: () => Promise<ProbeResult[]>) {
  const before = await truthReads(hostId);
  const results = await action();
  return { results, objectCalls: (await truthReads(hostId)) - before };
}

const refused = (result: ProbeResult) => !result.ok && result.status === 401 && result.code === "host_unauthorized";

try {
  const warm = await start(OBJECT, "a", "h-quiet");
  const objectBefore = await objectState(OBJECT, "h-quiet");
  const startB = await start(OBJECT, "b", "h-quiet");
  const startC = await start(OBJECT, "c", "h-quiet");
  const startAgain = await start(OBJECT, "a", "h-quiet");
  const objectAfter = await objectState(OBJECT, "h-quiet");
  const quietRows = await d1Sessions("h-quiet");
  const starts = [startB, startC, startAgain];
  check(
    "object source: a session start makes no D1 write, and the object keeps the session in its outbox",
    warm.ok &&
      starts.every((result) => result.ok && writesOf(result).length === 0) &&
      startAgain.sessionId === warm.sessionId &&
      objectAfter.rowsWritten > objectBefore.rowsWritten &&
      objectAfter.pending.count === 3 &&
      quietRows.length === 0,
    {
      warm: summary(warm),
      starts: starts.map(summary),
      rowsWritten: { before: objectBefore.rowsWritten, after: objectAfter.rowsWritten },
      pending: objectAfter.pending,
      d1Sessions: quietRows,
    },
  );

  const oldest = objectAfter.pending.oldest_queued_at ?? 0;
  check(
    "object source: one alarm copies the outbox at most once in 5 minutes",
    objectAfter.alarmAt !== null &&
      objectAfter.alarmAt >= oldest + OUTBOX_GAP_MS &&
      objectAfter.alarmAt <= oldest + OUTBOX_GAP_MS + 1_000,
    { alarmAt: objectAfter.alarmAt, oldestQueuedAt: oldest, gapMs: (objectAfter.alarmAt ?? 0) - oldest },
  );

  const objectTicket = await ticket(OBJECT, "b", startB.sessionId ?? "");
  check(
    "object source: a session that is only in the object gets a ticket",
    objectTicket.ok && writesOf(objectTicket).every((sql) => !sql.includes("remote_sessions")),
    { ticket: summary(objectTicket) },
  );

  const forced = await call(OBJECT, { op: "flush", hostId: "h-quiet" });
  const flushedRows = await d1Sessions("h-quiet");
  const quietEnd = await end(OBJECT, "c", startC.sessionId ?? "");
  const afterEnd = await objectState(OBJECT, "h-quiet");
  const flushedAt = afterEnd.pending.flushed_at ?? 0;
  check(
    "object source: a flush copies all sessions in one batch, and the next copy waits 5 minutes after it",
    forced.ok &&
      open(flushedRows).length === 3 &&
      quietEnd.ok &&
      writesOf(quietEnd).every((sql) => !sql.includes("remote_sessions")) &&
      afterEnd.pending.count === 1 &&
      afterEnd.alarmAt !== null &&
      afterEnd.alarmAt >= flushedAt + OUTBOX_GAP_MS,
    { d1Sessions: flushedRows, end: summary(quietEnd), pending: afterEnd.pending, alarmAt: afterEnd.alarmAt },
  );

  const FAST: ProbeOptions = { source: "object", object: "fast" };
  const fastA = await start(FAST, "a", "h-fast");
  const fastB = await start(FAST, "b", "h-fast");
  const fastDrained = await untilDrained(FAST, "h-fast");
  const fastRows = await d1Sessions("h-fast");
  const fastEnd = await end(FAST, "a", fastA.sessionId ?? "");
  const fastEndDrained = await untilDrained(FAST, "h-fast");
  const fastEndRows = await d1Sessions("h-fast");
  check(
    "object source: the alarm copies started and ended sessions to D1",
    fastA.ok &&
      fastB.ok &&
      fastDrained !== null &&
      open(fastRows).length === 2 &&
      fastEnd.ok &&
      fastEndDrained !== null &&
      fastEndRows.some((row) => row.session_id === fastA.sessionId && row.ended_at !== null) &&
      fastEndRows.some((row) => row.session_id === fastB.sessionId && row.ended_at === null),
    { afterStarts: fastRows, afterEnd: fastEndRows, object: fastEndDrained },
  );

  const DOWN_HOST = "h-down";
  const downStart = await start(OBJECT, "a", DOWN_HOST);
  const downSession = downStart.sessionId ?? "";
  const cachedTicket = await ticket(OBJECT, "a", downSession);
  const cachedHost = await host(OBJECT, DOWN_HOST);
  const DOWN_FRESH: ProbeOptions = { source: "object", object: "down", clockOffsetMs: ANSWER_MAX_AGE_MS / 2 };
  const DOWN_OLD: ProbeOptions = { source: "object", object: "down", clockOffsetMs: ANSWER_MAX_AGE_MS + 1_000 };
  const freshTicket = await ticket(DOWN_FRESH, "a", downSession);
  const freshHost = await host(DOWN_FRESH, DOWN_HOST);
  const oldTicket = await ticket(DOWN_OLD, "a", downSession);
  const oldHost = await host(DOWN_OLD, DOWN_HOST);
  const unknownHost = await host({ source: "object", object: "down" }, "h-switch");
  const unavailable = (result: ProbeResult) =>
    !result.ok && result.status === 503 && result.code === "host_truth_unavailable" && result.retryAfter === "5";
  check(
    "object down: a cached answer up to 60 seconds old answers",
    downStart.ok && cachedTicket.ok && cachedHost.ok && freshTicket.ok && freshHost.ok,
    { ticket: summary(freshTicket), host: summary(freshHost) },
  );
  check(
    "object down: an older or missing answer gives a retryable 503, never the D1 copy",
    unavailable(oldTicket) && unavailable(oldHost) && unavailable(unknownHost),
    { ticket: summary(oldTicket), host: summary(oldHost), unknownHost: summary(unknownHost) },
  );

  const SWITCH_OBJECT: ProbeOptions = { source: "object", object: "switch" };
  const switchA = await start(SWITCH_OBJECT, "a", "h-switch");
  const switchB = await start(SWITCH_OBJECT, "b", "h-switch");
  const beforeDrain = await objectState(SWITCH_OBJECT, "h-switch");
  const rowsBeforeDrain = await d1Sessions("h-switch");
  await call(SWITCH_OBJECT, { op: "use-source", hostId: "h-switch", source: "drain" });
  const SWITCH_DRAIN: ProbeOptions = { source: "drain", object: "switch" };
  const drainTicket = await ticket(SWITCH_DRAIN, "a", switchA.sessionId ?? "");
  const drained = await untilDrained(SWITCH_DRAIN, "h-switch");
  const rowsAfterDrain = await d1Sessions("h-switch");
  await call(SWITCH_DRAIN, { op: "use-source", hostId: "h-switch", source: "d1" });
  const SWITCH_D1: ProbeOptions = { source: "d1", object: "switch" };
  const d1TicketA = await ticket(SWITCH_D1, "a", switchA.sessionId ?? "");
  const d1TicketB = await ticket(SWITCH_D1, "b", switchB.sessionId ?? "");
  const d1Start = await start(SWITCH_D1, "a", "h-switch");
  check(
    "rollback: the drain source copies the outbox at once, then the D1 source finds every session",
    switchA.ok &&
      switchB.ok &&
      beforeDrain.pending.count === 2 &&
      rowsBeforeDrain.length === 0 &&
      drainTicket.ok &&
      drained !== null &&
      open(rowsAfterDrain).length === 2 &&
      d1TicketA.ok &&
      d1TicketB.ok &&
      d1TicketA.d1.some((call) => call.sql.includes("remote_sessions")) &&
      d1Start.ok &&
      d1Start.sessionId === switchA.sessionId,
    {
      pendingBefore: beforeDrain.pending,
      drainTicket: summary(drainTicket),
      drained: drained?.pending,
      d1Sessions: rowsAfterDrain,
      d1Tickets: [summary(d1TicketA), summary(d1TicketB)],
      d1Start: summary(d1Start),
    },
  );

  const revokeKeep = await start(OBJECT, "a", "h-revoke");
  const revokeGone = await start(OBJECT, "d", "h-revoke");
  const revokeRowsBefore = await d1Sessions("h-revoke");
  const revoked = await call(OBJECT, { op: "revoke-sign-in", userId: "d" });
  const revokeCopy = await call(OBJECT, { op: "flush", hostId: "h-revoke" });
  const revokeRows = await d1Sessions("h-revoke");
  const revokeEvents = await endedEvents("h-revoke");
  const revokeCopyAgain = await call(OBJECT, { op: "flush", hostId: "h-revoke" });
  const revokeEventsAgain = await endedEvents("h-revoke");
  check(
    "object source: a session that is only in the object gets one remote-session-ended event when the copy finds its sign-in revoked",
    revokeKeep.ok &&
      revokeGone.ok &&
      revokeRowsBefore.length === 0 &&
      revoked.ok &&
      revokeCopy.ok &&
      revokeCopyAgain.ok &&
      revokeRows.some((row) => row.session_id === revokeGone.sessionId && row.ended_at !== null) &&
      revokeRows.some((row) => row.session_id === revokeKeep.sessionId && row.ended_at === null) &&
      once(revokeEvents, revokeGone.sessionId) &&
      !revokeEvents.includes(revokeKeep.sessionId ?? "") &&
      revokeEventsAgain.length === revokeEvents.length,
    { d1Sessions: revokeRows, endedSessions: revokeEvents, afterSecondCopy: revokeEventsAgain },
  );

  const memberKeep = await start(OBJECT, "a", "h-member");
  const memberGone = await start(OBJECT, "c", "h-member");
  const memberRowsBefore = await d1Sessions("h-member");
  const removed = await call(OBJECT, {
    op: "remove-member",
    hostId: "h-member",
    membershipId: membershipId("h-member", "c"),
  });
  const memberRows = await d1Sessions("h-member");
  check(
    "object source: a member removal copies the object sessions first and sends remote-session-ended for the removed member",
    memberKeep.ok &&
      memberGone.ok &&
      memberRowsBefore.length === 0 &&
      removed.ok &&
      once(removed.endedSessions ?? [], memberGone.sessionId) &&
      !(removed.endedSessions ?? []).includes(memberKeep.sessionId ?? "") &&
      memberRows.some((row) => row.session_id === memberGone.sessionId && row.ended_at !== null) &&
      memberRows.some((row) => row.session_id === memberKeep.sessionId && row.ended_at === null),
    { remove: summary(removed), endedSessions: removed.endedSessions, d1Sessions: memberRows },
  );

  const deleteA = await start(OBJECT, "a", "h-delete");
  const deleteB = await start(OBJECT, "b", "h-delete");
  const deleteRowsBefore = await d1Sessions("h-delete");
  const deleted = await call(OBJECT, { op: "delete-host", hostId: "h-delete" });
  check(
    "object source: a host delete copies the object sessions first and sends remote-session-ended for each one",
    deleteA.ok &&
      deleteB.ok &&
      deleteRowsBefore.length === 0 &&
      deleted.ok &&
      once(deleted.endedSessions ?? [], deleteA.sessionId) &&
      once(deleted.endedSessions ?? [], deleteB.sessionId),
    { delete: summary(deleted), endedSessions: deleted.endedSessions },
  );

  const freshKeep = await start(OBJECT, "a", "h-fresh");
  const freshGone = await start(OBJECT, "c", "h-fresh");
  const freshRemoved = await call(OBJECT, {
    op: "remove-member",
    hostId: "h-fresh",
    membershipId: membershipId("h-fresh", "c"),
  });
  const removedAt = Date.now();
  const freshStart = await start(OBJECT, "b", "h-fresh");
  const syncedTicket = await ticket(OBJECT, "a", freshKeep.sessionId ?? "");
  const freshState = await objectState(OBJECT, "h-fresh");
  const sinceRemoval = Date.now() - removedAt;
  check(
    "object source: a sync less than 2 seconds after a copy is applied, so a start and a ticket answer at once",
    freshKeep.ok &&
      freshGone.ok &&
      freshRemoved.ok &&
      freshStart.ok &&
      syncedTicket.ok &&
      freshState.staleAt === null &&
      !freshState.sessions.includes(freshGone.sessionId ?? "") &&
      freshState.sessions.includes(freshKeep.sessionId ?? ""),
    {
      sinceRemovalMs: sinceRemoval,
      start: summary(freshStart),
      ticket: summary(syncedTicket),
      staleAt: freshState.staleAt,
      objectSessions: freshState.sessions,
      removedSession: freshGone.sessionId,
    },
  );

  const elsewhereWarm = await start(OBJECT, "a", "h-elsewhere");
  const elsewhereB = await call(OBJECT, {
    op: "start-elsewhere",
    userId: "b",
    hostId: "h-elsewhere",
    authSessionHash: signInHash("b"),
  });
  const elsewhereC = await call(OBJECT, {
    op: "start-elsewhere",
    userId: "c",
    hostId: "h-elsewhere",
    authSessionHash: signInHash("c"),
  });
  const elsewhereRows = await d1Sessions("h-elsewhere");
  const elsewhereTicket = await ticket(OBJECT, "b", elsewhereB.sessionId ?? "");
  const elsewhereDown = await ticket({ source: "object", object: "down" }, "c", elsewhereC.sessionId ?? "");
  const elsewhereStranger = await ticket(OBJECT, "a", elsewhereB.sessionId ?? "");
  check(
    "object source: a session that another location started and did not copy gets a ticket, and an object that does not answer gives a retryable 503",
    elsewhereWarm.ok &&
      elsewhereB.ok &&
      elsewhereC.ok &&
      elsewhereRows.length === 0 &&
      elsewhereTicket.ok &&
      unavailable(elsewhereDown) &&
      !elsewhereStranger.ok,
    {
      d1Sessions: elsewhereRows,
      ticket: summary(elsewhereTicket),
      objectDown: summary(elsewhereDown),
      otherUser: summary(elsewhereStranger),
    },
  );

  const joinedA = await start(OBJECT, "a", "h-joined");
  const joinedB = await start(OBJECT, "b", "h-joined");
  const joinedC = await start(OBJECT, "c", "h-joined");
  const sessionA = joinedA.sessionId ?? "";
  const notifyCases = [
    { name: "open session", sessionId: sessionA, token: undefined },
    { name: "unknown session", sessionId: "missing-session", token: undefined },
    { name: "wrong host credential", sessionId: sessionA, token: "token-wrong" },
  ];
  const notifyBefore = await objectState(OBJECT, "h-joined");
  const notifyPairs = [];
  for (const notifyCase of notifyCases) {
    const extra = notifyCase.token === undefined ? {} : { token: notifyCase.token };
    const joined = await hostSession(OBJECT, "h-joined", notifyCase.sessionId, "joined", extra);
    const split = await hostSession(OBJECT, "h-joined", notifyCase.sessionId, "split", extra);
    notifyPairs.push({ name: notifyCase.name, joined, split });
  }
  const notifyAfter = await objectState(OBJECT, "h-joined");
  const joinedRowsWritten =
    notifyAfter.rowsWritten - notifyBefore.rowsWritten - (notifyAfter.truthReads - notifyBefore.truthReads);
  const [openPair, unknownPair, wrongPair] = notifyPairs;
  check(
    "joined read: a notification check makes 1 object call in place of 2 and writes 0 object rows, with the same answers as the two-call path",
    joinedA.ok &&
      openPair !== undefined &&
      unknownPair !== undefined &&
      wrongPair !== undefined &&
      notifyPairs.every((pair) => sameAnswer(pair.joined, pair.split)) &&
      openPair.joined.open === true &&
      unknownPair.joined.open === false &&
      wrongPair.joined.status === 401 &&
      JSON.stringify(reads(openPair.joined)) === JSON.stringify(["readTruthHostSessions"]) &&
      JSON.stringify(reads(openPair.split)) === JSON.stringify(["readTruth", "readTruthSession"]) &&
      reads(unknownPair.joined).length === 1 &&
      reads(unknownPair.split).length === 2 &&
      joinedRowsWritten === 0,
    {
      objectRowsWritten: joinedRowsWritten,
      cases: notifyPairs.map((pair) => ({ name: pair.name, joined: counted(pair.joined), split: counted(pair.split) })),
    },
  );

  const unreadSession = "never-read-session";
  const wrongTokenRead = await hostSession(OBJECT, "h-joined", unreadSession, "joined", { token: "token-wrong" });
  const afterWrongToken = await hostSession({ source: "object", object: "down" }, "h-joined", unreadSession, "joined");
  check(
    "joined read: a wrong host credential keeps no session answer, so the object outage after it gives a retryable 503",
    wrongTokenRead.status === 401 && !afterWrongToken.ok && afterWrongToken.status === 503,
    { wrongToken: summary(wrongTokenRead), afterOutage: summary(afterWrongToken) },
  );

  const batchHosts = ["h-joined", "h-quiet"];
  const batchSessions: ProbeClaimSession[] = [
    { hostId: "h-joined", sessionId: sessionA },
    { hostId: "h-joined", sessionId: joinedB.sessionId ?? "" },
    { hostId: "h-joined", sessionId: "missing-session" },
  ];
  const HIDDEN: ProbeOptions = { ...OBJECT, joined: "hidden" };
  const batchJoined = await validateBatch(OBJECT, batchHosts, batchSessions);
  const batchFirstFallback = await validateBatch(HIDDEN, batchHosts, batchSessions);
  const batchSplit = await validateBatch(HIDDEN, batchHosts, batchSessions);
  const countOf = (result: ProbeResult, name: string) => reads(result).filter((read) => read === name).length;
  check(
    "joined read: a validate-batch call makes 1 object call for each host in place of 1 + N, with the same answers",
    batchJoined.ok &&
      JSON.stringify(batchJoined.valid) === JSON.stringify([true, true, true, true, false]) &&
      sameAnswer(batchJoined, batchSplit) &&
      sameAnswer(batchJoined, batchFirstFallback) &&
      countOf(batchJoined, "readTruthHostSessions") === 1 &&
      countOf(batchJoined, "readTruth") === 1 &&
      countOf(batchJoined, "readTruthSession") === 0 &&
      countOf(batchSplit, "readTruthHostSessions") === 0 &&
      countOf(batchSplit, "readTruth") === 2 &&
      countOf(batchSplit, "readTruthSession") === 3,
    { joined: counted(batchJoined), firstFallback: counted(batchFirstFallback), split: counted(batchSplit) },
  );

  const joinedBefore = await hostSession(OBJECT, "h-joined", joinedC.sessionId ?? "", "joined");
  const joinedRevoked = await hostSession(OBJECT, "h-joined", joinedC.sessionId ?? "", "joined", {
    revokeBetween: "c",
  });
  const splitBefore = await hostSession(OBJECT, "h-joined", joinedB.sessionId ?? "", "split");
  const splitRevoked = await hostSession(OBJECT, "h-joined", joinedB.sessionId ?? "", "split", {
    revokeBetween: "b",
  });
  check(
    "joined read: a sign-in revoke between the object read and the send check still refuses, as on the two-call path",
    joinedC.ok &&
      joinedB.ok &&
      joinedBefore.open === true &&
      splitBefore.open === true &&
      joinedRevoked.ok &&
      joinedRevoked.revoked === true &&
      joinedRevoked.open === false &&
      splitRevoked.ok &&
      splitRevoked.revoked === true &&
      splitRevoked.open === false,
    {
      joined: { before: counted(joinedBefore), revoked: counted(joinedRevoked) },
      split: { before: counted(splitBefore), revoked: counted(splitRevoked) },
    },
  );

  const OLD: ProbeOptions = { source: "object", object: "old" };
  const OLD_LATER: ProbeOptions = { ...OLD, clockOffsetMs: ANSWER_MAX_AGE_MS + 1_000 };
  const oldStart = await start(OLD, "a", "h-old");
  const oldSession = oldStart.sessionId ?? "";
  const oldFirst = await hostSession(OLD, "h-old", oldSession, "joined");
  const oldSecond = await hostSession(OLD, "h-old", oldSession, "joined");
  const oldWrong = await hostSession(OLD, "h-old", oldSession, "joined", { token: "token-wrong" });
  const oldBatch = await validateBatch(
    OLD,
    ["h-old"],
    [
      { hostId: "h-old", sessionId: oldSession },
      { hostId: "h-old", sessionId: "missing-session" },
    ],
  );
  const oldLater = await hostSession(OLD_LATER, "h-old", oldSession, "joined");
  const oldSplit = await hostSession(OLD, "h-old", oldSession, "split");
  check(
    "old object Worker: a caller without the new method on the object uses the two old calls and gets the same answers",
    oldStart.ok &&
      oldFirst.ok &&
      oldFirst.open === true &&
      sameAnswer(oldFirst, oldSplit) &&
      JSON.stringify(reads(oldFirst)) === JSON.stringify(["readTruthHostSessions", "readTruth", "readTruthSession"]) &&
      JSON.stringify(reads(oldSecond)) === JSON.stringify(["readTruth", "readTruthSession"]) &&
      oldSecond.open === true &&
      oldWrong.status === 401 &&
      oldBatch.ok &&
      JSON.stringify(oldBatch.valid) === JSON.stringify([true, true, false]) &&
      countOf(oldBatch, "readTruthHostSessions") === 0 &&
      oldLater.open === true &&
      countOf(oldLater, "readTruthHostSessions") === 1,
    {
      first: counted(oldFirst),
      second: counted(oldSecond),
      wrongCredential: counted(oldWrong),
      batch: counted(oldBatch),
      after60Seconds: counted(oldLater),
      split: counted(oldSplit),
    },
  );

  const filled = await Promise.all(
    ["h-colo", "h-colo-off", "h-colo-delete", "h-colo-ticket"].map((id) => host(OBJECT, id)),
  );
  check(
    "colo cache: each test host object answers before the measured checks",
    filled.every((result) => result.ok),
    filled.map(summary),
  );
  const coloOff = await measured("h-colo-off", () => repeat(COLO_CHECKS, () => credential(OBJECT, "h-colo-off")));
  const coloOn = await measured("h-colo", () => repeat(COLO_CHECKS, () => credential(COLO, "h-colo")));
  check(
    "colo cache: repeated checks of the same host credential make one object call",
    coloOff.results.every((result) => result.ok) &&
      coloOn.results.every((result) => result.ok) &&
      coloOff.objectCalls === COLO_CHECKS &&
      coloOn.objectCalls === 1,
    { checks: COLO_CHECKS, objectCalls: { cacheOff: coloOff.objectCalls, cacheOn: coloOn.objectCalls } },
  );

  const outage = await credential({ ...COLO, object: "down" }, "h-colo-off");
  const afterOutage = await measured("h-colo-off", async () => [await credential(COLO, "h-colo-off")]);
  check(
    "colo cache: an answer recalled during an object outage is never put in the colo cache",
    outage.ok && afterOutage.results.every((result) => result.ok) && afterOutage.objectCalls === 1,
    { outage: summary(outage), objectCallsAfterOutage: afterOutage.objectCalls },
  );

  const wrong = await measured("h-colo", () => repeat(TICKETS, () => credential(COLO, "h-colo", "token-wrong")));
  check(
    "colo cache: a wrong credential is refused each time and is never cached",
    wrong.results.every(refused) && wrong.objectCalls === TICKETS,
    { results: wrong.results.map(summary), objectCalls: wrong.objectCalls },
  );

  const revokeWarm = await measured("h-colo", async () => [await credential(COLO, "h-colo")]);
  const revokedHost = await call(COLO, { op: "revoke-host", hostId: "h-colo", token: "token-h-colo" });
  const afterRevoke = await measured("h-colo", async () => [await credential(COLO, "h-colo")]);
  check(
    "colo cache: a credential revoke refuses the cached credential at once",
    revokeWarm.results.every((result) => result.ok) &&
      revokeWarm.objectCalls === 0 &&
      revokedHost.ok &&
      afterRevoke.results.every(refused),
    {
      warm: { objectCalls: revokeWarm.objectCalls },
      revoke: summary(revokedHost),
      afterRevoke: afterRevoke.results.map(summary),
    },
  );

  const deleteWarm = await measured("h-colo-delete", () => repeat(2, () => credential(COLO, "h-colo-delete")));
  const deletedColo = await call(COLO, { op: "delete-host", hostId: "h-colo-delete" });
  const afterDelete = await credential(COLO, "h-colo-delete");
  check(
    "colo cache: a host delete refuses the cached credential at once",
    deleteWarm.results.every((result) => result.ok) &&
      deleteWarm.objectCalls === 1 &&
      deletedColo.ok &&
      refused(afterDelete),
    { warm: { objectCalls: deleteWarm.objectCalls }, delete: summary(deletedColo), afterDelete: summary(afterDelete) },
  );

  const ticketWarm = await measured("h-colo-ticket", () => repeat(2, () => credential(COLO, "h-colo-ticket")));
  const tickets: { ok: boolean; objectCalls: number }[] = [];
  for (let index = 0; index < TICKETS; index += 1) {
    const issued = await measured("h-colo-ticket", async () => [
      await call(COLO, { op: "host-ticket", hostId: "h-colo-ticket", token: "token-h-colo-ticket" }),
    ]);
    tickets.push({ ok: issued.results.every((result) => result.ok), objectCalls: issued.objectCalls });
  }
  const stillWarm = await measured("h-colo-ticket", async () => [await credential(COLO, "h-colo-ticket")]);
  check(
    "colo cache: each host ticket calls the object, also while the credential is in the colo cache",
    ticketWarm.results.every((result) => result.ok) &&
      ticketWarm.objectCalls === 1 &&
      tickets.every((ticket) => ticket.ok && ticket.objectCalls >= 1) &&
      stillWarm.results.every((result) => result.ok) &&
      stillWarm.objectCalls === 0,
    { warm: ticketWarm.objectCalls, tickets, credentialAfterTickets: stillWarm.objectCalls },
  );

  const LATER: ProbeOptions = { ...COLO, clockOffsetMs: COLO_TTL_MS + 1_000 };
  const expired = await measured("h-colo-ticket", async () => [await credential(LATER, "h-colo-ticket")]);
  check(
    "colo cache: a cached credential older than the TTL calls the object again",
    expired.results.every((result) => result.ok) && expired.objectCalls === 1,
    { objectCalls: expired.objectCalls },
  );

  const TICKET_HOST_OFF: ProbeOptions = { ...COLO, cuts: "ticket" };
  const TICKET_HOST_ON: ProbeOptions = { ...COLO, cuts: "ticket,ticket-host" };
  const sessionReads = (result: ProbeResult) => result.objectCalls.filter((name) => name === "readTruthSession").length;
  const readsOf = (results: readonly ProbeResult[]) => results.map(sessionReads);
  const total = (counts: readonly number[]) => counts.reduce((sum, value) => sum + value, 0);
  const sessionHost = "h-colo-session";
  const ticketsFor = (options: ProbeOptions, userId: string, sessionId: string, times = COLO_CHECKS) =>
    repeat(times, () => ticket(options, userId, sessionId));

  const offStart = await start(TICKET_HOST_OFF, "owner", sessionHost);
  const onStart = await start(TICKET_HOST_ON, "a", sessionHost);
  const offTickets = await ticketsFor(TICKET_HOST_OFF, "owner", offStart.sessionId ?? "");
  const onTickets = await ticketsFor(TICKET_HOST_ON, "a", onStart.sessionId ?? "");
  check(
    "ticket host cache: repeated tickets for the same session make one readTruthSession call when the cut is on",
    offStart.ok &&
      onStart.ok &&
      [...offTickets, ...onTickets].every((result) => result.ok) &&
      readsOf(offTickets).every((count) => count >= 1) &&
      (readsOf(onTickets)[0] ?? 0) >= 1 &&
      total(readsOf(onTickets).slice(1)) === 0,
    {
      tickets: COLO_CHECKS,
      readTruthSession: { cutOff: readsOf(offTickets), cutOn: readsOf(onTickets) },
      cutOn: onTickets.map(summary),
    },
  );

  const endedSession = onStart.sessionId ?? "";
  const endWarm = await ticket(TICKET_HOST_ON, "a", endedSession);
  const ended = await end(TICKET_HOST_ON, "a", endedSession);
  const afterSessionEnd = await ticketsFor(TICKET_HOST_ON, "a", endedSession, TICKETS);
  const afterEndReads = readsOf(afterSessionEnd);
  check(
    "ticket host cache: a session end purges the cached answer, and a refused answer is never kept, so each later ticket reads the object and is refused",
    endWarm.ok &&
      sessionReads(endWarm) === 0 &&
      ended.ok &&
      afterSessionEnd.every((result) => !result.ok) &&
      afterEndReads.every((count) => count >= 1 && count === afterEndReads[0]),
    { warm: counted(endWarm), end: summary(ended), afterEnd: afterSessionEnd.map(counted) },
  );

  const outageStart = await start(TICKET_HOST_ON, "a", sessionHost);
  const outageSession = outageStart.sessionId ?? "";
  const duringOutage = await ticket({ ...TICKET_HOST_ON, object: "down" }, "a", outageSession);
  const afterOutageTickets = await ticketsFor(TICKET_HOST_ON, "a", outageSession, TICKETS);
  check(
    "ticket host cache: a ticket during an object outage keeps no answer, so the next ticket reads the object",
    outageStart.ok &&
      !duringOutage.ok &&
      afterOutageTickets.every((result) => result.ok) &&
      JSON.stringify(readsOf(afterOutageTickets)) === JSON.stringify([1, 0, 0]),
    { outage: counted(duringOutage), afterOutage: afterOutageTickets.map(counted) },
  );

  const revokeWarmTicket = await ticket(TICKET_HOST_ON, "a", outageSession);
  const revokedSessionHost = await call(TICKET_HOST_ON, {
    op: "revoke-host",
    hostId: sessionHost,
    token: `token-${sessionHost}`,
  });
  const afterHostRevoke = await ticketsFor(TICKET_HOST_ON, "a", outageSession, 2);
  check(
    "ticket host cache: a host credential revoke purges the cached answer, so the next ticket reads the object again",
    revokeWarmTicket.ok &&
      sessionReads(revokeWarmTicket) === 0 &&
      revokedSessionHost.ok &&
      afterHostRevoke.every((result) => result.ok) &&
      JSON.stringify(readsOf(afterHostRevoke)) === JSON.stringify([1, 0]),
    {
      warm: counted(revokeWarmTicket),
      revoke: summary(revokedSessionHost),
      afterRevoke: afterHostRevoke.map(counted),
    },
  );

  const SESSION_LATER: ProbeOptions = { ...TICKET_HOST_ON, clockOffsetMs: COLO_TTL_MS + 1_000 };
  const expiredAnswer = await ticketsFor(SESSION_LATER, "a", outageSession, 2);
  check(
    "ticket host cache: a cached session answer older than the TTL reads the object again",
    expiredAnswer.every((result) => result.ok) && JSON.stringify(readsOf(expiredAnswer)) === JSON.stringify([1, 0]),
    { afterTtl: expiredAnswer.map(counted) },
  );
  const memberWarm = await ticketsFor(TICKET_HOST_ON, "a", outageSession, 2);
  const memberRemoved = await call(TICKET_HOST_ON, {
    op: "remove-member",
    hostId: sessionHost,
    membershipId: membershipId(sessionHost, "a"),
  });
  const afterRemove = await ticketsFor(TICKET_HOST_ON, "a", outageSession, TICKETS);
  const afterRemoveReads = readsOf(afterRemove);
  check(
    "ticket host cache: a membership removal purges the cached answer, so each later ticket reads the object and is refused",
    memberWarm.every((result) => result.ok) &&
      JSON.stringify(readsOf(memberWarm)) === JSON.stringify([1, 0]) &&
      memberRemoved.ok &&
      afterRemove.every((result) => !result.ok) &&
      afterRemoveReads.every((count) => count >= 1 && count === afterRemoveReads[0]),
    {
      warm: memberWarm.map(counted),
      remove: summary(memberRemoved),
      afterRemove: afterRemove.map(counted),
    },
  );
} finally {
  await worker.stop();
}

const passed = steps.every((step) => step.passed);
await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, steps }, null, 2)}\n`);
for (const step of steps) console.log(`${step.passed ? "PASS" : "FAIL"} ${step.name}`);
console.log(`Report: ${join(OUT, "report.json")}`);
if (!passed) process.exitCode = 1;

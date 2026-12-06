import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { type Unstable_DevWorker, unstable_dev } from "wrangler";
import type { HostTruthOutboxRow } from "../src/server/host-truth-object";
import type { D1Session, ProbeFlush, ProbeObjectState, ProbeOptions, ProbeRequest } from "./host-truth-source-worker";

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, "../../..");
const APP = join(ROOT, "apps", "auth-api");
const OUT = join(ROOT, ".openbot-build", "truth-add-back-cuts");
const MIGRATIONS = join(APP, "migrations");
const ENTRY = join(APP, "scripts", "host-truth-source-worker.ts");
const WRANGLER = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");
const FAR_FUTURE = 4_102_444_800_000;
const FEED_POLL_PASSED_MS = 31_000;
const OBJECT_CLASSES = ["SourceHostState", "FastOutboxHostState", "SwitchHostState", "DownHostState"] as const;
const FEED_TABLE = /\bauth_session_changes\b/u;

const USERS = ["owner", "a", "b", "c", "d", "e", "f"] as const;
const HOSTS = ["h-ticket", "h-remove", "h-flush", "h-revoke", "h-retry"] as const;

type SideName = "cuts" | "old";

const SIDES: Record<SideName, string> = { cuts: "ticket,flush", old: "off" };

interface D1Call {
  session: string;
  sql: string;
}

interface RetryResult {
  first: boolean;
  retry: boolean;
  replay: boolean;
  failedBatches: number[];
  retryBatches: number[];
  endedSessions: string[];
}

interface ProbeResult {
  ok: boolean;
  code?: string;
  status?: number;
  sessionId?: string;
  sessions?: D1Session[];
  endedSessions?: string[];
  flush?: ProbeFlush;
  object?: ProbeObjectState;
  retry?: RetryResult;
  d1: D1Call[];
  backgroundD1: D1Call[];
}

interface Check {
  name: string;
  budget: boolean;
  passed: boolean;
  detail: unknown;
}

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}

const signInHash = (userId: string) => tokenHash(`sign-in-${userId}`);
const membershipId = (hostId: string, userId: string) => `${hostId}:${userId}`;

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
      rows.push(
        `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at) VALUES (${quote(membershipId(hostId, userId))}, ${quote(hostId)}, ${quote(userId)}, ${quote(userId === "owner" ? "owner" : "member")}, 'active', 1, 1);`,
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

async function startProbe(side: SideName, cuts: string): Promise<Unstable_DevWorker> {
  const work = join(OUT, side);
  await mkdir(work, { recursive: true });
  const state = join(work, "state");
  const config = join(work, "wrangler.jsonc");
  await writeFile(
    config,
    JSON.stringify({
      name: `truth-add-back-cuts-${side}`,
      main: ENTRY,
      compatibility_date: "2026-08-18",
      compatibility_flags: ["nodejs_compat"],
      define: { "import.meta.env.PROD": "false", "import.meta.env.DEV": "true", "import.meta.env.SSR": "true" },
      d1_databases: [
        { binding: "DB", database_name: "openbot-auth", database_id: `cuts-${side}`, migrations_dir: MIGRATIONS },
      ],
      durable_objects: {
        bindings: [
          { name: "HOST_STATE", class_name: "SourceHostState" },
          { name: "FAST_HOST_STATE", class_name: "FastOutboxHostState" },
          { name: "SWITCH_HOST_STATE", class_name: "SwitchHostState" },
          { name: "DOWN_HOST_STATE", class_name: "DownHostState" },
          { name: "ACCOUNT_LIVE", class_name: "MeasuredAccountLive" },
        ],
      },
      migrations: [{ tag: "truth-add-back-cuts-v1", new_sqlite_classes: [...OBJECT_CLASSES, "MeasuredAccountLive"] }],
      vars: { ...(await ticketKeys()), HOST_TRUTH_SOURCE: "object", TRUTH_ADD_BACK_CUTS: cuts },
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

const OBJECT: ProbeOptions = { source: "object", object: "object" };
const AFTER_FEED_POLL: ProbeOptions = { ...OBJECT, clockOffsetMs: FEED_POLL_PASSED_MS };

function mainReads(result: ProbeResult): string[] {
  return result.d1.map((call) => call.sql).filter((sql) => !FEED_TABLE.test(sql));
}

const once = (events: readonly string[], sessionId: string | undefined) =>
  sessionId !== undefined && events.filter((id) => id === sessionId).length === 1;

const statements = (flush: ProbeFlush | undefined) => (flush?.batches ?? []).reduce((sum, size) => sum + size, 0);

interface FlushRows {
  open: number;
  revoked: number;
}

interface SideResult {
  checks: Check[];
  rowsWritten: FlushRows;
}

async function runSide(side: SideName): Promise<SideResult> {
  const checks: Check[] = [];
  const rowsWritten: FlushRows = { open: Number.NaN, revoked: Number.NaN };
  const check = (name: string, budget: boolean, passed: boolean, detail: unknown) => {
    checks.push({ name, budget, passed, detail });
  };
  const worker = await startProbe(side, SIDES[side]);
  const call = caller(worker);
  const start = (userId: string, hostId: string) =>
    call(OBJECT, { op: "start", userId, hostId, authSessionHash: signInHash(userId) });
  const ticket = (options: ProbeOptions, userId: string, sessionId: string | undefined) =>
    call(options, { op: "ticket", sessionId: sessionId ?? "", authSessionHash: signInHash(userId) });
  const end = (userId: string, sessionId: string | undefined) =>
    call(OBJECT, { op: "end", userId, sessionId: sessionId ?? "", authSessionHash: signInHash(userId) });
  const sessions = async (hostId: string) => (await call(OBJECT, { op: "d1-sessions", hostId })).sessions ?? [];
  const events = async (hostId: string) => (await call(OBJECT, { op: "d1-events", hostId })).endedSessions ?? [];
  const warmTicket = async (userId: string, sessionId: string | undefined) => {
    await ticket(OBJECT, userId, sessionId);
    return ticket(OBJECT, userId, sessionId);
  };
  try {
    const warm = await start("a", "h-ticket");
    const warmed = await warmTicket("a", warm.sessionId);
    check(
      "ticket cut: a session ticket that the objects answer makes no main D1 read",
      true,
      warm.ok && warmed.ok && mainReads(warmed).length === 0,
      { ok: warmed.ok, code: warmed.code, mainReads: mainReads(warmed) },
    );

    const revokedStart = await start("d", "h-ticket");
    const revokedWarm = await warmTicket("d", revokedStart.sessionId);
    await call(OBJECT, { op: "revoke-sign-in", userId: "d" });
    const revokedTicket = await ticket(AFTER_FEED_POLL, "d", revokedStart.sessionId);
    check(
      "ticket cut: a revoked sign-in gets no ticket after the next change feed poll",
      false,
      revokedStart.ok && revokedWarm.ok && !revokedTicket.ok,
      { warm: revokedWarm.ok, ticket: { ok: revokedTicket.ok, code: revokedTicket.code } },
    );

    const endedStart = await start("b", "h-ticket");
    const endedWarm = await warmTicket("b", endedStart.sessionId);
    const ended = await end("b", endedStart.sessionId);
    const endedTicket = await ticket(OBJECT, "b", endedStart.sessionId);
    check(
      "ticket cut: an ended session gets no ticket",
      false,
      endedStart.ok && endedWarm.ok && ended.ok && !endedTicket.ok,
      { warm: endedWarm.ok, end: ended.ok, ticket: { ok: endedTicket.ok, code: endedTicket.code } },
    );

    const removedStart = await start("c", "h-remove");
    const removedWarm = await warmTicket("c", removedStart.sessionId);
    const removed = await call(OBJECT, {
      op: "remove-member",
      hostId: "h-remove",
      membershipId: membershipId("h-remove", "c"),
    });
    const synced = await start("f", "h-remove");
    const removedTicket = await ticket(OBJECT, "c", removedStart.sessionId);
    const removedObject = (await call(OBJECT, { op: "object", hostId: "h-remove" })).object;
    const removedRows = await sessions("h-remove");
    check(
      "ticket cut: a removed member gets no ticket after the host copy syncs",
      false,
      removedStart.ok && removedWarm.ok && removed.ok && synced.ok && !removedTicket.ok,
      {
        warm: removedWarm.ok,
        remove: removed.ok,
        sync: synced.ok,
        ticket: { ok: removedTicket.ok, code: removedTicket.code },
        session: removedStart.sessionId,
        objectSessions: removedObject?.sessions,
        objectStaleAt: removedObject?.staleAt,
        d1Sessions: removedRows,
        endedSessions: removed.endedSessions,
      },
    );

    const otherUser = await ticket(OBJECT, "e", warm.sessionId);
    check("ticket cut: another user gets no ticket for the session", false, !otherUser.ok, {
      ok: otherUser.ok,
      code: otherUser.code,
    });

    const flushA = await start("a", "h-flush");
    const flushB = await start("b", "h-flush");
    const flushed = await call(OBJECT, { op: "flush-counted", hostId: "h-flush" });
    const flushRows = await sessions("h-flush");
    const flushEvents = await events("h-flush");
    check(
      "flush cut: a flush of open sessions sends one D1 statement",
      true,
      flushA.ok && flushB.ok && statements(flushed.flush) === 1,
      { batches: flushed.flush?.batches, objectRowsWritten: flushed.flush?.rowsWritten },
    );
    check(
      "flush cut: the flush copies each open session and sends no end event",
      false,
      flushRows.filter((row) => row.ended_at === null).length === 2 && flushEvents.length === 0,
      { d1Sessions: flushRows, endedSessions: flushEvents },
    );

    const keep = await start("a", "h-revoke");
    const gone = await start("e", "h-revoke");
    await call(OBJECT, { op: "revoke-sign-in", userId: "e" });
    const revokeFlush = await call(OBJECT, { op: "flush-counted", hostId: "h-revoke" });
    const revokeRows = await sessions("h-revoke");
    const revokeEvents = await events("h-revoke");
    const revokeAgain = await call(OBJECT, { op: "flush-counted", hostId: "h-revoke" });
    const revokeEventsAgain = await events("h-revoke");
    check(
      "flush cut: a session whose sign-in is revoked before the copy is closed and gets one end event",
      false,
      keep.ok &&
        gone.ok &&
        revokeRows.some((row) => row.session_id === gone.sessionId && row.ended_at !== null) &&
        revokeRows.some((row) => row.session_id === keep.sessionId && row.ended_at === null) &&
        once(revokeEvents, gone.sessionId) &&
        !revokeEvents.includes(keep.sessionId ?? "") &&
        revokeEventsAgain.length === revokeEvents.length,
      {
        batches: revokeFlush.flush?.batches,
        again: revokeAgain.flush?.batches,
        d1Sessions: revokeRows,
        endedSessions: revokeEventsAgain,
      },
    );
    rowsWritten.open = flushed.flush?.rowsWritten ?? Number.NaN;
    rowsWritten.revoked = revokeFlush.flush?.rowsWritten ?? Number.NaN;

    await call(OBJECT, { op: "revoke-sign-in", userId: "f" });
    const now = Date.now();
    const retryRow: HostTruthOutboxRow = {
      session_id: "retry-session",
      host_id: "h-retry",
      user_id: "f",
      membership_id: membershipId("h-retry", "f"),
      auth_session_hash: signInHash("f"),
      started_at: now,
      expires_at: FAR_FUTURE,
      ended_at: null,
      queued_at: now,
      version: 1,
    };
    const retried = await call(OBJECT, { op: "flush-retry", rows: [retryRow], now });
    const retryRows = await sessions("h-retry");
    check(
      "flush cut: when the end event batch fails, the retry sends one end event, and a replay of the committed flush sends no second one",
      false,
      retried.retry?.retry === true &&
        retried.retry.replay === true &&
        once(retried.retry.endedSessions, "retry-session") &&
        retryRows.some((row) => row.session_id === "retry-session" && row.ended_at !== null),
      { retry: retried.retry, d1Sessions: retryRows },
    );
  } finally {
    await worker.stop();
  }
  return { checks, rowsWritten };
}

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const cutsSide = await runSide("cuts");
const oldSide = await runSide("old");
const sameRows = (key: keyof FlushRows) => cutsSide.rowsWritten[key] <= oldSide.rowsWritten[key];
const rowsCheck: Check = {
  name: "flush cut: the object writes no more rows for a flush than the old code",
  budget: false,
  passed: sameRows("open") && sameRows("revoked"),
  detail: { cuts: cutsSide.rowsWritten, old: oldSide.rowsWritten },
};
const cuts = [...cutsSide.checks, rowsCheck];
const old = oldSide.checks;
const failedOnOld = old.filter((item) => !item.passed).map((item) => item.name);
const budgetNames = cuts.filter((item) => item.budget).map((item) => item.name);
const passed =
  cuts.every((item) => item.passed) &&
  old.every((item) => item.passed !== item.budget) &&
  budgetNames.every((name) => failedOnOld.includes(name));
await writeFile(
  join(OUT, "report.json"),
  `${JSON.stringify({ passed, sides: SIDES, cuts, old, failedOnOld }, null, 2)}\n`,
);
for (const item of cuts) console.log(`${item.passed ? "PASS" : "FAIL"} cuts: ${item.name}`);
for (const item of old) {
  const expected = item.passed !== item.budget;
  console.log(
    `${expected ? "PASS" : "FAIL"} old code: ${item.name} ${item.passed ? "passes" : "fails"}${item.budget ? " (must fail)" : ""}`,
  );
}
console.log(`Report: ${join(OUT, "report.json")}`);
if (!passed) process.exitCode = 1;

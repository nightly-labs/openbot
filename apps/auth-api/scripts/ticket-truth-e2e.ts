import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { type Unstable_DevWorker, unstable_dev } from "wrangler";
import type { ProbeOptions, ProbeRequest } from "./ticket-truth-worker";

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, "../../..");
const APP = join(ROOT, "apps", "auth-api");
const OUT = join(ROOT, ".openbot-build", "ticket-truth");
const MIGRATIONS = join(APP, "migrations");
const ENTRY = join(APP, "scripts", "ticket-truth-worker.ts");
const WRANGLER = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");
const FAR_FUTURE = 4_102_444_800_000;
const READ: Omit<ProbeOptions, "ticketMode"> = { sample: "1000000" };

interface D1Call {
  session: string;
  sql: string;
}

interface ProbeResult {
  ok: boolean;
  code?: string;
  sessionId?: string;
  authEpoch?: number | null;
  hostId?: string | null;
  sessions?: string[];
  rows?: Record<string, number>;
  counts?: Record<string, number>;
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

const signInToken = (userId: string) => `sign-in-${userId}`;
const signInHash = (userId: string) => tokenHash(signInToken(userId));
const membershipId = (hostId: string, userId: string) => `${hostId}:${userId}`;

function authUser(id: string) {
  return { id, email: `${id}@example.test`, name: id, avatarUrl: null, analyticsEnabled: null, chatColor: null };
}

const OWNER = authUser("owner");
const USERS = ["owner", "member", "rev-synced", "rev-dropped", "leaver", "ender"] as const;
const HOSTS: Record<string, string[]> = {
  "h-off": ["member"],
  "h-main": ["member"],
  "h-revoke": ["rev-synced", "rev-dropped"],
  "h-leave": ["leaver"],
  "h-cred": ["member"],
  "h-end": ["ender"],
};

function seedSql(usedAt: number): string {
  const quote = (value: string) => `'${value.replaceAll("'", "''")}'`;
  const rows = USERS.flatMap((userId) => [
    `INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (${quote(userId)}, ${quote(`email:${userId}@example.test`)}, ${quote(`${userId}@example.test`)}, ${quote(userId)}, 1, 1);`,
    `INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at, revoked_at) VALUES (${quote(`auth-${userId}`)}, ${quote(userId)}, ${quote(signInHash(userId))}, ${FAR_FUTURE}, 1, ${usedAt}, NULL);`,
  ]);
  for (const [hostId, members] of Object.entries(HOSTS)) {
    rows.push(
      `INSERT INTO remote_hosts(host_id, owner_user_id, name, machine_token_hash, device_public_key, auth_epoch, created_at, updated_at) VALUES (${quote(hostId)}, 'owner', ${quote(hostId)}, ${quote(tokenHash(`token-${hostId}`))}, ${quote(`key-${hostId}`)}, 1, 1, 1);`,
      `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at) VALUES (${quote(membershipId(hostId, "owner"))}, ${quote(hostId)}, 'owner', 'owner', 'active', 1, 1);`,
    );
    for (const userId of members) {
      rows.push(
        `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at) VALUES (${quote(membershipId(hostId, userId))}, ${quote(hostId)}, ${quote(userId)}, 'member', 'active', 1, 1);`,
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

async function startProbe(vars: Record<string, string>) {
  const work = join(OUT, "probe");
  await mkdir(work, { recursive: true });
  const state = join(work, "state");
  const config = join(work, "wrangler.jsonc");
  await writeFile(
    config,
    JSON.stringify({
      name: "ticket-truth",
      main: ENTRY,
      compatibility_date: "2026-08-18",
      compatibility_flags: ["nodejs_compat"],
      define: { "import.meta.env.PROD": "false", "import.meta.env.DEV": "true", "import.meta.env.SSR": "true" },
      d1_databases: [
        { binding: "DB", database_name: "openbot-auth", database_id: "ticket-truth", migrations_dir: MIGRATIONS },
      ],
      durable_objects: {
        bindings: [
          { name: "HOST_STATE", class_name: "MeasuredHostState" },
          { name: "ACCOUNT_LIVE", class_name: "MeasuredAccountLive" },
        ],
      },
      migrations: [{ tag: "ticket-truth-v1", new_sqlite_classes: ["MeasuredHostState", "MeasuredAccountLive"] }],
      vars,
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
  return async (
    ticketMode: string,
    request: ProbeRequest,
    extra: Omit<ProbeOptions, "ticketMode"> = {},
  ): Promise<ProbeResult> => {
    const options: ProbeOptions = { ticketMode, ...extra };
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

const summary = (result: ProbeResult) => ({
  ok: result.ok,
  code: result.code,
  d1: result.d1.length,
  statements: result.d1.map((call) => `${call.session}: ${call.sql.replace(/\s+/g, " ").slice(0, 120)}`),
});

const refused = (result: ProbeResult) => !result.ok;

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const worker = await startProbe(await ticketKeys());
const call = caller(worker);
const report: {
  counts?: Record<string, number>;
  d1PerTicket?: Record<string, ReturnType<typeof summary>>;
  d1PerStart?: Record<string, ReturnType<typeof summary>>;
} = {};

const ticket = (mode: string, userId: string, sessionId: string, extra: Omit<ProbeOptions, "ticketMode"> = {}) =>
  call(mode, { op: "ticket", sessionId, authSessionHash: signInHash(userId) }, extra);
const start = (mode: string, userId: string, hostId: string, extra: Omit<ProbeOptions, "ticketMode"> = {}) =>
  call(mode, { op: "start", userId, hostId, authSessionHash: signInHash(userId) }, extra);

let flushedCounts: Record<string, number> = {};
async function countDelta(): Promise<Record<string, number>> {
  await call("off", { op: "flush" });
  const counts = (await call("off", { op: "counters" })).counts ?? {};
  const delta = Object.fromEntries(
    Object.entries(counts)
      .map(([kind, count]) => [kind, count - (flushedCounts[kind] ?? 0)] as const)
      .filter(([, count]) => count !== 0),
  );
  flushedCounts = counts;
  return delta;
}

async function writes(hostIds: string[], userIds: string[]) {
  return (await call("off", { op: "writes", hostIds, userIds })).rows ?? {};
}

async function readySession(userId: string, hostId: string): Promise<{ sessionId: string; ready: boolean }> {
  const started = await start("compare", userId, hostId);
  const sessionId = started.sessionId ?? "";
  await ticket("compare", userId, sessionId);
  let ready = false;
  for (let attempt = 0; attempt < 3 && !ready; attempt += 1) {
    const warm = await ticket("read", userId, sessionId, READ);
    ready = warm.ok && warm.d1.length === 0;
  }
  return { sessionId, ready };
}

try {
  const offStart = await start("off", "member", "h-off");
  const offTicket = await ticket("off", "member", offStart.sessionId ?? "");
  const offCounts = await countDelta();
  check(
    "mode off: the D1 path answers and no ticket truth counter is written",
    offStart.ok && offTicket.ok && offTicket.d1.length > 0 && Object.keys(offCounts).length === 0,
    { start: summary(offStart), ticket: summary(offTicket), counts: offCounts },
  );

  const compareStart = await start("compare", "member", "h-main");
  const mainSession = compareStart.sessionId ?? "";
  const compareTickets = [];
  for (let attempt = 0; attempt < 3; attempt += 1) compareTickets.push(await ticket("compare", "member", mainSession));
  const compareAgain = await start("compare", "member", "h-main");
  const compareCounts = await countDelta();
  check(
    "mode compare: D1 answers, the sample compares the objects, and they agree",
    compareStart.ok &&
      compareTickets.every((result) => result.ok && result.d1.length > 0) &&
      compareAgain.sessionId === mainSession &&
      (compareCounts["ticket.compare.same"] ?? 0) >= 1 &&
      (compareCounts["start.compare.same"] ?? 0) >= 1 &&
      Object.keys(compareCounts).every((kind) => !kind.includes(".extra") && !kind.includes(".diff.")),
    {
      start: summary(compareStart),
      tickets: compareTickets.map(summary),
      startAgain: summary(compareAgain),
      counts: compareCounts,
    },
  );

  const warmMain = await ticket("read", "member", mainSession, READ);
  const rowsBefore = await writes(["h-main"], ["member"]);
  const readTicket = await ticket("read", "member", mainSession, READ);
  const readAccess = await call(
    "read",
    { op: "ticket-access", sessionId: mainSession, authSessionId: "auth-member", userId: "member" },
    READ,
  );
  const readStart = await start("read", "member", "h-main", READ);
  const rowsAfter = await writes(["h-main"], ["member"]);
  check(
    "mode read: a session ticket and a session start make no D1 query",
    warmMain.ok &&
      readTicket.ok &&
      readTicket.sessionId === mainSession &&
      readTicket.authEpoch === 1 &&
      readTicket.d1.length === 0 &&
      readStart.ok &&
      readStart.sessionId === mainSession &&
      readStart.d1.length === 0,
    { warm: summary(warmMain), ticket: summary(readTicket), start: summary(readStart) },
  );
  check(
    "mode read: an access-token caller gets the ticket from the objects",
    readAccess.ok && readAccess.d1.length === 0,
    {
      access: summary(readAccess),
    },
  );
  check(
    "mode read: reads write no object row",
    Object.keys(rowsBefore).every((key) => rowsBefore[key] === rowsAfter[key]),
    { before: rowsBefore, after: rowsAfter },
  );

  await countDelta();
  const newerBookmark = await ticket("read", "member", mainSession, {
    ...READ,
    bookmark: "ffffffff-ffffffffffffffff-00000000",
  });
  const bookmarkCounts = await countDelta();
  check(
    "mode read: a client bookmark newer than the object copy is counted, and the objects answer the ticket",
    newerBookmark.ok &&
      newerBookmark.sessionId === mainSession &&
      newerBookmark.d1.length === 0 &&
      (bookmarkCounts["ticket.newer"] ?? 0) >= 1 &&
      bookmarkCounts["ticket.fallback.bookmark"] === undefined,
    { ticket: summary(newerBookmark), counts: bookmarkCounts },
  );

  const newerStart = await start("read", "member", "h-main", {
    ...READ,
    bookmark: "ffffffff-ffffffffffffffff-00000000",
  });
  const startBookmarkCounts = await countDelta();
  check(
    "mode read: a client bookmark newer than the object copy is counted, and the objects answer the start",
    newerStart.ok &&
      newerStart.sessionId === mainSession &&
      newerStart.d1.length === 0 &&
      (startBookmarkCounts["start.newer"] ?? 0) >= 1 &&
      startBookmarkCounts["start.fallback.bookmark"] === undefined,
    { start: summary(newerStart), counts: startBookmarkCounts },
  );

  const newerCompareTicket = await ticket("compare", "member", mainSession, {
    bookmark: "ffffffff-ffffffffffffffff-00000000",
  });
  const newerCompareStart = await start("compare", "member", "h-main", {
    bookmark: "ffffffff-ffffffffffffffff-00000000",
  });
  const compareBookmarkCounts = await countDelta();
  check(
    "mode compare: a client bookmark newer than the object copy is counted, the start reads the replica first, and the sample still compares the objects",
    newerCompareTicket.ok &&
      newerCompareTicket.sessionId === mainSession &&
      newerCompareTicket.d1.length > 0 &&
      newerCompareStart.ok &&
      newerCompareStart.sessionId === mainSession &&
      newerCompareStart.d1.length > 0 &&
      newerCompareStart.d1.every((call) => call.session !== "primary") &&
      (compareBookmarkCounts["ticket.newer"] ?? 0) >= 1 &&
      (compareBookmarkCounts["start.newer"] ?? 0) >= 1 &&
      (compareBookmarkCounts["ticket.compare.same"] ?? 0) >= 1 &&
      (compareBookmarkCounts["start.compare.same"] ?? 0) >= 1 &&
      compareBookmarkCounts["ticket.fallback.bookmark"] === undefined &&
      compareBookmarkCounts["start.fallback.bookmark"] === undefined,
    { ticket: summary(newerCompareTicket), start: summary(newerCompareStart), counts: compareBookmarkCounts },
  );

  const synced = await readySession("rev-synced", "h-revoke");
  const revokeSynced = await call("read", { op: "revoke-sign-in", token: signInToken("rev-synced") }, READ);
  const afterRevokeSynced = await ticket("read", "rev-synced", synced.sessionId, READ);
  check(
    "mode read: a revoked sign-in is refused after a normal sync",
    synced.ready && revokeSynced.ok && refused(afterRevokeSynced),
    { revoke: summary(revokeSynced), ticket: summary(afterRevokeSynced) },
  );

  const dropped = await readySession("rev-dropped", "h-revoke");
  await countDelta();
  const revokeDropped = await call(
    "read",
    { op: "revoke-sign-in", token: signInToken("rev-dropped") },
    { ...READ, dropBackground: true },
  );
  const afterRevokeDropped = await ticket("read", "rev-dropped", dropped.sessionId, READ);
  const droppedCounts = await countDelta();
  check(
    "mode read: a revoked sign-in is refused at once when the object sync is lost",
    dropped.ready &&
      revokeDropped.ok &&
      revokeDropped.background > 0 &&
      refused(afterRevokeDropped) &&
      (droppedCounts["ticket.fallback.changed"] ?? 0) >= 1 &&
      (droppedCounts["ticket.valid"] ?? 0) === 0,
    { revoke: summary(revokeDropped), ticket: summary(afterRevokeDropped), counts: droppedCounts },
  );

  const leaver = await readySession("leaver", "h-leave");
  const removed = await call(
    "read",
    {
      op: "remove-member",
      hostId: "h-leave",
      actorUserId: "owner",
      membershipId: membershipId("h-leave", "leaver"),
    },
    { ...READ, dropBackground: true },
  );
  const truthAfterRemoval = await call("off", { op: "truth", hostId: "h-leave" });
  const afterRemovalTicket = await ticket("read", "leaver", leaver.sessionId, READ);
  const afterRemovalStart = await start("read", "leaver", "h-leave", READ);
  check(
    "mode read: a removed member is refused at once, also when the background work is lost",
    leaver.ready &&
      removed.ok &&
      !(truthAfterRemoval.sessions ?? []).includes(leaver.sessionId) &&
      refused(afterRemovalTicket) &&
      refused(afterRemovalStart),
    {
      remove: summary(removed),
      truthSessions: truthAfterRemoval.sessions,
      ticket: summary(afterRemovalTicket),
      start: summary(afterRemovalStart),
    },
  );

  const credential = await readySession("member", "h-cred");
  const revokedCredential = await call(
    "read",
    { op: "revoke-credential", hostId: "h-cred", token: "token-h-cred", user: OWNER },
    { ...READ, dropBackground: true },
  );
  const epoch = await call("off", { op: "epoch", hostId: "h-cred" });
  const afterCredential = await ticket("read", "member", credential.sessionId, READ);
  check(
    "mode read: a changed host credential gives the new auth epoch at once",
    credential.ready &&
      revokedCredential.ok &&
      epoch.authEpoch === 2 &&
      afterCredential.ok &&
      afterCredential.authEpoch === 2,
    { revoke: summary(revokedCredential), epoch: epoch.authEpoch, ticket: summary(afterCredential) },
  );

  const ender = await readySession("ender", "h-end");
  const ended = await call(
    "read",
    { op: "end-session", userId: "ender", sessionId: ender.sessionId },
    { ...READ, dropBackground: true },
  );
  const afterEnd = await ticket("read", "ender", ender.sessionId, READ);
  check("mode read: an ended session is refused at once", ender.ready && ended.ok && refused(afterEnd), {
    end: summary(ended),
    ticket: summary(afterEnd),
  });

  await countDelta();
  const allCounts = flushedCounts;
  check(
    "counters: the objects never gave an answer that D1 refused, and each answer kind is counted",
    Object.keys(allCounts).every((kind) => !kind.includes(".extra") && !kind.includes(".diff.")) &&
      (allCounts["ticket.valid"] ?? 0) >= 1 &&
      (allCounts["start.valid"] ?? 0) >= 1,
    { counts: allCounts },
  );
  report.counts = allCounts;
  report.d1PerTicket = {
    off: summary(offTicket),
    compare: summary(compareTickets[0] ?? offTicket),
    read: summary(readTicket),
  };
  report.d1PerStart = { off: summary(offStart), read: summary(readStart) };
} finally {
  await worker.stop();
}

const passed = steps.every((step) => step.passed);
await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, ...report, steps }, null, 2)}\n`);
for (const step of steps) console.log(`${step.passed ? "PASS" : "FAIL"} ${step.name}`);
console.log(`Report: ${join(OUT, "report.json")}`);
if (!passed) process.exitCode = 1;

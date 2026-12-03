import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { type Unstable_DevWorker, unstable_dev } from "wrangler";
import type { ProbeOptions, ProbeRequest } from "./host-truth-shadow-worker";

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, "../../..");
const APP = join(ROOT, "apps", "auth-api");
const OUT = join(ROOT, ".openbot-build", "host-truth-shadow");
const MIGRATIONS = join(APP, "migrations");
const ENTRY = join(APP, "scripts", "host-truth-shadow-worker.ts");
const WRANGLER = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");
const FAR_FUTURE = 4_102_444_800_000;
const RETRY_WAIT_MS = 31_000;
const BACKOFF_WAIT_MS = 2 * 60_000;
const SWEEP_LIMIT = 3;

interface D1Call {
  session: string;
  sql: string;
}

interface ProbeResult {
  ok: boolean;
  code?: string;
  token?: string;
  machineToken?: string;
  sessionId?: string;
  hostId?: string | null;
  equal?: boolean;
  source?: { memberships: { membership_id: string; user_id: string }[] };
  copy?: unknown;
  applied?: { applied: boolean; refused?: string[] };
  raw?: { host: { deleted: number } | null; differences: Record<string, number> };
  rows?: Record<string, number>;
  counts?: Record<string, number>;
  days?: string[];
  sweep?: { cursor: string; passes: number } | null;
  pending?: { host_id: string; attempts: number }[];
  background: number;
  d1Calls?: D1Call[];
}

type RawResult = Omit<ProbeResult, "d1Calls"> & { d1: D1Call[] | unknown };

const steps: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  steps.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}

const hostToken = (hostId: string) => `token-${hostId}`;
const signInToken = (userId: string) => `sign-in-${userId}`;
const SIGN_OUT_TOKEN = "sign-out-member";

function authUser(id: string) {
  return { id, email: `${id}@example.test`, name: id, avatarUrl: null, analyticsEnabled: null, chatColor: null };
}

const OWNER = authUser("owner");
const GUEST = authUser("guest");
const USERS = ["owner", "member", "guest", "quitter", "leaver"] as const;
const HOSTS: Record<string, { owner: string; members: string[] }> = {
  "h-off": { owner: "owner", members: ["member"] },
  "h-shadow": { owner: "owner", members: ["member", "quitter"] },
  "h-delete": { owner: "owner", members: ["member"] },
  "h-broken": { owner: "owner", members: ["member"] },
  "h-compare": { owner: "owner", members: ["member"] },
  "h-leaver": { owner: "leaver", members: ["member"] },
  "h-old": { owner: "owner", members: ["member"] },
};

function seedSql(): string {
  const quote = (value: string) => `'${value.replaceAll("'", "''")}'`;
  const rows = USERS.flatMap((userId) => [
    `INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (${quote(userId)}, ${quote(`email:${userId}@example.test`)}, ${quote(`${userId}@example.test`)}, ${quote(userId)}, 1, 1);`,
    `INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at, revoked_at) VALUES (${quote(`auth-${userId}`)}, ${quote(userId)}, ${quote(tokenHash(signInToken(userId)))}, ${FAR_FUTURE}, 1, 1, NULL);`,
  ]);
  rows.push(
    `INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at, revoked_at) VALUES ('auth-member-out', 'member', ${quote(tokenHash(SIGN_OUT_TOKEN))}, ${FAR_FUTURE}, 1, 1, NULL);`,
  );
  for (const [hostId, host] of Object.entries(HOSTS)) {
    rows.push(
      `INSERT INTO remote_hosts(host_id, owner_user_id, name, machine_token_hash, device_public_key, auth_epoch, created_at, updated_at) VALUES (${quote(hostId)}, ${quote(host.owner)}, ${quote(hostId)}, ${quote(tokenHash(hostToken(hostId)))}, ${quote(`key-${hostId}`)}, 1, 1, 1);`,
      `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at) VALUES (${quote(`${hostId}:${host.owner}`)}, ${quote(hostId)}, ${quote(host.owner)}, 'owner', 'active', 1, 1);`,
    );
    for (const userId of host.members) {
      rows.push(
        `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at) VALUES (${quote(`${hostId}:${userId}`)}, ${quote(hostId)}, ${quote(userId)}, 'member', 'active', 1, 1);`,
      );
    }
  }
  rows.push(
    "INSERT INTO discord_guild_routes(guild_id, host_id, account_id, connected_at) VALUES ('g-compare', 'h-compare', 'owner', 1);",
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
      name: "host-truth-shadow",
      main: ENTRY,
      compatibility_date: "2026-08-18",
      compatibility_flags: ["nodejs_compat"],
      d1_databases: [
        { binding: "DB", database_name: "openbot-auth", database_id: "host-truth-shadow", migrations_dir: MIGRATIONS },
      ],
      durable_objects: {
        bindings: [
          { name: "HOST_STATE", class_name: "MeasuredHostState" },
          { name: "BROKEN_HOST_STATE", class_name: "BrokenTruthHostState" },
        ],
      },
      migrations: [{ tag: "host-truth-v1", new_sqlite_classes: ["MeasuredHostState", "BrokenTruthHostState"] }],
      vars,
    }),
  );
  const env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
  const wrangler = (args: string[]) => run(WRANGLER, args, { cwd: work, env, maxBuffer: 64 * 1024 * 1024 });
  await wrangler(["d1", "migrations", "apply", "openbot-auth", "--local", "--persist-to", state, "-c", config]);
  const seed = join(work, "seed.sql");
  await writeFile(seed, seedSql());
  await wrangler(["d1", "execute", "openbot-auth", "--local", "--persist-to", state, "-c", config, "--file", seed]);
  return unstable_dev(ENTRY, {
    config,
    persistTo: state,
    local: true,
    logLevel: "error",
    experimental: { disableExperimentalWarning: true },
  });
}

const clock = { now: Date.UTC(2026, 11, 1, 12) };

function caller(worker: Unstable_DevWorker) {
  return async (
    mode: string,
    request: ProbeRequest,
    extra: Partial<Omit<ProbeOptions, "mode" | "clock">> = {},
  ): Promise<ProbeResult> => {
    const options: ProbeOptions = { mode, object: "healthy", clock: clock.now, ...extra };
    const response = await worker.fetch("http://probe.test/", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ options, request }),
    });
    const text = await response.text();
    if (!response.headers.get("content-type")?.includes("application/json")) {
      throw new Error(`Probe failed with ${response.status}: ${text.slice(0, 2_000)}`);
    }
    const raw: RawResult = JSON.parse(text);
    const { d1, ...rest } = raw;
    return { ...rest, d1Calls: Array.isArray(d1) ? d1 : [] };
  };
}

const TRUTH_READ = "WITH ids(host_id) AS (SELECT value FROM json_each(?))";
const truthReads = (result: ProbeResult) => (result.d1Calls ?? []).filter((call) => call.sql.includes(TRUTH_READ));
const truthWrites = (result: ProbeResult) =>
  (result.d1Calls ?? []).filter(
    (call) => call.sql.includes("host_truth_") || call.sql.includes("'host-truth-sync'") || call.sql.includes("<<"),
  );
const differenceKinds = (counts: Record<string, number> = {}) =>
  Object.keys(counts).filter(
    (kind) => kind.startsWith("compare.") || kind.startsWith("stale.") || kind.startsWith("check."),
  );

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const worker = await startProbe(await ticketKeys());
const call = caller(worker);
const budget: {
  action: string;
  expected: number;
  rows: number;
  truthReads: number;
  truthReadsAllTables: boolean;
  truthD1Writes: number;
}[] = [];
const report: {
  outbox?: { queueD1Writes: number; retryAttemptsBeforeRepair: number | null };
  budget?: typeof budget;
} = {};

async function rows(hostId: string): Promise<number> {
  const result = await call("off", { op: "writes", hostIds: [hostId] });
  return result.rows?.[hostId] ?? -1;
}

async function truth(hostId: string) {
  return call("off", { op: "truth", hostId });
}

async function measured(action: string, expected: number, hostId: string, mode: string, request: ProbeRequest) {
  const before = await rows(hostId);
  const result = await call(mode, request);
  const written = (await rows(hostId)) - before;
  budget.push({
    action,
    expected,
    rows: written,
    truthReads: truthReads(result).length,
    truthReadsAllTables: truthReads(result).every(
      (read) => read.sql.includes("FROM remote_memberships") && read.sql.includes("FROM remote_sessions"),
    ),
    truthD1Writes: truthWrites(result).length,
  });
  return { result, written };
}

try {
  const off = [
    await call("off", {
      op: "rotate",
      hostId: "h-off",
      token: hostToken("h-off"),
      user: OWNER,
      ownerMembershipId: "h-off:owner",
    }),
    await call("off", {
      op: "session-start",
      userId: "member",
      hostId: "h-off",
      authSessionHash: tokenHash(signInToken("member")),
    }),
    await call("off", { op: "ticket", hostId: "h-off", token: "wrong" }),
    await call("off", { op: "revoke-member", hostId: "h-off", actorUserId: "owner", membershipId: "h-off:member" }),
  ];
  const offRows = await rows("h-off");
  const offCounters = await call("off", { op: "counters" });
  check(
    "flag off: no object write, no host truth read and no host truth D1 write",
    off.every((result) => result.ok || result.code === "host_unauthorized") &&
      offRows === 0 &&
      off.every((result) => truthReads(result).length === 0 && truthWrites(result).length === 0) &&
      Object.keys(offCounters.counts ?? {}).length === 0 &&
      (offCounters.pending ?? []).length === 0,
    { offRows, results: off.map((result) => ({ ok: result.ok, code: result.code })), counters: offCounters },
  );
  await call("shadow", { op: "deliver" });

  const shadowChecks: { action: string; equal: boolean }[] = [];
  const shadowEqual = async (action: string, hostId = "h-shadow") => {
    const state = await truth(hostId);
    shadowChecks.push({ action, equal: state.equal === true });
    return state;
  };
  const fill = await measured("first write fills the copy (3 tables, host, 3 memberships)", 10, "h-shadow", "shadow", {
    op: "rotate",
    hostId: "h-shadow",
    token: hostToken("h-shadow"),
    user: OWNER,
    ownerMembershipId: "h-shadow:owner",
  });
  await shadowEqual("credential rotation (fill)");
  const rotation = await measured("credential rotation", 1, "h-shadow", "shadow", {
    op: "rotate",
    hostId: "h-shadow",
    token: fill.result.machineToken ?? "",
    user: OWNER,
    ownerMembershipId: "h-shadow:owner",
  });
  await shadowEqual("credential rotation");
  const shadowToken = rotation.result.machineToken ?? "";
  const invite = await measured("invitation created", 0, "h-shadow", "shadow", {
    op: "invite",
    hostId: "h-shadow",
    user: OWNER,
  });
  await measured("membership added", 1, "h-shadow", "shadow", {
    op: "accept",
    user: GUEST,
    token: invite.result.token ?? "",
  });
  await shadowEqual("membership added");
  const started = await measured("session start", 1, "h-shadow", "shadow", {
    op: "session-start",
    userId: "member",
    hostId: "h-shadow",
    authSessionHash: tokenHash(signInToken("member")),
  });
  await shadowEqual("session start");
  await measured("session start again (open session)", 0, "h-shadow", "shadow", {
    op: "session-start",
    userId: "member",
    hostId: "h-shadow",
    authSessionHash: tokenHash(signInToken("member")),
  });
  await measured("session ticket (read)", 0, "h-shadow", "shadow", {
    op: "session-ticket",
    sessionId: started.result.sessionId ?? "",
    signedInTokenHash: tokenHash(signInToken("member")),
  });
  await measured("host ticket (read, reconnect)", 0, "h-shadow", "shadow", {
    op: "ticket",
    hostId: "h-shadow",
    token: shadowToken,
  });
  await measured("session end", 1, "h-shadow", "shadow", {
    op: "end-session",
    userId: "member",
    sessionId: started.result.sessionId ?? "",
  });
  await shadowEqual("session end");
  await call("shadow", {
    op: "session-start",
    userId: "guest",
    hostId: "h-shadow",
    authSessionHash: tokenHash(signInToken("guest")),
  });
  const guestMembership = (await truth("h-shadow")).source?.memberships.find((row) => row.user_id === "guest");
  await measured("membership removed with an open session", 3, "h-shadow", "shadow", {
    op: "revoke-member",
    hostId: "h-shadow",
    actorUserId: "owner",
    membershipId: guestMembership?.membership_id ?? "",
  });
  await shadowEqual("membership removed");
  await call("shadow", {
    op: "session-start",
    userId: "member",
    hostId: "h-shadow",
    authSessionHash: tokenHash(SIGN_OUT_TOKEN),
  });
  await call("shadow", { op: "revoke-sign-in", tokenHash: tokenHash(SIGN_OUT_TOKEN) });
  const triggerEnded = await truth("h-shadow");
  clock.now += 1_000;
  await measured("session ended by the sign-out trigger, copied by the event delivery", 1, "h-shadow", "shadow", {
    op: "deliver",
  });
  await shadowEqual("session ended by the sign-out trigger");
  check(
    "flag shadow: the copy matches D1 after each write",
    shadowChecks.every((item) => item.equal) && triggerEnded.equal === false,
    { shadowChecks, beforeDelivery: triggerEnded.equal },
  );
  const syncs = (action: string) => budget.find((item) => item.action.startsWith(action))?.truthReads;
  check(
    "one sync per write: one D1 statement reads the host, its members and its sessions, and the event delivery does not sync a host that the write synced",
    syncs("session end") === 1 &&
      syncs("membership removed with an open session") === 1 &&
      syncs("session ended by the sign-out trigger") === 1 &&
      budget.every((item) => item.truthReadsAllTables),
    { budget },
  );

  const deleteFill = await call("shadow", {
    op: "rotate",
    hostId: "h-delete",
    token: hostToken("h-delete"),
    user: OWNER,
    ownerMembershipId: "h-delete:owner",
  });
  await call("shadow", {
    op: "session-start",
    userId: "member",
    hostId: "h-delete",
    authSessionHash: tokenHash(signInToken("member")),
  });
  await measured("host deleted (host, 2 memberships, 1 session)", 4, "h-delete", "shadow", {
    op: "delete-host",
    ownerUserId: "owner",
    hostId: "h-delete",
  });
  const deleted = await truth("h-delete");
  check(
    "flag shadow: a host delete marks the copy deleted and removes its members and sessions",
    deleteFill.ok && deleted.equal === true && deleted.raw?.host?.deleted === 1,
    { deleted },
  );

  await call("shadow", {
    op: "session-start",
    userId: "member",
    hostId: "h-broken",
    authSessionHash: tokenHash(signInToken("member")),
  });
  const brokenRotation = await call(
    "shadow",
    {
      op: "rotate",
      hostId: "h-broken",
      token: hostToken("h-broken"),
      user: OWNER,
      ownerMembershipId: "h-broken:owner",
    },
    { object: "broken" },
  );
  const brokenStale = await truth("h-broken");
  const queued = await call("shadow", { op: "counters" });
  const notDue = await call("shadow", { op: "retry" });
  clock.now += RETRY_WAIT_MS;
  const stillBroken = await call("shadow", { op: "retry" }, { object: "broken" });
  clock.now += BACKOFF_WAIT_MS;
  const repaired = await call("shadow", { op: "retry" });
  const brokenRepaired = await truth("h-broken");
  const repairedCounters = await call("shadow", { op: "counters" });
  check(
    "flag shadow: a failed object call queues 1 outbox row, the cron retries it with backoff and repairs the copy",
    brokenRotation.ok &&
      brokenStale.equal === false &&
      queued.pending?.length === 1 &&
      queued.counts?.["sync.failed"] === 1 &&
      notDue.pending?.[0]?.attempts === 0 &&
      stillBroken.pending?.[0]?.attempts === 1 &&
      repaired.pending?.length === 0 &&
      brokenRepaired.equal === true &&
      repairedCounters.counts?.["outbox.failed"] === 1 &&
      repairedCounters.counts?.["outbox.repaired"] === 1,
    {
      queued: queued.pending,
      notDue: notDue.pending,
      stillBroken: stillBroken.pending,
      repaired: repaired.pending,
      counts: repairedCounters.counts,
    },
  );
  report.outbox = {
    queueD1Writes: truthWrites(brokenRotation).length,
    retryAttemptsBeforeRepair: stillBroken.pending?.[0]?.attempts ?? null,
  };

  const lazy = await measured(
    "compare on an empty copy fills it (3 tables, host, 2 memberships)",
    9,
    "h-compare",
    "compare",
    {
      op: "ticket",
      hostId: "h-compare",
      token: hostToken("h-compare"),
    },
  );
  const lazyCopy = await truth("h-compare");
  const compareStarted = await measured("compare, session start", 1, "h-compare", "compare", {
    op: "session-start",
    userId: "member",
    hostId: "h-compare",
    authSessionHash: tokenHash(signInToken("member")),
  });
  const compareFlow = [
    await measured("compare, host ticket with no difference", 0, "h-compare", "compare", {
      op: "ticket",
      hostId: "h-compare",
      token: hostToken("h-compare"),
    }),
    await measured("compare, session ticket with no difference", 0, "h-compare", "compare", {
      op: "session-ticket",
      sessionId: compareStarted.result.sessionId ?? "",
      signedInTokenHash: tokenHash(signInToken("member")),
    }),
    await measured("compare, route with no difference", 0, "h-compare", "compare", {
      op: "route",
      guildId: "g-compare",
    }),
    await measured("compare, session start with an open session", 0, "h-compare", "compare", {
      op: "session-start",
      userId: "member",
      hostId: "h-compare",
      authSessionHash: tokenHash(signInToken("member")),
    }),
  ];
  const normal = await call("compare", { op: "counters" });
  check(
    "flag compare: an empty copy is filled on first use and counts no difference",
    lazy.result.ok && lazyCopy.equal === true && differenceKinds(normal.counts).length === 0,
    { lazyRows: lazy.written, counts: normal.counts },
  );
  check(
    "flag compare: 0 differences and 0 object or D1 writes on the normal flow",
    compareFlow.every(({ result, written }) => result.ok && written === 0 && truthWrites(result).length === 0) &&
      compareFlow.every(({ result }) => truthReads(result).length === 0) &&
      differenceKinds(normal.counts).length === 0,
    { results: compareFlow.map(({ result, written }) => ({ ok: result.ok, code: result.code, written })) },
  );

  await call("compare", {
    op: "inject",
    sql: "UPDATE remote_hosts SET auth_epoch = auth_epoch + 1 WHERE host_id = ?",
    binds: ["h-compare"],
  });
  const injectedEpoch = await measured(
    "compare, first difference (difference table, count, repair)",
    4,
    "h-compare",
    "compare",
    {
      op: "ticket",
      hostId: "h-compare",
      token: hostToken("h-compare"),
    },
  );
  await call("compare", {
    op: "inject",
    sql: "UPDATE remote_memberships SET role = 'admin' WHERE membership_id = ?",
    binds: ["h-compare:member"],
  });
  const injectedRole = await measured("compare, next difference (count, repair)", 2, "h-compare", "compare", {
    op: "session-start",
    userId: "member",
    hostId: "h-compare",
    authSessionHash: tokenHash(signInToken("member")),
  });
  const afterInjected = await measured("compare, after the repair", 0, "h-compare", "compare", {
    op: "ticket",
    hostId: "h-compare",
    token: hostToken("h-compare"),
  });
  const injected = await call("compare", { op: "counters" });
  const injectedCopy = await truth("h-compare");
  check(
    "flag compare: an injected D1 change is counted per field and place, and the copy is repaired",
    injectedEpoch.result.ok &&
      injectedRole.result.ok &&
      afterInjected.result.ok &&
      injected.counts?.["compare.host.auth_epoch"] === 1 &&
      injected.counts?.["compare.membership.role"] === 1 &&
      injected.counts?.["place.host-ticket"] === 1 &&
      injected.counts?.["place.start-session"] === 1 &&
      differenceKinds(injected.counts).length === 2 &&
      injected.days?.length === 1 &&
      injected.days[0] === new Date(clock.now).toISOString().slice(0, 10) &&
      injectedCopy.raw?.differences["host.auth_epoch"] === 1 &&
      injectedCopy.raw?.differences["membership.role"] === 1 &&
      injectedCopy.equal === true,
    { counts: injected.counts, days: injected.days, objectCounts: injectedCopy.raw?.differences },
  );

  await call("compare", {
    op: "inject",
    sql: "UPDATE remote_hosts SET auth_epoch = auth_epoch + 1, updated_at = ? WHERE host_id = ?",
    binds: [clock.now - 1_000, "h-compare"],
  });
  const freshTicket = await call("compare", { op: "ticket", hostId: "h-compare", token: hostToken("h-compare") });
  const fresh = await call("compare", { op: "counters" });
  const freshCopy = await truth("h-compare");
  check(
    "flag compare: a difference from a host change of the last minute counts as lag, not as a difference",
    freshTicket.ok &&
      fresh.counts?.["lag.host.auth_epoch"] === 1 &&
      fresh.counts?.["compare.host.auth_epoch"] === 1 &&
      fresh.counts?.["place.host-ticket"] === 1 &&
      differenceKinds(fresh.counts).length === 2 &&
      freshCopy.equal === true,
    { counts: fresh.counts },
  );

  const renameSession = (sessionId: string, startedAt: number) =>
    call("compare", {
      op: "inject",
      sql: "UPDATE remote_sessions SET session_id = ?, started_at = ? WHERE host_id = ? AND user_id = ? AND ended_at IS NULL",
      binds: [sessionId, startedAt, "h-compare", "member"],
    });
  const startMember = () =>
    call("compare", {
      op: "session-start",
      userId: "member",
      hostId: "h-compare",
      authSessionHash: tokenHash(signInToken("member")),
    });
  await renameSession("s-compare-old", clock.now - 120_000);
  const oldStart = await startMember();
  const oldSession = await call("compare", { op: "counters" });
  await renameSession("s-compare-new", clock.now - 1_000);
  const newStart = await startMember();
  const newSession = await call("compare", { op: "counters" });
  const newSessionCopy = await truth("h-compare");
  check(
    "flag compare: a session missing from the copy is a difference, but a session of the last minute counts as lag",
    oldStart.ok &&
      newStart.ok &&
      oldSession.counts?.["compare.session.missing"] === 1 &&
      oldSession.counts?.["place.start-session"] === 2 &&
      newSession.counts?.["compare.session.missing"] === 1 &&
      newSession.counts?.["lag.session.missing"] === 1 &&
      newSession.counts?.["place.start-session"] === 2 &&
      differenceKinds(newSession.counts).length === 3 &&
      newSessionCopy.equal === true,
    { before: oldSession.counts, after: newSession.counts },
  );

  await call("shadow", {
    op: "session-start",
    userId: "member",
    hostId: "h-leaver",
    authSessionHash: tokenHash(signInToken("member")),
  });
  await call("shadow", { op: "delete-user", userId: "leaver" });
  const ownerGone = await truth("h-leaver");
  const ownerTicket = await call("compare", { op: "ticket", hostId: "h-leaver", token: hostToken("h-leaver") });
  const ownerRepaired = await truth("h-leaver");
  const ownerCounts = await call("compare", { op: "counters" });
  check(
    "user delete, owner cascade: the next host connection marks the copy deleted",
    ownerGone.equal === false &&
      ownerTicket.code === "host_unauthorized" &&
      ownerRepaired.equal === true &&
      ownerCounts.counts?.["compare.host.present"] === 1,
    { ownerTicket: ownerTicket.code, counts: ownerCounts.counts },
  );

  await call("shadow", { op: "delete-user", userId: "quitter" });
  const memberGone = await truth("h-shadow");
  const sweeps: { cursor: string; passes: number; truthReads: number; backfills: number }[] = [];
  for (let index = 0; index < 10; index += 1) {
    const swept = await call("shadow", { op: "sweep" }, { sweep: String(SWEEP_LIMIT) });
    const counters = await call("shadow", { op: "counters" });
    sweeps.push({
      cursor: counters.sweep?.cursor ?? "",
      passes: counters.sweep?.passes ?? 0,
      truthReads: truthReads(swept).length,
      backfills: counters.counts?.["sweep.backfill"] ?? 0,
    });
    if ((counters.sweep?.passes ?? 0) > 0) break;
  }
  const oldCopy = await truth("h-old");
  const offCopy = await truth("h-off");
  const memberRepaired = await truth("h-shadow");
  const swept = await call("shadow", { op: "counters" });
  const remaining = Object.keys(HOSTS).length - 2;
  check(
    "sweep: a bounded run backfills an old host and repairs a member cascade from a user delete",
    memberGone.equal === false &&
      oldCopy.equal === true &&
      offCopy.equal === true &&
      memberRepaired.equal === true &&
      sweeps.length === Math.ceil((remaining + 1) / SWEEP_LIMIT) &&
      sweeps.every((item) => item.truthReads <= 1) &&
      sweeps.at(-1)?.passes === 1 &&
      sweeps.at(-1)?.cursor === "" &&
      swept.counts?.["sweep.backfill"] === 1 &&
      swept.counts?.["repair.membership.removed"] === 1,
    { sweeps, counts: swept.counts, oldCopy, offCopy },
  );

  const beforeOld = await truth("h-shadow");
  const oldSync = await call("shadow", { op: "old-sync", hostId: "h-shadow", signalHome: "old-home" });
  const afterOld = await truth("h-shadow");
  check(
    "old snapshot: the copy refuses it and names each field that differs",
    oldSync.applied?.applied === false &&
      JSON.stringify(oldSync.applied?.refused) === JSON.stringify(["host.signal_home"]) &&
      JSON.stringify(afterOld.copy) === JSON.stringify(beforeOld.copy),
    { applied: oldSync.applied },
  );

  check(
    "write budget: rows written per action match the budget, and the normal path adds no D1 write",
    budget.every((item) => item.rows === item.expected) &&
      budget
        .filter((item) => !item.action.startsWith("compare, first") && !item.action.startsWith("compare, next"))
        .every((item) => item.truthD1Writes === 0),
    { budget },
  );
  report.budget = budget;
} finally {
  await worker.stop();
}

const passed = steps.every((step) => step.passed);
await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, ...report, steps }, null, 2)}\n`);
for (const step of steps) console.log(`${step.passed ? "PASS" : "FAIL"} ${step.name}`);
console.log(`Report: ${join(OUT, "report.json")}`);
if (!passed) process.exitCode = 1;

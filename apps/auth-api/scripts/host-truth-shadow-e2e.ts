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
const READ_OPTIONS = { sample: "1000000" };
const MARK_CLEAR_DEADLINE_MS = 20_000;
const MARK_POLL_MS = 250;
const REPAIR_GAP_MS = 61_000;
const LOCAL_CACHE_TTL_MS = 30_000;
const CUT_HOSTS = Array.from({ length: 8 }, (_, index) => `h-cut-${index}`);
const CUT_USER = "cutter";
const CUT_OPTIONS = { object: "slow" as const, syncLimitMs: "500", backgroundCutMs: 1_000 };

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
  authEpoch?: number | null;
  source?: {
    host: { auth_epoch: number; machine_token_hash: string | null } | null;
    memberships: { membership_id: string; user_id: string }[];
  };
  copy?: unknown;
  applied?: { applied: boolean; refused?: string[] };
  raw?: {
    host: { deleted: number; machine_token_hash: string | null } | null;
    differences: Record<string, number>;
    stale_at: number | null;
  };
  rows?: Record<string, number>;
  counts?: Record<string, number>;
  days?: string[];
  sweep?: { cursor: string; passes: number } | null;
  pending?: { host_id: string; attempts: number }[];
  background: number;
  valid?: boolean;
  name?: string | null;
  objectCalls?: number;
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
  "h-compare-cut": { owner: "owner", members: ["member"] },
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
      define: { "import.meta.env.PROD": "false", "import.meta.env.DEV": "true", "import.meta.env.SSR": "true" },
      d1_databases: [
        { binding: "DB", database_name: "openbot-auth", database_id: "host-truth-shadow", migrations_dir: MIGRATIONS },
      ],
      durable_objects: {
        bindings: [
          { name: "HOST_STATE", class_name: "MeasuredHostState" },
          { name: "BROKEN_HOST_STATE", class_name: "BrokenTruthHostState" },
          { name: "SLOW_TRUTH_HOST_STATE", class_name: "SlowTruthHostState" },
          { name: "STALE_TRUTH_HOST_STATE", class_name: "StaleTruthHostState" },
          { name: "ACCOUNT_LIVE", class_name: "CountedAccountLive" },
          { name: "TRUTH_COUNTERS", class_name: "ProbeTruthCounterSink" },
          { name: "BROKEN_TRUTH_COUNTERS", class_name: "BrokenTruthCounterSink" },
        ],
      },
      migrations: [
        {
          tag: "host-truth-v1",
          new_sqlite_classes: [
            "MeasuredHostState",
            "BrokenTruthHostState",
            "SlowTruthHostState",
            "StaleTruthHostState",
            "CountedAccountLive",
            "ProbeTruthCounterSink",
            "BrokenTruthCounterSink",
          ],
        },
      ],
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
const PRIMARY_SESSIONS = ["primary", "first-primary"];
const primaryHostReads = (result: ProbeResult) =>
  (result.d1Calls ?? []).filter(
    (call) => PRIMARY_SESSIONS.includes(call.session) && /FROM remote_hosts\b/.test(call.sql),
  );
const primaryCalls = (result: ProbeResult) =>
  (result.d1Calls ?? []).filter((call) => PRIMARY_SESSIONS.includes(call.session));
const replicaHostReads = (result: ProbeResult) =>
  (result.d1Calls ?? []).filter(
    (call) => !PRIMARY_SESSIONS.includes(call.session) && /FROM remote_hosts\b/.test(call.sql),
  );
const d1Summary = (result: ProbeResult) => ({
  ok: result.ok,
  code: result.code,
  primary: primaryCalls(result).length,
  primaryHostReads: primaryHostReads(result).length,
  replicaHostReads: replicaHostReads(result).length,
  total: (result.d1Calls ?? []).length,
});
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
  read?: {
    d1PerHostTicket: { compare: ReturnType<typeof d1Summary>; read: ReturnType<typeof d1Summary> };
    rows: Record<string, number>;
    counts: Record<string, number>;
    markClearedAfterMs: number | null;
  };
  sink?: {
    host: { beforeFlush: Record<string, number>; afterFlush: Record<string, number>; broken: Record<string, number> };
    session: {
      beforeFlush: Record<string, number>;
      afterFlush: Record<string, number>;
      broken: Record<string, number>;
    };
  };
  laneCut?: {
    queued: string[];
    counts: Record<string, number>;
    unequalBeforeRetry: string[];
    unequalAfterRetry: string[];
  };
  localCache?: {
    off: Record<string, number>;
    on: Record<string, number>;
    tickets: Record<string, ReturnType<typeof d1Summary>>;
    session?: {
      off: Record<string, number>;
      on: Record<string, number>;
      reads: Record<string, { valid: boolean | undefined; objectCalls: number | undefined }>;
    };
  };
} = {};

async function rows(hostId: string, object: ProbeOptions["object"] = "healthy"): Promise<number> {
  const result = await call("off", { op: "writes", hostIds: [hostId] }, { object });
  return result.rows?.[hostId] ?? -1;
}

async function truth(hostId: string, object: ProbeOptions["object"] = "healthy") {
  return call("off", { op: "truth", hostId }, { object });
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
  await measured("membership removed with an open session", 2, "h-shadow", "shadow", {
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

  const filledCut = await call("compare", {
    op: "ticket",
    hostId: "h-compare-cut",
    token: hostToken("h-compare-cut"),
  });
  const cutRotation = await call(
    "compare",
    {
      op: "rotate",
      hostId: "h-compare-cut",
      token: hostToken("h-compare-cut"),
      user: OWNER,
      ownerMembershipId: "h-compare-cut:owner",
    },
    { dropBackground: true },
  );
  const cutCopy = await truth("h-compare-cut");
  check(
    "flag compare: a credential write updates the copy before the answer, also when the background work is lost",
    filledCut.ok === true && cutRotation.ok === true && cutCopy.equal === true,
    { filled: filledCut.code, rotation: cutRotation.code, copy: cutCopy },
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

  const seedHost = async (hostId: string) => {
    await call("off", {
      op: "inject",
      sql: "INSERT INTO remote_hosts(host_id, owner_user_id, name, machine_token_hash, device_public_key, auth_epoch, created_at, updated_at) VALUES (?, 'owner', ?, ?, ?, 1, 1, 1)",
      binds: [hostId, hostId, tokenHash(hostToken(hostId)), `key-${hostId}`],
    });
    for (const member of [
      { userId: "owner", role: "owner" },
      { userId: "member", role: "member" },
    ]) {
      await call("off", {
        op: "inject",
        sql: "INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at) VALUES (?, ?, ?, ?, 'active', 1, 1)",
        binds: [`${hostId}:${member.userId}`, hostId, member.userId, member.role],
      });
    }
  };
  const readCall = (request: ProbeRequest, extra: Partial<Omit<ProbeOptions, "mode" | "clock">> = {}) =>
    call("read", request, { ...READ_OPTIONS, ...extra });
  const readRows: Record<string, number> = {};
  const readMeasured = async (
    action: string,
    hostId: string,
    request: ProbeRequest,
    extra: Partial<Omit<ProbeOptions, "mode" | "clock">> = {},
  ) => {
    const before = await rows(hostId, extra.object);
    const result = await readCall(request, extra);
    readRows[action] = (await rows(hostId, extra.object)) - before;
    return result;
  };
  for (const hostId of ["h-read", "h-read-stale", "h-read-slow", "h-read-delete"]) await seedHost(hostId);
  await call("read", { op: "retry" });
  const flushed = async () => {
    await call("read", { op: "retry" });
    return (await call("read", { op: "counters" })).counts ?? {};
  };
  const baseCounts = await flushed();
  const countDelta = (counts: Record<string, number>) =>
    Object.fromEntries(
      Object.entries(counts)
        .map(([kind, count]): [string, number] => [kind, count - (baseCounts[kind] ?? 0)])
        .filter(([, count]) => count > 0),
    );

  const readToken = hostToken("h-read");
  const unsynced = await readMeasured("unsynced read falls back and repairs", "h-read", {
    op: "ticket",
    hostId: "h-read",
    token: readToken,
  });
  const unsyncedCopy = await truth("h-read");
  check(
    "flag read: an empty copy answers unsynced, the check falls back to the D1 primary, and the copy is filled in the background",
    unsynced.ok && primaryHostReads(unsynced).length > 0 && unsyncedCopy.equal === true,
    { unsynced: d1Summary(unsynced), copy: unsyncedCopy.equal },
  );

  const compareTicket = await call(
    "compare",
    { op: "ticket", hostId: "h-read", token: readToken },
    { sample: READ_OPTIONS.sample },
  );
  const validTicket = await readMeasured("valid read (host ticket)", "h-read", {
    op: "ticket",
    hostId: "h-read",
    token: readToken,
  });
  const validAssert = await readMeasured("valid read (credential check)", "h-read", {
    op: "assert",
    hostId: "h-read",
    token: readToken,
  });
  const wrongToken = await readCall({ op: "ticket", hostId: "h-read", token: "wrong" });
  check(
    "flag read: a synced copy answers the host check with no D1 primary host read and no object write, and a wrong token goes to D1 with no replica read",
    compareTicket.ok &&
      validTicket.ok &&
      validAssert.ok &&
      primaryHostReads(compareTicket).length === 1 &&
      primaryHostReads(validTicket).length === 0 &&
      primaryHostReads(validAssert).length === 0 &&
      replicaHostReads(validTicket).length === 1 &&
      readRows["valid read (host ticket)"] === 0 &&
      readRows["valid read (credential check)"] === 0 &&
      wrongToken.code === "host_unauthorized" &&
      primaryHostReads(wrongToken).length > 0 &&
      replicaHostReads(wrongToken).length === 0,
    {
      compare: d1Summary(compareTicket),
      read: d1Summary(validTicket),
      assert: d1Summary(validAssert),
      wrongToken: d1Summary(wrongToken),
    },
  );

  const verified = await readMeasured(
    "valid read with a verify sample",
    "h-read",
    {
      op: "ticket",
      hostId: "h-read",
      token: readToken,
    },
    { sample: "1" },
  );
  check(
    "flag read: a sampled valid answer is verified against the D1 primary in the background with no difference",
    verified.ok &&
      (verified.d1Calls ?? []).some(
        (call) => call.session === "first-primary" && call.sql.startsWith("SELECT owner_user_id, auth_epoch"),
      ) &&
      readRows["valid read with a verify sample"] === 0,
    { verified: d1Summary(verified) },
  );

  const slowOptions = { object: "slow" as const, readWaitMs: "150" };
  const slow = await readCall({ op: "ticket", hostId: "h-read-slow", token: hostToken("h-read-slow") }, slowOptions);
  readRows["slow read falls back"] = await rows("h-read-slow", "slow");
  check(
    "flag read: a slow object answer falls back to the D1 primary after the read wait",
    slow.ok && primaryHostReads(slow).length > 0 && readRows["slow read falls back"] === 0,
    { slow: d1Summary(slow) },
  );

  const stale = { object: "stale" as const };
  const staleFirst = await readCall({ op: "ticket", hostId: "h-read-stale", token: hostToken("h-read-stale") }, stale);
  const staleFilled = await truth("h-read-stale", "stale");
  const staleRotation = await readMeasured(
    "failed sync marks the copy stale",
    "h-read-stale",
    {
      op: "rotate",
      hostId: "h-read-stale",
      token: hostToken("h-read-stale"),
      user: OWNER,
      ownerMembershipId: "h-read-stale:owner",
    },
    stale,
  );
  const staleToken = staleRotation.machineToken ?? "";
  const staleCopy = await truth("h-read-stale", "stale");
  const staleOld = await readCall({ op: "ticket", hostId: "h-read-stale", token: hostToken("h-read-stale") }, stale);
  const staleNew = await readCall({ op: "ticket", hostId: "h-read-stale", token: staleToken }, stale);
  check(
    "flag read: a failed sync marks the copy stale, the old token is refused and the new token is accepted from D1",
    staleFirst.ok &&
      staleFilled.equal === true &&
      staleRotation.ok &&
      staleCopy.equal === false &&
      typeof staleCopy.raw?.stale_at === "number" &&
      staleOld.code === "host_unauthorized" &&
      staleNew.ok &&
      primaryHostReads(staleNew).length > 0,
    { staleCopy: staleCopy.raw, old: d1Summary(staleOld), new: d1Summary(staleNew) },
  );

  const markStarted = Date.now();
  let markClearedAfterMs: number | null = null;
  let staleRepairs = 0;
  while (Date.now() - markStarted < MARK_CLEAR_DEADLINE_MS) {
    clock.now += REPAIR_GAP_MS;
    await readCall({ op: "ticket", hostId: "h-read-stale", token: staleToken }, stale);
    staleRepairs += 1;
    const copy = await truth("h-read-stale", "stale");
    if (copy.raw?.stale_at === null && copy.equal === true) {
      markClearedAfterMs = Date.now() - markStarted;
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, MARK_POLL_MS));
  }
  const clearedRead = await readCall({ op: "ticket", hostId: "h-read-stale", token: staleToken }, stale);
  check(
    "flag read: a later repair that read D1 more than the slack after the mark clears it, and the copy answers again",
    markClearedAfterMs !== null && clearedRead.ok && primaryHostReads(clearedRead).length === 0,
    { markClearedAfterMs, staleRepairs, cleared: d1Summary(clearedRead) },
  );

  const rotated = await call(
    "read",
    { op: "rotate", hostId: "h-read", token: readToken, user: OWNER, ownerMembershipId: "h-read:owner" },
    READ_OPTIONS,
  );
  const rotatedToken = rotated.machineToken ?? "";
  const oldAfterRotation = await readCall({ op: "ticket", hostId: "h-read", token: readToken });
  const newAfterRotation = await readCall({ op: "ticket", hostId: "h-read", token: rotatedToken });

  const ownerSession = await readCall({
    op: "session-start",
    userId: "owner",
    hostId: "h-read",
    authSessionHash: tokenHash(signInToken("owner")),
  });
  await readCall({ op: "end-session", userId: "owner", sessionId: ownerSession.sessionId ?? "" });
  const endedTicket = await readCall({
    op: "session-ticket",
    sessionId: ownerSession.sessionId ?? "",
    signedInTokenHash: tokenHash(signInToken("owner")),
  });

  const epochBefore = (await truth("h-read")).source?.host?.auth_epoch ?? null;
  await readCall({ op: "revoke-member", hostId: "h-read", actorUserId: "owner", membershipId: "h-read:member" });
  const epochAfter = (await truth("h-read")).source?.host?.auth_epoch ?? null;
  const epochTicket = await readCall({ op: "ticket", hostId: "h-read", token: rotatedToken });
  const revokedStart = await readCall({
    op: "session-start",
    userId: "member",
    hostId: "h-read",
    authSessionHash: tokenHash(signInToken("member")),
  });
  const membershipRevocation = {
    epochBefore,
    epochAfter,
    ticketEpoch: epochTicket.authEpoch,
    ticket: d1Summary(epochTicket),
    sessionStart: d1Summary(revokedStart),
  };

  const revokedCredential = await readCall({
    op: "revoke-credential",
    hostId: "h-read",
    token: rotatedToken,
    user: OWNER,
  });
  const afterCredential = await readCall({ op: "ticket", hostId: "h-read", token: rotatedToken });

  await readCall({ op: "ticket", hostId: "h-read-delete", token: hostToken("h-read-delete") });
  const deletedHost = await readCall({ op: "delete-host", ownerUserId: "owner", hostId: "h-read-delete" });
  const afterDelete = await readCall({ op: "ticket", hostId: "h-read-delete", token: hostToken("h-read-delete") });
  const deletedCopy = await truth("h-read-delete");
  check(
    "flag read: each revocation is refused on the next request, with no retry or event delivery between",
    rotated.ok &&
      oldAfterRotation.code === "host_unauthorized" &&
      newAfterRotation.ok &&
      primaryHostReads(newAfterRotation).length === 0 &&
      ownerSession.ok &&
      !endedTicket.ok &&
      epochBefore !== null &&
      epochAfter === epochBefore &&
      epochTicket.ok &&
      epochTicket.authEpoch === epochAfter &&
      primaryHostReads(epochTicket).length === 0 &&
      !revokedStart.ok &&
      revokedCredential.ok &&
      afterCredential.code === "host_unauthorized" &&
      deletedHost.ok &&
      afterDelete.code === "host_unauthorized" &&
      deletedCopy.raw?.host?.deleted === 1,
    {
      rotation: { old: d1Summary(oldAfterRotation), new: d1Summary(newAfterRotation) },
      sessionEnd: d1Summary(endedTicket),
      membership: membershipRevocation,
      credential: { revoke: d1Summary(revokedCredential), ticket: d1Summary(afterCredential) },
      hostDelete: { delete: d1Summary(deletedHost), ticket: d1Summary(afterDelete), raw: deletedCopy.raw },
    },
  );

  const readCounts = countDelta(await flushed());
  check(
    "flag read: the read counters are written once per flush and name each answer",
    (readCounts["read.valid"] ?? 0) >= 4 &&
      (readCounts["read.fallback.unsynced"] ?? 0) >= 1 &&
      (readCounts["read.fallback.stale"] ?? 0) >= 2 &&
      (readCounts["read.fallback.deleted"] ?? 0) >= 1 &&
      readCounts["read.slow"] === 1 &&
      readCounts["read.fallback.slow"] === 1 &&
      readCounts["read.verified"] === 1 &&
      readCounts["mark.set"] === 1 &&
      readCounts["sync.failed"] === 1 &&
      differenceKinds(readCounts).length === 0,
    { counts: readCounts },
  );
  check(
    "flag read: a stale mark writes 3 object rows (lazy table 2, mark 1), and reads write none",
    readRows["failed sync marks the copy stale"] === 3 &&
      readRows["valid read (host ticket)"] === 0 &&
      readRows["valid read (credential check)"] === 0 &&
      readRows["valid read with a verify sample"] === 0 &&
      readRows["slow read falls back"] === 0,
    { rows: readRows },
  );
  report.read = {
    d1PerHostTicket: { compare: d1Summary(compareTicket), read: d1Summary(validTicket) },
    rows: readRows,
    counts: readCounts,
    markClearedAfterMs,
  };

  const objectSink = { counterSink: "object" } as const;
  const brokenSink = { counterSink: "broken" } as const;
  const sinkBase = await flushed();
  const sinkDelta = (counts: Record<string, number>) =>
    Object.fromEntries(
      Object.entries(counts)
        .map(([kind, count]): [string, number] => [kind, count - (sinkBase[kind] ?? 0)])
        .filter(([, count]) => count > 0),
    );
  await readCall({ op: "ticket", hostId: "h-read", token: readToken }, objectSink);
  await readCall({ op: "assert", hostId: "h-read", token: readToken }, objectSink);
  await call("read", { op: "retry" }, objectSink);
  const hostBeforeFlush = sinkDelta((await call("read", { op: "counters" })).counts ?? {});
  await call("off", { op: "sink-flush" });
  const hostAfterFlush = sinkDelta((await call("read", { op: "counters" })).counts ?? {});
  check(
    "sink object: an isolate flush sends the read counters to the sink, and the sink writes them to D1 only at its flush",
    Object.keys(hostBeforeFlush).length === 0 &&
      Object.values(hostAfterFlush).reduce((total, count) => total + count, 0) >= 2 &&
      Object.keys(hostAfterFlush).every((kind) => kind.startsWith("read.")) &&
      differenceKinds(hostAfterFlush).length === 0,
    { beforeFlush: hostBeforeFlush, afterFlush: hostAfterFlush },
  );

  await readCall({ op: "ticket", hostId: "h-read", token: readToken }, brokenSink);
  await call("read", { op: "retry" }, brokenSink);
  const afterBroken = (await call("read", { op: "counters" })).counts ?? {};
  const hostBroken = Object.fromEntries(
    Object.entries(afterBroken)
      .map(([kind, count]): [string, number] => [kind, count - (sinkBase[kind] ?? 0) - (hostAfterFlush[kind] ?? 0)])
      .filter(([, count]) => count > 0),
  );
  check(
    "sink object: when the sink call fails, the isolate writes the read counters to D1 directly",
    Object.values(hostBroken).reduce((total, count) => total + count, 0) >= 1,
    { broken: hostBroken },
  );

  const sessionCounts = async () => (await call("off", { op: "session-counters" })).counts ?? {};
  await call("off", { op: "session-count", kind: "probe.sink" }, objectSink);
  clock.now += 60_000;
  await call("off", { op: "session-count", kind: "probe.sink" }, objectSink);
  await call("off", { op: "sink-flush" });
  const sessionAfterMinute = await sessionCounts();
  clock.now += 240_000;
  await call("off", { op: "session-count", kind: "probe.sink" }, objectSink);
  const sessionBeforeFlush = await sessionCounts();
  await call("off", { op: "sink-flush" });
  const sessionAfterFlush = await sessionCounts();
  check(
    "sink object: the isolate keeps the session counters for 300 s, then they reach D1 with the exact count at the sink flush",
    sessionAfterMinute["probe.sink"] === undefined &&
      sessionBeforeFlush["probe.sink"] === undefined &&
      sessionAfterFlush["probe.sink"] === 3,
    { afterMinute: sessionAfterMinute, beforeFlush: sessionBeforeFlush, afterFlush: sessionAfterFlush },
  );

  clock.now += 300_000;
  await call("off", { op: "session-count", kind: "probe.direct" }, brokenSink);
  const sessionBroken = await sessionCounts();
  check(
    "sink object: when the sink call fails, the session counters are written to D1 directly",
    sessionBroken["probe.direct"] === 1 && sessionBroken["probe.sink"] === 3,
    { broken: sessionBroken },
  );
  report.sink = {
    host: { beforeFlush: hostBeforeFlush, afterFlush: hostAfterFlush, broken: hostBroken },
    session: { beforeFlush: sessionBeforeFlush, afterFlush: sessionAfterFlush, broken: sessionBroken },
  };

  const cacheOn = { localCache: "on", localCacheTtl: String(LOCAL_CACHE_TTL_MS / 1000) };
  const brokenObject = { object: "broken" as const };
  const cacheKinds = (counts: Record<string, number>) =>
    Object.fromEntries(
      Object.entries(counts).filter(([kind]) => kind.startsWith("cache.") || kind.startsWith("read.")),
    );
  const ticketOf = (hostId: string, token = hostToken(hostId)): ProbeRequest => ({ op: "ticket", hostId, token });
  for (const hostId of ["h-cache", "h-cache-off"]) await seedHost(hostId);
  await readCall(ticketOf("h-cache-off"));
  await readCall(ticketOf("h-cache"));
  clock.now += REPAIR_GAP_MS;

  const offBase = await flushed();
  const offFill = await readCall(ticketOf("h-cache-off"));
  const offBroken = await readCall(ticketOf("h-cache-off"), brokenObject);
  const offCounts = await flushed();
  const offDelta = Object.fromEntries(
    Object.entries(offCounts)
      .map(([kind, count]): [string, number] => [kind, count - (offBase[kind] ?? 0)])
      .filter(([, count]) => count > 0),
  );
  check(
    "local cache off: no answer is cached, and a check with no object answer reads the D1 primary",
    offFill.ok &&
      primaryHostReads(offFill).length === 0 &&
      offBroken.ok &&
      primaryHostReads(offBroken).length > 0 &&
      Object.keys(offDelta).every((kind) => !kind.startsWith("cache.")),
    { fill: d1Summary(offFill), broken: d1Summary(offBroken), counts: cacheKinds(offDelta) },
  );

  const onBase = offCounts;
  const cacheFill = await readCall(ticketOf("h-cache"), cacheOn);
  const cacheHit = await readCall(ticketOf("h-cache"), { ...cacheOn, ...brokenObject });
  clock.now += LOCAL_CACHE_TTL_MS;
  const cacheExpired = await readCall(ticketOf("h-cache"), { ...cacheOn, ...brokenObject });
  const cacheRefill = await readCall(ticketOf("h-cache"), cacheOn);
  const cacheRefillHit = await readCall(ticketOf("h-cache"), { ...cacheOn, ...brokenObject });
  const cacheRevoke = await readCall(
    { op: "revoke-credential", hostId: "h-cache", token: hostToken("h-cache"), user: OWNER },
    cacheOn,
  );
  const cacheAfterRevoke = await readCall(ticketOf("h-cache"), { ...cacheOn, ...brokenObject });
  const onCounts = await flushed();
  const onDelta = Object.fromEntries(
    Object.entries(onCounts)
      .map(([kind, count]): [string, number] => [kind, count - (onBase[kind] ?? 0)])
      .filter(([, count]) => count > 0),
  );
  check(
    "local cache on: a valid answer is cached, and a check inside the TTL is answered with no object answer and no D1 primary read",
    cacheFill.ok &&
      primaryHostReads(cacheFill).length === 0 &&
      cacheHit.ok &&
      primaryHostReads(cacheHit).length === 0 &&
      cacheRefillHit.ok &&
      primaryHostReads(cacheRefillHit).length === 0,
    { fill: d1Summary(cacheFill), hit: d1Summary(cacheHit), refillHit: d1Summary(cacheRefillHit) },
  );
  check(
    "local cache on: after the TTL the cached answer is not used, and the check reads the D1 primary",
    cacheExpired.ok && primaryHostReads(cacheExpired).length > 0,
    { expired: d1Summary(cacheExpired) },
  );
  check(
    "local cache on: a credential revoke purges the cached answer, and the next check is refused",
    cacheRefill.ok && cacheRevoke.ok && cacheAfterRevoke.code === "host_unauthorized",
    { revoke: d1Summary(cacheRevoke), afterRevoke: d1Summary(cacheAfterRevoke) },
  );
  check(
    "local cache on: the counters name each cache hit (3, the revoke reads the host too) and miss (4)",
    onDelta["cache.hit"] === 3 && onDelta["cache.miss"] === 4 && onDelta["read.valid"] === 2,
    { counts: cacheKinds(onDelta) },
  );
  report.localCache = {
    off: cacheKinds(offDelta),
    on: cacheKinds(onDelta),
    tickets: {
      offFill: d1Summary(offFill),
      offBroken: d1Summary(offBroken),
      fill: d1Summary(cacheFill),
      hit: d1Summary(cacheHit),
      expired: d1Summary(cacheExpired),
      refill: d1Summary(cacheRefill),
      refillHit: d1Summary(cacheRefillHit),
      revoke: d1Summary(cacheRevoke),
      afterRevoke: d1Summary(cacheAfterRevoke),
    },
  };

  const cacheUser = "cache-user";
  const cacheSessionToken = "sign-in-cache-on";
  await call("off", {
    op: "inject",
    sql: "INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
    binds: [cacheUser, `email:${cacheUser}@example.test`, `${cacheUser}@example.test`, cacheUser, clock.now, clock.now],
  });
  const cacheSessions: [string, string][] = [
    ["auth-cache-off", "sign-in-cache-off"],
    ["auth-cache-on", cacheSessionToken],
  ];
  for (const [sessionId, token] of cacheSessions) {
    await call("off", {
      op: "inject",
      sql: "INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at, revoked_at) VALUES (?, ?, ?, ?, ?, ?, NULL)",
      binds: [sessionId, cacheUser, tokenHash(token), FAR_FUTURE, clock.now, clock.now],
    });
  }
  await call("off", { op: "session-sync", userId: cacheUser });
  const sessionRead = (sessionId: string, extra: Partial<Omit<ProbeOptions, "mode" | "clock">> = {}) =>
    call("off", { op: "session-read", userId: cacheUser, sessionId }, extra);
  const sessionFlushed = async () => {
    clock.now += 300_000;
    await call("off", { op: "session-count", kind: "probe.cache" });
    return (await call("off", { op: "session-counters" })).counts ?? {};
  };
  const sessionDelta = (after: Record<string, number>, before: Record<string, number>) =>
    Object.fromEntries(
      Object.entries(after)
        .map(([kind, count]): [string, number] => [kind, count - (before[kind] ?? 0)])
        .filter(([kind, count]) => count > 0 && kind !== "probe.cache"),
    );
  const sessionBase = await sessionFlushed();
  const sessionOffFill = await sessionRead("auth-cache-off");
  const sessionOffAgain = await sessionRead("auth-cache-off");
  const sessionOffCounts = await sessionFlushed();
  const sessionOffDelta = sessionDelta(sessionOffCounts, sessionBase);
  check(
    "session local cache off: each session check asks the account object, and no cache counter is written",
    sessionOffFill.valid === true &&
      sessionOffFill.objectCalls === 1 &&
      sessionOffAgain.valid === true &&
      sessionOffAgain.objectCalls === 1 &&
      sessionOffDelta["read.valid"] === 2 &&
      Object.keys(sessionOffDelta).every((kind) => !kind.startsWith("cache.")),
    { fill: sessionOffFill, again: sessionOffAgain, counts: sessionOffDelta },
  );

  const sessionFill = await sessionRead("auth-cache-on", cacheOn);
  const sessionHit = await sessionRead("auth-cache-on", cacheOn);
  clock.now += LOCAL_CACHE_TTL_MS;
  const sessionExpired = await sessionRead("auth-cache-on", cacheOn);
  const sessionExpiredHit = await sessionRead("auth-cache-on", cacheOn);
  await call("off", { op: "session-rename", userId: cacheUser, name: "cache-user-renamed" }, cacheOn);
  const sessionAfterRename = await sessionRead("auth-cache-on", cacheOn);
  clock.now += 1_000;
  const sessionRefill = await sessionRead("auth-cache-on", cacheOn);
  const sessionRefillHit = await sessionRead("auth-cache-on", cacheOn);
  await call("off", { op: "session-revoke", userId: cacheUser, token: cacheSessionToken }, cacheOn);
  const sessionAfterRevoke = await sessionRead("auth-cache-on", cacheOn);
  const sessionOnDelta = sessionDelta(await sessionFlushed(), sessionOffCounts);
  check(
    "session local cache on: a valid answer is cached, and a check inside the TTL does not ask the account object",
    sessionFill.valid === true &&
      sessionFill.objectCalls === 1 &&
      sessionHit.valid === true &&
      sessionHit.objectCalls === 0 &&
      sessionExpiredHit.valid === true &&
      sessionExpiredHit.objectCalls === 0 &&
      sessionRefillHit.valid === true &&
      sessionRefillHit.objectCalls === 0,
    { fill: sessionFill, hit: sessionHit, expiredHit: sessionExpiredHit, refillHit: sessionRefillHit },
  );
  check(
    "session local cache on: after the TTL the cached answer is not used, and the check asks the account object",
    sessionExpired.valid === true && sessionExpired.objectCalls === 1,
    { expired: sessionExpired },
  );
  check(
    "session local cache on: a user change purges the cached answers of the user, and the next check gets the new name",
    sessionAfterRename.valid === true &&
      sessionAfterRename.objectCalls === 1 &&
      sessionAfterRename.name === "cache-user-renamed" &&
      sessionRefill.objectCalls === 1,
    { afterRename: sessionAfterRename, refill: sessionRefill },
  );
  check(
    "session local cache on: a session revoke purges the cached answer, and the next check is refused",
    sessionAfterRevoke.valid === false && sessionAfterRevoke.objectCalls === 1,
    { afterRevoke: sessionAfterRevoke },
  );
  check(
    "session local cache on: the counters name each cache hit (3) and miss (5)",
    sessionOnDelta["cache.hit"] === 3 &&
      sessionOnDelta["cache.miss"] === 5 &&
      sessionOnDelta["read.valid"] === 4 &&
      sessionOnDelta["read.fallback.invalid"] === 1,
    { counts: sessionOnDelta },
  );
  const readSummary = (result: ProbeResult) => ({ valid: result.valid, objectCalls: result.objectCalls });
  report.localCache.session = {
    off: sessionOffDelta,
    on: sessionOnDelta,
    reads: {
      offFill: readSummary(sessionOffFill),
      offAgain: readSummary(sessionOffAgain),
      fill: readSummary(sessionFill),
      hit: readSummary(sessionHit),
      expired: readSummary(sessionExpired),
      expiredHit: readSummary(sessionExpiredHit),
      afterRename: readSummary(sessionAfterRename),
      refill: readSummary(sessionRefill),
      refillHit: readSummary(sessionRefillHit),
      afterRevoke: readSummary(sessionAfterRevoke),
    },
  };

  await call("off", {
    op: "inject",
    sql: "INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 1)",
    binds: [CUT_USER, `email:${CUT_USER}@example.test`, `${CUT_USER}@example.test`, CUT_USER],
  });
  for (const hostId of CUT_HOSTS) {
    await seedHost(hostId);
    await call("off", {
      op: "inject",
      sql: "INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at) VALUES (?, ?, ?, 'member', 'active', 1, 1)",
      binds: [`${hostId}:${CUT_USER}`, hostId, CUT_USER],
    });
    await call("off", {
      op: "inject",
      sql: "INSERT INTO remote_sessions(session_id, host_id, user_id, membership_id, started_at, expires_at, auth_session_hash) VALUES (?, ?, ?, ?, 1, ?, ?)",
      binds: [`s-${hostId}`, hostId, CUT_USER, `${hostId}:${CUT_USER}`, FAR_FUTURE, tokenHash(signInToken(CUT_USER))],
    });
  }
  const cutBase = (await call("shadow", { op: "counters" })).counts ?? {};
  const cutEnded = await call("shadow", { op: "end-user-sessions", userId: CUT_USER }, CUT_OPTIONS);
  const cutQueued = await call("shadow", { op: "counters" });
  const unequalCopies = async () => {
    const unequal: string[] = [];
    for (const hostId of CUT_HOSTS) if ((await truth(hostId, "slow")).equal !== true) unequal.push(hostId);
    return unequal;
  };
  const unequalBeforeRetry = await unequalCopies();
  clock.now += RETRY_WAIT_MS;
  const cutRetried = await call("shadow", { op: "retry" }, { object: "slow" });
  const unequalAfterRetry = await unequalCopies();
  const queuedCutHosts = (cutQueued.pending ?? []).map((row) => row.host_id).filter((id) => CUT_HOSTS.includes(id));
  const cutCounts = Object.fromEntries(
    Object.entries(cutQueued.counts ?? {})
      .map(([kind, count]): [string, number] => [kind, count - (cutBase[kind] ?? 0)])
      .filter(([, count]) => count !== 0),
  );
  check(
    "lane cut: a sync round that runs past its limit sends each of its hosts to the outbox before the platform cuts the background work",
    cutEnded.ok &&
      [...queuedCutHosts].sort().join(",") === CUT_HOSTS.join(",") &&
      cutCounts["sync.timeout"] === CUT_HOSTS.length,
    { ended: { ok: cutEnded.ok, code: cutEnded.code }, queued: queuedCutHosts, counts: cutCounts, unequalBeforeRetry },
  );
  check(
    "lane cut: the outbox retry copies each host of the cut round, so the sweep has nothing to repair",
    unequalAfterRetry.length === 0 && (cutRetried.pending ?? []).every((row) => !CUT_HOSTS.includes(row.host_id)),
    { unequalAfterRetry, pending: cutRetried.pending },
  );
  report.laneCut = { queued: queuedCutHosts, counts: cutCounts, unequalBeforeRetry, unequalAfterRetry };
} finally {
  await worker.stop();
}

const passed = steps.every((step) => step.passed);
await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, ...report, steps }, null, 2)}\n`);
for (const step of steps) console.log(`${step.passed ? "PASS" : "FAIL"} ${step.name}`);
console.log(`Report: ${join(OUT, "report.json")}`);
if (!passed) process.exitCode = 1;

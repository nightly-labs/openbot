import { execFile } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { type Unstable_DevWorker, unstable_dev } from "wrangler";
import type { ListMode, ListProbeRequest, ListProbeResult } from "./extension-sign-in-list-worker";

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, "../../..");
const APP = join(ROOT, "apps", "auth-api");
const PROBE_WORKER = join(APP, "scripts", "extension-sign-in-list-worker.ts");
const MIGRATIONS = join(APP, "migrations");
const WRANGLER = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");
const OUT = join(ROOT, ".openbot-build", "extension-sign-in-list");
const USERS = ["legacy", "alice", "bob", "carol", "dave", "erin", "frank", "grace", "hank", "ivan"] as const;
const FRESH_MS = 60_000;
const LATER_MS = 10 * 60_000;
const STORED_MS = 24 * 60 * 60_000;
const BEFORE_EXPIRY_MS = 20_000;
const AFTER_EXPIRY_MS = 10_000;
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

const steps: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  steps.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
  console.log(`${passed ? "ok" : "FAIL"} ${name}${passed ? "" : ` ${JSON.stringify(detail ?? null)}`}`);
}

function quote(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

function seedSql(): string {
  return USERS.map(
    (userId) =>
      `INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (${quote(userId)}, ${quote(`email:${userId}@example.test`)}, ${quote(`${userId}@example.test`)}, ${quote(userId)}, 1, 1);`,
  ).join("\n");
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
      name: "extension-sign-in-list-e2e",
      main: PROBE_WORKER,
      compatibility_date: "2026-08-18",
      compatibility_flags: ["nodejs_compat"],
      d1_databases: [
        {
          binding: "DB",
          database_name: "openbot-auth",
          database_id: "extension-sign-in-list-e2e",
          migrations_dir: MIGRATIONS,
        },
      ],
      durable_objects: { bindings: [{ name: "ACCOUNT_LIVE", class_name: "MeasuredAccountLive" }] },
      migrations: [{ tag: "account-live-v1", new_sqlite_classes: ["MeasuredAccountLive"] }],
      ratelimits: RATE_LIMITERS.map((binding, index) => ({
        name: binding,
        namespace_id: String(9_400 + index),
        simple: { limit: 100_000, period: 60 },
      })),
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

const transcript: { request: ListProbeRequest; result: ListProbeResult }[] = [];
let sourceIps = 0;

const worker = await startProbe();

async function probe(request: ListProbeRequest): Promise<ListProbeResult> {
  const response = await worker.fetch("http://probe/__probe", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(request),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Probe failed with ${response.status}: ${text.slice(0, 2_000)}`);
  const result: ListProbeResult = JSON.parse(text);
  transcript.push({ request, result });
  return result;
}

async function list(mode: ListMode, userId: string, offsetMs = 0, bookmark: string | null = null) {
  const result = await probe({ op: "list", mode, userId, offsetMs, bookmark });
  const value = result.listed;
  return { queries: result.queries, ids: value?.requests.map((request) => request.id) ?? [], value, result };
}

async function rowsWritten(userId: string): Promise<number> {
  return (await probe({ op: "writes", userId })).rowsWritten ?? -1;
}

async function evict(userId: string): Promise<boolean> {
  return (await probe({ op: "evict", userId })).evicted === true;
}

async function start(mode: ListMode, userId: string, notice = true) {
  sourceIps += 1;
  const result = await probe({
    op: "start",
    mode,
    offsetMs: 0,
    email: `${userId}@example.test`,
    sourceIp: `198.51.100.${sourceIps}`,
    notice,
  });
  const started = result.started;
  if (!started) throw new Error(`start failed: ${result.error ?? "no value"}`);
  return { ...started, bookmark: result.bookmark };
}

function reads(result: ListProbeResult, primary: number, replica: number): boolean {
  return result.primary === primary && result.replica === replica;
}

async function newestId(userId: string): Promise<string> {
  const { ids } = await list("off", userId);
  const [id] = ids;
  if (!id) throw new Error(`no pending request for ${userId}`);
  return id;
}

function sameIds(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index]);
}

try {
  const legacyEmpty = await list("off", "legacy");
  check("off: an empty list reads D1 once", legacyEmpty.queries === 1 && legacyEmpty.ids.length === 0, legacyEmpty);
  check("off: the list read goes to a replica", reads(legacyEmpty.result, 0, 1), legacyEmpty.result);
  const legacyAgain = await list("off", "legacy");
  check("off: each empty list reads D1 again", legacyAgain.queries === 1 && legacyAgain.ids.length === 0, legacyAgain);
  await start("off", "legacy");
  const legacyPending = await list("off", "legacy");
  check("off: a new request shows", legacyPending.queries === 1 && legacyPending.ids.length === 1, legacyPending);
  const legacyRepeat = await list("off", "legacy");
  check(
    "off: the next list reads D1 again",
    legacyRepeat.queries === 1 && sameIds(legacyRepeat.ids, legacyPending.ids),
    legacyRepeat,
  );
  check(
    "off: the list keeps its wire shape",
    JSON.stringify(Object.keys(legacyPending.value ?? {})) === JSON.stringify(["requests", "snoozedUntil"]) &&
      JSON.stringify(Object.keys(legacyPending.value?.requests[0] ?? {})) ===
        JSON.stringify(["id", "choices", "platform", "createdAt", "expiresAt"]),
    legacyPending.value,
  );

  const cold = await list("object", "alice");
  check("on: the first list reads D1 once", cold.queries === 1 && cold.ids.length === 0, cold);
  check("on without the list cut: a miss reads the primary", reads(cold.result, 1, 0), cold.result);
  const warm = [await list("object", "alice"), await list("object", "alice"), await list("object", "alice")];
  check(
    "on: an empty list then reads D1 0 times",
    warm.every((listed) => listed.queries === 0 && listed.ids.length === 0 && listed.value?.snoozedUntil === null),
    warm,
  );

  const approved = await start("object", "alice");
  const approvedId = await newestId("alice");
  const shown = await list("object", "alice");
  check("on: a new request shows at once after create", sameIds(shown.ids, [approvedId]), shown);
  const shownAgain = await list("object", "alice");
  check(
    "on: the pending list then reads D1 0 times",
    shownAgain.queries === 0 && sameIds(shownAgain.ids, [approvedId]),
    shownAgain,
  );
  check(
    "on: the cached list is the same as the D1 list",
    JSON.stringify(shownAgain.value) === JSON.stringify((await list("off", "alice")).value),
    shownAgain.value,
  );
  const answer = await probe({
    op: "answer",
    mode: "object",
    offsetMs: 0,
    userId: "alice",
    id: approvedId,
    number: approved.number,
  });
  check("on: approve succeeds", answer.answered?.status === "approved", answer);
  check("on: the list right after approve has no request", answer.listedAfter?.requests.length === 0, answer);
  const afterApprove = await list("object", "alice");
  check("on: approve removes the request", afterApprove.ids.length === 0, afterApprove);
  const afterApproveAgain = await list("object", "alice");
  check(
    "on: after approve the empty list reads D1 0 times",
    afterApproveAgain.queries === 0 && afterApproveAgain.ids.length === 0,
    afterApproveAgain,
  );

  await start("object", "alice");
  const deniedId = await newestId("alice");
  const beforeDeny = await list("object", "alice");
  check("on: a second request shows at once", sameIds(beforeDeny.ids, [deniedId]), beforeDeny);
  const deny = await probe({ op: "deny", mode: "object", offsetMs: 0, userId: "alice", id: deniedId, snooze: null });
  check("on: deny succeeds", deny.error === undefined, deny);
  check("on: the list right after deny has no request", deny.listedAfter?.requests.length === 0, deny);
  const afterDeny = await list("object", "alice");
  check("on: deny removes the request", afterDeny.ids.length === 0, afterDeny);
  const afterDenyAgain = await list("object", "alice");
  check("on: after deny the empty list reads D1 0 times", afterDenyAgain.queries === 0, afterDenyAgain);

  const expiring = await start("object", "alice");
  const expiringId = await newestId("alice");
  const nearExpiryMs = expiring.expiresAt - Date.now() - BEFORE_EXPIRY_MS;
  const pastExpiryMs = expiring.expiresAt - Date.now() + AFTER_EXPIRY_MS;
  const nearExpiry = await list("object", "alice", nearExpiryMs);
  check(
    "on: a request near its expiry still shows",
    nearExpiry.queries === 1 && sameIds(nearExpiry.ids, [expiringId]),
    nearExpiry,
  );
  const pastExpiry = await list("object", "alice", pastExpiryMs);
  check(
    "on: expiry removes the request with 0 D1 reads",
    pastExpiry.queries === 0 && pastExpiry.ids.length === 0,
    pastExpiry,
  );
  const longAfter = await list("object", "alice", pastExpiryMs + FRESH_MS);
  check(
    "on: after the cache time the list reads D1 again",
    longAfter.queries === 1 && longAfter.ids.length === 0,
    longAfter,
  );

  await start("object", "bob");
  const snoozedId = await newestId("bob");
  await list("object", "bob");
  const snooze = await probe({ op: "deny", mode: "object", offsetMs: 0, userId: "bob", id: snoozedId, snooze: "1h" });
  const snoozedUntil = snooze.denied?.snoozedUntil ?? null;
  check(
    "on: the list right after a snooze shows the snooze",
    snoozedUntil !== null && snooze.listedAfter?.snoozedUntil === snoozedUntil,
    snooze,
  );
  const snoozed = await list("object", "bob");
  check(
    "on: a snooze shows in the list",
    snoozed.ids.length === 0 && snoozedUntil !== null && snoozed.value?.snoozedUntil === snoozedUntil,
    { snooze, snoozed },
  );
  const snoozedAgain = await list("object", "bob");
  check(
    "on: the snoozed list reads D1 0 times",
    snoozedAgain.queries === 0 && snoozedAgain.value?.snoozedUntil === snoozedUntil,
    snoozedAgain,
  );
  const unsnooze = await probe({ op: "unsnooze", mode: "object", offsetMs: 0, userId: "bob" });
  check(
    "on: the list right after unsnooze has no snooze",
    unsnooze.listedAfter !== undefined && unsnooze.listedAfter.snoozedUntil === null,
    unsnooze,
  );
  const unsnoozed = await list("object", "bob");
  check("on: unsnooze clears the snooze", unsnoozed.value?.snoozedUntil === null, unsnoozed);

  await list("object", "carol");
  await start("object", "carol", false);
  const missedId = await newestId("carol");
  const missed = await list("object", "carol");
  check(
    "on: a missed notice keeps the old list only inside the cache time",
    missed.queries === 0 && missed.ids.length === 0,
    missed,
  );
  const repaired = await list("object", "carol", FRESH_MS);
  check(
    "on: after the cache time the missed request shows",
    repaired.queries === 1 && sameIds(repaired.ids, [missedId]),
    repaired,
  );

  const replicaCold = await list("replica", "dave");
  check(
    "list cut: a first list (object miss) makes 0 primary reads and 1 replica read",
    reads(replicaCold.result, 0, 1) && replicaCold.ids.length === 0,
    replicaCold,
  );
  const replicaWarm = await list("replica", "dave");
  check("list cut: the next list reads D1 0 times", replicaWarm.queries === 0, replicaWarm);
  const daveApproved = await start("replica", "dave");
  check("list cut: a create gives a D1 bookmark", daveApproved.bookmark !== null, daveApproved);
  const daveApprovedId = await newestId("dave");
  const daveShown = await list("replica", "dave");
  check(
    "list cut: a request created just before shows at once, with 0 primary reads",
    sameIds(daveShown.ids, [daveApprovedId]) && reads(daveShown.result, 0, 1),
    daveShown,
  );
  check(
    "list cut: the miss read starts at the bookmark of the create",
    daveShown.result.sessions.length === 1 && daveShown.result.sessions[0] === daveApproved.bookmark,
    { create: daveApproved.bookmark, sessions: daveShown.result.sessions },
  );
  const daveShownAgain = await list("replica", "dave");
  check(
    "list cut: the pending list then reads D1 0 times",
    daveShownAgain.queries === 0 && sameIds(daveShownAgain.ids, [daveApprovedId]),
    daveShownAgain,
  );
  const daveAnswer = await probe({
    op: "answer",
    mode: "replica",
    offsetMs: 0,
    userId: "dave",
    id: daveApprovedId,
    number: daveApproved.number,
  });
  check("list cut: approve succeeds", daveAnswer.answered?.status === "approved", daveAnswer);
  check(
    "list cut: the list right after approve has no request and makes 0 primary reads",
    daveAnswer.listedAfter?.requests.length === 0 &&
      daveAnswer.listedAfterReads?.primary === 0 &&
      daveAnswer.listedAfterReads.replica === 1,
    daveAnswer,
  );
  const daveAfterApprove = await list("replica", "dave");
  check(
    "list cut: approve removes the request with 0 D1 reads",
    daveAfterApprove.ids.length === 0 && daveAfterApprove.queries === 0,
    daveAfterApprove,
  );
  await start("replica", "dave");
  const daveDeniedId = await newestId("dave");
  const daveBeforeDeny = await list("replica", "dave");
  check(
    "list cut: a second request shows at once with 0 primary reads",
    sameIds(daveBeforeDeny.ids, [daveDeniedId]) && daveBeforeDeny.result.primary === 0,
    daveBeforeDeny,
  );
  const daveDeny = await probe({
    op: "deny",
    mode: "replica",
    offsetMs: 0,
    userId: "dave",
    id: daveDeniedId,
    snooze: null,
  });
  check(
    "list cut: the list right after deny has no request",
    daveDeny.listedAfter?.requests.length === 0 && daveDeny.listedAfterReads?.primary === 0,
    daveDeny,
  );
  const daveExpiring = await start("replica", "dave");
  const daveExpiringId = await newestId("dave");
  const daveNearExpiry = await list("replica", "dave", daveExpiring.expiresAt - Date.now() - BEFORE_EXPIRY_MS);
  check(
    "list cut: a request near its expiry still shows, with 0 primary reads",
    sameIds(daveNearExpiry.ids, [daveExpiringId]) && reads(daveNearExpiry.result, 0, 1),
    daveNearExpiry,
  );
  const davePastExpiryMs = daveExpiring.expiresAt - Date.now() + AFTER_EXPIRY_MS;
  const davePastExpiry = await list("replica", "dave", davePastExpiryMs);
  check(
    "list cut: expiry removes the request with 0 D1 reads",
    davePastExpiry.queries === 0 && davePastExpiry.ids.length === 0,
    davePastExpiry,
  );
  const daveLongAfter = await list("replica", "dave", davePastExpiryMs + FRESH_MS);
  check(
    "list cut: after the cache time the list reads a replica, not the primary",
    reads(daveLongAfter.result, 0, 1) && daveLongAfter.ids.length === 0,
    daveLongAfter,
  );

  const erinStarted = await start("replica", "erin", false);
  const erinId = await newestId("erin");
  const erinShown = await list("replica", "erin", 0, erinStarted.bookmark);
  check(
    "list cut: with no object bookmark the miss read starts at the client bookmark",
    sameIds(erinShown.ids, [erinId]) &&
      reads(erinShown.result, 0, 1) &&
      erinShown.result.sessions[0] === erinStarted.bookmark,
    erinShown,
  );

  const ivanCold = await list("object", "ivan");
  const ivanWarm = await list("object", "ivan");
  const ivanEvicted = await evict("ivan");
  const ivanAfterEvict = await list("object", "ivan");
  check(
    "object: an eviction loses the list, and the next list reads D1 again",
    ivanCold.queries === 1 && ivanWarm.queries === 0 && ivanEvicted && ivanAfterEvict.queries === 1,
    { ivanCold, ivanWarm, ivanEvicted, ivanAfterEvict },
  );
  const ivanLater = await list("object", "ivan", LATER_MS);
  check("object: a list 10 min later reads D1 again", ivanLater.queries === 1, ivanLater);

  const frankCold = await list("store", "frank");
  check(
    "store: the first list reads a replica once",
    reads(frankCold.result, 0, 1) && frankCold.ids.length === 0,
    frankCold,
  );
  const frankFirstRows = await rowsWritten("frank");
  check("store: the first empty list writes 3 object rows (table and 1 row)", frankFirstRows === 3, frankFirstRows);
  const frankLater = await list("store", "frank", LATER_MS);
  const frankLate = await list("store", "frank", STORED_MS - FRESH_MS);
  check(
    "store: the empty list 10 min and 23 h later reads D1 0 times",
    frankLater.queries === 0 && frankLater.ids.length === 0 && frankLate.queries === 0 && frankLate.ids.length === 0,
    { frankLater, frankLate },
  );
  const frankHitRows = await rowsWritten("frank");
  check("store: a list from the stored list writes 0 object rows", frankHitRows === frankFirstRows, frankHitRows);
  const frankEvicted = await evict("frank");
  const frankAfterEvict = await list("store", "frank", LATER_MS);
  check(
    "store: the empty list stays after an eviction (0 D1 reads)",
    frankEvicted && frankAfterEvict.queries === 0 && frankAfterEvict.ids.length === 0,
    { frankEvicted, frankAfterEvict },
  );
  const frankAfterEvictRows = await rowsWritten("frank");
  check("store: a list after an eviction writes 0 object rows", frankAfterEvictRows === 0, frankAfterEvictRows);

  const frankApproved = await start("store", "frank");
  const frankApprovedId = await newestId("frank");
  const frankNoticeRows = await rowsWritten("frank");
  check("store: a notice writes 1 object row", frankNoticeRows === 1, frankNoticeRows);
  const frankShown = await list("store", "frank");
  check(
    "store: a new request shows at once after create, with 0 primary reads",
    sameIds(frankShown.ids, [frankApprovedId]) && reads(frankShown.result, 0, 1),
    frankShown,
  );
  check(
    "store: the miss read starts at the bookmark of the create",
    frankShown.result.sessions[0] === frankApproved.bookmark,
    { create: frankApproved.bookmark, sessions: frankShown.result.sessions },
  );
  const frankShownRows = await rowsWritten("frank");
  check("store: a list with a request writes 0 object rows", frankShownRows === frankNoticeRows, frankShownRows);
  const frankPendingEvicted = await evict("frank");
  const frankPendingAfterEvict = await list("store", "frank");
  check(
    "store: a list with a request is not kept after an eviction",
    frankPendingEvicted &&
      frankPendingAfterEvict.queries === 1 &&
      sameIds(frankPendingAfterEvict.ids, [frankApprovedId]),
    frankPendingAfterEvict,
  );
  check(
    "store: after an eviction the miss read starts at the stored notice bookmark",
    frankPendingAfterEvict.result.sessions[0] === frankApproved.bookmark,
    { create: frankApproved.bookmark, sessions: frankPendingAfterEvict.result.sessions },
  );
  const frankAnswer = await probe({
    op: "answer",
    mode: "store",
    offsetMs: 0,
    userId: "frank",
    id: frankApprovedId,
    number: frankApproved.number,
  });
  check(
    "store: the list right after approve has no request",
    frankAnswer.answered?.status === "approved" && frankAnswer.listedAfter?.requests.length === 0,
    frankAnswer,
  );
  const frankAfterApprove = await list("store", "frank", LATER_MS);
  check(
    "store: after approve the empty list 10 min later reads D1 0 times",
    frankAfterApprove.queries === 0 && frankAfterApprove.ids.length === 0,
    frankAfterApprove,
  );

  const frankLost = await start("store", "frank", false);
  const frankLostId = await newestId("frank");
  const frankHidden = await list("store", "frank");
  check(
    "store: a lost notice keeps the old empty list until the next poll",
    frankHidden.queries === 0 && frankHidden.ids.length === 0,
    frankHidden,
  );
  const frankPolled = await probe({ op: "poll", mode: "store", offsetMs: 0, pollToken: frankLost.pollToken });
  check("store: the poll of the request is pending", frankPolled.polled?.status === "pending", frankPolled);
  const frankRepaired = await list("store", "frank");
  check(
    "store: after the poll the request shows",
    frankRepaired.queries === 1 && sameIds(frankRepaired.ids, [frankLostId]),
    frankRepaired,
  );
  const frankPollRows = await rowsWritten("frank");
  await probe({ op: "poll", mode: "store", offsetMs: 0, pollToken: frankLost.pollToken });
  const frankPolledAgain = await list("store", "frank");
  check(
    "store: a poll does not clear a list that shows the request",
    frankPolledAgain.queries === 0 && sameIds(frankPolledAgain.ids, [frankLostId]),
    frankPolledAgain,
  );
  const frankPollAgainRows = await rowsWritten("frank");
  check("store: that poll writes 0 object rows", frankPollAgainRows === frankPollRows, {
    frankPollRows,
    frankPollAgainRows,
  });
  const frankLostDeny = await probe({
    op: "deny",
    mode: "store",
    offsetMs: 0,
    userId: "frank",
    id: frankLostId,
    snooze: null,
  });
  check("store: the list right after deny has no request", frankLostDeny.listedAfter?.requests.length === 0, {
    frankLostDeny,
  });
  const frankMaxAge = await list("store", "frank", STORED_MS + FRESH_MS);
  check(
    "store: after 24 h the empty list reads D1 again",
    frankMaxAge.queries === 1 && frankMaxAge.ids.length === 0,
    frankMaxAge,
  );

  await start("store", "grace");
  const graceId = await newestId("grace");
  await list("store", "grace");
  const graceSnooze = await probe({
    op: "deny",
    mode: "store",
    offsetMs: 0,
    userId: "grace",
    id: graceId,
    snooze: "1h",
  });
  const graceSnoozedUntil = graceSnooze.denied?.snoozedUntil ?? null;
  check(
    "store: the list right after a snooze shows the snooze",
    graceSnoozedUntil !== null && graceSnooze.listedAfter?.snoozedUntil === graceSnoozedUntil,
    graceSnooze,
  );
  const graceSnoozedLater = await list("store", "grace", 2 * FRESH_MS);
  check(
    "store: a snoozed list is kept only for the cache time",
    graceSnoozedLater.queries === 1 && graceSnoozedLater.value?.snoozedUntil === graceSnoozedUntil,
    graceSnoozedLater,
  );
  const graceUnsnooze = await probe({ op: "unsnooze", mode: "store", offsetMs: 0, userId: "grace" });
  check(
    "store: the list right after unsnooze has no snooze",
    graceUnsnooze.listedAfter?.snoozedUntil === null,
    graceUnsnooze,
  );
  const graceLater = await list("store", "grace", LATER_MS);
  check(
    "store: after unsnooze the empty list 10 min later reads D1 0 times",
    graceLater.queries === 0 && graceLater.value?.snoozedUntil === null,
    graceLater,
  );

  const hankCold = await list("object", "hank");
  const hankLost = await start("object", "hank", false);
  await probe({ op: "poll", mode: "object", offsetMs: 0, pollToken: hankLost.pollToken });
  const hankHidden = await list("object", "hank");
  check(
    "object: without the store a poll does not change the list",
    hankCold.queries === 1 && hankHidden.queries === 0 && hankHidden.ids.length === 0,
    hankHidden,
  );

  const stale = await probe({ op: "stale-remember", userId: "legacy" });
  check("on: a list read before a notice is not kept", stale.remembered === false, stale);

  for (const userId of ["alice", "bob", "carol", "dave", "erin"]) {
    const writes = await probe({ op: "writes", userId });
    check(`on: the list cache writes 0 object rows for ${userId}`, writes.rowsWritten === 0, writes);
  }
} catch (error) {
  check("run completed", false, error instanceof Error ? error.message : String(error));
} finally {
  await worker.stop();
}

await mkdir(OUT, { recursive: true });
const passed = steps.every((step) => step.passed);
await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, steps, transcript }, null, 2)}\n`);
console.log(
  `${passed ? "PASS" : "FAIL"} extension sign-in list (${steps.length} checks), report ${join(OUT, "report.json")}`,
);
process.exitCode = passed ? 0 : 1;

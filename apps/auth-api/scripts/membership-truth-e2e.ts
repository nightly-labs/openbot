import { execFile } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { type Unstable_DevWorker, unstable_dev } from "wrangler";
import type { HostTruthMembershipAnswer } from "../src/server/host-truth-object";
import type { ProbeObjectState, ProbeOptions, ProbeRequest } from "./membership-truth-worker";

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, "../../..");
const APP = join(ROOT, "apps", "auth-api");
const OUT = join(ROOT, ".openbot-build", "membership-truth");
const MIGRATIONS = join(APP, "migrations");
const ENTRY = join(APP, "scripts", "membership-truth-worker.ts");
const WRANGLER = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");
const FAR_FUTURE = 4_102_444_800_000;
const ANSWER_MAX_AGE_MS = 60_000;
const ROLE_CHECK_SQL = /FROM remote_memberships WHERE host_id = \? AND user_id = \? AND status = 'active' LIMIT 1/;

interface D1Call {
  session: string;
  sql: string;
}

interface ProbeResult {
  ok: boolean;
  code?: string;
  status?: number;
  retryAfter?: string | null;
  token?: string;
  object?: ProbeObjectState;
  counts?: Record<string, number>;
  copied?: HostTruthMembershipAnswer;
  d1: D1Call[];
  backgroundD1: D1Call[];
}

const steps: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  steps.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

const USERS = ["owner", "a", "b", "c", "d", "e"] as const;
const MEMBERS = ["owner", "a", "b", "c", "d"] as const;
const HOSTS = ["h-off", "h-compare", "h-read", "h-change", "h-invite", "h-down", "h-delete"] as const;
const membershipId = (hostId: string, userId: string) => `${hostId}:${userId}`;

function seedSql(): string {
  const quote = (value: string) => `'${value.replaceAll("'", "''")}'`;
  const rows = USERS.map(
    (userId) =>
      `INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (${quote(userId)}, ${quote(`email:${userId}@example.test`)}, ${quote(`${userId}@example.test`)}, ${quote(userId)}, 1, 1);`,
  );
  for (const hostId of HOSTS) {
    rows.push(
      `INSERT INTO remote_hosts(host_id, owner_user_id, name, machine_token_hash, device_public_key, auth_epoch, created_at, updated_at) VALUES (${quote(hostId)}, 'owner', ${quote(hostId)}, ${quote(`hash-${hostId}`)}, ${quote(`key-${hostId}`)}, 1, 1, 1);`,
    );
    for (const userId of MEMBERS) {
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

async function startProbe(vars: Record<string, string>) {
  const work = join(OUT, "probe");
  await mkdir(work, { recursive: true });
  const state = join(work, "state");
  const config = join(work, "wrangler.jsonc");
  await writeFile(
    config,
    JSON.stringify({
      name: "membership-truth",
      main: ENTRY,
      compatibility_date: "2026-08-18",
      compatibility_flags: ["nodejs_compat"],
      define: { "import.meta.env.PROD": "false", "import.meta.env.DEV": "true", "import.meta.env.SSR": "true" },
      d1_databases: [
        { binding: "DB", database_name: "openbot-auth", database_id: "membership-truth", migrations_dir: MIGRATIONS },
      ],
      durable_objects: {
        bindings: [
          { name: "HOST_STATE", class_name: "MembershipHostState" },
          { name: "DOWN_HOST_STATE", class_name: "DownMembershipHostState" },
        ],
      },
      migrations: [
        { tag: "membership-truth-v1", new_sqlite_classes: ["MembershipHostState", "DownMembershipHostState"] },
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

const roleChecks = (result: ProbeResult) => result.d1.filter((call) => ROLE_CHECK_SQL.test(call.sql)).length;

const summary = (result: ProbeResult) => ({
  ok: result.ok,
  code: result.code,
  status: result.status,
  retryAfter: result.retryAfter,
  roleChecksD1: roleChecks(result),
  copied: result.copied,
  d1: result.d1.map((call) => `${call.session}: ${call.sql.slice(0, 140)}`),
});

const denied = (result: ProbeResult) => !result.ok && result.status === 403;
const unavailable = (result: ProbeResult) => !result.ok && result.status === 503 && result.retryAfter === "5";

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const worker = await startProbe(await ticketKeys());
const call = caller(worker);
const OFF: ProbeOptions = { mode: "off", object: "object" };
const COMPARE: ProbeOptions = { mode: "compare", object: "object" };
const READ: ProbeOptions = { mode: "read", object: "object" };
const DOWN: ProbeOptions = { mode: "read", object: "down" };

const listMembers = (options: ProbeOptions, userId: string, hostId: string) =>
  call(options, { op: "list-members", userId, hostId });
const listInvites = (options: ProbeOptions, userId: string, hostId: string) =>
  call(options, { op: "list-invites", userId, hostId });
const assertOwner = (options: ProbeOptions, userId: string, hostId: string) =>
  call(options, { op: "assert-owner", userId, hostId });
const change = (
  options: ProbeOptions,
  hostId: string,
  userId: string,
  edit: { role?: "admin" | "member"; revoke?: boolean },
) =>
  call(options, {
    op: "change",
    actor: "owner",
    hostId,
    membershipId: membershipId(hostId, userId),
    ...edit,
    copiedFor: { hostId, userId },
  });
const copiedRole = (result: ProbeResult) =>
  result.copied?.state === "valid" ? (result.copied.membership?.role ?? "none") : (result.copied?.state ?? "unknown");

async function objectState(hostId: string): Promise<ProbeObjectState> {
  const result = await call(OFF, { op: "object", hostId });
  if (!result.object) throw new Error(`No object state for ${hostId}.`);
  return result.object;
}

try {
  const offBefore = await objectState("h-off");
  const offOwner = await assertOwner(OFF, "owner", "h-off");
  const offMembers = await listMembers(OFF, "a", "h-off");
  const offStranger = await listMembers(OFF, "e", "h-off");
  const offAfter = await objectState("h-off");
  check(
    "off: each role check reads D1 one time as before and does not ask the object",
    offOwner.ok &&
      offMembers.ok &&
      denied(offStranger) &&
      roleChecks(offOwner) === 1 &&
      offOwner.d1.length === 1 &&
      roleChecks(offMembers) === 1 &&
      offAfter.membershipReads === offBefore.membershipReads,
    {
      owner: summary(offOwner),
      members: summary(offMembers),
      stranger: summary(offStranger),
      objectReads: offAfter.membershipReads - offBefore.membershipReads,
    },
  );

  const offRemoved = await change(OFF, "h-off", "b", { revoke: true });
  const offRemovedRead = await listMembers(OFF, "b", "h-off");
  check("off: a removed member loses access at once", offRemoved.ok && denied(offRemovedRead), {
    remove: summary(offRemoved),
    read: summary(offRemovedRead),
  });

  const compareUnsynced = await assertOwner(COMPARE, "owner", "h-compare");
  const compareSync = await change(COMPARE, "h-compare", "d", { role: "admin" });
  const compareBefore = await objectState("h-compare");
  const compareSame = await listMembers(COMPARE, "a", "h-compare");
  const compareOwner = await assertOwner(COMPARE, "owner", "h-compare");
  await call(OFF, { op: "set-role-d1", membershipId: membershipId("h-compare", "a"), role: "admin" });
  const compareDiff = await listInvites(COMPARE, "a", "h-compare");
  const revokedAt = Date.now();
  await call(OFF, { op: "revoke-d1", membershipId: membershipId("h-compare", "b"), revokedAt });
  const compareExtraNew = await listMembers(COMPARE, "b", "h-compare");
  await call(OFF, { op: "revoke-d1", membershipId: membershipId("h-compare", "c"), revokedAt: revokedAt - 120_000 });
  const compareExtra = await listMembers(COMPARE, "c", "h-compare");
  await call(OFF, { op: "add-d1", hostId: "h-compare", userId: "e", updatedAt: Date.now() });
  const compareMissingNew = await listMembers(COMPARE, "e", "h-compare");
  await call(OFF, { op: "add-d1", hostId: "h-compare", userId: "e", updatedAt: Date.now() - 120_000 });
  const compareMissing = await listMembers(COMPARE, "e", "h-compare");
  const compareAfter = await objectState("h-compare");
  const counts = (await call(OFF, { op: "flush-counts" })).counts ?? {};
  check(
    "compare: the answer and the D1 role checks stay as in off, the object is asked, the counter sink gets the differences, a recent removal counts as extra.new, and a recent add counts as missing.new",
    compareUnsynced.ok &&
      compareSync.ok &&
      compareSame.ok &&
      compareOwner.ok &&
      compareDiff.ok &&
      roleChecks(compareSame) === 1 &&
      roleChecks(compareOwner) === 1 &&
      compareOwner.d1.length === 1 &&
      roleChecks(compareDiff) === 1 &&
      denied(compareExtraNew) &&
      denied(compareExtra) &&
      compareMissingNew.ok &&
      compareMissing.ok &&
      compareAfter.membershipReads - compareBefore.membershipReads === 7 &&
      compareAfter.rowsWritten === compareBefore.rowsWritten &&
      (counts["membership.compare.unsynced"] ?? 0) >= 1 &&
      (counts["membership.compare.same"] ?? 0) >= 2 &&
      (counts["membership.compare.diff.role"] ?? 0) >= 1 &&
      (counts["membership.compare.extra.new"] ?? 0) >= 1 &&
      (counts["membership.compare.extra"] ?? 0) >= 1 &&
      (counts["membership.compare.missing.new"] ?? 0) >= 1 &&
      (counts["membership.compare.missing"] ?? 0) >= 1,
    {
      sameMembers: summary(compareSame),
      sameOwner: summary(compareOwner),
      differentRole: summary(compareDiff),
      removedNow: summary(compareExtraNew),
      removedBefore: summary(compareExtra),
      addedNow: summary(compareMissingNew),
      addedBefore: summary(compareMissing),
      objectReads: compareAfter.membershipReads - compareBefore.membershipReads,
      objectRowsWritten: compareAfter.rowsWritten - compareBefore.rowsWritten,
      counts,
    },
  );

  const readFirst = await assertOwner(READ, "owner", "h-read");
  const readBefore = await objectState("h-read");
  const readOwner = await assertOwner(READ, "owner", "h-read");
  const readMembers = await listMembers(READ, "a", "h-read");
  const readNotOwner = await assertOwner(READ, "a", "h-read");
  const readStranger = await listMembers(READ, "e", "h-read");
  const readAfter = await objectState("h-read");
  check(
    "read: a role check reads no D1 row, the object answers, and a read writes no object row",
    readFirst.ok &&
      readOwner.ok &&
      readMembers.ok &&
      denied(readNotOwner) &&
      denied(readStranger) &&
      readOwner.d1.length === 0 &&
      roleChecks(readMembers) === 0 &&
      roleChecks(readNotOwner) === 0 &&
      roleChecks(readStranger) === 0 &&
      readAfter.membershipReads - readBefore.membershipReads === 4 &&
      readAfter.rowsWritten === readBefore.rowsWritten,
    {
      firstRepair: summary(readFirst),
      owner: summary(readOwner),
      members: summary(readMembers),
      notOwner: summary(readNotOwner),
      stranger: summary(readStranger),
      objectReads: readAfter.membershipReads - readBefore.membershipReads,
      objectRowsWritten: readAfter.rowsWritten - readBefore.rowsWritten,
    },
  );

  const changeBefore = await listInvites(READ, "c", "h-change");
  const promoted = await change(READ, "h-change", "c", { role: "admin" });
  const changeAdmin = await listInvites(READ, "c", "h-change");
  const demoted = await change(READ, "h-change", "c", { role: "member" });
  const changeDemoted = await listInvites(READ, "c", "h-change");
  const removedBefore = await listMembers(READ, "b", "h-change");
  const removed = await change(READ, "h-change", "b", { revoke: true });
  const removedAfter = await listMembers(READ, "b", "h-change");
  check(
    "read: a role change and a removal update the object copy in the same request, so the next check uses the new role at once",
    denied(changeBefore) &&
      copiedRole(promoted) === "admin" &&
      copiedRole(demoted) === "member" &&
      copiedRole(removed) === "none" &&
      promoted.ok &&
      changeAdmin.ok &&
      demoted.ok &&
      denied(changeDemoted) &&
      removedBefore.ok &&
      removed.ok &&
      denied(removedAfter) &&
      roleChecks(changeAdmin) === 0 &&
      roleChecks(removedAfter) === 0,
    {
      memberInvites: summary(changeBefore),
      promote: summary(promoted),
      adminInvites: summary(changeAdmin),
      demote: summary(demoted),
      demotedInvites: summary(changeDemoted),
      remove: summary(removed),
      removedMembers: summary(removedAfter),
    },
  );

  const inviteBefore = await listMembers(READ, "e", "h-invite");
  const invite = await call(READ, { op: "invite", userId: "owner", hostId: "h-invite" });
  const accepted = await call(READ, {
    op: "accept",
    userId: "e",
    token: invite.token ?? "",
    copiedFor: { hostId: "h-invite", userId: "e" },
  });
  const inviteAfter = await listMembers(READ, "e", "h-invite");
  check(
    "read: an accepted invite updates the object copy in the same request, so the new member has access at once",
    denied(inviteBefore) &&
      invite.ok &&
      accepted.ok &&
      copiedRole(accepted) === "member" &&
      inviteAfter.ok &&
      roleChecks(inviteAfter) === 0,
    {
      before: summary(inviteBefore),
      invite: summary(invite),
      accept: summary(accepted),
      after: summary(inviteAfter),
    },
  );

  const downWarm = await listMembers(READ, "a", "h-down");
  const downWarmOwner = await assertOwner(READ, "owner", "h-down");
  const downCached = await listMembers(DOWN, "a", "h-down");
  const downWrite = await assertOwner(DOWN, "owner", "h-down");
  const downUncached = await listMembers(DOWN, "d", "h-down");
  const downExpired = await listMembers({ ...DOWN, clockOffsetMs: ANSWER_MAX_AGE_MS + 1_000 }, "a", "h-down");
  check(
    "read: when the object does not answer, a read route uses a cached answer 60 s old or less, and else, and on a write route, gives a retryable 503 without a D1 role check",
    downWarm.ok &&
      downWarmOwner.ok &&
      downCached.ok &&
      unavailable(downWrite) &&
      unavailable(downUncached) &&
      unavailable(downExpired) &&
      roleChecks(downCached) === 0 &&
      roleChecks(downWrite) === 0 &&
      roleChecks(downUncached) === 0 &&
      roleChecks(downExpired) === 0,
    {
      cached: summary(downCached),
      writeRoute: summary(downWrite),
      notCached: summary(downUncached),
      expired: summary(downExpired),
    },
  );

  const unknownRead = await listMembers(READ, "a", "h-unknown");
  const unknownWrite = await assertOwner(READ, "owner", "h-unknown");
  check(
    "read: a host ID that D1 does not have gives 403 as before, not a retryable 503",
    denied(unknownRead) && denied(unknownWrite) && roleChecks(unknownRead) === 0 && roleChecks(unknownWrite) === 0,
    { read: summary(unknownRead), write: summary(unknownWrite) },
  );

  const deleteBefore = await listMembers(READ, "a", "h-delete");
  const deleted = await call(READ, {
    op: "delete-host",
    userId: "owner",
    hostId: "h-delete",
    copiedFor: { hostId: "h-delete", userId: "a" },
  });
  const deletedMember = await listMembers(READ, "a", "h-delete");
  const deletedOwner = await assertOwner(READ, "owner", "h-delete");
  check(
    "read: a host delete updates the object copy in the same request, so all members lose access at once",
    deleteBefore.ok &&
      deleted.ok &&
      (copiedRole(deleted) === "deleted" || copiedRole(deleted) === "none") &&
      denied(deletedMember) &&
      denied(deletedOwner) &&
      roleChecks(deletedMember) === 0 &&
      roleChecks(deletedOwner) === 0,
    {
      delete: summary(deleted),
      member: summary(deletedMember),
      owner: summary(deletedOwner),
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

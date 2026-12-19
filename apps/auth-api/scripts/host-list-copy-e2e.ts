import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { isDeepStrictEqual, promisify } from "node:util";
import type { HostKeyHandover } from "@openbot/contracts/host-key-handover";
import { type Unstable_DevWorker, unstable_dev } from "wrangler";
import type { AuthUser } from "../src/server/types";
import type { ProbeRequest, ProbeResult } from "./host-list-copy-worker";

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, "../../..");
const APP = join(ROOT, "apps", "auth-api");
const PROBE_WORKER = join(APP, "scripts", "host-list-copy-worker.ts");
const MIGRATIONS = join(APP, "migrations");
const WRANGLER = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");
const OUT = join(ROOT, ".openbot-build", "host-list-copy-e2e");
const FAR_FUTURE = 4_102_444_800_000;
const REVOKE_LIMIT_MS = 130_000;
const COPY_KEPT_MS = 100_000;
const REVOKE_POLL_MS = 2_000;
const TICKET_KEY_ID = "ticket-copy-1";
const HOST_A = "host-copy-a";
const HOST_B = "host-copy-b";
const LIST_TABLES = /\b(remote_hosts|remote_memberships|remote_owner_transfers|remote_host_key_handovers)\b/u;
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
const USERS = ["alice", "bob", "carol", "dave"] as const;
type UserId = (typeof USERS)[number];

const steps: { mode: string; name: string; passed: boolean; detail?: unknown }[] = [];
let currentMode = "";
function check(name: string, passed: boolean, detail?: unknown) {
  steps.push({ mode: currentMode, name, passed, ...(detail === undefined ? {} : { detail }) });
  console.log(
    `${passed ? "ok" : "FAIL"} [${currentMode}] ${name}${passed ? "" : ` ${JSON.stringify(detail ?? null)}`}`,
  );
}

const sessionToken = (userId: string) => `copy-session-token-${userId}-0123456789`;

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}

function quote(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

function authUser(id: UserId): AuthUser {
  return { id, email: `${id}@example.test`, name: id, avatarUrl: null, analyticsEnabled: null, chatColor: null };
}

function membershipSql(userId: UserId, role: string): string {
  return `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at) VALUES (${quote(`${HOST_A}:${userId}`)}, ${quote(HOST_A)}, ${quote(userId)}, ${quote(role)}, 'active', 1, 1);`;
}

function seedSql(): string {
  return [
    ...USERS.flatMap((userId) => [
      `INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (${quote(userId)}, ${quote(`email:${userId}@example.test`)}, ${quote(`${userId}@example.test`)}, ${quote(userId)}, 1, 1);`,
      `INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at, revoked_at) VALUES (${quote(`auth-${userId}`)}, ${quote(userId)}, ${quote(tokenHash(sessionToken(userId)))}, ${FAR_FUTURE}, 1, ${Date.now()}, NULL);`,
    ]),
    `INSERT INTO remote_hosts(host_id, owner_user_id, name, machine_token_hash, device_public_key, auth_epoch, created_at, updated_at) VALUES (${quote(HOST_A)}, 'alice', ${quote(HOST_A)}, ${quote(tokenHash("host-copy-machine-token"))}, 'host-copy-device-key', 1, 1, 1);`,
    membershipSql("alice", "owner"),
    membershipSql("bob", "member"),
    membershipSql("carol", "member"),
    membershipSql("dave", "member"),
    ...(process.env.HOST_D1_CAPTURE === "on" ? ["UPDATE host_d1_capture SET enabled = 1 WHERE id = 1;"] : []),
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

interface HostKey {
  pem: string;
  privateKey: CryptoKey;
}

async function hostKey(): Promise<HostKey> {
  const pair = await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
  const spki = new Uint8Array(await crypto.subtle.exportKey("spki", pair.publicKey));
  const base64 = Buffer.from(spki).toString("base64");
  const lines = base64.match(/.{1,64}/gu) ?? [base64];
  return {
    pem: `-----BEGIN PUBLIC KEY-----\n${lines.join("\n")}\n-----END PUBLIC KEY-----`,
    privateKey: pair.privateKey,
  };
}

async function sign(key: CryptoKey, message: Uint8Array<ArrayBuffer>): Promise<string> {
  return Buffer.from(await crypto.subtle.sign({ name: "Ed25519" }, key, message)).toString("base64url");
}

async function handover(probe: Probe, previous: HostKey, next: HostKey): Promise<HostKeyHandover> {
  const fields = { hostId: HOST_B, issuedAt: Date.now(), previousPublicKey: previous.pem, publicKey: next.pem };
  const text = await probe.mutate({ op: "handover-statement", handover: fields });
  if (typeof text !== "string") throw new Error("The probe did not give the handover statement.");
  const statement = new TextEncoder().encode(text);
  return {
    ...fields,
    previousSignature: await sign(previous.privateKey, statement),
    signature: await sign(next.privateKey, statement),
  };
}

const vars = await ticketVars();

async function startProbe(mode: "on" | "off"): Promise<Unstable_DevWorker> {
  const work = join(OUT, mode);
  await rm(work, { recursive: true, force: true });
  await mkdir(work, { recursive: true });
  const state = join(work, "state");
  const config = join(work, "wrangler.jsonc");
  await writeFile(
    config,
    JSON.stringify({
      name: `host-list-copy-e2e-${mode}`,
      main: PROBE_WORKER,
      compatibility_date: "2026-08-18",
      compatibility_flags: ["nodejs_compat"],
      define: { "import.meta.env.PROD": "false", "import.meta.env.DEV": "true", "import.meta.env.SSR": "true" },
      rules: [
        { type: "Text", globs: ["**/*.md?raw"], fallthrough: true },
        { type: "Data", globs: ["**/*.webp"], fallthrough: true },
      ],
      d1_databases: [
        { binding: "DB", database_name: "openbot-auth", database_id: "host-list-copy-e2e", migrations_dir: MIGRATIONS },
      ],
      durable_objects: {
        bindings: [
          { name: "ACCOUNT_LIVE", class_name: "CountedAccountLive" },
          { name: "ACCOUNT_LIVE_COUNTED", class_name: "CountedAccountLive" },
        ],
      },
      migrations: [{ tag: "host-list-copy-v1", new_sqlite_classes: ["CountedAccountLive"] }],
      r2_buckets: ["AVATARS", "SKILLS", "SITES"].map((binding) => ({
        binding,
        bucket_name: `host-list-copy-e2e-${binding.toLowerCase()}`,
      })),
      ratelimits: RATE_LIMITERS.map((binding, index) => ({
        name: binding,
        namespace_id: String(9_400 + index),
        simple: { limit: 100_000, period: 60 },
      })),
      vars: {
        HOST_LIST_COPY_MODE: mode,
        ...vars,
        SITE_REPORT_HASH_SECRET: "host-list-copy-e2e-secret-not-for-production",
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

interface ListedHost {
  hostId: string;
  role: string;
  devicePublicKey: string | null;
  keyHandovers: unknown[];
  authEpoch: number;
}

interface IncomingTransfer {
  transferId: string;
  hostId: string;
}

interface HostListBody {
  hosts: ListedHost[];
  pendingIncomingTransfers: IncomingTransfer[];
}

interface Listed {
  status: number;
  retryAfter: string | null;
  text: string;
  body: HostListBody;
}

interface Queries {
  list: number;
  other: number;
  object: number;
  sql: string[];
}

class Probe {
  readonly worker: Unstable_DevWorker;
  readonly origin: string;

  constructor(worker: Unstable_DevWorker) {
    this.worker = worker;
    this.origin = `http://${worker.address}:${worker.port}`;
  }

  async call(request: ProbeRequest): Promise<ProbeResult> {
    const response = await this.worker.fetch(`${this.origin}/__probe`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
    });
    const text = await response.text();
    if (!response.ok) throw new Error(`Probe failed with ${response.status}: ${text.slice(0, 2_000)}`);
    return JSON.parse(text);
  }

  async mutate(request: ProbeRequest): Promise<unknown> {
    const result = await this.call(request);
    if (!result.ok) throw new Error(`${request.op} failed: ${result.error ?? "no error"}`);
    return result.value;
  }

  async list(userId: UserId): Promise<Listed> {
    const response = await this.worker.fetch(`${this.origin}/v2/remote/hosts/`, {
      headers: { Authorization: `Bearer ${sessionToken(userId)}` },
    });
    const text = await response.text();
    if (!response.headers.get("content-type")?.includes("json"))
      throw new Error(`List failed with ${response.status}: ${text.slice(0, 2_000)}`);
    return { status: response.status, retryAfter: response.headers.get("retry-after"), text, body: JSON.parse(text) };
  }

  async queries(userId: UserId): Promise<Queries> {
    const result = await this.call({ op: "queries", userId });
    const main = result.main ?? [];
    const object = result.object ?? [];
    const list = main.filter((sql) => LIST_TABLES.test(sql)).length;
    const sql = [...main, ...object].map((entry) => entry.slice(0, 160));
    return { list, other: main.length - list, object: object.length, sql };
  }
}

function host(listed: Listed, hostId: string): ListedHost | undefined {
  return listed.body.hosts.find((entry) => entry.hostId === hostId);
}

function machineToken(value: unknown): string {
  if (typeof value === "object" && value !== null && "machineToken" in value && typeof value.machineToken === "string")
    return value.machineToken;
  throw new Error("The host did not get a machine token.");
}

interface QueryCounts {
  list: number;
  other: number;
  object: number;
}

interface CopyReport {
  off?: { first: Queries; second: Queries };
  on?: { first: Queries; repeated: QueryCounts[]; authQueriesPerList: number | undefined };
  silentRevokeGoneAfterMs?: number | null;
}

const report: CopyReport = {};

async function offMode(): Promise<string> {
  currentMode = "off";
  const probe = new Probe(await startProbe("off"));
  try {
    const first = await probe.list("alice");
    const firstQueries = await probe.queries("alice");
    const second = await probe.list("alice");
    const secondQueries = await probe.queries("alice");
    check("the list answers", first.status === 200 && second.status === 200, { first: first.status });
    check("each list reads the host tables in D1", firstQueries.list > 0 && secondQueries.list > 0, {
      first: firstQueries,
      second: secondQueries,
    });
    check("the account object reads nothing", firstQueries.object === 0 && secondQueries.object === 0);
    report.off = { first: firstQueries, second: secondQueries };
    return first.text;
  } finally {
    await probe.worker.stop();
  }
}

async function onMode(offBody: string): Promise<void> {
  currentMode = "on";
  const probe = new Probe(await startProbe("on"));
  try {
    const order = await probe.mutate({ op: "ordered-reads", user: authUser("alice"), hostId: HOST_A });
    check(
      "a late host list cannot replace the list for a newer bookmark or cause an extra read",
      isDeepStrictEqual(order, { reads: 2, joined: true, original: true, recent: true, cached: true, repeated: true }),
      order,
    );
    const first = await probe.list("alice");
    const firstQueries = await probe.queries("alice");
    check("the list answers", first.status === 200, { status: first.status });
    check("the response is the same as with the mode off", first.text === offBody, { on: first.text, off: offBody });
    check("the first list reads D1 once, in the account object", firstQueries.object > 0 && firstQueries.list === 0, {
      firstQueries,
    });
    const repeated: Queries[] = [];
    for (let index = 0; index < 5; index += 1) {
      const again = await probe.list("alice");
      repeated.push(await probe.queries("alice"));
      if (again.text !== first.text) check("a repeated list gives the same body", false, { index });
    }
    check(
      "repeated lists make 0 host-list D1 queries",
      repeated.every((entry) => entry.list === 0 && entry.object === 0),
      repeated,
    );
    report.on = {
      first: firstQueries,
      repeated: repeated.map(({ list, other, object }) => ({ list, other, object })),
      authQueriesPerList: repeated[0]?.other,
    };

    const firstKey = await hostKey();
    const registered = await probe.mutate({
      op: "register",
      user: authUser("alice"),
      hostId: HOST_B,
      name: HOST_B,
      ownerMembershipId: `${HOST_B}:alice`,
      devicePublicKey: firstKey.pem,
    });
    const added = await probe.list("alice");
    check("an added host shows in the next list", host(added, HOST_B)?.role === "owner", added.body.hosts);

    const nextKey = await hostKey();
    await probe.list("alice");
    await probe.mutate({
      op: "hand-over-key",
      user: authUser("alice"),
      hostId: HOST_B,
      machineToken: machineToken(registered),
      handover: await handover(probe, firstKey, nextKey),
    });
    const handed = await probe.list("alice");
    check(
      "a key handover shows in the next list",
      host(handed, HOST_B)?.keyHandovers.length === 1 && host(handed, HOST_B)?.devicePublicKey === nextKey.pem,
      host(handed, HOST_B),
    );

    await probe.list("bob");
    await probe.mutate({
      op: "create-owner-transfer",
      user: authUser("alice"),
      hostId: HOST_A,
      email: "bob@example.test",
    });
    const offered = await probe.list("bob");
    const transfer = offered.body.pendingIncomingTransfers.find((entry) => entry.hostId === HOST_A);
    check("a new owner transfer shows in the next list of the recipient", transfer !== undefined, offered.body);
    await probe.mutate({ op: "cancel-owner-transfer", user: authUser("alice"), hostId: HOST_A });
    const cancelled = await probe.list("bob");
    check(
      "a cancelled owner transfer leaves the next list of the recipient",
      cancelled.body.pendingIncomingTransfers.length === 0,
      cancelled.body.pendingIncomingTransfers,
    );
    await probe.mutate({
      op: "create-owner-transfer",
      user: authUser("alice"),
      hostId: HOST_A,
      email: "bob@example.test",
    });
    const offeredAgain = await probe.list("bob");
    const accepted = offeredAgain.body.pendingIncomingTransfers.find((entry) => entry.hostId === HOST_A);
    await probe.list("alice");
    const otherMemberBefore = await probe.list("carol");
    await probe.mutate({ op: "accept-owner-transfer", user: authUser("bob"), transferId: accepted?.transferId ?? "" });
    const newOwner = await probe.list("bob");
    const formerOwner = await probe.list("alice");
    check(
      "an accepted owner transfer shows in the next list of both users",
      host(newOwner, HOST_A)?.role === "owner" &&
        newOwner.body.pendingIncomingTransfers.length === 0 &&
        host(formerOwner, HOST_A)?.role !== "owner",
      { newOwner: host(newOwner, HOST_A), formerOwner: host(formerOwner, HOST_A) },
    );
    const otherMemberAfter = await probe.list("carol");
    check(
      "an accepted owner transfer shows the new auth epoch in the next list of another member",
      (host(otherMemberAfter, HOST_A)?.authEpoch ?? 0) > (host(otherMemberBefore, HOST_A)?.authEpoch ?? 0),
      { before: host(otherMemberBefore, HOST_A)?.authEpoch, after: host(otherMemberAfter, HOST_A)?.authEpoch },
    );

    const carolBefore = await probe.list("carol");
    await probe.mutate({
      op: "revoke-member",
      actorUserId: "bob",
      hostId: HOST_A,
      membershipId: `${HOST_A}:carol`,
    });
    const carolAfter = await probe.list("carol");
    check(
      "a removed member loses the host in the next list",
      host(carolBefore, HOST_A) !== undefined && host(carolAfter, HOST_A) === undefined,
      carolAfter.body.hosts,
    );

    const daveBefore = await probe.list("dave");
    const revokedAt = Date.now();
    await probe.mutate({ op: "revoke-member-silently", membershipId: `${HOST_A}:dave` });
    const daveKept = await probe.list("dave");
    let goneAfter: number | null = null;
    for (let offsetMs = 0; Date.now() - revokedAt + offsetMs <= REVOKE_LIMIT_MS; offsetMs += REVOKE_POLL_MS) {
      await probe.mutate({ op: "set-clock-offset", userId: "dave", offsetMs });
      if (host(await probe.list("dave"), HOST_A) === undefined) {
        goneAfter = Date.now() - revokedAt + offsetMs;
        break;
      }
    }
    check(
      "with no notice, the copy keeps the host until it is too old",
      host(daveBefore, HOST_A) !== undefined && host(daveKept, HOST_A) !== undefined,
    );
    check(
      `with no notice, the copy keeps the host for more than ${COPY_KEPT_MS / 1000} s`,
      goneAfter === null || goneAfter > COPY_KEPT_MS,
      { goneAfter },
    );
    check(
      `with no notice, a removed member loses the host in ${REVOKE_LIMIT_MS / 1000} s or less`,
      goneAfter !== null && goneAfter <= REVOKE_LIMIT_MS,
      { goneAfter },
    );
    report.silentRevokeGoneAfterMs = goneAfter;

    await probe.mutate({ op: "overload-object", userId: "alice", on: true });
    const objectReply = await probe.mutate({ op: "object-host-list", user: authUser("alice") });
    const overloaded = await probe.list("alice");
    await probe.mutate({ op: "overload-object", userId: "alice", on: false });
    const recovered = await probe.list("alice");
    check(
      "an overloaded D1 in the account object gives a reply marked overloaded",
      typeof objectReply === "object" &&
        objectReply !== null &&
        "overloaded" in objectReply &&
        objectReply.overloaded === true,
      objectReply,
    );
    check(
      "an overloaded D1 in the account object gives 500 with Retry-After",
      overloaded.status === 500 && overloaded.retryAfter !== null,
      { status: overloaded.status, retryAfter: overloaded.retryAfter },
    );
    check("the list answers again after the overload", recovered.status === 200, { status: recovered.status });
  } finally {
    await probe.worker.stop();
  }
}

try {
  await onMode(await offMode());
} catch (error) {
  check("run completed", false, error instanceof Error ? error.message : String(error));
}

await mkdir(OUT, { recursive: true });
const passed = steps.length > 0 && steps.every((step) => step.passed);
await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, report, steps }, null, 2)}\n`);
console.log(`${passed ? "PASS" : "FAIL"} host list copy (${steps.length} checks), report ${join(OUT, "report.json")}`);
process.exitCode = passed ? 0 : 1;

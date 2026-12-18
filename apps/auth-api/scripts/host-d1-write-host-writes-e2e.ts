import { readdirSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { type HostKeyHandover, hostKeyHandoverStatement } from "@openbot/contracts/host-key-handover";
import type { IngressHomeRequest } from "@openbot/contracts/remote-control-plane";
import { Effect, Exit, Schema } from "effect";
import { encodeBase64Url } from "../src/server/crypto";
import { withD1RequestSession } from "../src/server/d1-request-session";
import { HOST_D1_TABLES } from "../src/server/host-d1-tables";
import { sampledD1 } from "../src/server/observed-d1";
import { RemoteControlPlane, RemoteControlPlaneError } from "../src/server/remote-control-plane";
import type { AuthUser } from "../src/server/types";
import { sqliteD1 } from "./sqlite-d1";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "host-d1-write-host-writes");
const BASELINE = join(ROOT, "apps", "auth-api", "scripts", "host-d1-write-host-writes.unset.json");
const MAIN_MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations");
const HOST_MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations-hosts");
const WRITE_BASELINE = process.argv.includes("--write-baseline");
const NOW = 1_800_000_000_000;
const HOST = "host-1";
const BOT_ID = "7000000003";
const ROUTE_ID = "route-write-host";
const REPLICA_SESSION = "first-unconstrained";
const HOME_URLS = { a: "wss://signal-a.test/v1/signal", b: "wss://signal-b.test/v1/signal" } as const;
const SIGNAL_BINDINGS = {
  REMOTE_SIGNAL_URL: "wss://signal.test/v1/signal",
  REMOTE_SIGNAL_HOMES: `a=${HOME_URLS.a}, b=${HOME_URLS.b}`,
};
const STORE_SIGNAL_HOME_SQL = "UPDATE remote_hosts SET signal_home = ? WHERE";
const HOST_TABLES = new Set(HOST_D1_TABLES.map((table) => table.name));
const WRITE_PATTERN = /^\s*(?:INSERT(?:\s+OR\s+\w+)?\s+INTO|UPDATE|DELETE\s+FROM)\s+(\w+)/iu;
const READ_PATTERN = /^\s*(?:SELECT|WITH)\b/iu;

function user(id: string): AuthUser {
  return { id, email: `${id}@example.test`, name: id, avatarUrl: null, analyticsEnabled: null, chatColor: null };
}

const OWNER = user("owner");

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

function migrate(database: DatabaseSync, directory: string) {
  for (const name of readdirSync(directory).sort()) database.exec(readFileSync(join(directory, name), "utf8"));
}

const decodeCell = Schema.decodeUnknownSync(Schema.Union([Schema.Null, Schema.String, Schema.Number]));
const decodeStatements = Schema.decodeUnknownSync(Schema.fromJsonString(Schema.Array(Schema.String)));

type Cell = ReturnType<typeof decodeCell>;

function value(database: DatabaseSync, sql: string, ...values: SQLInputValue[]): Cell {
  const row = database.prepare(sql).get(...values);
  return row ? decodeCell(Object.values(row)[0]) : null;
}

const ticketKeys = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const TICKET_BINDINGS = {
  REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({
    ...(await crypto.subtle.exportKey("jwk", ticketKeys.privateKey)),
    kid: "ticket-1",
  }),
  REMOTE_TICKET_PUBLIC_JWKS: JSON.stringify({
    keys: [{ ...(await crypto.subtle.exportKey("jwk", ticketKeys.publicKey)), kid: "ticket-1" }],
  }),
  REMOTE_TICKET_KEY_ID: "ticket-1",
};

type StatementHook = ((query: string) => void) | null;

function recorded(
  database: DatabaseSync,
  statements: string[],
  replicaStatements: string[],
  hook: () => StatementHook,
): D1Database {
  const d1 = sqliteD1(database, async (query) => {
    statements.push(query);
    hook()?.(query);
  });
  return {
    prepare: (query) => d1.prepare(query),
    batch: (statements) => d1.batch(statements),
    exec: (query) => d1.exec(query),
    dump: () => d1.dump(),
    withSession: (constraint) => {
      const session = d1.withSession(constraint);
      if (constraint !== REPLICA_SESSION) return session;
      return {
        prepare: (query) => {
          replicaStatements.push(query);
          return session.prepare(query);
        },
        batch: (statements) => session.batch(statements),
        getBookmark: () => session.getBookmark(),
      };
    },
  };
}

interface World {
  readonly main: DatabaseSync;
  readonly host: DatabaseSync;
  readonly mainD1: D1Database;
  readonly hostD1: D1Database;
  readonly mainSql: string[];
  readonly hostSql: string[];
  readonly hostReplicaSql: string[];
  readonly clock: { now: number };
  readonly hooks: { main: StatementHook; host: StatementHook };
  plane(options?: { write?: boolean; cuts?: string }): RemoteControlPlane;
}

function world(): World {
  const main = new DatabaseSync(":memory:");
  main.exec("PRAGMA foreign_keys = ON");
  migrate(main, MAIN_MIGRATIONS);
  const host = new DatabaseSync(":memory:");
  migrate(host, HOST_MIGRATIONS);
  main
    .prepare("INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 1)")
    .run(OWNER.id, `email:${OWNER.email}`, OWNER.email, OWNER.name);
  const mainSql: string[] = [];
  const hostSql: string[] = [];
  const mainReplicaSql: string[] = [];
  const hostReplicaSql: string[] = [];
  const hooks: World["hooks"] = { main: null, host: null };
  const mainD1 = recorded(main, mainSql, mainReplicaSql, () => hooks.main);
  const hostD1 = recorded(host, hostSql, hostReplicaSql, () => hooks.host);
  const hostTruth = sampledD1(hostD1, () => undefined);
  const apps = sqliteD1(new DatabaseSync(":memory:"));
  const clock = { now: NOW };
  return {
    main,
    host,
    mainD1,
    hostD1,
    mainSql,
    hostSql,
    hostReplicaSql,
    clock,
    hooks,
    plane: (options = {}) =>
      new RemoteControlPlane(
        {
          DB: mainD1,
          REMOTE_AUTH_WEBHOOK_URL: "https://signal.test/internal/auth-events",
          REMOTE_AUTH_WEBHOOK_SECRET: "webhook-secret",
          ...TICKET_BINDINGS,
          ...SIGNAL_BINDINGS,
          TELEGRAM_BOT_ID: BOT_ID,
          TELEGRAM_BOT_USERNAME: "openbot_write_hosts_e2e_bot",
          APPS_DB: apps,
          APPS_D1_MODE: "shadow",
          ...(options.cuts ? { TRUTH_ADD_BACK_CUTS: options.cuts } : {}),
        },
        {
          now: () => clock.now,
          fetch: async () => new Response(null, { status: 204 }),
          ...(options.write ? { hostTruthDatabase: hostTruth } : {}),
        },
      ),
  };
}

async function run<A, E>(operation: Effect.Effect<A, E>): Promise<A> {
  const exit = await Effect.runPromiseExit(operation);
  if (Exit.isSuccess(exit)) return exit.value;
  throw new Error(`Operation failed: ${JSON.stringify(exit.cause)}`);
}

type Attempt<A> = { readonly ok: true; readonly value: A } | { readonly ok: false; readonly code: string };

async function attempt<A, E>(operation: Effect.Effect<A, E>): Promise<Attempt<A>> {
  try {
    const exit = await Effect.runPromiseExit(operation);
    if (Exit.isSuccess(exit)) return { ok: true, value: exit.value };
    const failure = exit.cause.reasons.find((reason) => reason._tag === "Fail");
    const error = failure?._tag === "Fail" ? failure.error : null;
    return { ok: false, code: error instanceof RemoteControlPlaneError ? error.code : JSON.stringify(exit.cause) };
  } catch (error) {
    return { ok: false, code: `defect: ${String(error)}` };
  }
}

function hostTableWrites(statements: readonly string[]): string[] {
  return statements
    .flatMap((statement) => statement.split(";\n"))
    .filter((statement) => {
      const table = WRITE_PATTERN.exec(statement)?.[1];
      return table !== undefined && HOST_TABLES.has(table);
    });
}

interface Traced<A> {
  readonly result: Attempt<A>;
  readonly mainHostWrites: string[];
  readonly hostWrites: string[];
  readonly replicaReads: string[];
}

async function traced<A, E>(
  target: World,
  operation: () => Effect.Effect<A, E>,
  reads: "request-replica" | "plain" = "plain",
): Promise<Traced<A>> {
  const mainStart = target.mainSql.length;
  const hostStart = target.hostSql.length;
  const replicaStart = target.hostReplicaSql.length;
  let result: Attempt<A> = { ok: false, code: "not_run" };
  if (reads === "request-replica") {
    await withD1RequestSession(
      new Request("https://account.test/v1/remote", { method: "GET" }),
      target.mainD1,
      async () => {
        result = await attempt(operation());
        return new Response("{}");
      },
      target.hostD1,
    );
  } else result = await attempt(operation());
  return {
    result,
    mainHostWrites: hostTableWrites(target.mainSql.slice(mainStart)),
    hostWrites: hostTableWrites(target.hostSql.slice(hostStart)),
    replicaReads: target.hostReplicaSql.slice(replicaStart).filter((statement) => READ_PATTERN.test(statement)),
  };
}

function clean(trace: Traced<unknown>): boolean {
  return (
    trace.result.ok &&
    trace.mainHostWrites.length === 0 &&
    trace.hostWrites.length > 0 &&
    trace.replicaReads.length === 0
  );
}

function evidence(trace: Traced<unknown>) {
  return {
    error: trace.result.ok ? null : trace.result.code,
    mainHostWrites: trace.mainHostWrites,
    hostWrites: trace.hostWrites.length,
    replicaReads: trace.replicaReads,
  };
}

function copyHostRows(from: DatabaseSync, to: DatabaseSync) {
  to.exec("PRAGMA foreign_keys = OFF");
  for (const { name } of HOST_D1_TABLES) {
    for (const row of from.prepare(`SELECT * FROM ${name}`).all()) {
      const columns = Object.keys(row);
      to.prepare(
        `INSERT OR REPLACE INTO ${name}(${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`,
      ).run(...columns.map((column): SQLInputValue => row[column] ?? null));
    }
  }
  to.exec("PRAGMA foreign_keys = ON");
}

function emptyMainHostTables(target: World) {
  target.main.exec("PRAGMA foreign_keys = OFF");
  for (const { name } of HOST_D1_TABLES) target.main.exec(`DELETE FROM ${name}`);
  target.main.exec("PRAGMA foreign_keys = ON");
}

function hostColumn(target: World, column: string): Cell {
  return value(target.host, `SELECT ${column} FROM remote_hosts WHERE host_id = ?`, HOST);
}

interface HostOnly {
  readonly target: World;
  readonly machineToken: string;
}

async function hostOnly(): Promise<HostOnly> {
  const target = world();
  const result = await run(
    target.plane().registerHost(OWNER, { hostId: HOST, name: "Studio", ownerMembershipId: "membership-owner" }),
  );
  copyHostRows(target.main, target.host);
  emptyMainHostTables(target);
  target.clock.now += 1_000;
  return { target, machineToken: result.machineToken ?? "" };
}

interface HostKey {
  readonly pem: string;
  readonly privateKey: CryptoKey;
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

async function sign(key: CryptoKey, message: Uint8Array<ArrayBuffer>) {
  return encodeBase64Url(new Uint8Array(await crypto.subtle.sign({ name: "Ed25519" }, key, message)));
}

async function handover(previous: HostKey, next: HostKey, issuedAt: number): Promise<HostKeyHandover> {
  const fields = { hostId: HOST, issuedAt, previousPublicKey: previous.pem, publicKey: next.pem };
  const statement = new TextEncoder().encode(hostKeyHandoverStatement(fields));
  return {
    ...fields,
    previousSignature: await sign(previous.privateKey, statement),
    signature: await sign(next.privateKey, statement),
  };
}

async function createInviteWritesHost() {
  const { target } = await hostOnly();
  const write = target.plane({ write: true });
  const single = await traced(
    target,
    () => write.createInvite(OWNER, { hostId: HOST, role: "member" }),
    "request-replica",
  );
  const permanent = await traced(
    target,
    () => write.createInvite(OWNER, { hostId: HOST, role: "member", permanent: true }),
    "request-replica",
  );
  const hostInvites = value(target.host, "SELECT COUNT(*) FROM remote_invites WHERE host_id = ?", HOST);
  const mainInvites = value(target.main, "SELECT COUNT(*) FROM remote_invites");
  check(
    "createInvite: a one-use invite and a permanent invite are written only to HOST_DB",
    clean(single) && clean(permanent) && hostInvites === 2 && mainInvites === 0,
    { single: evidence(single), permanent: evidence(permanent), hostInvites, mainInvites },
  );
}

async function revokeInviteWritesHost() {
  const { target } = await hostOnly();
  const write = target.plane({ write: true });
  const invite = await run(write.createInvite(OWNER, { hostId: HOST, role: "member" }));
  const revoked = await traced(target, () => write.revokeInvite(OWNER.id, invite.inviteId), "request-replica");
  const revokedAt = value(target.host, "SELECT revoked_at FROM remote_invites WHERE invite_id = ?", invite.inviteId);
  check(
    "revokeInvite: an invite that is only on HOST_DB is found on the HOST_DB primary and revoked there",
    clean(revoked) && revokedAt === target.clock.now,
    { ...evidence(revoked), revokedAt },
  );
}

async function setHostLogoWritesHost() {
  const { target } = await hostOnly();
  target.host.prepare("UPDATE remote_hosts SET logo_key = 'logo-old' WHERE host_id = ?").run(HOST);
  const write = target.plane({ write: true });
  const changed = await traced(target, () => write.setHostLogo(OWNER.id, HOST, "logo-new"), "request-replica");
  const logo = hostColumn(target, "logo_key");
  check(
    "setHostLogo: the old logo comes from the HOST_DB primary and the new logo is written only to HOST_DB",
    clean(changed) && changed.result.ok && changed.result.value === "logo-old" && logo === "logo-new",
    { ...evidence(changed), returned: changed.result.ok ? changed.result.value : null, logo },
  );
}

async function setHostAppearanceWritesHost() {
  const { target } = await hostOnly();
  const write = target.plane({ write: true });
  const changed = await traced(
    target,
    () => write.setHostAppearance(OWNER.id, HOST, { shape: "capsule", color: "#123456" }),
    "request-replica",
  );
  const shape = hostColumn(target, "appearance_shape");
  const color = hostColumn(target, "appearance_color");
  check(
    "setHostAppearance: the host is read on the HOST_DB primary and the appearance is written only to HOST_DB",
    clean(changed) && shape === "capsule" && color === "#123456",
    { ...evidence(changed), shape, color },
  );
}

async function setHostHiddenWritesHost() {
  const { target } = await hostOnly();
  const write = target.plane({ write: true });
  const hidden = await traced(target, () => write.setHostHidden(OWNER.id, HOST, true), "request-replica");
  const hiddenAt = value(
    target.host,
    "SELECT hidden_at FROM remote_memberships WHERE host_id = ? AND user_id = ?",
    HOST,
    OWNER.id,
  );
  check(
    "setHostHidden: the hidden time of the membership is written only to HOST_DB",
    clean(hidden) && hiddenAt === target.clock.now,
    { ...evidence(hidden), hiddenAt },
  );
}

async function handOverHostKeyWritesHost() {
  const { target, machineToken } = await hostOnly();
  const first = await hostKey();
  const next = await hostKey();
  target.host.prepare("UPDATE remote_hosts SET device_public_key = ? WHERE host_id = ?").run(first.pem, HOST);
  const step = await handover(first, next, target.clock.now);
  const write = target.plane({ write: true });
  const moved = await traced(target, () =>
    write.handOverHostKey(OWNER, { hostId: HOST, machineToken, handover: step }),
  );
  const again = await traced(target, () =>
    write.handOverHostKey(OWNER, { hostId: HOST, machineToken, handover: step }),
  );
  const deviceKey = hostColumn(target, "device_public_key");
  const handovers = value(target.host, "SELECT COUNT(*) FROM remote_host_key_handovers WHERE host_id = ?", HOST);
  check(
    "handOverHostKey: the handover and the new device key are written only to HOST_DB",
    clean(moved) &&
      moved.result.ok &&
      moved.result.value.keyHandovers.length === 1 &&
      deviceKey === next.pem &&
      handovers === 1,
    { ...evidence(moved), deviceKeyMoved: deviceKey === next.pem, handovers },
  );
  check(
    "handOverHostKey: a repeated handover finds the stored handover on the HOST_DB primary and writes nothing",
    again.result.ok &&
      again.result.value.keyHandovers.length === 1 &&
      again.mainHostWrites.length === 0 &&
      again.hostWrites.length === 0 &&
      again.replicaReads.length === 0,
    evidence(again),
  );
}

async function handOverHostKeyRaceReadsHost() {
  const { target, machineToken } = await hostOnly();
  const first = await hostKey();
  const next = await hostKey();
  target.host.prepare("UPDATE remote_hosts SET device_public_key = ? WHERE host_id = ?").run(first.pem, HOST);
  const step = await handover(first, next, target.clock.now);
  let replicaAtRace = Number.POSITIVE_INFINITY;
  target.hooks.host = (query) => {
    if (!query.includes("INSERT INTO remote_host_key_handovers")) return;
    target.hooks.host = null;
    replicaAtRace = target.hostReplicaSql.length;
    target.host
      .prepare(
        `INSERT INTO remote_host_key_handovers(
           handover_id, host_id, issued_at, previous_public_key, public_key, previous_signature, signature, created_at
         ) VALUES ('raced', ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(HOST, step.issuedAt, step.previousPublicKey, step.publicKey, step.previousSignature, step.signature, NOW);
    target.host.prepare("UPDATE remote_hosts SET device_public_key = ? WHERE host_id = ?").run(next.pem, HOST);
  };
  const raced = await traced(
    target,
    () => target.plane({ write: true }).handOverHostKey(OWNER, { hostId: HOST, machineToken, handover: step }),
    "request-replica",
  );
  const replicaReadsAfterRace = target.hostReplicaSql
    .slice(replicaAtRace)
    .filter((statement) => READ_PATTERN.test(statement));
  check(
    "handOverHostKey: when a parallel request stores the same handover first, the HOST_DB primary shows it and the request succeeds",
    raced.result.ok &&
      raced.result.value.keyHandovers.length === 1 &&
      raced.mainHostWrites.length === 0 &&
      replicaAtRace !== Number.POSITIVE_INFINITY &&
      replicaReadsAfterRace.length === 0,
    { ...evidence(raced), replicaReadsAfterRace },
  );
}

async function issueTelegramLinkCodeWritesHost() {
  const { target, machineToken } = await hostOnly();
  const issued = await traced(target, () => target.plane({ write: true }).issueTelegramLinkCode(HOST, machineToken));
  const codes = value(target.host, "SELECT COUNT(*) FROM telegram_link_codes WHERE host_id = ?", HOST);
  check("issueTelegramLinkCode: the link code is written only to HOST_DB", clean(issued) && codes === 1, {
    ...evidence(issued),
    codes,
  });
}

async function issueHostTicketClearsHostHome() {
  const { target, machineToken } = await hostOnly();
  target.host.prepare("UPDATE remote_hosts SET signal_home = 'a' WHERE host_id = ?").run(HOST);
  const issued = await traced(target, () =>
    target.plane({ write: true }).issueHostTicket(HOST, machineToken, { signalHome: null, failedSignalUrl: null }),
  );
  const home = hostColumn(target, "signal_home");
  check(
    "issueHostTicket: a host without signalHome clears its Signal home only on HOST_DB",
    clean(issued) && home === null,
    { ...evidence(issued), home },
  );
}

async function issueHostTicketPlacesHostHome() {
  const { target, machineToken } = await hostOnly();
  const issued = await traced(target, () =>
    target.plane({ write: true }).issueHostTicket(HOST, machineToken, {
      signalHome: true,
      failedSignalUrl: null,
      preferredSignalHome: "a",
    }),
  );
  const home = hostColumn(target, "signal_home");
  check(
    "#storeSignalHome: the chosen Signal home is written only to HOST_DB",
    clean(issued) && issued.result.ok && issued.result.value.signalUrl === HOME_URLS.a && home === "a",
    { ...evidence(issued), signalUrl: issued.result.ok ? issued.result.value.signalUrl : null, home },
  );
}

async function storeSignalHomeRaceReadsHost() {
  const { target, machineToken } = await hostOnly();
  target.hooks.host = (query) => {
    if (!query.startsWith(STORE_SIGNAL_HOME_SQL)) return;
    target.hooks.host = null;
    target.host.prepare("UPDATE remote_hosts SET signal_home = 'b' WHERE host_id = ?").run(HOST);
  };
  const issued = await traced(target, () =>
    target.plane({ write: true }).issueHostTicket(HOST, machineToken, {
      signalHome: true,
      failedSignalUrl: null,
      preferredSignalHome: "a",
    }),
  );
  const home = hostColumn(target, "signal_home");
  check(
    "#storeSignalHome: when a parallel request stores another home first, the HOST_DB primary shows it and the ticket names it",
    issued.result.ok &&
      issued.result.value.signalUrl === HOME_URLS.b &&
      home === "b" &&
      issued.mainHostWrites.length === 0 &&
      issued.replicaReads.length === 0,
    { ...evidence(issued), signalUrl: issued.result.ok ? issued.result.value.signalUrl : null, home },
  );
}

async function registerWebhookRouteWritesHost() {
  const { target, machineToken } = await hostOnly();
  const write = target.plane({ write: true });
  const first = await traced(target, () => write.registerWebhookRoute(HOST, machineToken, ROUTE_ID));
  const again = await traced(target, () => write.registerWebhookRoute(HOST, machineToken, ROUTE_ID));
  const routes = value(target.host, "SELECT COUNT(*) FROM webhook_routes WHERE host_id = ?", HOST);
  check("registerWebhookRoute: the route is written only to HOST_DB", clean(first) && routes === 1, {
    ...evidence(first),
    routes,
  });
  check(
    "registerWebhookRoute: a repeated route is found on the HOST_DB primary with no write, so the host gets its route and no limit error",
    again.result.ok &&
      again.result.value.routeId === ROUTE_ID &&
      again.mainHostWrites.length === 0 &&
      again.hostWrites.length === 0,
    evidence(again),
  );
}

async function issueIngressTicketsWritesHost(cuts?: string) {
  const { target, machineToken } = await hostOnly();
  target.host.prepare("UPDATE remote_hosts SET signal_home = 'a' WHERE host_id = ?").run(HOST);
  const place: IngressHomeRequest = "place";
  const issued = await traced(target, () =>
    target
      .plane({ write: true, ...(cuts ? { cuts } : {}) })
      .issueIngressTickets(HOST, machineToken, new Set(["webhook"]), place),
  );
  const ingressHome = hostColumn(target, "ingress_signal_home");
  check(
    `issueIngressTickets${cuts ? ` with TRUTH_ADD_BACK_CUTS=${cuts}` : ""}: the ingress home row comes from the HOST_DB primary and the ingress home is written only to HOST_DB`,
    clean(issued) && ingressHome === "a",
    { ...evidence(issued), ingressHome },
  );
}

async function unsetFlow() {
  const target = world();
  const plane = target.plane();
  const registeredHost = await run(
    plane.registerHost(OWNER, { hostId: HOST, name: "Studio", ownerMembershipId: "membership-owner" }),
  );
  const token = registeredHost.machineToken ?? "";
  target.clock.now += 1_000;
  await run(plane.createInvite(OWNER, { hostId: HOST, role: "member" }));
  const permanent = await run(plane.createInvite(OWNER, { hostId: HOST, role: "member", permanent: true }));
  await run(plane.revokeInvite(OWNER.id, permanent.inviteId));
  await run(plane.setHostLogo(OWNER.id, HOST, "logo-new"));
  await run(plane.setHostAppearance(OWNER.id, HOST, { shape: "capsule", color: "#123456" }));
  await run(plane.setHostHidden(OWNER.id, HOST, true));
  await run(plane.setHostHidden(OWNER.id, HOST, false));
  const first = await hostKey();
  const next = await hostKey();
  target.main.prepare("UPDATE remote_hosts SET device_public_key = ? WHERE host_id = ?").run(first.pem, HOST);
  const step = await handover(first, next, target.clock.now);
  await run(plane.handOverHostKey(OWNER, { hostId: HOST, machineToken: token, handover: step }));
  await run(plane.handOverHostKey(OWNER, { hostId: HOST, machineToken: token, handover: step }));
  await run(plane.issueTelegramLinkCode(HOST, token));
  await run(plane.issueHostTicket(HOST, token, { signalHome: true, failedSignalUrl: null, preferredSignalHome: "a" }));
  await run(plane.issueHostTicket(HOST, token, { signalHome: null, failedSignalUrl: null }));
  target.hooks.main = (query) => {
    if (!query.startsWith(STORE_SIGNAL_HOME_SQL)) return;
    target.hooks.main = null;
    target.main.prepare("UPDATE remote_hosts SET signal_home = 'b' WHERE host_id = ?").run(HOST);
  };
  const raced = await run(
    plane.issueHostTicket(HOST, token, { signalHome: true, failedSignalUrl: null, preferredSignalHome: "a" }),
  );
  await run(plane.registerWebhookRoute(HOST, token, ROUTE_ID));
  await run(plane.registerWebhookRoute(HOST, token, ROUTE_ID));
  await run(plane.issueIngressTickets(HOST, token, new Set(["webhook"]), "place"));
  await run(target.plane({ cuts: "ingress" }).issueIngressTickets(HOST, token, new Set(["webhook"]), null));
  check(
    "option unset: the 11 functions send no statement to the host database",
    target.hostSql.length === 0 && raced.signalUrl === HOME_URLS.b,
    { hostStatements: target.hostSql.length, racedSignalUrl: raced.signalUrl },
  );
  const statements = target.mainSql;
  if (WRITE_BASELINE) {
    await writeFile(BASELINE, `${JSON.stringify(statements, null, 2)}\n`);
    console.log(`Wrote ${statements.length} statements to ${BASELINE}`);
    return;
  }
  const expected = decodeStatements(readFileSync(BASELINE, "utf8"));
  const firstDifference = statements.findIndex((statement, index) => statement !== expected[index]);
  check(
    "option unset: the main D1 gets the same SQL, in the same order, as the code before this change",
    expected.length > 0 && statements.length === expected.length && firstDifference === -1,
    {
      statements: statements.length,
      baseline: expected.length,
      ...(firstDifference === -1
        ? {}
        : { index: firstDifference, actual: statements[firstDifference], expected: expected[firstDifference] }),
    },
  );
}

const writeScenarios: [string, () => Promise<void>][] = [
  ["createInvite", createInviteWritesHost],
  ["revokeInvite", revokeInviteWritesHost],
  ["setHostLogo", setHostLogoWritesHost],
  ["setHostAppearance", setHostAppearanceWritesHost],
  ["setHostHidden", setHostHiddenWritesHost],
  ["handOverHostKey", handOverHostKeyWritesHost],
  ["handOverHostKey race", handOverHostKeyRaceReadsHost],
  ["issueTelegramLinkCode", issueTelegramLinkCodeWritesHost],
  ["issueHostTicket clear", issueHostTicketClearsHostHome],
  ["issueHostTicket place", issueHostTicketPlacesHostHome],
  ["storeSignalHome race", storeSignalHomeRaceReadsHost],
  ["registerWebhookRoute", registerWebhookRouteWritesHost],
  ["issueIngressTickets", () => issueIngressTicketsWritesHost()],
  ["issueIngressTickets (ingress cut)", () => issueIngressTicketsWritesHost("ingress")],
];

await mkdir(OUT, { recursive: true });
const scenarios: [string, () => Promise<void>][] = WRITE_BASELINE
  ? [["option unset", unsetFlow]]
  : [...writeScenarios, ["option unset", unsetFlow]];
for (const [name, scenario] of scenarios) {
  try {
    await scenario();
  } catch (error) {
    check(`${name}: the scenario runs to the end`, false, { error: String(error) });
  }
}

await writeFile(join(OUT, "report.json"), `${JSON.stringify({ checks }, null, 2)}\n`);
for (const entry of checks) console.log(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}`);
const failures = checks.filter((entry) => !entry.passed);
if (failures.length > 0) {
  console.error(JSON.stringify(failures, null, 2));
  process.exit(1);
}

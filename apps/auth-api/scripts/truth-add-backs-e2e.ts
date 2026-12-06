import { randomBytes } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { HOST_COPY_SINK_SHARDS, HOST_COPY_WINDOW_MS, hostCopySinkName } from "../src/server/host-copy-sink-shard";
import {
  control,
  forgetOwners,
  insert,
  localVars,
  neutralVars,
  productionConfig,
  ROOT,
  ROUTE_HEADER,
  type Stack,
  secretToken,
  settledCounts,
  startStack,
  tokenHash,
} from "./scale-step-stack";
import type { D1Access, D1Session, ScaleCounts } from "./scale-step-worker";

const OUT = join(ROOT, ".openbot-build", "truth-add-backs");
const WORK = join(OUT, "work");
const REPORTS: Record<Cadence, string> = {
  event: join(OUT, "report.json"),
  alarm: join(OUT, "report-alarm.json"),
};
const DAY_MS = 86_400_000;
const COPY_RECHECK_MS = 10 * 60_000;
const AGE_PAST_RECHECK_MS = COPY_RECHECK_MS + 60_000;
const ACTIVE_HOSTS = 3_650;
const FLUSH_WINDOW_MINUTES = 5;
const FLUSH_AFTER_EVENT: EventName = "sessionEnd";
const GROUP_SIZE = 20;
const MEMBERS_PER_HOST = 3;
const SCALE = 10;
const REPLICA_PRIMARY_SHARE = 0.4;
const TAIL_EVENTS = 10_355;
const PEAK_REQUESTS_PER_MINUTE = 13_200;
const PEAK_MAIN_PRIMARY = 14_350;
const PER_MINUTE = PEAK_REQUESTS_PER_MINUTE / TAIL_EVENTS;
const SESSION_CHECK_PRIMARY_PER_MINUTE = 871 + 313;
const SESSION_CHECK_STATEMENT = "SELECT users.id, users.email, users.name, users.avatar_url";
const DAY_FIRST_USES_PER_MINUTE = 166 + 13;
const TEN_X_PRIMARY_LIMIT = 11_500;
const FAILED_BODY_LENGTH = 300;
const NOISE_FLOOR = 0.25;
const NO_SAMPLED_COMPARES = {
  SESSION_TRUTH_COMPARE_SAMPLE: "1000000",
  HOST_TRUTH_SAMPLE: "1000000",
  TICKET_TRUTH_SAMPLE: "1000000",
};
const WRITE_CLASS = /^(?:UPDATE (\w+) SET (\w+)|INSERT (?:OR \w+ )?INTO (\w+)|DELETE FROM (\w+))/u;

type Role = "primary" | "replica";
type EventName =
  | "hostTicketCold"
  | "memberListCold"
  | "checkFirst"
  | "checkOther"
  | "checkAgain"
  | "checkColo"
  | "hostList"
  | "hostListAgain"
  | "hostListExpired"
  | "memberList"
  | "extensionList"
  | "extensionListAgain"
  | "hostTicket"
  | "sessionStart"
  | "sessionStartAgain"
  | "sessionTicket"
  | "sessionEnd"
  | "memberRole"
  | "register"
  | "logout"
  | "alarmFlush";

type ProfileKind =
  | "reference"
  | "noise"
  | "interim"
  | "switch"
  | "combined"
  | "cut"
  | "combinedCut"
  | "combinedAllCuts";

interface Profile {
  readonly name: string;
  readonly label: string;
  readonly vars: Record<string, string>;
  readonly reference: string | null;
  readonly kind: ProfileKind;
  readonly replaces?: string;
}

const HOST_READ_VARS = { HOST_TRUTH_MODE: "read", TICKET_TRUTH_MODE: "read" };
const HOST_OBJECT_VARS = { ...HOST_READ_VARS, HOST_TRUTH_SOURCE: "object" };
const SESSION_OBJECT_VARS = { SESSION_TRUTH_SOURCE: "object" };
const ACTIVITY_OBJECT_VARS = { ACTIVITY_TRUTH_MODE: "object" };
const HOST_LIST_COPY_VARS = { HOST_LIST_COPY_MODE: "on" };
const MEMBERSHIP_READ_VARS = { MEMBERSHIP_TRUTH_MODE: "read" };
const EXTENSION_LIST_VARS = { EXTENSION_SIGN_IN_LIST_MODE: "object" };
const ADD_BACK_CUT_VARS = { TRUTH_ADD_BACK_CUTS: "ticket,flush" };
const ALL_ADD_BACK_CUT_VARS = {
  TRUTH_ADD_BACK_CUTS: "ticket,flush,notices,start,owner,batch,activity,list,members",
  AUTH_EVENT_PUSH: "on",
};
const ALL_SWITCH_VARS = {
  ...HOST_OBJECT_VARS,
  ...SESSION_OBJECT_VARS,
  ...ACTIVITY_OBJECT_VARS,
  ...HOST_LIST_COPY_VARS,
  ...MEMBERSHIP_READ_VARS,
  ...EXTENSION_LIST_VARS,
};

const PROFILES: readonly Profile[] = [
  { name: "baseline", label: "Production vars", vars: {}, reference: null, kind: "reference" },
  { name: "baselineAgain", label: "Production vars again (noise)", vars: {}, reference: "baseline", kind: "noise" },
  {
    name: "hostRead",
    label: "A3 + A6 HOST_TRUTH_MODE=read, TICKET_TRUTH_MODE=read (stage before B1)",
    vars: HOST_READ_VARS,
    reference: "baseline",
    kind: "interim",
  },
  {
    name: "hostObject",
    label: "B1 HOST_TRUTH_SOURCE=object",
    vars: HOST_OBJECT_VARS,
    reference: "baseline",
    kind: "switch",
  },
  {
    name: "sessionObject",
    label: "B2 SESSION_TRUTH_SOURCE=object",
    vars: SESSION_OBJECT_VARS,
    reference: "baseline",
    kind: "switch",
  },
  {
    name: "activityObject",
    label: "B4 ACTIVITY_TRUTH_MODE=object",
    vars: ACTIVITY_OBJECT_VARS,
    reference: "baseline",
    kind: "switch",
  },
  {
    name: "hostListCopy",
    label: "HOST_LIST_COPY_MODE=on",
    vars: HOST_LIST_COPY_VARS,
    reference: "baseline",
    kind: "switch",
  },
  {
    name: "membershipRead",
    label: "MEMBERSHIP_TRUTH_MODE=read",
    vars: MEMBERSHIP_READ_VARS,
    reference: "baseline",
    kind: "switch",
  },
  {
    name: "extensionList",
    label: "EXTENSION_SIGN_IN_LIST_MODE=object",
    vars: EXTENSION_LIST_VARS,
    reference: "baseline",
    kind: "switch",
  },
  {
    name: "allSwitches",
    label: "All switches above together",
    vars: ALL_SWITCH_VARS,
    reference: "baseline",
    kind: "combined",
  },
  {
    name: "hostObjectCuts",
    label: "B1 HOST_TRUTH_SOURCE=object with TRUTH_ADD_BACK_CUTS=ticket,flush",
    vars: { ...HOST_OBJECT_VARS, ...ADD_BACK_CUT_VARS },
    reference: "baseline",
    kind: "cut",
    replaces: "hostObject",
  },
  {
    name: "allSwitchesCuts",
    label: "All switches together with TRUTH_ADD_BACK_CUTS=ticket,flush",
    vars: { ...ALL_SWITCH_VARS, ...ADD_BACK_CUT_VARS },
    reference: "baseline",
    kind: "combinedCut",
  },
  {
    name: "allSwitchesAllCuts",
    label:
      "All switches together with TRUTH_ADD_BACK_CUTS=ticket,flush,notices,start,owner,batch,activity,list,members",
    vars: { ...ALL_SWITCH_VARS, ...ALL_ADD_BACK_CUT_VARS },
    reference: "baseline",
    kind: "combinedAllCuts",
  },
];

function profileCuts(profile: Profile): ReadonlySet<string> {
  return new Set((profile.vars.TRUTH_ADD_BACK_CUTS ?? "").split(","));
}

const ACTIVITY_COPY_EVENT: EventName = "checkFirst";

interface EventRate {
  readonly perMinute: number;
  readonly perMinuteAt10x?: number;
  readonly source: string;
}

function tailRate(events: number, request: string): EventRate {
  return { perMinute: events * PER_MINUTE, source: `${request}: ${events} of ${TAIL_EVENTS} tail events` };
}

const EVENT_RATES: Partial<Record<EventName, EventRate>> = {
  hostList: tailRate(845, "GET /v2/remote/hosts/ (each one a miss: upper bound)"),
  memberList: tailRate(104, "GET /v2/remote/hosts/<id>/members/"),
  extensionList: tailRate(103, "GET /v1/extension-sign-in/requests/ (each one a miss: upper bound)"),
  hostTicket: tailRate(200, "POST /v2/remote/hosts/<id>/ticket"),
  sessionStart: tailRate(400, "POST /v2/remote/sessions/ 201 (each one a new session: upper bound)"),
  sessionTicket: tailRate(1_332, "POST /v2/remote/sessions/<id>/ticket"),
  sessionEnd: tailRate(291, "POST /v2/remote/sessions/<id>/end"),
  register: tailRate(54, "POST /v2/remote/hosts/register"),
};

type Cadence = "event" | "alarm";

const CHANGE_EVENTS: readonly EventName[] = ["sessionStart", "sessionEnd"];

function alarmFlushRate(): EventRate {
  const changes = CHANGE_EVENTS.reduce((sum, event) => sum + (EVENT_RATES[event]?.perMinute ?? 0), 0);
  const window = changes * FLUSH_WINDOW_MINUTES;
  const hostsWithChange = ACTIVE_HOSTS * (1 - Math.exp(-window / ACTIVE_HOSTS));
  return {
    perMinute: hostsWithChange / FLUSH_WINDOW_MINUTES,
    source: `${round(changes, 0)} session starts and ends a minute spread over ${ACTIVE_HOSTS} active hosts (not confirmed), at most one flush per host each ${FLUSH_WINDOW_MINUTES} min`,
  };
}

function sinkWindowsPerMinute(copiesPerMinute: number): number {
  const window = HOST_COPY_WINDOW_MS / 1_000;
  const perShardPerSecond = copiesPerMinute / (60 * HOST_COPY_SINK_SHARDS);
  return (HOST_COPY_SINK_SHARDS * 60 * perShardPerSecond) / (1 + perShardPerSecond * window);
}

function activityWindowRate(): EventRate {
  const copies = DAY_FIRST_USES_PER_MINUTE;
  return {
    perMinute: sinkWindowsPerMinute(copies),
    perMinuteAt10x: sinkWindowsPerMinute(copies * SCALE),
    source: `HostCopySink activity windows: ${copies} activity copies/min (${copies * SCALE} at 10x, upper bound) over ${HOST_COPY_SINK_SHARDS} shards, one window of ${HOST_COPY_WINDOW_MS} ms from the first copy, Poisson copies`,
  };
}

function sinkWindowRate(): EventRate {
  const copies = alarmFlushRate().perMinute;
  return {
    perMinute: sinkWindowsPerMinute(copies),
    perMinuteAt10x: sinkWindowsPerMinute(copies * SCALE),
    source: `HostCopySink windows: ${round(copies, 0)} copies/min (${round(copies * SCALE, 0)} at 10x) over ${HOST_COPY_SINK_SHARDS} shards, one window of ${HOST_COPY_WINDOW_MS} ms from the first copy, Poisson copies`,
  };
}

function alarmEventRates(): Partial<Record<EventName, EventRate>> {
  const { hostList, ...rates } = EVENT_RATES;
  return {
    ...rates,
    ...(hostList
      ? {
          hostListExpired: {
            perMinute: hostList.perMinute,
            source:
              "GET /v2/remote/hosts/: 845 of 10355 tail events, each one on a warm object after the 10 min recheck",
          },
        }
      : {}),
    alarmFlush: alarmFlushRate(),
  };
}

const DAY_FIRST_USES: EventRate = {
  perMinute: DAY_FIRST_USES_PER_MINUTE,
  source: "G23 166 last_used_at writes + about 13 watch tickets a minute (upper bound of day-first uses)",
};

const COPY_RATES: Partial<Record<EventName, EventRate>> = {
  checkFirst: DAY_FIRST_USES,
};

interface User {
  readonly id: string;
  readonly tokenA: string;
  readonly tokenB: string;
  accessToken: string | null;
  sessionId: string | null;
}

interface Host {
  readonly id: string;
  readonly machineToken: string;
}

interface Seed {
  readonly prefix: string;
  readonly checkUsers: User[];
  readonly remoteUsers: User[];
  readonly hosts: Host[];
}

function makeUser(id: string): User {
  return { id, tokenA: secretToken(), tokenB: secretToken(), accessToken: null, sessionId: null };
}

function membershipId(prefix: string, hostIndex: number, userIndex: number): string {
  return `${prefix}-m${hostIndex}-${userIndex}`;
}

function makeSeed(): { seed: Seed; sql: string } {
  const prefix = `truth-${randomBytes(4).toString("hex")}`;
  const now = Date.now();
  const usedAt = now - 2 * DAY_MS;
  const checkUsers = Array.from({ length: GROUP_SIZE }, (_, index) => makeUser(`${prefix}-c${index}`));
  const remoteUsers = Array.from({ length: GROUP_SIZE }, (_, index) => makeUser(`${prefix}-r${index}`));
  const hosts = remoteUsers.map((_, index) => ({ id: `${prefix}-h${index}`, machineToken: secretToken() }));
  const users = [...checkUsers, ...remoteUsers];
  const sessions = users.flatMap((user) => [
    { id: `${user.id}-a`, user, token: user.tokenA },
    { id: `${user.id}-b`, user, token: user.tokenB },
  ]);
  const memberships = hosts.flatMap((host, hostIndex) =>
    Array.from({ length: MEMBERS_PER_HOST }, (_, slot) => {
      const userIndex = (hostIndex + slot) % GROUP_SIZE;
      return [
        membershipId(prefix, hostIndex, userIndex),
        host.id,
        remoteUsers[userIndex]?.id ?? "",
        slot === 0 ? "owner" : "member",
        "active",
        now,
        now,
      ];
    }),
  );
  const sql = [
    insert(
      "users",
      ["id", "identity_key", "email", "name", "created_at", "updated_at"],
      users.map((user) => [user.id, `email:${user.id}@example.test`, `${user.id}@example.test`, user.id, now, now]),
    ),
    insert(
      "auth_sessions",
      ["id", "user_id", "token_hash", "expires_at", "created_at", "last_used_at"],
      sessions.map((session) => [
        session.id,
        session.user.id,
        tokenHash(session.token),
        now + 30 * DAY_MS,
        usedAt,
        usedAt,
      ]),
    ),
    insert(
      "session_token_directory",
      ["token_hash", "user_id", "kind", "session_id", "created_at"],
      sessions.map((session) => [tokenHash(session.token), session.user.id, "auth", session.id, usedAt]),
    ),
    insert(
      "remote_hosts",
      ["host_id", "owner_user_id", "name", "machine_token_hash", "created_at", "updated_at"],
      hosts.map((host, index) => [
        host.id,
        remoteUsers[index]?.id ?? "",
        host.id,
        tokenHash(host.machineToken),
        now,
        now,
      ]),
    ),
    insert(
      "remote_memberships",
      ["membership_id", "host_id", "user_id", "role", "status", "created_at", "updated_at"],
      memberships,
    ),
  ].join("\n");
  return { seed: { prefix, checkUsers, remoteUsers, hosts }, sql };
}

interface Reply {
  readonly status: number;
  readonly body: string;
}

async function call(stack: Stack, route: string, path: string, init: RequestInit = {}): Promise<Reply> {
  const headers = new Headers(init.headers);
  headers.set(ROUTE_HEADER, route);
  const response = await fetch(`${stack.origin}${path}`, { ...init, headers });
  return { status: response.status, body: await response.text() };
}

function readAccessToken(body: string): string | null {
  try {
    const parsed = JSON.parse(body);
    if (typeof parsed === "object" && parsed !== null && "accessToken" in parsed) {
      return typeof parsed.accessToken === "string" ? parsed.accessToken : null;
    }
  } catch {
    return null;
  }
  return null;
}

function readSessionId(body: string): string | null {
  try {
    const parsed = JSON.parse(body);
    if (typeof parsed === "object" && parsed !== null && "sessionId" in parsed) {
      return typeof parsed.sessionId === "string" ? parsed.sessionId : null;
    }
  } catch {
    return null;
  }
  return null;
}

function bearer(token: string | null): Record<string, string> {
  return { authorization: `Bearer ${token ?? ""}` };
}

function jsonInit(method: string, token: string | null, body: unknown): RequestInit {
  return {
    method,
    headers: { ...bearer(token), "content-type": "application/json" },
    body: JSON.stringify(body),
  };
}

function clientPublicKey(): string {
  return randomBytes(32).toString("base64url");
}

interface EventPlan {
  readonly name: EventName;
  readonly group: "check" | "remote";
  readonly expected: number;
  readonly before?: (stack: Stack, seed: Seed) => Promise<void>;
  readonly send: (stack: Stack, seed: Seed, index: number) => Promise<Reply>;
}

function userAt(users: User[], index: number): User {
  const user = users[index];
  if (!user) throw new Error(`No user at ${index}.`);
  return user;
}

function hostAt(seed: Seed, index: number): Host {
  const host = seed.hosts[index];
  if (!host) throw new Error(`No host at ${index}.`);
  return host;
}

async function issue(stack: Stack, route: string, user: User, token: string): Promise<Reply> {
  const reply = await call(stack, route, "/v1/auth/access-token", { method: "POST", headers: bearer(token) });
  user.accessToken = readAccessToken(reply.body) ?? user.accessToken;
  return reply;
}

function hostTicket(route: EventName): EventPlan["send"] {
  return (stack, seed, index) => {
    const host = hostAt(seed, index);
    return call(stack, route, `/v2/remote/hosts/${encodeURIComponent(host.id)}/ticket`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ machineToken: host.machineToken }),
    });
  };
}

function memberList(route: EventName): EventPlan["send"] {
  return (stack, seed, index) =>
    call(stack, route, `/v2/remote/hosts/${encodeURIComponent(hostAt(seed, index).id)}/members/`, {
      headers: bearer(userAt(seed.remoteUsers, index).accessToken),
    });
}

const EVENTS: readonly EventPlan[] = [
  { name: "hostTicketCold", group: "remote", expected: 200, send: hostTicket("hostTicketCold") },
  { name: "memberListCold", group: "remote", expected: 200, send: memberList("memberListCold") },
  {
    name: "checkFirst",
    group: "check",
    expected: 200,
    send: (stack, seed, index) => {
      const user = userAt(seed.checkUsers, index);
      return issue(stack, "checkFirst", user, user.tokenA);
    },
  },
  {
    name: "checkOther",
    group: "check",
    expected: 200,
    send: (stack, seed, index) => {
      const user = userAt(seed.checkUsers, index);
      return issue(stack, "checkOther", user, user.tokenB);
    },
  },
  {
    name: "checkAgain",
    group: "check",
    expected: 200,
    send: (stack, seed, index) => {
      const user = userAt(seed.checkUsers, index);
      return issue(stack, "checkAgain", user, user.tokenA);
    },
  },
  {
    name: "checkColo",
    group: "check",
    expected: 200,
    before: (stack, seed) =>
      forgetOwners(
        stack,
        seed.checkUsers.map((user) => user.tokenA),
      ),
    send: (stack, seed, index) => {
      const user = userAt(seed.checkUsers, index);
      return issue(stack, "checkColo", user, user.tokenA);
    },
  },
  {
    name: "hostList",
    group: "remote",
    expected: 200,
    send: (stack, seed, index) =>
      call(stack, "hostList", "/v2/remote/hosts/", { headers: bearer(userAt(seed.remoteUsers, index).accessToken) }),
  },
  {
    name: "hostListAgain",
    group: "remote",
    expected: 200,
    send: (stack, seed, index) =>
      call(stack, "hostListAgain", "/v2/remote/hosts/", {
        headers: bearer(userAt(seed.remoteUsers, index).accessToken),
      }),
  },
  {
    name: "hostListExpired",
    group: "remote",
    expected: 200,
    before: (stack, seed) =>
      ageCopies(
        stack,
        seed.hosts.map((host) => host.id),
      ),
    send: (stack, seed, index) =>
      call(stack, "hostListExpired", "/v2/remote/hosts/", {
        headers: bearer(userAt(seed.remoteUsers, index).accessToken),
      }),
  },
  { name: "memberList", group: "remote", expected: 200, send: memberList("memberList") },
  {
    name: "extensionList",
    group: "remote",
    expected: 200,
    send: (stack, seed, index) =>
      call(stack, "extensionList", "/v1/extension-sign-in/requests/", {
        headers: bearer(userAt(seed.remoteUsers, index).accessToken),
      }),
  },
  {
    name: "extensionListAgain",
    group: "remote",
    expected: 200,
    send: (stack, seed, index) =>
      call(stack, "extensionListAgain", "/v1/extension-sign-in/requests/", {
        headers: bearer(userAt(seed.remoteUsers, index).accessToken),
      }),
  },
  { name: "hostTicket", group: "remote", expected: 200, send: hostTicket("hostTicket") },
  {
    name: "sessionStart",
    group: "remote",
    expected: 201,
    send: async (stack, seed, index) => {
      const user = userAt(seed.remoteUsers, index);
      const reply = await call(
        stack,
        "sessionStart",
        "/v2/remote/sessions/",
        jsonInit("POST", user.tokenA, { hostId: hostAt(seed, index).id, clientPublicKey: clientPublicKey() }),
      );
      user.sessionId = readSessionId(reply.body) ?? user.sessionId;
      return reply;
    },
  },
  {
    name: "sessionStartAgain",
    group: "remote",
    expected: 201,
    send: (stack, seed, index) =>
      call(
        stack,
        "sessionStartAgain",
        "/v2/remote/sessions/",
        jsonInit("POST", userAt(seed.remoteUsers, index).tokenA, {
          hostId: hostAt(seed, index).id,
          clientPublicKey: clientPublicKey(),
        }),
      ),
  },
  {
    name: "sessionTicket",
    group: "remote",
    expected: 200,
    send: (stack, seed, index) => {
      const user = userAt(seed.remoteUsers, index);
      return call(
        stack,
        "sessionTicket",
        `/v2/remote/sessions/${encodeURIComponent(user.sessionId ?? "")}/ticket`,
        jsonInit("POST", user.tokenA, { clientPublicKey: clientPublicKey() }),
      );
    },
  },
  {
    name: "sessionEnd",
    group: "remote",
    expected: 204,
    send: (stack, seed, index) => {
      const user = userAt(seed.remoteUsers, index);
      return call(stack, "sessionEnd", `/v2/remote/sessions/${encodeURIComponent(user.sessionId ?? "")}/end`, {
        method: "POST",
        headers: bearer(user.tokenA),
      });
    },
  },
  {
    name: "memberRole",
    group: "remote",
    expected: 204,
    send: (stack, seed, index) =>
      call(
        stack,
        "memberRole",
        `/v2/remote/hosts/${encodeURIComponent(hostAt(seed, index).id)}/members/${encodeURIComponent(
          membershipId(seed.prefix, index, (index + 1) % GROUP_SIZE),
        )}`,
        jsonInit("PATCH", userAt(seed.remoteUsers, index).accessToken, { role: "admin" }),
      ),
  },
  {
    name: "register",
    group: "remote",
    expected: 201,
    send: (stack, seed, index) => {
      const host = hostAt(seed, index);
      return call(
        stack,
        "register",
        "/v2/remote/hosts/register",
        jsonInit("POST", userAt(seed.remoteUsers, index).accessToken, {
          hostId: host.id,
          name: `${host.id} renamed`,
          ownerMembershipId: membershipId(seed.prefix, index, index),
          rotateCredential: true,
        }),
      );
    },
  },
  {
    name: "logout",
    group: "check",
    expected: 204,
    send: (stack, seed, index) =>
      call(stack, "logout", "/v1/auth/logout", {
        method: "POST",
        headers: bearer(userAt(seed.checkUsers, index).tokenB),
      }),
  },
];

type Fingerprint = Record<string, number>;

interface EventMeasure {
  readonly event: EventName;
  readonly count: number;
  readonly statuses: Record<string, number>;
  readonly passed: boolean;
  readonly failedBody: string | null;
  readonly events: Fingerprint;
  readonly copies: Fingerprint;
  readonly perEvent: { readonly events: number; readonly copies: number; readonly total: number };
  readonly copyShards: number;
}

function roleOf(session: D1Session, access: D1Access): Role {
  return access === "write" || session === "raw" || session === "first-primary" ? "primary" : "replica";
}

function countsFingerprint(counts: ScaleCounts): Fingerprint {
  const result: Fingerprint = {};
  for (const row of counts.statements) {
    if (row.db !== "main") continue;
    const key = `${row.origin}|${roleOf(row.session, row.access)}|${row.statement}`;
    result[key] = (result[key] ?? 0) + row.count;
  }
  return result;
}

function subtract(after: Fingerprint, before: Fingerprint): Fingerprint {
  const result: Fingerprint = {};
  for (const [key, count] of Object.entries(after)) {
    const delta = count - (before[key] ?? 0);
    if (delta !== 0) result[key] = delta;
  }
  return result;
}

function weight(key: string) {
  return key.split("|")[1] === "primary" ? 1 : REPLICA_PRIMARY_SHARE;
}

function primaryEquivalent(print: Fingerprint): number {
  return Object.entries(print).reduce((sum, [key, count]) => sum + count * weight(key), 0);
}

function round(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

async function copyTruth(
  stack: Stack,
  hosts: readonly string[],
  users: readonly string[],
  alarm = false,
): Promise<void> {
  const response = await fetch(`${stack.origin}/__scale/copy`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ hosts, users, alarm }),
  });
  if (!response.ok) throw new Error(`The copy control answered ${response.status}.`);
  await response.arrayBuffer();
}

async function ageCopies(stack: Stack, hosts: readonly string[]): Promise<void> {
  const response = await fetch(`${stack.origin}/__scale/age`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ hosts, ms: AGE_PAST_RECHECK_MS }),
  });
  if (!response.ok) throw new Error(`The age control answered ${response.status}.`);
  await response.arrayBuffer();
}

function copyTargets(seed: Seed, group: EventPlan["group"]): { hosts: string[]; users: string[] } {
  return group === "check"
    ? { hosts: [], users: seed.checkUsers.map((user) => user.id) }
    : { hosts: seed.hosts.map((host) => host.id), users: seed.remoteUsers.map((user) => user.id) };
}

async function measure(stack: Stack, seed: Seed, plan: EventPlan, cadence: Cadence): Promise<EventMeasure> {
  const targets =
    cadence === "alarm" && plan.group === "remote" ? { hosts: [], users: [] } : copyTargets(seed, plan.group);
  await plan.before?.(stack, seed);
  await settledCounts(stack);
  await control(stack, "reset");
  const replies = await Promise.all(
    Array.from({ length: GROUP_SIZE }, (_, index) =>
      plan.send(stack, seed, index).catch(() => ({ status: 0, body: "" })),
    ),
  );
  const events = countsFingerprint(await settledCounts(stack));
  await copyTruth(stack, targets.hosts, targets.users);
  const copies = subtract(countsFingerprint(await settledCounts(stack)), events);
  const statuses: Record<string, number> = {};
  for (const reply of replies) statuses[String(reply.status)] = (statuses[String(reply.status)] ?? 0) + 1;
  const eventsPerEvent = primaryEquivalent(events) / GROUP_SIZE;
  const copiesPerEvent = primaryEquivalent(copies) / GROUP_SIZE;
  return {
    event: plan.name,
    count: GROUP_SIZE,
    statuses,
    passed: statuses[String(plan.expected)] === GROUP_SIZE,
    failedBody: replies.find((reply) => reply.status !== plan.expected)?.body.slice(0, FAILED_BODY_LENGTH) ?? null,
    events,
    copies,
    perEvent: {
      events: round(eventsPerEvent),
      copies: round(copiesPerEvent),
      total: round(eventsPerEvent + copiesPerEvent),
    },
    copyShards: new Set(seed.checkUsers.map((user) => hostCopySinkName(`${user.id}-a`))).size,
  };
}

async function prepare(stack: Stack, seed: Seed): Promise<void> {
  const replies = await Promise.all(seed.remoteUsers.map((user) => issue(stack, "prepare", user, user.tokenA)));
  const failed = replies.filter((reply) => reply.status !== 200).length;
  if (failed > 0)
    throw new Error(
      `${failed} remote users got no access token: ${replies[0]?.status} ${replies[0]?.body.slice(0, 500)}`,
    );
  await settledCounts(stack);
  await copyTruth(
    stack,
    seed.hosts.map((host) => host.id),
    seed.remoteUsers.map((user) => user.id),
  );
  await settledCounts(stack);
}

interface FlushMeasure {
  readonly hosts: number;
  readonly sinkShards: number;
  readonly fingerprint: Fingerprint;
  readonly perHost: number;
}

interface ProfileRun {
  readonly profile: string;
  readonly label: string;
  readonly modeVars: Record<string, string>;
  readonly loggedErrors: Record<string, number>;
  readonly events: EventMeasure[];
  readonly flush: FlushMeasure | null;
}

async function measureFlush(stack: Stack, seed: Seed): Promise<FlushMeasure> {
  const hosts = seed.hosts.map((host) => host.id);
  await settledCounts(stack);
  await control(stack, "reset");
  await copyTruth(
    stack,
    hosts,
    seed.remoteUsers.map((user) => user.id),
    true,
  );
  const fingerprint = countsFingerprint(await settledCounts(stack));
  return {
    hosts: hosts.length,
    sinkShards: new Set(hosts.map(hostCopySinkName)).size,
    fingerprint,
    perHost: round(primaryEquivalent(fingerprint) / hosts.length),
  };
}

async function runProfile(
  profile: Profile,
  baseVars: Record<string, string>,
  ratelimits: string[],
  cadence: Cadence,
): Promise<ProfileRun> {
  const { seed, sql } = makeSeed();
  const vars = { ...baseVars, ...profile.vars };
  const stack = await startStack(WORK, profile.name, vars, ratelimits, sql);
  try {
    await prepare(stack, seed);
    const events: EventMeasure[] = [];
    let flush: FlushMeasure | null = null;
    for (const plan of EVENTS) {
      events.push(await measure(stack, seed, plan, cadence));
      if (cadence === "alarm" && plan.name === FLUSH_AFTER_EVENT) flush = await measureFlush(stack, seed);
    }
    const counts = await control(stack, "counts");
    console.log(
      `${profile.name}: ${events.map((event) => `${event.event} ${event.perEvent.total}${event.passed ? "" : " (FAILED)"}`).join(", ")}`,
    );
    return {
      profile: profile.name,
      label: profile.label,
      modeVars: Object.fromEntries(Object.entries(vars).filter(([key]) => /_(?:MODE|SOURCE|FILL)$/u.test(key))),
      loggedErrors: counts.loggedErrors,
      events,
      flush,
    };
  } finally {
    await stack.worker.stop();
  }
}

interface AddedClass {
  readonly phase: "events" | "copies";
  readonly statementClass: string;
  readonly sources: string[];
  readonly perEvent: number;
  readonly counted: boolean;
}

interface Comparison {
  readonly event: EventName;
  readonly unit: "event" | "sinkWindow";
  readonly copyUnit: "event" | "sinkWindow";
  readonly valid: boolean;
  readonly addBack: number;
  readonly eventsAddBack: number;
  readonly copiesAddBack: number;
  readonly addBackWithoutFloor: number;
  readonly net: number;
  readonly added: AddedClass[];
}

function statementClass(statement: string): string {
  const match = WRITE_CLASS.exec(statement);
  if (!match) return statement;
  const [, updated, column, inserted, deleted] = match;
  if (updated) return `UPDATE ${updated} SET ${column}`;
  if (inserted) return `INSERT INTO ${inserted}`;
  return `DELETE FROM ${deleted}`;
}

interface ClassTotal {
  weighted: number;
  readonly sources: Set<string>;
}

function classTotals(print: Fingerprint): Map<string, ClassTotal> {
  const totals = new Map<string, ClassTotal>();
  for (const [key, count] of Object.entries(print)) {
    const [origin = "", role = "", ...statement] = key.split("|");
    const name = statementClass(statement.join("|"));
    const total = totals.get(name) ?? { weighted: 0, sources: new Set<string>() };
    total.weighted += count * weight(key);
    total.sources.add(`${origin} ${role}`);
    totals.set(name, total);
  }
  return totals;
}

function addedClasses(
  phase: AddedClass["phase"],
  profile: Fingerprint,
  reference: Fingerprint,
  units: number = GROUP_SIZE,
) {
  const known = classTotals(reference);
  const added: AddedClass[] = [];
  let addBack = 0;
  let addBackWithoutFloor = 0;
  for (const [name, total] of classTotals(profile)) {
    const perEvent = (total.weighted - (known.get(name)?.weighted ?? 0)) / units;
    if (perEvent <= 0) continue;
    const counted = perEvent >= NOISE_FLOOR;
    addBackWithoutFloor += perEvent;
    if (counted) addBack += perEvent;
    added.push({ phase, statementClass: name, sources: [...total.sources], perEvent: round(perEvent), counted });
  }
  return { added, addBack, addBackWithoutFloor };
}

function compareFlush(run: ProfileRun, reference: ProfileRun, cuts: ReadonlySet<string>): Comparison[] {
  if (!run.flush || !reference.flush) return [];
  const batched = cuts.has("batch");
  const units = batched ? run.flush.sinkShards : run.flush.hosts;
  const copies = addedClasses("copies", run.flush.fingerprint, reference.flush.fingerprint, units);
  return [
    {
      event: "alarmFlush",
      unit: batched ? "sinkWindow" : "event",
      copyUnit: batched ? "sinkWindow" : "event",
      valid: true,
      addBack: round(copies.addBack),
      eventsAddBack: 0,
      copiesAddBack: round(copies.addBack),
      addBackWithoutFloor: round(copies.addBackWithoutFloor),
      net: round(((run.flush.perHost - reference.flush.perHost) * run.flush.hosts) / units),
      added: copies.added.toSorted((left, right) => right.perEvent - left.perEvent),
    },
  ];
}

function compare(run: ProfileRun, reference: ProfileRun, cuts: ReadonlySet<string>): Comparison[] {
  return [...compareEvents(run, reference, cuts), ...compareFlush(run, reference, cuts)];
}

function compareEvents(run: ProfileRun, reference: ProfileRun, cuts: ReadonlySet<string>): Comparison[] {
  return run.events.map((measured) => {
    const known = reference.events.find((event) => event.event === measured.event);
    if (!known) throw new Error(`The reference has no ${measured.event}.`);
    const windowed = cuts.has("activity") && measured.event === ACTIVITY_COPY_EVENT;
    const events = addedClasses("events", measured.events, known.events);
    const copies = addedClasses("copies", measured.copies, known.copies, windowed ? measured.copyShards : GROUP_SIZE);
    return {
      event: measured.event,
      unit: "event" as const,
      copyUnit: windowed ? ("sinkWindow" as const) : ("event" as const),
      valid: measured.passed && known.passed,
      addBack: round(events.addBack + copies.addBack),
      eventsAddBack: round(events.addBack),
      copiesAddBack: round(copies.addBack),
      addBackWithoutFloor: round(events.addBackWithoutFloor + copies.addBackWithoutFloor),
      net: round(measured.perEvent.total - known.perEvent.total),
      added: [...events.added, ...copies.added].toSorted((left, right) => right.perEvent - left.perEvent),
    };
  });
}

interface Projection {
  readonly profile: string;
  readonly kind: ProfileKind;
  readonly switch: string;
  readonly event: EventName;
  readonly addBackPerEvent: number;
  readonly eventsAddBackPerEvent: number;
  readonly copiesAddBackPerEvent: number;
  readonly netPerEvent: number;
  readonly eventsPerMinute: number;
  readonly copiesPerMinute: number;
  readonly rateSource: string;
  readonly addBackPerMinute: number;
  readonly addBackPerMinuteAt10x: number;
  readonly netPerMinute: number;
  readonly valid: boolean;
  readonly unit: Comparison["unit"];
  readonly copyUnit: Comparison["copyUnit"];
}

function sessionCheckRate(baseline: ProfileRun): EventRate | null {
  const cold = baseline.events.find((event) => event.event === "checkFirst");
  if (!cold) return null;
  const reads = Object.entries(cold.events)
    .filter(([key]) => key.split("|").slice(2).join("|").startsWith(SESSION_CHECK_STATEMENT))
    .reduce((sum, [, count]) => sum + count, 0);
  if (reads <= 0) return null;
  const perCheck = round(reads / GROUP_SIZE);
  return {
    perMinute: SESSION_CHECK_PRIMARY_PER_MINUTE / perCheck,
    source: `G1 + G11 ${SESSION_CHECK_PRIMARY_PER_MINUTE} q/min (all primary at the peak) ÷ ${perCheck} G1 reads per cold check in the baseline`,
  };
}

function rateFor(event: EventName, checkRate: EventRate | null, cadence: Cadence): EventRate | null {
  if (event === "checkFirst") return checkRate;
  const rates = cadence === "alarm" ? alarmEventRates() : EVENT_RATES;
  return rates[event] ?? null;
}

function project(
  profile: Profile,
  comparisons: Comparison[],
  checkRate: EventRate | null,
  cadence: Cadence,
): Projection[] {
  return comparisons.flatMap((comparison) => {
    const rate = comparison.unit === "sinkWindow" ? sinkWindowRate() : rateFor(comparison.event, checkRate, cadence);
    if (!rate) return [];
    const copyRate =
      comparison.copyUnit === "sinkWindow"
        ? comparison.event === ACTIVITY_COPY_EVENT
          ? activityWindowRate()
          : rate
        : (COPY_RATES[comparison.event] ?? rate);
    const addBackPerMinute = comparison.eventsAddBack * rate.perMinute + comparison.copiesAddBack * copyRate.perMinute;
    const addBackPerMinuteAt10x =
      comparison.eventsAddBack * (rate.perMinuteAt10x ?? rate.perMinute * SCALE) +
      comparison.copiesAddBack * (copyRate.perMinuteAt10x ?? copyRate.perMinute * SCALE);
    const rateSource = copyRate === rate ? rate.source : `events: ${rate.source}; copies: ${copyRate.source}`;
    return [
      {
        profile: profile.name,
        kind: profile.kind,
        switch: profile.label,
        event: comparison.event,
        addBackPerEvent: comparison.addBack,
        eventsAddBackPerEvent: comparison.eventsAddBack,
        copiesAddBackPerEvent: comparison.copiesAddBack,
        netPerEvent: comparison.net,
        eventsPerMinute: round(rate.perMinute, 0),
        copiesPerMinute: round(copyRate.perMinute, 0),
        rateSource,
        addBackPerMinute: round(addBackPerMinute, 0),
        addBackPerMinuteAt10x: round(addBackPerMinuteAt10x, 0),
        netPerMinute: round(comparison.net * rate.perMinute, 0),
        valid: comparison.valid,
        unit: comparison.unit,
        copyUnit: comparison.copyUnit,
      },
    ];
  });
}

function readCadence(argv: string[]): Cadence {
  const option = argv.find((argument) => argument.startsWith("--cadence="));
  const value = option?.slice("--cadence=".length) ?? "event";
  if (value !== "event" && value !== "alarm") throw new Error(`Unknown cadence ${value}.`);
  return value;
}

function afterCutsTotal(projections: readonly Projection[], profiles: readonly Profile[]): number {
  const replaced = new Set(
    profiles.flatMap((profile) => (profile.kind === "cut" && profile.replaces ? [profile.replaces] : [])),
  );
  return projections
    .filter((row) => (row.kind === "switch" && !replaced.has(row.profile)) || row.kind === "cut")
    .reduce((sum, row) => sum + row.addBackPerMinute, 0);
}

function readProfiles(argv: string[]): Profile[] {
  const option = argv.find((argument) => argument.startsWith("--profiles="));
  if (argv.includes("cleanup")) return [];
  if (!option) return [...PROFILES];
  const wanted = new Set(option.slice("--profiles=".length).split(","));
  for (const name of wanted) {
    if (!PROFILES.some((profile) => profile.name === name)) throw new Error(`Unknown profile ${name}.`);
  }
  const needed = new Set(["baseline", ...wanted]);
  for (const profile of PROFILES) if (needed.has(profile.name) && profile.reference) needed.add(profile.reference);
  return PROFILES.filter((profile) => needed.has(profile.name));
}

async function main(): Promise<void> {
  if (process.argv.includes("cleanup")) {
    await rm(WORK, { recursive: true, force: true });
    console.log(`Removed the local state in ${WORK}.`);
    return;
  }
  const profiles = readProfiles(process.argv.slice(2));
  const cadence = readCadence(process.argv.slice(2));
  const report = REPORTS[cadence];
  const config = await productionConfig();
  const ratelimits = config.ratelimits.map((limit) => limit.name);
  const production = neutralVars(config.vars);
  const baseVars = { ...production.vars, ...NO_SAMPLED_COMPARES, ...(await localVars()) };
  const startedAt = new Date().toISOString();
  const runs = new Map<string, ProfileRun>();
  for (const profile of profiles) runs.set(profile.name, await runProfile(profile, baseVars, ratelimits, cadence));
  const baseline = runs.get("baseline");
  if (!baseline) throw new Error("The baseline did not run.");
  const checkRate = sessionCheckRate(baseline);
  const comparisons: Record<string, Comparison[]> = {};
  const projections: Projection[] = [];
  for (const profile of profiles) {
    const run = runs.get(profile.name);
    const reference = profile.reference ? runs.get(profile.reference) : undefined;
    if (!run || !reference) continue;
    const compared = compare(run, reference, profileCuts(profile));
    comparisons[profile.name] = compared;
    if (profile.kind !== "noise") projections.push(...project(profile, compared, checkRate, cadence));
  }
  const totalOf = (kind: ProfileKind) =>
    projections.filter((row) => row.kind === kind).reduce((sum, row) => sum + row.addBackPerMinute, 0);
  const total = totalOf("switch");
  const combined = totalOf("combined");
  const interim = totalOf("interim");
  const afterCuts = afterCutsTotal(projections, profiles);
  const combinedAfterCuts = totalOf("combinedCut");
  const combinedAllCuts = totalOf("combinedAllCuts");
  const combinedAllCutsAt10x = projections
    .filter((row) => row.kind === "combinedAllCuts")
    .reduce((sum, row) => sum + row.addBackPerMinuteAt10x, 0);
  const failures = [...runs.values()].flatMap((run) =>
    run.events
      .filter((event) => !event.passed)
      .map((event) => ({
        profile: run.profile,
        event: event.event,
        statuses: event.statuses,
        body: event.failedBody,
      })),
  );
  await mkdir(OUT, { recursive: true });
  await writeFile(
    report,
    `${JSON.stringify(
      {
        mode: "local",
        cadence,
        startedAt,
        finishedAt: new Date().toISOString(),
        method: {
          usersPerEvent: GROUP_SIZE,
          membersPerHost: MEMBERS_PER_HOST,
          replicaPrimaryShare: REPLICA_PRIMARY_SHARE,
          copies:
            cadence === "alarm"
              ? `Check events: after each batch, the probe forces the AccountLive activity copy for each user. Remote events: no copy after each batch; after the sessionEnd batch and before a member change forces a flush, the probe forces one HostState.flushTruth() for each host and one activity copy for each remote user, so one flush carries all queued changes of that host (alarmFlush). Its rate assumes ${ACTIVE_HOSTS} active hosts (not confirmed) and at most one flush per host each ${FLUSH_WINDOW_MINUTES} min.`
              : "After each event batch, the probe forces HostState.flushTruth() for each host and the AccountLive activity copy for each user, so each event batch pays one HostState copy for each host and one activity copy for each user (upper bound: production copies the activity once per user per day).",
          statementClasses:
            "A write is grouped by verb, table and first SET column, so a changed text of the same write is not an add-back. A read is grouped by its full text. Each phase is compared on its own, so a write that moves from the request to a copy is an add-back.",
          noiseFloor: NOISE_FLOOR,
          sampledCompares:
            "Each profile sets SESSION_TRUTH_COMPARE_SAMPLE, HOST_TRUTH_SAMPLE and TICKET_TRUTH_SAMPLE to 1000000, so random sampled compares do not add noise. Their production cost is in the gap baseline.",
          warmObjects: "hostTicketCold and memberListCold run first; later events find warm HostState objects.",
          neutralizedUrlVars: production.neutralized,
        },
        productionPeak: {
          requestsPerMinute: PEAK_REQUESTS_PER_MINUTE,
          mainPrimaryPerMinute: PEAK_MAIN_PRIMARY,
          tenXPrimaryLimit: TEN_X_PRIMARY_LIMIT,
        },
        sessionCheckRate: checkRate,
        total: {
          addBackPerMinute: Math.round(total),
          addBackPerMinuteAt10x: Math.round(total * SCALE),
          combinedPerMinute: Math.round(combined),
          combinedPerMinuteAt10x: Math.round(combined * SCALE),
          interimPerMinute: Math.round(interim),
          interimPerMinuteAt10x: Math.round(interim * SCALE),
          afterCutsPerMinute: Math.round(afterCuts),
          afterCutsPerMinuteAt10x: Math.round(afterCuts * SCALE),
          combinedAfterCutsPerMinute: Math.round(combinedAfterCuts),
          combinedAfterCutsPerMinuteAt10x: Math.round(combinedAfterCuts * SCALE),
          combinedAllCutsPerMinute: Math.round(combinedAllCuts),
          combinedAllCutsPerMinuteAt10x: Math.round(combinedAllCutsAt10x),
        },
        projections,
        failures,
        comparisons,
        runs: [...runs.values()],
      },
      null,
      2,
    )}\n`,
  );
  for (const row of projections.filter((projection) => projection.addBackPerMinute > 0)) {
    console.log(
      `${row.profile} ${row.event}: +${row.eventsAddBackPerEvent} × ${row.eventsPerMinute}/min + copies ${row.copiesAddBackPerEvent} × ${row.copiesPerMinute}/min = ${row.addBackPerMinute} q/min (10x ${row.addBackPerMinuteAt10x})`,
    );
  }
  console.log(`Sum of single switches: ${Math.round(total)} q/min today, ${Math.round(total * SCALE)} q/min at 10x.`);
  console.log(
    `All switches together: ${Math.round(combined)} q/min today, ${Math.round(combined * SCALE)} q/min at 10x.`,
  );
  if (profiles.some((profile) => profile.kind === "cut")) {
    console.log(
      `Sum of single switches with the cuts: ${Math.round(afterCuts)} q/min today, ${Math.round(afterCuts * SCALE)} q/min at 10x.`,
    );
  }
  if (profiles.some((profile) => profile.kind === "combinedCut")) {
    console.log(
      `All switches together with the cuts: ${Math.round(combinedAfterCuts)} q/min today, ${Math.round(combinedAfterCuts * SCALE)} q/min at 10x.`,
    );
  }
  if (profiles.some((profile) => profile.kind === "combinedAllCuts")) {
    console.log(
      `All switches together with all cuts: ${Math.round(combinedAllCuts)} q/min today, ${Math.round(combinedAllCutsAt10x)} q/min at 10x.`,
    );
  }
  console.log(`Cadence: ${cadence}.`);
  console.log(`Stage A3 + A6 alone: ${Math.round(interim)} q/min today, ${Math.round(interim * SCALE)} q/min at 10x.`);
  const noise = comparisons.baselineAgain ?? [];
  const noiseMax = Math.max(0, ...noise.flatMap((row) => row.added.map((added) => added.perEvent)));
  console.log(`Noise: largest class difference between two baseline runs is ${noiseMax} q per event.`);
  for (const failure of failures) {
    console.log(`FAIL ${failure.profile} ${failure.event}: ${JSON.stringify(failure.statuses)} ${failure.body ?? ""}`);
  }
  console.log(`Report: ${report}`);
  if (failures.length > 0) process.exitCode = 1;
}

await main();

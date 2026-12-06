import { env, waitUntil, withEnv } from "cloudflare:workers";
import { AsyncLocalStorage } from "node:async_hooks";
import { Effect } from "effect";
import "../src/routes/v1/auth/access-token";
import "../src/routes/v1/auth/logout";
import "../src/routes/v1/extension-sign-in/requests/index";
import "../src/routes/v1/me";
import "../src/routes/v1/me/credits/index";
import "../src/routes/v1/me/credits/activity";
import "../src/routes/v2/remote/hosts/index";
import "../src/routes/v2/remote/hosts/$hostId/members/$membershipId";
import "../src/routes/v2/remote/hosts/$hostId/members/index";
import "../src/routes/v2/remote/hosts/$hostId/ticket";
import "../src/routes/v2/remote/hosts/register";
import "../src/routes/v2/remote/sessions/$sessionId/end";
import "../src/routes/v2/remote/sessions/$sessionId/ticket";
import "../src/routes/v2/remote/sessions/index";
import {
  AUTH_EVENT_STORE_HEADER,
  AUTH_EVENT_STORE_VERSION,
  AUTH_EVENT_STORED_HEADER,
} from "@openbot/contracts/signal-protocol/auth-events";
import { AccountLive } from "../src/server/account-live-object";
import { ACTIVITY_COPY_GAP_MS } from "../src/server/activity-truth";
import { ApnsProviderToken } from "../src/server/apns-provider-token-object";
import { installBillingCopyNotice } from "../src/server/billing-copy";
import { setBillingD1Defer } from "../src/server/billing-d1";
import { HostCopySink } from "../src/server/host-copy-sink-object";
import { HostState } from "../src/server/host-state-object";
import { SessionCache } from "../src/server/session-cache";
import { forgetIsolateSessionTokenOwners } from "../src/server/session-directory";
import { TruthCounterSink } from "../src/server/truth-counter-sink-object";
import { requireWorkerBindings, type WorkerBindings } from "../src/server/types";
import { createWorkerHandler } from "../src/server/worker-handler";
import { shimRouteHandler } from "./file-route-shim";

const SCALE_ROUTE_HEADER = "X-Scale-Step-Route";
const OBJECTS_BUCKET = "objects";
const COPIES_BUCKET = "copies";
const STATEMENT_KEY_LENGTH = 160;

export type D1Name = "main" | "billing";
export type D1Session = "raw" | "first-primary" | "first-unconstrained" | "bookmark";
export type D1Access = "read" | "write";
export type QueryOrigin = "worker" | "object";

interface QueryTarget {
  readonly db: D1Name;
  readonly origin: QueryOrigin;
}

export interface D1CountRow {
  readonly route: string;
  readonly db: D1Name;
  readonly session: D1Session;
  readonly access: D1Access;
  readonly origin: QueryOrigin;
  readonly count: number;
}

export interface StatementCountRow {
  readonly route: string;
  readonly db: D1Name;
  readonly session: D1Session;
  readonly access: D1Access;
  readonly origin: QueryOrigin;
  readonly statement: string;
  readonly count: number;
}

export interface ObjectCountRow {
  readonly route: string;
  readonly call: string;
  readonly count: number;
}

export interface OutboundCountRow {
  readonly route: string;
  readonly host: string;
  readonly count: number;
}

export interface ScaleCounts {
  readonly requests: Record<string, number>;
  readonly d1: D1CountRow[];
  readonly statements: StatementCountRow[];
  readonly objects: ObjectCountRow[];
  readonly outbound: OutboundCountRow[];
  readonly loggedErrors: Record<string, number>;
  readonly objectInstances: number;
}

interface FileRoute {
  readonly method: string;
  readonly path: string;
  readonly pattern: RegExp;
  readonly params: readonly string[];
}

const FILE_ROUTES: readonly FileRoute[] = [
  { method: "POST", path: "/v1/auth/access-token", pattern: /^\/v1\/auth\/access-token$/u, params: [] },
  { method: "POST", path: "/v1/auth/logout", pattern: /^\/v1\/auth\/logout$/u, params: [] },
  {
    method: "GET",
    path: "/v1/extension-sign-in/requests/",
    pattern: /^\/v1\/extension-sign-in\/requests\/?$/u,
    params: [],
  },
  { method: "GET", path: "/v1/me", pattern: /^\/v1\/me$/u, params: [] },
  { method: "GET", path: "/v1/me/credits/", pattern: /^\/v1\/me\/credits\/?$/u, params: [] },
  { method: "GET", path: "/v1/me/credits/activity", pattern: /^\/v1\/me\/credits\/activity$/u, params: [] },
  { method: "GET", path: "/v2/remote/hosts/", pattern: /^\/v2\/remote\/hosts\/?$/u, params: [] },
  { method: "POST", path: "/v2/remote/hosts/register", pattern: /^\/v2\/remote\/hosts\/register$/u, params: [] },
  {
    method: "POST",
    path: "/v2/remote/hosts/$hostId/ticket",
    pattern: /^\/v2\/remote\/hosts\/([^/]+)\/ticket$/u,
    params: ["hostId"],
  },
  {
    method: "GET",
    path: "/v2/remote/hosts/$hostId/members/",
    pattern: /^\/v2\/remote\/hosts\/([^/]+)\/members\/?$/u,
    params: ["hostId"],
  },
  {
    method: "PATCH",
    path: "/v2/remote/hosts/$hostId/members/$membershipId",
    pattern: /^\/v2\/remote\/hosts\/([^/]+)\/members\/([^/]+)$/u,
    params: ["hostId", "membershipId"],
  },
  { method: "POST", path: "/v2/remote/sessions/", pattern: /^\/v2\/remote\/sessions\/?$/u, params: [] },
  {
    method: "POST",
    path: "/v2/remote/sessions/$sessionId/ticket",
    pattern: /^\/v2\/remote\/sessions\/([^/]+)\/ticket$/u,
    params: ["sessionId"],
  },
  {
    method: "POST",
    path: "/v2/remote/sessions/$sessionId/end",
    pattern: /^\/v2\/remote\/sessions\/([^/]+)\/end$/u,
    params: ["sessionId"],
  },
];

const CONTROL_BUCKET = "control";
const WRITE_KEYWORDS = /\b(?:INSERT|UPDATE|DELETE|REPLACE|UPSERT|CREATE|DROP|ALTER)\b/iu;
const READ_START = /^\s*(?:SELECT|WITH|PRAGMA|EXPLAIN)\b/iu;

const routes = new AsyncLocalStorage<string>();
const d1Counts = new Map<string, D1CountRow>();
const statementCounts = new Map<string, StatementCountRow>();
const objectCounts = new Map<string, ObjectCountRow>();
const outboundCounts = new Map<string, OutboundCountRow>();
const loggedErrors = new Map<string, number>();
const objectInstances = { count: 0 };
const requestCounts = new Map<string, number>();
const countedEnvs: Record<QueryOrigin, WeakMap<object, WorkerBindings>> = {
  worker: new WeakMap(),
  object: new WeakMap(),
};

function currentRoute(): string {
  return routes.getStore() ?? OBJECTS_BUCKET;
}

function queryAccess(sql: string): D1Access {
  return READ_START.test(sql) && !WRITE_KEYWORDS.test(sql) ? "read" : "write";
}

function noteQuery(target: QueryTarget, session: D1Session, sql: string): void {
  const route = currentRoute();
  if (route === CONTROL_BUCKET) return;
  const access = queryAccess(sql);
  const { db, origin } = target;
  const key = `${route}|${db}|${session}|${access}|${origin}`;
  const known = d1Counts.get(key);
  d1Counts.set(key, { route, db, session, access, origin, count: (known?.count ?? 0) + 1 });
  const statement = statementKey(sql);
  const statementKeyed = `${key}|${statement}`;
  const counted = statementCounts.get(statementKeyed);
  statementCounts.set(statementKeyed, {
    route,
    db,
    session,
    access,
    origin,
    statement,
    count: (counted?.count ?? 0) + 1,
  });
}

function statementKey(sql: string): string {
  return sql.replace(/\s+/gu, " ").trim().slice(0, STATEMENT_KEY_LENGTH);
}

function noteObjectCall(binding: string, method: string): void {
  const route = currentRoute();
  if (route === CONTROL_BUCKET) return;
  const call = `${binding}.${method}`;
  const key = `${route}|${call}`;
  objectCounts.set(key, { route, call, count: (objectCounts.get(key)?.count ?? 0) + 1 });
}

const SIGNAL_AUTH_EVENTS_PATH = "/internal/auth-events";

function storesAuthEvent(url: URL, input: RequestInfo | URL, init: RequestInit | undefined): boolean {
  if (url.pathname !== SIGNAL_AUTH_EVENTS_PATH) return false;
  const request = input instanceof Request ? input : null;
  const method = init?.method ?? request?.method ?? "GET";
  const headers = new Headers(init?.headers ?? request?.headers);
  return method === "POST" && headers.get(AUTH_EVENT_STORE_HEADER) === AUTH_EVENT_STORE_VERSION;
}

function blockedFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = new URL(input instanceof Request ? input.url : String(input));
  const host = url.host;
  const route = currentRoute();
  const stored = storesAuthEvent(url, input, init);
  const target = stored ? `${host} stored auth event` : host;
  const key = `${route}|${target}`;
  outboundCounts.set(key, { route, host: target, count: (outboundCounts.get(key)?.count ?? 0) + 1 });
  if (stored) {
    return Promise.resolve(
      new Response(null, { status: 204, headers: { [AUTH_EVENT_STORED_HEADER]: AUTH_EVENT_STORE_VERSION } }),
    );
  }
  return Promise.reject(new TypeError(`The scale step test blocks outbound fetch to ${host}.`));
}

const writeError = console.error.bind(console);
console.error = (...values: unknown[]) => {
  const route = currentRoute();
  loggedErrors.set(route, (loggedErrors.get(route) ?? 0) + 1);
  writeError(...values);
};

Object.defineProperty(globalThis, "fetch", { value: blockedFetch, writable: true, configurable: true });

function sessionLabel(
  constraint: D1SessionConstraint | D1SessionBookmark | undefined,
): "first-primary" | "first-unconstrained" | "bookmark" {
  if (constraint === "first-primary") return "first-primary";
  if (constraint === undefined || constraint === "first-unconstrained") return "first-unconstrained";
  return "bookmark";
}

class CountedStatement implements D1PreparedStatement {
  constructor(
    readonly source: D1PreparedStatement,
    readonly sql: string,
    readonly note: () => void,
  ) {}

  bind(...values: unknown[]): D1PreparedStatement {
    return new CountedStatement(this.source.bind(...values), this.sql, this.note);
  }

  first<T>(column?: string): Promise<T | null> {
    this.note();
    return column === undefined ? this.source.first<T>() : this.source.first<T>(column);
  }

  run<T>(): Promise<D1Result<T>> {
    this.note();
    return this.source.run<T>();
  }

  all<T>(): Promise<D1Result<T>> {
    this.note();
    return this.source.all<T>();
  }

  raw<T = unknown[]>(options: { columnNames: true }): Promise<[string[], ...T[]]>;
  raw<T = unknown[]>(options?: { columnNames?: false }): Promise<T[]>;
  raw<T = unknown[]>(options?: { columnNames?: boolean }): Promise<[string[], ...T[]] | T[]> {
    this.note();
    return options?.columnNames ? this.source.raw<T>({ columnNames: true }) : this.source.raw<T>();
  }
}

function sourceStatement(statement: D1PreparedStatement): D1PreparedStatement {
  return statement instanceof CountedStatement ? statement.source : statement;
}

function countedBatch(db: QueryTarget, session: D1Session, statements: D1PreparedStatement[]): void {
  for (const statement of statements) {
    noteQuery(db, session, statement instanceof CountedStatement ? statement.sql : "");
  }
}

function countedPrepare(db: QueryTarget, session: D1Session, target: { prepare(query: string): D1PreparedStatement }) {
  return (query: string): D1PreparedStatement =>
    new CountedStatement(target.prepare(query), query, () => noteQuery(db, session, query));
}

function countedSession(db: QueryTarget, source: D1DatabaseSession, session: D1Session): D1DatabaseSession {
  return {
    prepare: countedPrepare(db, session, source),
    batch: <T = unknown>(statements: D1PreparedStatement[]) => {
      countedBatch(db, session, statements);
      return source.batch<T>(statements.map(sourceStatement));
    },
    getBookmark: () => source.getBookmark(),
  };
}

function countedDatabase(db: QueryTarget, source: D1Database): D1Database {
  return {
    prepare: countedPrepare(db, "raw", source),
    batch: <T = unknown>(statements: D1PreparedStatement[]) => {
      countedBatch(db, "raw", statements);
      return source.batch<T>(statements.map(sourceStatement));
    },
    exec: (query: string) => {
      noteQuery(db, "raw", query);
      return source.exec(query);
    },
    withSession: (constraint) => countedSession(db, source.withSession(constraint), sessionLabel(constraint)),
    dump: () => source.dump(),
  };
}

interface StubMethods {
  readonly [method: string]: unknown;
}

function countedStub<T extends StubMethods>(binding: string, stub: T): T {
  return new Proxy(stub, {
    get(target, property) {
      if (typeof property !== "string") return undefined;
      const value = target[property];
      if (property === "then" || typeof value !== "function") return value;
      return (...args: unknown[]) => {
        noteObjectCall(binding, property);
        return Function.prototype.apply.call(value, target, args);
      };
    },
  });
}

function countedNamespace<T extends Rpc.DurableObjectBranded | undefined>(
  binding: string,
  namespace: DurableObjectNamespace<T>,
): DurableObjectNamespace<T> {
  return {
    newUniqueId: (options) => namespace.newUniqueId(options),
    idFromName: (name) => namespace.idFromName(name),
    idFromString: (id) => namespace.idFromString(id),
    get: (id, options) => countedStub(binding, namespace.get(id, options)),
    getByName: (name, options) => countedStub(binding, namespace.getByName(name, options)),
    jurisdiction: (jurisdiction) => countedNamespace(binding, namespace.jurisdiction(jurisdiction)),
  };
}

function countedEnv(source: WorkerBindings, origin: QueryOrigin): WorkerBindings {
  const known = countedEnvs[origin].get(source);
  if (known) return known;
  const counted: WorkerBindings = {
    ...source,
    DB: countedDatabase({ db: "main", origin }, source.DB),
    ...(source.BILLING_DB && { BILLING_DB: countedDatabase({ db: "billing", origin }, source.BILLING_DB) }),
    ...(source.HOST_STATE && { HOST_STATE: countedNamespace("HostState", source.HOST_STATE) }),
    ...(source.ACCOUNT_LIVE && { ACCOUNT_LIVE: countedNamespace("AccountLive", source.ACCOUNT_LIVE) }),
    ...(source.APNS_PROVIDER_TOKEN && {
      APNS_PROVIDER_TOKEN: countedNamespace("ApnsProviderToken", source.APNS_PROVIDER_TOKEN),
    }),
    ...(source.TRUTH_COUNTERS && { TRUTH_COUNTERS: countedNamespace("TruthCounterSink", source.TRUTH_COUNTERS) }),
    ...(source.HOST_COPY_SINK && { HOST_COPY_SINK: countedNamespace("HostCopySink", source.HOST_COPY_SINK) }),
  };
  countedEnvs[origin].set(source, counted);
  return counted;
}

function offlineHost(ctx: DurableObjectState): DurableObjectState {
  ctx.storage.sql.exec(
    "CREATE TABLE IF NOT EXISTS host_presence (slot INTEGER PRIMARY KEY CHECK (slot = 1), offline_at INTEGER NOT NULL)",
  );
  ctx.storage.sql.exec("INSERT OR IGNORE INTO host_presence(slot, offline_at) VALUES (1, ?)", Date.now());
  return ctx;
}

export class ScaleHostState extends HostState {
  #alarmCopy = false;

  constructor(ctx: DurableObjectState, source: WorkerBindings) {
    super(offlineHost(ctx), countedEnv(source, "object"));
    objectInstances.count += 1;
  }

  protected override outboxGapMs(): number {
    return this.#alarmCopy ? 0 : super.outboxGapMs();
  }

  async scaleAlarmCopy(): Promise<void> {
    if (this.pendingTruth().oldest_queued_at === null) return;
    this.#alarmCopy = true;
    try {
      await this.alarm();
    } finally {
      this.#alarmCopy = false;
    }
  }

  scaleAgeCopies(ms: number): void {
    const copies = this.ctx.storage.sql
      .exec("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'host_copy'")
      .toArray();
    if (copies.length === 0) return;
    this.ctx.storage.sql.exec("UPDATE host_copy SET checked_at = checked_at - ?", ms);
  }
}

export class ScaleAccountLive extends AccountLive {
  constructor(ctx: DurableObjectState, source: WorkerBindings) {
    super(ctx, countedEnv(source, "object"));
    objectInstances.count += 1;
  }

  async scaleCopyActivity(): Promise<void> {
    const queued = this.ctx.storage.sql
      .exec("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'truth_activity'")
      .toArray();
    if (queued.length === 0) return;
    this.ctx.storage.sql.exec("UPDATE truth_activity SET queued_at = queued_at - ?", ACTIVITY_COPY_GAP_MS + 60_000);
    await this.alarm();
  }
}

export class ScaleApnsProviderToken extends ApnsProviderToken {
  constructor(ctx: DurableObjectState, source: WorkerBindings) {
    super(ctx, countedEnv(source, "object"));
    objectInstances.count += 1;
  }
}

export class ScaleTruthCounterSink extends TruthCounterSink {
  constructor(ctx: DurableObjectState, source: WorkerBindings) {
    super(ctx, countedEnv(source, "object"));
    objectInstances.count += 1;
  }
}

export class ScaleHostCopySink extends HostCopySink {
  constructor(ctx: DurableObjectState, source: WorkerBindings) {
    super(ctx, countedEnv(source, "object"));
    objectInstances.count += 1;
  }
}

function routeResponse(request: Request): Response | Promise<Response> {
  const url = new URL(request.url);
  for (const route of FILE_ROUTES) {
    const match = route.pattern.exec(url.pathname);
    if (!match || route.method !== request.method) continue;
    const handler = shimRouteHandler(route.method, route.path);
    if (!handler) throw new Error(`No handler for ${route.method} ${route.path}.`);
    const params = Object.fromEntries(
      route.params.map((name, index) => [name, decodeURIComponent(match[index + 1] ?? "")]),
    );
    return handler({ request, params });
  }
  return new Response(null, { status: 404 });
}

const app = createWorkerHandler(routeResponse);

setBillingD1Defer(waitUntil);
installBillingCopyNotice(() => requireWorkerBindings(env), waitUntil);

function snapshot(): ScaleCounts {
  return {
    requests: Object.fromEntries(requestCounts),
    d1: [...d1Counts.values()],
    statements: [...statementCounts.values()],
    objects: [...objectCounts.values()],
    outbound: [...outboundCounts.values()],
    loggedErrors: Object.fromEntries(loggedErrors),
    objectInstances: objectInstances.count,
  };
}

function control(path: string): Response {
  if (path === "/__scale/counts") return Response.json(snapshot());
  if (path === "/__scale/reset") {
    d1Counts.clear();
    statementCounts.clear();
    objectCounts.clear();
    outboundCounts.clear();
    loggedErrors.clear();
    requestCounts.clear();
    return Response.json(snapshot());
  }
  return new Response(null, { status: 404 });
}

async function forgetOwners(request: Request, source: ScaleBindings): Promise<Response> {
  const body: { tokenHashes: string[] } = await request.json();
  forgetIsolateSessionTokenOwners();
  await Effect.runPromise(
    new SessionCache(source.DB).forget(
      { keys: body.tokenHashes.map((hash) => `token:${hash}` as const), subjects: [] },
      Date.now(),
    ),
  );
  return Response.json(snapshot());
}

interface CopyRequest {
  readonly hosts: readonly string[];
  readonly users: readonly string[];
  readonly alarm?: boolean;
}

function isCopyRequest(value: unknown): value is CopyRequest {
  if (typeof value !== "object" || value === null || !("hosts" in value) || !("users" in value)) return false;
  const { hosts, users } = value;
  const alarm = "alarm" in value ? value.alarm : undefined;
  return (
    Array.isArray(hosts) &&
    Array.isArray(users) &&
    hosts.every((host) => typeof host === "string") &&
    users.every((user) => typeof user === "string") &&
    (alarm === undefined || typeof alarm === "boolean")
  );
}

interface ScaleBindings extends WorkerBindings {
  readonly ACCOUNT_LIVE?: DurableObjectNamespace<ScaleAccountLive>;
  readonly HOST_STATE?: DurableObjectNamespace<ScaleHostState>;
}

interface AgeRequest {
  readonly hosts: readonly string[];
  readonly ms: number;
}

function isAgeRequest(value: unknown): value is AgeRequest {
  if (typeof value !== "object" || value === null || !("hosts" in value) || !("ms" in value)) return false;
  const { hosts, ms } = value;
  return Array.isArray(hosts) && hosts.every((host) => typeof host === "string") && typeof ms === "number";
}

async function ageCopies(request: Request, source: ScaleBindings): Promise<Response> {
  const body = await request.json();
  if (!isAgeRequest(body)) return new Response(null, { status: 400 });
  const hostState = source.HOST_STATE;
  if (hostState) {
    await Promise.all(body.hosts.map((hostId) => hostState.get(hostState.idFromName(hostId)).scaleAgeCopies(body.ms)));
  }
  return Response.json({ hosts: body.hosts.length });
}

async function runCopies(request: Request, source: ScaleBindings): Promise<Response> {
  const body = await request.json();
  if (!isCopyRequest(body)) return new Response(null, { status: 400 });
  const hostState = source.HOST_STATE;
  const accountLive = source.ACCOUNT_LIVE;
  await Promise.all([
    ...(hostState
      ? body.hosts.map((hostId) => {
          const host = hostState.get(hostState.idFromName(hostId));
          return body.alarm ? host.scaleAlarmCopy() : host.flushTruth();
        })
      : []),
    ...(accountLive
      ? body.users.map((userId) => accountLive.get(accountLive.idFromName(userId)).scaleCopyActivity())
      : []),
  ]);
  return Response.json({ hosts: body.hosts.length, users: body.users.length });
}

async function countedFetch(request: Request, counted: WorkerBindings, context: ExecutionContext): Promise<Response> {
  const response = await withEnv(counted, () => app.fetch(request, counted, context));
  if (response instanceof Response) return response;
  throw new Error("The handler did not return a response.");
}

export default {
  async fetch(request: Request, source: ScaleBindings, context: ExecutionContext): Promise<Response> {
    const path = new URL(request.url).pathname;
    if (path === "/__scale/copy") return routes.run(COPIES_BUCKET, () => runCopies(request, source));
    if (path === "/__scale/age") return routes.run(COPIES_BUCKET, () => ageCopies(request, source));
    if (path === "/__scale/forget-owners") return routes.run(CONTROL_BUCKET, () => forgetOwners(request, source));
    if (path.startsWith("/__scale/")) return routes.run(CONTROL_BUCKET, () => control(path));
    const route = request.headers.get(SCALE_ROUTE_HEADER) ?? "other";
    requestCounts.set(route, (requestCounts.get(route) ?? 0) + 1);
    return routes.run(route, () => countedFetch(request, countedEnv(source, "worker"), context));
  },
};

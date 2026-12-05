import { env, waitUntil, withEnv } from "cloudflare:workers";
import { AsyncLocalStorage } from "node:async_hooks";
import "../src/routes/v1/auth/access-token";
import "../src/routes/v1/me";
import "../src/routes/v1/me/credits/index";
import "../src/routes/v1/me/credits/activity";
import "../src/routes/v2/remote/hosts/index";
import "../src/routes/v2/remote/hosts/$hostId/ticket";
import "../src/routes/v2/remote/sessions/$sessionId/ticket";
import { AccountLive } from "../src/server/account-live-object";
import { ApnsProviderToken } from "../src/server/apns-provider-token-object";
import { installBillingCopyNotice } from "../src/server/billing-copy";
import { setBillingD1Defer } from "../src/server/billing-d1";
import { HostState } from "../src/server/host-state-object";
import { TruthCounterSink } from "../src/server/truth-counter-sink-object";
import { requireWorkerBindings, type WorkerBindings } from "../src/server/types";
import { createWorkerHandler } from "../src/server/worker-handler";
import { shimRouteHandler } from "./file-route-shim";

const SCALE_ROUTE_HEADER = "X-Scale-Step-Route";
const OBJECTS_BUCKET = "objects";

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
  readonly objects: ObjectCountRow[];
  readonly outbound: OutboundCountRow[];
  readonly loggedErrors: Record<string, number>;
  readonly objectInstances: number;
}

interface FileRoute {
  readonly method: string;
  readonly path: string;
  readonly pattern: RegExp;
  readonly param: string | null;
}

const FILE_ROUTES: readonly FileRoute[] = [
  { method: "POST", path: "/v1/auth/access-token", pattern: /^\/v1\/auth\/access-token$/u, param: null },
  { method: "GET", path: "/v1/me", pattern: /^\/v1\/me$/u, param: null },
  { method: "GET", path: "/v1/me/credits/", pattern: /^\/v1\/me\/credits\/?$/u, param: null },
  { method: "GET", path: "/v1/me/credits/activity", pattern: /^\/v1\/me\/credits\/activity$/u, param: null },
  { method: "GET", path: "/v2/remote/hosts/", pattern: /^\/v2\/remote\/hosts\/?$/u, param: null },
  {
    method: "POST",
    path: "/v2/remote/hosts/$hostId/ticket",
    pattern: /^\/v2\/remote\/hosts\/([^/]+)\/ticket$/u,
    param: "hostId",
  },
  {
    method: "POST",
    path: "/v2/remote/sessions/$sessionId/ticket",
    pattern: /^\/v2\/remote\/sessions\/([^/]+)\/ticket$/u,
    param: "sessionId",
  },
];

const CONTROL_BUCKET = "control";
const WRITE_KEYWORDS = /\b(?:INSERT|UPDATE|DELETE|REPLACE|UPSERT|CREATE|DROP|ALTER)\b/iu;
const READ_START = /^\s*(?:SELECT|WITH|PRAGMA|EXPLAIN)\b/iu;

const routes = new AsyncLocalStorage<string>();
const d1Counts = new Map<string, D1CountRow>();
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
}

function noteObjectCall(binding: string, method: string): void {
  const route = currentRoute();
  if (route === CONTROL_BUCKET) return;
  const call = `${binding}.${method}`;
  const key = `${route}|${call}`;
  objectCounts.set(key, { route, call, count: (objectCounts.get(key)?.count ?? 0) + 1 });
}

function blockedFetch(input: RequestInfo | URL): Promise<Response> {
  const host = new URL(input instanceof Request ? input.url : String(input)).host;
  const route = currentRoute();
  const key = `${route}|${host}`;
  outboundCounts.set(key, { route, host, count: (outboundCounts.get(key)?.count ?? 0) + 1 });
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

function countedOptional<T extends Rpc.DurableObjectBranded | undefined>(
  binding: string,
  namespace: DurableObjectNamespace<T> | undefined,
): DurableObjectNamespace<T> | undefined {
  return namespace === undefined ? undefined : countedNamespace(binding, namespace);
}

function countedEnv(source: WorkerBindings, origin: QueryOrigin): WorkerBindings {
  const known = countedEnvs[origin].get(source);
  if (known) return known;
  const counted: WorkerBindings = {
    ...source,
    DB: countedDatabase({ db: "main", origin }, source.DB),
    BILLING_DB:
      source.BILLING_DB === undefined ? undefined : countedDatabase({ db: "billing", origin }, source.BILLING_DB),
    HOST_STATE: countedOptional("HostState", source.HOST_STATE),
    ACCOUNT_LIVE: countedOptional("AccountLive", source.ACCOUNT_LIVE),
    APNS_PROVIDER_TOKEN: countedOptional("ApnsProviderToken", source.APNS_PROVIDER_TOKEN),
    TRUTH_COUNTERS: countedOptional("TruthCounterSink", source.TRUTH_COUNTERS),
  };
  countedEnvs[origin].set(source, counted);
  return counted;
}

export class ScaleHostState extends HostState {
  constructor(ctx: DurableObjectState, source: WorkerBindings) {
    super(ctx, countedEnv(source, "object"));
    objectInstances.count += 1;
  }
}

export class ScaleAccountLive extends AccountLive {
  constructor(ctx: DurableObjectState, source: WorkerBindings) {
    super(ctx, countedEnv(source, "object"));
    objectInstances.count += 1;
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

function routeResponse(request: Request): Response | Promise<Response> {
  const url = new URL(request.url);
  for (const route of FILE_ROUTES) {
    const match = route.pattern.exec(url.pathname);
    if (!match || route.method !== request.method) continue;
    const handler = shimRouteHandler(route.method, route.path);
    if (!handler) throw new Error(`No handler for ${route.method} ${route.path}.`);
    const params: Record<string, string> = route.param ? { [route.param]: decodeURIComponent(match[1] ?? "") } : {};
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
    objectCounts.clear();
    outboundCounts.clear();
    loggedErrors.clear();
    requestCounts.clear();
    return Response.json(snapshot());
  }
  return new Response(null, { status: 404 });
}

async function countedFetch(request: Request, counted: WorkerBindings, context: ExecutionContext): Promise<Response> {
  const response = await withEnv(counted, () => app.fetch(request, counted, context));
  if (response instanceof Response) return response;
  throw new Error("The handler did not return a response.");
}

export default {
  async fetch(request: Request, source: WorkerBindings, context: ExecutionContext): Promise<Response> {
    const path = new URL(request.url).pathname;
    if (path.startsWith("/__scale/")) return routes.run(CONTROL_BUCKET, () => control(path));
    const route = request.headers.get(SCALE_ROUTE_HEADER) ?? "other";
    requestCounts.set(route, (requestCounts.get(route) ?? 0) + 1);
    return routes.run(route, () => countedFetch(request, countedEnv(source, "worker"), context));
  },
};

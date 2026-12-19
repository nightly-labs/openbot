import { withEnv } from "cloudflare:workers";
import { type HostKeyHandover, hostKeyHandoverStatement } from "@openbot/contracts/host-key-handover";
import { Effect, Exit } from "effect";
import { AccountLive } from "../src/server/account-live-object";
import { HostListCopy } from "../src/server/host-list-copy";
import { hostListResponse } from "../src/server/host-list-route";
import { RemoteControlPlane } from "../src/server/remote-control-plane";
import type { AuthUser, WorkerBindings } from "../src/server/types";
import { createWorkerHandler } from "../src/server/worker-handler";

const realNow = Date.now.bind(Date);
let clockOffsetMs = 0;
Date.now = () => realNow() + clockOffsetMs;

class CountedStatement implements D1PreparedStatement {
  constructor(
    readonly source: D1PreparedStatement,
    readonly sql: string,
    readonly record: (sql: string) => void,
  ) {}

  bind(...values: unknown[]): D1PreparedStatement {
    return new CountedStatement(this.source.bind(...values), this.sql, this.record);
  }

  async first<T>(column?: string): Promise<T | null> {
    this.record(this.sql);
    return column === undefined ? this.source.first<T>() : this.source.first<T>(column);
  }

  async run<T>(): Promise<D1Result<T>> {
    this.record(this.sql);
    return this.source.run<T>();
  }

  async all<T>(): Promise<D1Result<T>> {
    this.record(this.sql);
    return this.source.all<T>();
  }

  raw<T = unknown[]>(options: { columnNames: true }): Promise<[string[], ...T[]]>;
  raw<T = unknown[]>(options?: { columnNames?: false }): Promise<T[]>;
  async raw<T = unknown[]>(options?: { columnNames?: boolean }): Promise<[string[], ...T[]] | T[]> {
    this.record(this.sql);
    return options?.columnNames ? this.source.raw<T>({ columnNames: true }) : this.source.raw<T>();
  }
}

function sourceStatements(statements: D1PreparedStatement[], record: (sql: string) => void): D1PreparedStatement[] {
  return statements.map((statement) => {
    if (!(statement instanceof CountedStatement)) return statement;
    record(statement.sql);
    return statement.source;
  });
}

class CountedSession implements D1DatabaseSession {
  constructor(
    readonly source: D1DatabaseSession,
    readonly record: (sql: string) => void,
  ) {}

  prepare(query: string): D1PreparedStatement {
    return new CountedStatement(this.source.prepare(query), query, this.record);
  }

  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
    return this.source.batch<T>(sourceStatements(statements, this.record));
  }

  getBookmark(): D1SessionBookmark | null {
    return this.source.getBookmark();
  }
}

class CountedDatabase implements D1Database {
  constructor(
    readonly source: D1Database,
    readonly record: (sql: string) => void,
  ) {}

  prepare(query: string): D1PreparedStatement {
    return new CountedStatement(this.source.prepare(query), query, this.record);
  }

  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
    return this.source.batch<T>(sourceStatements(statements, this.record));
  }

  exec(query: string): Promise<D1ExecResult> {
    this.record(query);
    return this.source.exec(query);
  }

  withSession(constraintOrBookmark?: D1SessionBookmark | D1SessionConstraint): D1DatabaseSession {
    return new CountedSession(this.source.withSession(constraintOrBookmark), this.record);
  }

  dump(): Promise<ArrayBuffer> {
    return this.source.dump();
  }
}

function oneLine(sql: string): string {
  return sql.replace(/\s+/gu, " ").trim();
}

export class CountedAccountLive extends AccountLive {
  readonly #queries: string[];
  readonly #database: { overloaded: boolean };

  constructor(ctx: DurableObjectState, env: WorkerBindings) {
    const queries: string[] = [];
    const database = { overloaded: false };
    super(ctx, {
      ...env,
      DB: new CountedDatabase(env.DB, (sql) => {
        if (database.overloaded) throw new Error("D1_ERROR: Database is overloaded. Requests queued for too long.");
        queries.push(oneLine(sql));
      }),
    });
    this.#queries = queries;
    this.#database = database;
  }

  takeQueries(): string[] {
    return this.#queries.splice(0);
  }

  setClockOffset(offsetMs: number): void {
    clockOffsetMs = offsetMs;
  }

  overload(on: boolean): void {
    this.#database.overloaded = on;
    this.changed(["servers"], null);
  }
}

interface ProbeBindings extends WorkerBindings {
  readonly ACCOUNT_LIVE?: DurableObjectNamespace<CountedAccountLive>;
  readonly ACCOUNT_LIVE_COUNTED: DurableObjectNamespace<CountedAccountLive>;
}

const mainQueries: string[] = [];
let countedEnv: ProbeBindings | null = null;

function countedBindings(env: ProbeBindings): ProbeBindings {
  countedEnv ??= { ...env, DB: new CountedDatabase(env.DB, (sql) => mainQueries.push(oneLine(sql))) };
  return countedEnv;
}

function inEnv<T>(next: ProbeBindings, work: () => Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    withEnv(next, () => work().then(resolve, reject));
  });
}

export type ProbeRequest =
  | { op: "queries"; userId: string }
  | { op: "overload-object"; userId: string; on: boolean }
  | { op: "set-clock-offset"; userId: string; offsetMs: number }
  | { op: "object-host-list"; user: AuthUser }
  | { op: "ordered-reads"; user: AuthUser; hostId: string }
  | {
      op: "handover-statement";
      handover: Pick<HostKeyHandover, "hostId" | "issuedAt" | "previousPublicKey" | "publicKey">;
    }
  | {
      op: "register";
      user: AuthUser;
      hostId: string;
      name: string;
      ownerMembershipId: string;
      devicePublicKey: string;
    }
  | { op: "revoke-member"; actorUserId: string; hostId: string; membershipId: string }
  | { op: "revoke-member-silently"; membershipId: string }
  | { op: "create-owner-transfer"; user: AuthUser; hostId: string; email: string }
  | { op: "cancel-owner-transfer"; user: AuthUser; hostId: string }
  | { op: "accept-owner-transfer"; user: AuthUser; transferId: string }
  | { op: "hand-over-key"; user: AuthUser; hostId: string; machineToken: string; handover: HostKeyHandover };

export interface ProbeResult {
  ok: boolean;
  main?: string[];
  object?: string[];
  value?: unknown;
  error?: string;
}

const hostList = createWorkerHandler(hostListResponse);

async function planeResult(work: Effect.Effect<unknown, unknown>): Promise<ProbeResult> {
  const exit = await Effect.runPromiseExit(work);
  if (Exit.isSuccess(exit)) return { ok: true, value: exit.value };
  return { ok: false, error: String(exit.cause) };
}

async function probe(request: ProbeRequest, env: ProbeBindings): Promise<ProbeResult> {
  if (request.op === "queries") {
    const namespace = env.ACCOUNT_LIVE_COUNTED;
    const object = await namespace.get(namespace.idFromName(request.userId)).takeQueries();
    return { ok: true, main: mainQueries.splice(0), object };
  }
  if (request.op === "overload-object") {
    const namespace = env.ACCOUNT_LIVE_COUNTED;
    await namespace.get(namespace.idFromName(request.userId)).overload(request.on);
    return { ok: true };
  }
  if (request.op === "set-clock-offset") {
    clockOffsetMs = request.offsetMs;
    for (const namespace of [env.ACCOUNT_LIVE, env.ACCOUNT_LIVE_COUNTED]) {
      if (namespace) await namespace.get(namespace.idFromName(request.userId)).setClockOffset(request.offsetMs);
    }
    return { ok: true };
  }
  if (request.op === "object-host-list") {
    const namespace = env.ACCOUNT_LIVE_COUNTED;
    return { ok: true, value: await namespace.get(namespace.idFromName(request.user.id)).hostList(request.user, null) };
  }
  if (request.op === "handover-statement") return { ok: true, value: hostKeyHandoverStatement(request.handover) };
  if (request.op === "revoke-member-silently") {
    await env.DB.prepare("UPDATE remote_memberships SET status = 'revoked', updated_at = ? WHERE membership_id = ?")
      .bind(Date.now(), request.membershipId)
      .run();
    return { ok: true };
  }
  const plane = new RemoteControlPlane(env);
  if (request.op === "ordered-reads") {
    const snapshot = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    let reads = 0;
    const copy = new HostListCopy({
      async read(user, bookmark) {
        const first = ++reads === 1;
        const body = await Effect.runPromise(plane.listHostsWithTransfers(user));
        if (first) {
          snapshot.resolve();
          await release.promise;
        }
        return { body, bookmark };
      },
    });
    const { user, hostId } = request;
    const rename = (name: string) =>
      env.DB.prepare("UPDATE remote_hosts SET name = ? WHERE host_id = ?").bind(name, hostId).run();
    const earlier = copy.list(user, null, Date.now());
    const joined = copy.list(user, null, Date.now());
    const next = "00000000-00000002";
    try {
      await Promise.race([
        snapshot.promise,
        earlier.then(() => {
          throw new Error("The first list failed.");
        }),
      ]);
      await rename("New name");
      const recent = await copy.list(user, next, Date.now());
      release.resolve();
      const original = await earlier;
      const cached = await copy.list(user, null, Date.now());
      const repeated = await copy.list(user, next, Date.now());
      return {
        ok: true,
        value: {
          reads,
          joined: joined === earlier,
          original: original.kind === "list" && !original.text.includes("New name"),
          recent: recent.kind === "list" && recent.text.includes("New name"),
          cached: cached.kind === "list" && recent.kind === "list" && cached.text === recent.text,
          repeated: repeated.kind === "list" && recent.kind === "list" && repeated.text === recent.text,
        },
      };
    } finally {
      release.resolve();
      await rename(hostId);
    }
  }
  if (request.op === "register")
    return planeResult(
      plane.registerHost(request.user, {
        hostId: request.hostId,
        name: request.name,
        ownerMembershipId: request.ownerMembershipId,
        devicePublicKey: request.devicePublicKey,
      }),
    );
  if (request.op === "revoke-member")
    return planeResult(
      plane.changeMembership(request.actorUserId, {
        hostId: request.hostId,
        membershipId: request.membershipId,
        revoke: true,
      }),
    );
  if (request.op === "create-owner-transfer")
    return planeResult(plane.createOwnerTransfer(request.user, { hostId: request.hostId, email: request.email }));
  if (request.op === "cancel-owner-transfer")
    return planeResult(plane.cancelOwnerTransfer(request.user, request.hostId));
  if (request.op === "accept-owner-transfer")
    return planeResult(plane.acceptOwnerTransfer(request.user, request.transferId));
  return planeResult(
    plane.handOverHostKey(request.user, {
      hostId: request.hostId,
      machineToken: request.machineToken,
      handover: request.handover,
    }),
  );
}

export default {
  async fetch(request: Request, env: ProbeBindings): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/__probe" && request.method === "POST") {
      const body: ProbeRequest = await request.json();
      return Response.json(await probe(body, env));
    }
    const counted = countedBindings(env);
    return inEnv(counted, () => hostList.fetch(request, counted));
  },
};

import { ACCOUNT_BOOKMARK_HEADER } from "@openbot/contracts/account-bookmark";
import { Effect } from "effect";
import { withD1RequestSession } from "../src/server/d1-request-session";
import { HostCredentialCache } from "../src/server/host-credential-cache";
import { HostedServerService } from "../src/server/hosted-server-service";
import { observedD1 } from "../src/server/observed-d1";
import { RemoteControlPlane } from "../src/server/remote-control-plane";
import type { AuthUser } from "../src/server/types";

export interface ProbeOptions {
  cuts: "on" | "off";
  lag?: boolean;
  lifecycle?: boolean;
  listCache?: "on" | "off";
  sessionBookmark?: string;
}

export type ProbeRequest =
  | { op: "route-state"; hostId: string }
  | { op: "status"; userId: string; serverId: string }
  | { op: "register"; userId: string; hostId: string }
  | { op: "activity"; serverId: string; token: string; inUse: boolean; nextRunAt?: number | null }
  | { op: "pool"; hostId: string; token: string }
  | { op: "row"; serverId: string }
  | { op: "list"; userId: string; bookmark?: string }
  | { op: "delete"; userId: string; serverId: string; confirmName: string };

export interface D1Call {
  session: string;
  sql: string;
}

interface ProbeEnv {
  DB: D1Database;
  REMOTE_TICKET_PRIVATE_JWK: string;
  REMOTE_TICKET_PUBLIC_JWKS: string;
  REMOTE_TICKET_KEY_ID: string;
  REMOTE_SIGNAL_URL: string;
}

const LAGGING_SESSIONS: readonly string[] = ["first-unconstrained"];

function compact(sql: string): string {
  return sql.replace(/\s+/gu, " ").trim();
}

function recorded(
  source: D1Database | D1DatabaseSession,
  session: string,
  calls: D1Call[],
  lagging: boolean,
): (sql: string) => D1PreparedStatement {
  return (sql) => {
    calls.push({ session, sql: compact(sql) });
    const read = /^\s*SELECT\b/iu.test(sql);
    return source.prepare(lagging && read ? `SELECT * FROM (${sql}) WHERE 0` : sql);
  };
}

function sessionStart(constraint: D1SessionConstraint | D1SessionBookmark | undefined, fake: string | undefined) {
  if (fake === undefined) return constraint;
  return constraint === "first-primary" ? constraint : "first-unconstrained";
}

function countedDatabase(database: D1Database, calls: D1Call[], options: ProbeOptions): D1Database {
  const lag = options.lag === true;
  const fake = options.sessionBookmark;
  return {
    prepare: recorded(database, "primary", calls, false),
    batch: (statements) => database.batch(statements),
    exec: (query) => {
      calls.push({ session: "primary", sql: compact(query) });
      return database.exec(query);
    },
    withSession: (constraint) => {
      const session = database.withSession(sessionStart(constraint, fake));
      const label = typeof constraint === "string" ? constraint : "bookmark";
      return {
        prepare: recorded(session, label, calls, lag && LAGGING_SESSIONS.includes(label)),
        batch: (statements) => session.batch(statements),
        getBookmark: () => fake ?? session.getBookmark(),
      };
    },
    dump: () => database.dump(),
  };
}

function user(id: string): AuthUser {
  return { id, email: `${id}@example.test`, name: id, avatarUrl: null, analyticsEnabled: null, chatColor: null };
}

async function outcome<A>(operation: Effect.Effect<A, object>) {
  const result = await Effect.runPromise(Effect.result(operation));
  if (result._tag === "Success") return { ok: true as const, value: result.success };
  const failure = result.failure;
  return {
    ok: false as const,
    code: "code" in failure ? String(failure.code) : failure.constructor.name,
    status: "status" in failure ? Number(failure.status) : null,
  };
}

async function statusResponse(service: HostedServerService, request: Extract<ProbeRequest, { op: "status" }>) {
  const result = await outcome(service.status(user(request.userId), request.serverId));
  if (result.ok) return Response.json(result.value);
  return Response.json({ code: result.code }, { status: result.status ?? 500 });
}

async function listResponse(service: HostedServerService, request: Extract<ProbeRequest, { op: "list" }>) {
  const result = await outcome(service.list(user(request.userId)));
  if (result.ok) return Response.json(result.value.servers.map((server) => server.serverId));
  return Response.json({ code: result.code }, { status: result.status ?? 500 });
}

async function run(
  request: ProbeRequest,
  env: ProbeEnv,
  database: D1Database,
  counted: D1Database,
  options: ProbeOptions,
) {
  const addBacks = [
    ...(options.listCache === "on" ? ["hosted-list"] : []),
    ...(options.lifecycle ? ["hosted-lifecycle"] : []),
  ];
  const hosting = new HostedServerService({
    DB: database,
    HOSTED_SERVER_D1_CUTS: options.cuts,
    TRUTH_ADD_BACK_CUTS: addBacks.length > 0 ? addBacks.join(",") : "off",
  });
  switch (request.op) {
    case "activity": {
      const report =
        request.nextRunAt === undefined
          ? { inUse: request.inUse }
          : { inUse: request.inUse, nextRunAt: request.nextRunAt };
      return outcome(hosting.reportActivity(request.token, request.serverId, report));
    }
    case "pool":
      return outcome(hosting.poolAssignment(request.hostId, request.token));
    case "row":
      return {
        ok: true as const,
        value: await env.DB.prepare(
          "SELECT desired_state, next_run_at, last_active_at, updated_at FROM hosted_servers WHERE server_id = ?",
        )
          .bind(request.serverId)
          .first(),
      };
    case "route-state":
      return outcome(hosting.routeState(request.hostId));
    case "status": {
      const response = await withD1RequestSession(
        new Request("http://probe.test/v2/hosting/servers/status", { method: "GET" }),
        counted,
        () => statusResponse(hosting, request),
      );
      return { ok: response.ok, status: response.status, value: await response.json() };
    }
    case "register": {
      const plane = new RemoteControlPlane(
        {
          DB: database,
          REMOTE_TICKET_PRIVATE_JWK: env.REMOTE_TICKET_PRIVATE_JWK,
          REMOTE_TICKET_PUBLIC_JWKS: env.REMOTE_TICKET_PUBLIC_JWKS,
          REMOTE_TICKET_KEY_ID: env.REMOTE_TICKET_KEY_ID,
          REMOTE_SIGNAL_URL: env.REMOTE_SIGNAL_URL,
          HOSTED_SERVER_D1_CUTS: options.cuts,
        },
        {
          schedule: () => undefined,
          fetch: async () => new Response("{}", { status: 200 }),
          hostState: null,
          hostCredentials: new HostCredentialCache(),
        },
      );
      const result = await outcome(
        plane.registerHost(user(request.userId), {
          hostId: request.hostId,
          name: request.hostId,
          ownerMembershipId: `${request.hostId}:${request.userId}`,
        }),
      );
      return result.ok ? { ok: true as const } : result;
    }
    case "list": {
      const headers: Record<string, string> = request.bookmark ? { [ACCOUNT_BOOKMARK_HEADER]: request.bookmark } : {};
      const response = await withD1RequestSession(
        new Request("http://probe.test/v2/hosting/servers/", { method: "GET", headers }),
        counted,
        () => listResponse(hosting, request),
      );
      return { ok: response.ok, status: response.status, value: await response.json() };
    }
    case "delete": {
      const response = await withD1RequestSession(
        new Request("http://probe.test/v2/hosting/servers/lifecycle", { method: "POST" }),
        counted,
        async () => {
          const result = await outcome(
            hosting.lifecycle(user(request.userId), request.serverId, {
              serverId: request.serverId,
              action: "delete",
              timing: "now",
              confirmName: request.confirmName,
            }),
          );
          return result.ok
            ? Response.json(null)
            : Response.json({ code: result.code }, { status: result.status ?? 500 });
        },
      );
      return { ok: response.ok, status: response.status, value: await response.json() };
    }
  }
}

export default {
  async fetch(request: Request, env: ProbeEnv): Promise<Response> {
    const body = await request.json<{ options: ProbeOptions; request: ProbeRequest }>();
    const calls: D1Call[] = [];
    const counted = countedDatabase(env.DB, calls, body.options);
    const result = await run(body.request, env, observedD1(counted), counted, body.options);
    return Response.json({ ...result, d1: calls });
  },
};

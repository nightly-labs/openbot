import type { IngressHomeRequest, IngressTicketRoute } from "@openbot/contracts/remote-control-plane";
import type { IngressRoute } from "@openbot/contracts/signal-protocol/ingress-queue";
import { Effect } from "effect";
import { HostCredentialCache } from "../src/server/host-credential-cache";
import { RemoteControlPlane } from "../src/server/remote-control-plane";
import { countedDatabase, type D1Call, type D1Count } from "./host-state-object-worker";

export interface ProbeOptions {
  cache: "on" | "off";
  staleSignalHome?: string | null;
}

export type ProbeRequest =
  | { op: "route-host"; route: IngressRoute }
  | { op: "ingress-home"; hostId: string }
  | {
      op: "host-ticket";
      hostId: string;
      token: string;
      failedSignalUrl?: string | null;
    }
  | {
      op: "ingress-tickets";
      hostId: string;
      token: string;
      routes: IngressTicketRoute[];
      home: IngressHomeRequest | null;
    }
  | { op: "slack-unlink"; hostId: string; token: string; teamId: string }
  | { op: "slack-uninstall"; appId: string; teamId: string; removedAt: number }
  | { op: "discord-unlink"; hostId: string; token: string; guildId: string }
  | { op: "webhook-register"; hostId: string; token: string; routeId: string }
  | { op: "webhook-unlink"; hostId: string; token: string; routeId: string }
  | { op: "read-host"; hostId: string };

interface ProbeEnv {
  DB: D1Database;
  REMOTE_TICKET_PRIVATE_JWK: string;
  REMOTE_TICKET_PUBLIC_JWKS: string;
  REMOTE_TICKET_KEY_ID: string;
  REMOTE_SIGNAL_URL: string;
  REMOTE_SIGNAL_HOMES: string;
}

const HOST_ROW_READ = /^SELECT host_id, owner_user_id, .*signal_home.* FROM remote_hosts WHERE host_id = \? LIMIT 1$/u;

function compact(sql: string): string {
  return sql.replace(/\s+/gu, " ").trim();
}

class StaleHomeStatement implements D1PreparedStatement {
  constructor(
    readonly statement: D1PreparedStatement,
    readonly home: string | null,
  ) {}

  bind(...values: unknown[]): D1PreparedStatement {
    return new StaleHomeStatement(this.statement.bind(...values), this.home);
  }

  first<T = unknown>(colName: string): Promise<T | null>;
  first<T>(): Promise<T | null>;
  async first<T>(colName?: string): Promise<T | null> {
    if (colName !== undefined) return this.statement.first<T>(colName);
    const row = await this.statement.first<T>();
    return row === null ? null : { ...row, signal_home: this.home };
  }

  run<T>(): Promise<D1Result<T>> {
    return this.statement.run<T>();
  }

  all<T>(): Promise<D1Result<T>> {
    return this.statement.all<T>();
  }

  raw<T = unknown[]>(options: { columnNames: true }): Promise<[string[], ...T[]]>;
  raw<T = unknown[]>(options?: { columnNames?: false }): Promise<T[]>;
  raw<T = unknown[]>(options?: { columnNames?: boolean }): Promise<[string[], ...T[]] | T[]> {
    return options?.columnNames
      ? this.statement.raw<T>({ columnNames: true })
      : this.statement.raw<T>({ columnNames: false });
  }
}

const unwrapped = (statements: D1PreparedStatement[]) =>
  statements.map((statement) => (statement instanceof StaleHomeStatement ? statement.statement : statement));

function staleHomeStatement(statement: D1PreparedStatement, home: string | null): D1PreparedStatement {
  return new StaleHomeStatement(statement, home);
}

function staleHomeDatabase(database: D1Database, home: string | null): D1Database {
  const wrap = (prepare: (sql: string) => D1PreparedStatement) => (sql: string) => {
    const statement = prepare(sql);
    return HOST_ROW_READ.test(compact(sql)) ? staleHomeStatement(statement, home) : statement;
  };
  return {
    prepare: wrap((sql) => database.prepare(sql)),
    batch: (statements) => database.batch(unwrapped(statements)),
    exec: (query) => database.exec(query),
    withSession: (constraint) => {
      const session = database.withSession(constraint);
      return {
        prepare: wrap((sql) => session.prepare(sql)),
        batch: (statements) => session.batch(unwrapped(statements)),
        getBookmark: () => session.getBookmark(),
      };
    },
    dump: () => database.dump(),
  };
}

async function outcome<A>(operation: Effect.Effect<A, object>) {
  const result = await Effect.runPromise(Effect.result(operation));
  if (result._tag === "Success") return { ok: true as const, value: result.success };
  const failure = result.failure;
  return { ok: false as const, code: "code" in failure ? String(failure.code) : failure.constructor.name };
}

async function run(plane: RemoteControlPlane, request: ProbeRequest, env: ProbeEnv) {
  switch (request.op) {
    case "route-host":
      return outcome(plane.routeHost(request.route));
    case "ingress-home":
      return outcome(plane.ingressHome(request.hostId));
    case "host-ticket":
      return outcome(
        plane
          .issueHostTicket(request.hostId, request.token, {
            signalHome: true,
            failedSignalUrl: request.failedSignalUrl ?? null,
          })
          .pipe(Effect.map((issued) => issued.signalUrl)),
      );
    case "ingress-tickets":
      return outcome(
        plane
          .issueIngressTickets(request.hostId, request.token, new Set(request.routes), request.home)
          .pipe(Effect.map((issued) => issued.signalUrl)),
      );
    case "slack-unlink":
      return outcome(plane.disconnectSlackWorkspace(request.hostId, request.token, request.teamId));
    case "slack-uninstall":
      return outcome(
        plane.removeSlackWorkspace({ appId: request.appId, teamId: request.teamId, removedAt: request.removedAt }),
      );
    case "discord-unlink":
      return outcome(plane.disconnectDiscordGuild(request.hostId, request.token, request.guildId));
    case "webhook-register":
      return outcome(plane.registerWebhookRoute(request.hostId, request.token, request.routeId));
    case "webhook-unlink":
      return outcome(plane.disconnectWebhookRoute(request.hostId, request.token, request.routeId));
    case "read-host":
      return {
        ok: true as const,
        value: await env.DB.prepare("SELECT signal_home, ingress_signal_home FROM remote_hosts WHERE host_id = ?")
          .bind(request.hostId)
          .first(),
      };
  }
}

export default {
  async fetch(request: Request, env: ProbeEnv): Promise<Response> {
    const body = await request.json<{ options: ProbeOptions; request: ProbeRequest }>();
    const calls: D1Call[] = [];
    const count: D1Count = { rowsRead: 0 };
    const counted = countedDatabase(env.DB, calls, count, false);
    const database =
      body.options.staleSignalHome === undefined ? counted : staleHomeDatabase(counted, body.options.staleSignalHome);
    const plane = new RemoteControlPlane(
      {
        DB: database,
        REMOTE_TICKET_PRIVATE_JWK: env.REMOTE_TICKET_PRIVATE_JWK,
        REMOTE_TICKET_PUBLIC_JWKS: env.REMOTE_TICKET_PUBLIC_JWKS,
        REMOTE_TICKET_KEY_ID: env.REMOTE_TICKET_KEY_ID,
        REMOTE_SIGNAL_URL: env.REMOTE_SIGNAL_URL,
        REMOTE_SIGNAL_HOMES: env.REMOTE_SIGNAL_HOMES,
        SIGNAL_ROUTE_CACHE: body.options.cache,
      },
      {
        schedule: () => undefined,
        fetch: async () => new Response("{}", { status: 200 }),
        hostState: null,
        hostCredentials: new HostCredentialCache(),
      },
    );
    const result = await run(plane, body.request, env);
    return Response.json({ ...result, d1: calls });
  },
};

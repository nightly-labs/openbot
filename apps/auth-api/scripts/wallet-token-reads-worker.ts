import { Effect } from "effect";
import { BillingService } from "../src/server/billing-service";
import { CreditMediaService } from "../src/server/credit-media-service";
import { HostCredentialCache } from "../src/server/host-credential-cache";
import type { HostTruthSourceStore, SourceSession } from "../src/server/host-truth-source";
import { primaryD1 } from "../src/server/observed-d1";
import { RemoteControlPlane } from "../src/server/remote-control-plane";
import { purgeLockedCurrency, serverWalletCache } from "../src/server/server-wallet-cache";
import { liveTokenOwners } from "../src/server/token-owner-reads";

export interface ProbeOptions {
  serverWallets: "on" | "off";
  tokenOwners: "on" | "off";
  laggingReplica?: boolean;
  hostPrimary?: boolean;
  now?: number;
}

export interface ProbeSession {
  hostId: string;
  sessionId: string;
  userId: string;
  membershipId: string;
  tokenHash: string;
}

export type ProbeRequest =
  | { op: "credits-state"; userId: string; reads: "request" | "replica" }
  | { op: "credits-currency"; userId: string; reads: "request" | "replica" }
  | { op: "license-currency"; userId: string; reads: "request" | "replica" }
  | { op: "set-license-quietly"; userId: string; currency: string; status: string }
  | { op: "purge-locked-currency"; userId: string }
  | { op: "revoke-member"; actorUserId: string; hostId: string; membershipId: string }
  | { op: "add-member-quietly"; hostId: string; userId: string }
  | { op: "session-open"; session: ProbeSession }
  | { op: "revoke-token"; tokenHash: string; at: number }
  | { op: "object-owners"; hashes: string[]; valid: boolean }
  | { op: "balance"; payer: { wallet: "personal"; userId: string } | { wallet: "server"; serverId: string } };

interface ProbeEnv {
  DB: D1Database;
  HOST_DB: D1Database;
  REMOTE_TICKET_PRIVATE_JWK: string;
  REMOTE_TICKET_PUBLIC_JWKS: string;
  REMOTE_TICKET_KEY_ID: string;
  REMOTE_SIGNAL_URL: string;
}

interface D1Call {
  session: string;
  sql: string;
}

const compact = (sql: string) => sql.replace(/\s+/gu, " ").trim();

function countedSource(
  source: D1Database | D1DatabaseSession,
  session: string,
  calls: D1Call[],
  lagging: boolean,
): (sql: string) => D1PreparedStatement {
  return (sql) => {
    calls.push({ session, sql: compact(sql) });
    return source.prepare(lagging ? `SELECT * FROM (${sql}) WHERE 0` : sql);
  };
}

function countedDatabase(database: D1Database, calls: D1Call[], laggingReplica: boolean): D1Database {
  return {
    prepare: countedSource(database, "primary", calls, false),
    batch: (statements) => database.batch(statements),
    exec: (query) => database.exec(query),
    withSession: (constraint) => {
      const session = database.withSession(constraint);
      const replica = constraint === "first-unconstrained";
      return {
        prepare: countedSource(session, replica ? "replica" : "primary", calls, replica && laggingReplica),
        batch: (statements) => session.batch(statements),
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

function sessionSource(session: ProbeSession): HostTruthSourceStore {
  const valid: SourceSession = {
    state: "valid",
    bookmark: null,
    session: {
      session_id: session.sessionId,
      user_id: session.userId,
      membership_id: session.membershipId,
      auth_session_hash: session.tokenHash,
      expires_at: Number.MAX_SAFE_INTEGER,
      role: "member",
      auth_epoch: 1,
      signal_home: null,
    },
  };
  return {
    host: () => Effect.succeed({ state: "unavailable" }),
    session: () => Effect.succeed(valid),
    hostSessions: () => Effect.succeed(null),
    start: () => Effect.succeed({ state: "unavailable" }),
    end: () => Effect.succeed({ state: "unavailable" }),
    copy: () => Effect.void,
  };
}

function controlPlane(
  env: ProbeEnv,
  database: D1Database,
  options: ProbeOptions,
  truthSource: HostTruthSourceStore | null,
) {
  return new RemoteControlPlane(
    {
      DB: database,
      REMOTE_TICKET_PRIVATE_JWK: env.REMOTE_TICKET_PRIVATE_JWK,
      REMOTE_TICKET_PUBLIC_JWKS: env.REMOTE_TICKET_PUBLIC_JWKS,
      REMOTE_TICKET_KEY_ID: env.REMOTE_TICKET_KEY_ID,
      REMOTE_SIGNAL_URL: env.REMOTE_SIGNAL_URL,
      REMOTE_AUTH_WEBHOOK_URL: "https://events.test/auth",
      REMOTE_AUTH_WEBHOOK_SECRET: "probe-secret",
      SERVER_WALLET_CACHE: options.serverWallets,
      TOKEN_OWNER_READS: options.tokenOwners,
    },
    {
      fetch: async () => new Response("{}", { status: 200 }),
      now: () => options.now ?? Date.now(),
      hostState: null,
      hostTruth: null,
      ticketTruth: null,
      truthSource,
      hostCredentials: new HostCredentialCache(),
    },
  );
}

async function run(request: ProbeRequest, env: ProbeEnv, database: D1Database, options: ProbeOptions, calls: D1Call[]) {
  const now = () => options.now ?? Date.now();
  switch (request.op) {
    case "credits-state": {
      const billing = new BillingService({
        database,
        hostTruth: options.hostPrimary ? primaryD1(countedDatabase(env.HOST_DB, calls, true)) : null,
        billing: env.DB,
        serverWallets: serverWalletCache({ SERVER_WALLET_CACHE: options.serverWallets }),
        secretKey: "sk_test_probe",
        webhookSecret: null,
        fetch: async () => Response.json({ object: "list", data: [], has_more: false }),
        now,
      });
      return outcome(
        billing.credits
          .getState(request.userId, request.reads)
          .pipe(Effect.map((state) => state.servers.map((server) => `${server.serverId}:${server.role}`))),
      );
    }
    case "credits-currency": {
      const billing = new BillingService({
        database,
        billing: env.DB,
        serverWallets: serverWalletCache({ SERVER_WALLET_CACHE: options.serverWallets }),
        secretKey: "sk_test_probe",
        webhookSecret: null,
        fetch: async () => Response.json({ object: "list", data: [], has_more: false }),
        now,
      });
      return outcome(
        billing.credits.getState(request.userId, request.reads).pipe(Effect.map((state) => state.currency)),
      );
    }
    case "license-currency": {
      const billing = new BillingService({
        database,
        billing: env.DB,
        serverWallets: serverWalletCache({ SERVER_WALLET_CACHE: options.serverWallets }),
        secretKey: "sk_test_probe",
        webhookSecret: null,
        fetch: async () => Response.json({ object: "list", data: [], has_more: false }),
        now,
      });
      return outcome(
        billing.license.getState(request.userId, request.reads).pipe(Effect.map((state) => state.currency)),
      );
    }
    case "set-license-quietly":
      await env.DB.prepare(
        `INSERT INTO licenses(stripe_subscription_id, user_id, stripe_customer_id, users, currency, status, current_period_end, cancel_at_period_end, updated_at)
         VALUES (?, ?, ?, 5, ?, ?, ?, 0, ?)
         ON CONFLICT(stripe_subscription_id) DO UPDATE SET currency = excluded.currency, status = excluded.status, updated_at = excluded.updated_at`,
      )
        .bind(
          `sub-lic-${request.userId}`,
          request.userId,
          `cus-${request.userId}`,
          request.currency,
          request.status,
          now() + 86_400_000,
          now(),
        )
        .run();
      return { ok: true as const, value: null };
    case "purge-locked-currency": {
      const cache = serverWalletCache({ SERVER_WALLET_CACHE: options.serverWallets });
      return outcome(purgeLockedCurrency(cache, [request.userId], now()).pipe(Effect.as(true)));
    }
    case "revoke-member":
      return outcome(
        controlPlane(env, database, options, null).changeMembership(request.actorUserId, {
          hostId: request.hostId,
          membershipId: request.membershipId,
          revoke: true,
        }),
      );
    case "add-member-quietly":
      await env.DB.prepare(
        "INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at) VALUES (?, ?, ?, 'member', 'active', 1, 1)",
      )
        .bind(`${request.hostId}:${request.userId}`, request.hostId, request.userId)
        .run();
      return { ok: true as const, value: null };
    case "session-open":
      return outcome(
        controlPlane(env, database, options, sessionSource(request.session)).sessionOpen(
          request.session.hostId,
          request.session.sessionId,
        ),
      );
    case "revoke-token":
      await env.DB.prepare("UPDATE auth_sessions SET revoked_at = ? WHERE token_hash = ?")
        .bind(request.at, request.tokenHash)
        .run();
      return { ok: true as const, value: null };
    case "object-owners":
      return outcome(
        liveTokenOwners({
          database,
          sessionTruth: {
            source: "object",
            answer: () => Effect.succeed(request.valid ? {} : null),
          },
          hashes: request.hashes,
          now: now(),
        }).pipe(Effect.map((owners) => Object.fromEntries(owners))),
      );
    case "balance":
      return outcome(
        new CreditMediaService({
          database,
          billing: env.DB,
          gateway: null,
          now,
          replicaOwnerReads: options.tokenOwners === "on",
        })
          .balance(request.payer)
          .pipe(Effect.map(() => true)),
      );
  }
}

export default {
  async fetch(request: Request, env: ProbeEnv): Promise<Response> {
    const body = await request.json<{ options: ProbeOptions; request: ProbeRequest }>();
    const calls: D1Call[] = [];
    const database = countedDatabase(env.DB, calls, body.options.laggingReplica === true);
    const result = await run(body.request, env, database, body.options, calls);
    return Response.json({ ...result, d1: calls });
  },
};

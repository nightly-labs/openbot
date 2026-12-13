import { ACCOUNT_BOOKMARK_HEADER } from "@openbot/contracts/account-bookmark";
import { Effect } from "effect";
import { decodeJwt } from "jose";
import { D1AuthRepository } from "../src/server/d1-auth-repository";
import { withD1RequestSession } from "../src/server/d1-request-session";
import { HostCredentialCache } from "../src/server/host-credential-cache";
import type { HostTruthCopy } from "../src/server/host-truth-object";
import { RemoteControlPlane, type RemoteFailure } from "../src/server/remote-control-plane";
import { SessionCache } from "../src/server/session-cache";
import { sessionTruth } from "../src/server/session-truth";
import { flushTicketTruthCounts } from "../src/server/ticket-truth";
import type { AuthUser } from "../src/server/types";
import { countedDatabase, type D1Call, type D1Count, MeasuredHostState } from "./host-state-object-worker";
import { MeasuredAccountLive } from "./measured-account-live";

export { MeasuredAccountLive, MeasuredHostState };

interface ProbeEnv {
  DB: D1Database;
  HOST_STATE: DurableObjectNamespace<MeasuredHostState>;
  ACCOUNT_LIVE: DurableObjectNamespace<MeasuredAccountLive>;
  REMOTE_TICKET_PRIVATE_JWK: string;
  REMOTE_TICKET_PUBLIC_JWKS: string;
  REMOTE_TICKET_KEY_ID: string;
}

export type ProbeRequest =
  | { op: "start"; userId: string; hostId: string; authSessionHash: string }
  | { op: "ticket"; sessionId: string; authSessionHash: string; bound?: boolean }
  | { op: "ticket-access"; sessionId: string; authSessionId: string; userId: string }
  | { op: "revoke-sign-in"; token: string }
  | { op: "remove-member"; hostId: string; actorUserId: string; membershipId: string }
  | { op: "end-session"; userId: string; sessionId: string }
  | { op: "revoke-credential"; hostId: string; token: string; user: AuthUser }
  | { op: "epoch"; hostId: string }
  | { op: "truth"; hostId: string }
  | { op: "writes"; hostIds: string[]; userIds: string[] }
  | { op: "flush" }
  | { op: "counters" };

export interface ProbeOptions {
  ticketMode: string;
  sample?: string;
  readWaitMs?: string;
  dropBackground?: boolean;
  bookmark?: string;
}

async function outcome<A>(operation: Effect.Effect<A, RemoteFailure | object>) {
  const result = await Effect.runPromise(Effect.result(operation));
  if (result._tag === "Success") return { ok: true as const, value: result.success };
  const failure = result.failure;
  return { ok: false as const, code: "code" in failure ? String(failure.code) : failure.constructor.name };
}

function ticketClaims(ticket: string) {
  const claims = decodeJwt(ticket);
  return {
    authEpoch: typeof claims.authEpoch === "number" ? claims.authEpoch : null,
    hostId: typeof claims.hostId === "string" ? claims.hostId : null,
    sessionId: typeof claims.sessionId === "string" ? claims.sessionId : null,
  };
}

async function signedTicket(
  plane: RemoteControlPlane,
  input: Parameters<RemoteControlPlane["findSignedInSession"]>[0],
) {
  const signedIn = await outcome(plane.findSignedInSession(input));
  if (!signedIn.ok) return signedIn;
  if (!signedIn.value) return { ok: false, code: "unauthorized" };
  const issued = await outcome(plane.issueSignedInSessionTicket(signedIn.value, "probe-client-public-key"));
  return issued.ok ? { ok: true, ...ticketClaims(issued.value.ticket) } : issued;
}

async function run(plane: RemoteControlPlane, request: ProbeRequest, env: ProbeEnv, auth: D1AuthRepository) {
  switch (request.op) {
    case "start": {
      const result = await outcome(plane.startSession(request.userId, request.hostId, request.authSessionHash));
      return result.ok ? { ok: true, sessionId: result.value.sessionId } : result;
    }
    case "ticket":
      return signedTicket(plane, {
        authSessionHash: request.authSessionHash,
        sessionId: request.sessionId,
        boundToAuthSession: request.bound ?? false,
      });
    case "ticket-access":
      return signedTicket(plane, {
        authSessionId: request.authSessionId,
        userId: request.userId,
        sessionId: request.sessionId,
        boundToAuthSession: false,
      });
    case "revoke-sign-in": {
      const result = await outcome(auth.revokeSession(request.token, Date.now()));
      return result.ok ? { ok: true } : result;
    }
    case "remove-member": {
      const result = await outcome(
        plane.changeMembership(request.actorUserId, {
          hostId: request.hostId,
          membershipId: request.membershipId,
          revoke: true,
        }),
      );
      return result.ok ? { ok: true } : result;
    }
    case "end-session": {
      const result = await outcome(plane.endSession(request.userId, request.sessionId));
      return result.ok ? { ok: true } : result;
    }
    case "revoke-credential": {
      const result = await outcome(
        plane.revokeHostCredential(request.user, { hostId: request.hostId, machineToken: request.token }),
      );
      return result.ok ? { ok: true } : result;
    }
    case "epoch": {
      const row = await env.DB.prepare("SELECT auth_epoch FROM remote_hosts WHERE host_id = ?")
        .bind(request.hostId)
        .first<{ auth_epoch: number }>();
      return { ok: true, authEpoch: row?.auth_epoch ?? null };
    }
    case "truth": {
      const copy: HostTruthCopy = await env.HOST_STATE.get(env.HOST_STATE.idFromName(request.hostId)).truthCopy();
      return { ok: true, sessions: copy.sessions.map((session) => session.session_id) };
    }
    case "writes": {
      const rows: Record<string, number> = {};
      for (const hostId of request.hostIds) {
        rows[`host:${hostId}`] = await env.HOST_STATE.get(env.HOST_STATE.idFromName(hostId)).rowsWritten();
      }
      for (const userId of request.userIds) {
        rows[`user:${userId}`] = await env.ACCOUNT_LIVE.get(env.ACCOUNT_LIVE.idFromName(userId)).rowsWritten();
      }
      return { ok: true, rows };
    }
    case "flush": {
      await Effect.runPromise(flushTicketTruthCounts({ DB: env.DB }, Date.now()));
      return { ok: true };
    }
    case "counters": {
      const rows = await env.DB.prepare(
        "SELECT kind, SUM(count) AS count FROM host_truth_differences WHERE kind LIKE 'ticket.%' OR kind LIKE 'start.%' GROUP BY kind ORDER BY kind",
      ).all<{ kind: string; count: number }>();
      return { ok: true, counts: Object.fromEntries(rows.results.map((row) => [row.kind, row.count])) };
    }
  }
}

export default {
  async fetch(request: Request, env: ProbeEnv): Promise<Response> {
    const body = await request.json<{ options: ProbeOptions; request: ProbeRequest }>();
    const calls: D1Call[] = [];
    const count: D1Count = { rowsRead: 0 };
    const database = countedDatabase(env.DB, calls, count, false);
    const scheduled: Effect.Effect<void, RemoteFailure>[] = [];
    const schedule = (effect: Effect.Effect<void, RemoteFailure>) => {
      scheduled.push(effect);
    };
    const bindings = {
      DB: database,
      REMOTE_TICKET_PRIVATE_JWK: env.REMOTE_TICKET_PRIVATE_JWK,
      REMOTE_TICKET_PUBLIC_JWKS: env.REMOTE_TICKET_PUBLIC_JWKS,
      REMOTE_TICKET_KEY_ID: env.REMOTE_TICKET_KEY_ID,
      REMOTE_SIGNAL_URL: "wss://signal.probe.test",
      HOST_STATE: env.HOST_STATE,
      HOST_STATE_MODE: "off",
      HOST_TRUTH_MODE: "compare",
      HOST_TRUTH_SAMPLE: "1000000",
      ACCOUNT_LIVE: env.ACCOUNT_LIVE,
      SESSION_TRUTH_MODE: "read",
      SESSION_TRUTH_COMPARE_SAMPLE: "1000000",
      TICKET_TRUTH_MODE: body.options.ticketMode,
      TICKET_TRUTH_SAMPLE: body.options.sample ?? "1",
      TICKET_TRUTH_READ_WAIT_MS: body.options.readWaitMs ?? "2000",
    };
    const plane = new RemoteControlPlane(bindings, {
      now: Date.now,
      schedule,
      fetch: async () => new Response(null, { status: 200 }),
      hostState: null,
      hostCredentials: new HostCredentialCache(),
    });
    const auth = new D1AuthRepository(database, {
      sessionCache: new SessionCache(database),
      sessionTruth: sessionTruth(bindings, schedule),
    });
    let result: Awaited<ReturnType<typeof run>> | undefined;
    let foreground: D1Call[] = [];
    let background = 0;
    const runAll = async () => {
      result = await run(plane, body.request, env, auth);
      foreground = calls.splice(0);
      if (body.options.dropBackground) {
        background = scheduled.length;
        scheduled.length = 0;
      }
      for (let effect = scheduled.shift(); effect; effect = scheduled.shift()) {
        background += 1;
        await Effect.runPromise(Effect.exit(effect));
      }
    };
    const bookmark = body.options.bookmark;
    if (bookmark === undefined) {
      await runAll();
    } else {
      const probe = new Request("https://probe.test/", {
        method: "POST",
        headers: { [ACCOUNT_BOOKMARK_HEADER]: bookmark },
      });
      await withD1RequestSession(probe, database, async () => {
        await runAll();
        return new Response(null, { status: 204 });
      });
    }
    return Response.json({ ...result, background, d1: foreground, backgroundD1: calls });
  },
};

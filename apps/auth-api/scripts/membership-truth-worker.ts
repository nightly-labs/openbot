import type { RemoteMemberRole } from "@openbot/contracts/signal-protocol/ticket";
import { Effect } from "effect";
import { HostCredentialCache } from "../src/server/host-credential-cache";
import type { HostTruthMembershipAnswer } from "../src/server/host-truth-object";
import { flushMembershipTruthCounts } from "../src/server/membership-truth";
import { RemoteControlPlane, type RemoteFailure } from "../src/server/remote-control-plane";
import { remoteControlPlaneErrorResponse } from "../src/server/request-auth";
import type { AuthUser } from "../src/server/types";
import { countedDatabase, type D1Call, type D1Count, MeasuredHostState } from "./host-state-object-worker";

export interface ProbeObjectState {
  rowsWritten: number;
  membershipReads: number;
  staleAt: number | null;
}

export class MembershipHostState extends MeasuredHostState {
  #membershipReads = 0;

  override readTruthMembership(userId: string): HostTruthMembershipAnswer {
    this.#membershipReads += 1;
    return super.readTruthMembership(userId);
  }

  probeState(): ProbeObjectState {
    return {
      rowsWritten: this.rowsWritten(),
      membershipReads: this.#membershipReads,
      staleAt: this.truthCopy().stale_at,
    };
  }
}

export class DownMembershipHostState extends MembershipHostState {
  override readTruthMembership(): never {
    throw new Error("host state unavailable");
  }

  override syncTruth(): never {
    throw new Error("host state unavailable");
  }

  override markTruthStale(): never {
    throw new Error("host state unavailable");
  }
}

interface ProbeEnv {
  DB: D1Database;
  HOST_STATE: DurableObjectNamespace<MembershipHostState>;
  DOWN_HOST_STATE: DurableObjectNamespace<DownMembershipHostState>;
  REMOTE_TICKET_PRIVATE_JWK: string;
  REMOTE_TICKET_PUBLIC_JWKS: string;
  REMOTE_TICKET_KEY_ID: string;
}

export interface ProbeOptions {
  mode: "off" | "compare" | "read";
  object: "object" | "down";
  clockOffsetMs?: number;
}

export type ProbeRequest = ProbeOperation & { copiedFor?: { hostId: string; userId: string } };

type ProbeOperation =
  | { op: "list-members"; userId: string; hostId: string }
  | { op: "list-invites"; userId: string; hostId: string }
  | { op: "assert-owner"; userId: string; hostId: string }
  | { op: "change"; actor: string; hostId: string; membershipId: string; role?: "admin" | "member"; revoke?: boolean }
  | { op: "invite"; userId: string; hostId: string }
  | { op: "accept"; userId: string; token: string }
  | { op: "delete-host"; userId: string; hostId: string }
  | { op: "set-role-d1"; membershipId: string; role: RemoteMemberRole }
  | { op: "revoke-d1"; membershipId: string; revokedAt: number }
  | { op: "add-d1"; hostId: string; userId: string; updatedAt: number }
  | { op: "object"; hostId: string }
  | { op: "flush-counts" };

function user(id: string): AuthUser {
  return { id, email: `${id}@example.test`, name: id, avatarUrl: null, analyticsEnabled: null, chatColor: null };
}

async function outcome<A>(operation: Effect.Effect<A, RemoteFailure | object>) {
  const result = await Effect.runPromise(Effect.result(operation));
  if (result._tag === "Success") return { ok: true as const, value: result.success };
  const failure = result.failure;
  const response = remoteControlPlaneErrorResponse(failure);
  return {
    ok: false as const,
    code: "code" in failure ? String(failure.code) : failure.constructor.name,
    status: response.status,
    retryAfter: response.headers.get("Retry-After"),
  };
}

async function done<A>(operation: Effect.Effect<A, RemoteFailure | object>) {
  const result = await outcome(operation);
  return result.ok ? { ok: true } : result;
}

function namespace(env: ProbeEnv, options: ProbeOptions): DurableObjectNamespace<MembershipHostState> {
  return options.object === "down" ? env.DOWN_HOST_STATE : env.HOST_STATE;
}

async function run(plane: RemoteControlPlane, request: ProbeRequest, env: ProbeEnv, now: number) {
  switch (request.op) {
    case "list-members":
      return done(plane.listMembers(request.userId, request.hostId));
    case "list-invites":
      return done(plane.listInvites(request.userId, request.hostId));
    case "assert-owner":
      return done(plane.assertHostOwner(request.userId, request.hostId));
    case "change":
      return done(
        plane.changeMembership(request.actor, {
          hostId: request.hostId,
          membershipId: request.membershipId,
          ...(request.role ? { role: request.role } : {}),
          ...(request.revoke ? { revoke: true } : {}),
        }),
      );
    case "invite": {
      const result = await outcome(
        plane.createInvite(user(request.userId), { hostId: request.hostId, role: "member" }),
      );
      return result.ok ? { ok: true, token: result.value.token } : result;
    }
    case "accept":
      return done(plane.acceptInvite(user(request.userId), request.token));
    case "delete-host":
      return done(plane.deleteHost(request.userId, request.hostId));
    case "set-role-d1":
      await env.DB.prepare("UPDATE remote_memberships SET role = ? WHERE membership_id = ?")
        .bind(request.role, request.membershipId)
        .run();
      return { ok: true };
    case "revoke-d1":
      await env.DB.prepare(
        "UPDATE remote_memberships SET status = 'revoked', removed_at = ?1, updated_at = ?1 WHERE membership_id = ?2",
      )
        .bind(request.revokedAt, request.membershipId)
        .run();
      return { ok: true };
    case "add-d1":
      await env.DB.prepare(
        "INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at) VALUES (?1, ?2, ?3, 'member', 'active', ?4, ?4) ON CONFLICT(membership_id) DO UPDATE SET status = 'active', removed_at = NULL, updated_at = excluded.updated_at",
      )
        .bind(`${request.hostId}:${request.userId}`, request.hostId, request.userId, request.updatedAt)
        .run();
      return { ok: true };
    case "object":
      return {
        ok: true,
        object: await env.HOST_STATE.get(env.HOST_STATE.idFromName(request.hostId)).probeState(),
      };
    case "flush-counts": {
      await Effect.runPromise(flushMembershipTruthCounts({ DB: env.DB }, now));
      const rows = await env.DB.prepare(
        "SELECT kind, sum(count) AS count FROM host_truth_differences WHERE kind LIKE 'membership.%' GROUP BY kind",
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
    const offset = body.options.clockOffsetMs ?? 0;
    const now = () => Date.now() + offset;
    const plane = new RemoteControlPlane(
      {
        DB: database,
        REMOTE_TICKET_PRIVATE_JWK: env.REMOTE_TICKET_PRIVATE_JWK,
        REMOTE_TICKET_PUBLIC_JWKS: env.REMOTE_TICKET_PUBLIC_JWKS,
        REMOTE_TICKET_KEY_ID: env.REMOTE_TICKET_KEY_ID,
        REMOTE_SIGNAL_URL: "wss://signal.probe.test",
        HOST_STATE: namespace(env, body.options),
        HOST_STATE_MODE: "off",
        HOST_TRUTH_MODE: "compare",
        HOST_TRUTH_SOURCE: "d1",
        TICKET_TRUTH_MODE: "off",
        SESSION_TRUTH_MODE: "off",
        MEMBERSHIP_TRUTH_MODE: body.options.mode,
      },
      {
        now,
        schedule: (effect) => {
          scheduled.push(effect);
        },
        fetch: async () => new Response(null, { status: 200 }),
        hostState: null,
        hostCredentials: new HostCredentialCache(),
      },
    );
    const result = await run(plane, body.request, env, now());
    const foreground = calls.splice(0);
    const copiedFor = body.request.copiedFor;
    const copied = copiedFor
      ? await env.HOST_STATE.get(env.HOST_STATE.idFromName(copiedFor.hostId)).readTruthMembership(copiedFor.userId)
      : undefined;
    for (let effect = scheduled.shift(); effect; effect = scheduled.shift()) {
      await Effect.runPromise(Effect.exit(effect));
    }
    return Response.json({ ...result, copied, d1: foreground, backgroundD1: calls });
  },
};

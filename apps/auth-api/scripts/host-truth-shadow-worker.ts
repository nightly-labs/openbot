import { Effect } from "effect";
import { decodeJwt } from "jose";
import { AccountLive } from "../src/server/account-live-object";
import { D1AuthRepository } from "../src/server/d1-auth-repository";
import { HostCredentialCache } from "../src/server/host-credential-cache";
import { HostState } from "../src/server/host-state-object";
import { HOST_TRUTH_RETRY_TARGETS, retryPendingHostTruthSyncs, sweepPendingHostTruth } from "../src/server/host-truth";
import type {
  HostTruthApplied,
  HostTruthCopy,
  HostTruthHost,
  HostTruthMembership,
  HostTruthSession,
  HostTruthSnapshot,
} from "../src/server/host-truth-object";
import { deliverDueRemoteAuthEvents, RemoteControlPlane, type RemoteFailure } from "../src/server/remote-control-plane";
import { type SessionTruth, sessionTruth, syncSessionTruthUsers } from "../src/server/session-truth";
import { TruthCounterSink } from "../src/server/truth-counter-sink-object";
import { TRUTH_COUNTER_SINK_NAME } from "../src/server/truth-counters";
import type { AuthUser } from "../src/server/types";
import { countedDatabase, type D1Call, type D1Count, MeasuredHostState } from "./host-state-object-worker";

export { AccountLive, HostState, MeasuredHostState };

export class CountedAccountLive extends AccountLive {
  #sessionReads = 0;

  override sessionTruthRead(...args: Parameters<AccountLive["sessionTruthRead"]>) {
    this.#sessionReads += 1;
    return super.sessionTruthRead(...args);
  }

  sessionTruthReads(): number {
    return this.#sessionReads;
  }
}

export class ProbeTruthCounterSink extends TruthCounterSink {
  async flushNow(): Promise<void> {
    await this.alarm();
  }
}

export class BrokenTruthCounterSink extends TruthCounterSink {
  override async add(): Promise<void> {
    throw new Error("truth counter sink unavailable");
  }
}

export class BrokenTruthHostState extends MeasuredHostState {
  override syncTruth(): HostTruthApplied {
    throw new Error("host truth unavailable");
  }
}

const SLOW_START_MS = 1_500;

export class SlowTruthHostState extends MeasuredHostState {
  constructor(...args: ConstructorParameters<typeof MeasuredHostState>) {
    super(...args);
    void args[0].blockConcurrencyWhile(() => new Promise<void>((resolve) => setTimeout(resolve, SLOW_START_MS)));
  }
}

export class StaleTruthHostState extends MeasuredHostState {
  override syncTruth(snapshot: HostTruthSnapshot): HostTruthApplied {
    const copy = this.truthCopy();
    const rotated =
      copy.host !== null && snapshot.host !== null && copy.host.machine_token_hash !== snapshot.host.machine_token_hash;
    if (rotated && copy.stale_at === null) throw new Error("host truth sync unavailable");
    return super.syncTruth(snapshot);
  }
}

interface ProbeEnv {
  DB: D1Database;
  HOST_STATE: DurableObjectNamespace<MeasuredHostState>;
  BROKEN_HOST_STATE: DurableObjectNamespace<BrokenTruthHostState>;
  SLOW_TRUTH_HOST_STATE: DurableObjectNamespace<SlowTruthHostState>;
  STALE_TRUTH_HOST_STATE: DurableObjectNamespace<StaleTruthHostState>;
  ACCOUNT_LIVE: DurableObjectNamespace<CountedAccountLive>;
  TRUTH_COUNTERS: DurableObjectNamespace<ProbeTruthCounterSink>;
  BROKEN_TRUTH_COUNTERS: DurableObjectNamespace<BrokenTruthCounterSink>;
  REMOTE_TICKET_PRIVATE_JWK: string;
  REMOTE_TICKET_PUBLIC_JWKS: string;
  REMOTE_TICKET_KEY_ID: string;
}

export type ProbeRequest =
  | { op: "rotate"; hostId: string; token: string; user: AuthUser; ownerMembershipId: string }
  | { op: "invite"; hostId: string; user: AuthUser }
  | { op: "accept"; user: AuthUser; token: string }
  | { op: "revoke-member"; hostId: string; actorUserId: string; membershipId: string }
  | { op: "session-start"; userId: string; hostId: string; authSessionHash: string }
  | { op: "end-session"; userId: string; sessionId: string }
  | { op: "end-user-sessions"; userId: string }
  | { op: "session-ticket"; sessionId: string; signedInTokenHash: string }
  | { op: "revoke-sign-in"; tokenHash: string }
  | { op: "deliver" }
  | { op: "delete-host"; ownerUserId: string; hostId: string }
  | { op: "delete-user"; userId: string }
  | { op: "ticket"; hostId: string; token: string }
  | { op: "assert"; hostId: string; token: string }
  | { op: "revoke-credential"; hostId: string; token: string; user: AuthUser }
  | { op: "route"; guildId: string }
  | { op: "retry" }
  | { op: "sweep" }
  | { op: "inject"; sql: string; binds: (string | number | null)[] }
  | { op: "truth"; hostId: string }
  | { op: "old-sync"; hostId: string; signalHome: string }
  | { op: "writes"; hostIds: string[] }
  | { op: "counters" }
  | { op: "session-count"; kind: string }
  | { op: "session-counters" }
  | { op: "session-sync"; userId: string }
  | { op: "session-read"; userId: string; sessionId: string }
  | { op: "session-revoke"; userId: string; token: string }
  | { op: "session-rename"; userId: string; name: string }
  | { op: "sink-flush" };

export interface ProbeOptions {
  mode: string;
  object: "healthy" | "broken" | "slow" | "stale";
  clock: number;
  sweep?: string;
  sample?: string;
  readWaitMs?: string;
  counterSink?: "object" | "broken";
  localCache?: string;
  localCacheTtl?: string;
  syncLimitMs?: string;
  backgroundCutMs?: number;
  dropBackground?: boolean;
}

interface TruthState {
  host: HostTruthHost | null;
  memberships: HostTruthMembership[];
  sessions: HostTruthSession[];
}

async function outcome<A>(operation: Effect.Effect<A, RemoteFailure>) {
  const result = await Effect.runPromise(Effect.result(operation));
  if (result._tag === "Success") return { ok: true as const, value: result.success };
  const failure = result.failure;
  return { ok: false as const, code: "code" in failure ? String(failure.code) : failure.constructor.name };
}

function ticketEpoch(ticket: string): number | null {
  const epoch = decodeJwt(ticket).authEpoch;
  return typeof epoch === "number" ? epoch : null;
}

function byKey<Row>(key: keyof Row) {
  return (left: Row, right: Row) => String(left[key]).localeCompare(String(right[key]));
}

function counterNamespace(env: ProbeEnv, sink: ProbeOptions["counterSink"]) {
  if (sink === "broken") return env.BROKEN_TRUTH_COUNTERS;
  if (sink === "object") return env.TRUTH_COUNTERS;
  return undefined;
}

function probeNamespace(env: ProbeEnv, object: ProbeOptions["object"]) {
  if (object === "broken") return env.BROKEN_HOST_STATE;
  if (object === "slow") return env.SLOW_TRUTH_HOST_STATE;
  if (object === "stale") return env.STALE_TRUTH_HOST_STATE;
  return env.HOST_STATE;
}

async function d1State(env: ProbeEnv, hostId: string): Promise<TruthState> {
  const host = await env.DB.prepare(
    "SELECT owner_user_id, auth_epoch, machine_token_hash, device_public_key, signal_home FROM remote_hosts WHERE host_id = ?",
  )
    .bind(hostId)
    .first<HostTruthHost>();
  const memberships = await env.DB.prepare(
    "SELECT membership_id, user_id, role, status FROM remote_memberships WHERE host_id = ?",
  )
    .bind(hostId)
    .all<HostTruthMembership>();
  const sessions = await env.DB.prepare(
    "SELECT session_id, user_id, membership_id, auth_session_hash, expires_at FROM remote_sessions WHERE host_id = ? AND ended_at IS NULL",
  )
    .bind(hostId)
    .all<HostTruthSession>();
  return {
    host: host ?? null,
    memberships: host ? memberships.results.sort(byKey<HostTruthMembership>("membership_id")) : [],
    sessions: host ? sessions.results.sort(byKey<HostTruthSession>("session_id")) : [],
  };
}

function copyState(copy: HostTruthCopy): TruthState {
  const stored = copy.host?.deleted === 0 ? copy.host : null;
  if (!stored) return { host: null, memberships: [], sessions: [] };
  const { deleted: _deleted, ...host } = stored;
  return {
    host,
    memberships: [...copy.memberships].sort(byKey<HostTruthMembership>("membership_id")),
    sessions: [...copy.sessions].sort(byKey<HostTruthSession>("session_id")),
  };
}

async function pendingSyncs(env: ProbeEnv) {
  const rows = await env.DB.prepare(
    "SELECT json_extract(payload, '$.hostId') AS host_id, attempts FROM remote_auth_events WHERE pending_targets = ? ORDER BY created_at",
  )
    .bind(HOST_TRUTH_RETRY_TARGETS)
    .all<{ host_id: string; attempts: number }>();
  return rows.results;
}

async function withSessionTruth<A>(
  env: ProbeEnv,
  bindings: ConstructorParameters<typeof RemoteControlPlane>[0],
  userId: string,
  clock: number,
  use: (truth: SessionTruth | null) => Promise<A>,
) {
  const account = env.ACCOUNT_LIVE.get(env.ACCOUNT_LIVE.idFromName(userId));
  const readsBefore = await account.sessionTruthReads();
  const scheduled: Effect.Effect<void>[] = [];
  const truth = sessionTruth(
    { ...bindings, ACCOUNT_LIVE: env.ACCOUNT_LIVE, SESSION_TRUTH_MODE: "read" },
    (work) => {
      scheduled.push(work);
    },
    () => clock,
  );
  const result = await use(truth);
  const objectCalls = (await account.sessionTruthReads()) - readsBefore;
  for (let work = scheduled.shift(); work; work = scheduled.shift()) await Effect.runPromise(work);
  return { result, objectCalls };
}

async function run(
  plane: RemoteControlPlane,
  request: ProbeRequest,
  env: ProbeEnv,
  options: ProbeOptions,
  bindings: ConstructorParameters<typeof RemoteControlPlane>[0],
) {
  switch (request.op) {
    case "rotate": {
      const result = await outcome(
        plane.registerHost(request.user, {
          hostId: request.hostId,
          name: "Probe host",
          ownerMembershipId: request.ownerMembershipId,
          rotateCredential: true,
          machineToken: request.token,
        }),
      );
      return result.ok ? { ok: true, machineToken: result.value.machineToken } : result;
    }
    case "invite": {
      const result = await outcome(plane.createInvite(request.user, { hostId: request.hostId, role: "member" }));
      return result.ok ? { ok: true, token: result.value.token } : result;
    }
    case "accept": {
      const result = await outcome(plane.acceptInvite(request.user, request.token));
      return result.ok ? { ok: true } : result;
    }
    case "revoke-member": {
      const result = await outcome(
        plane.changeMembership(request.actorUserId, {
          hostId: request.hostId,
          membershipId: request.membershipId,
          revoke: true,
        }),
      );
      return result.ok ? { ok: true } : result;
    }
    case "session-start": {
      const result = await outcome(plane.startSession(request.userId, request.hostId, request.authSessionHash));
      return result.ok ? { ok: true, sessionId: result.value.sessionId } : result;
    }
    case "end-session": {
      const result = await outcome(plane.endSession(request.userId, request.sessionId));
      return result.ok ? { ok: true } : result;
    }
    case "end-user-sessions": {
      const result = await outcome(plane.endUserSessions(request.userId));
      return result.ok ? { ok: true } : result;
    }
    case "session-ticket": {
      const signedIn = await outcome(
        plane.findSignedInSession({
          authSessionHash: request.signedInTokenHash,
          sessionId: request.sessionId,
          boundToAuthSession: false,
        }),
      );
      if (!signedIn.ok) return signedIn;
      if (!signedIn.value) return { ok: false, code: "unauthorized" };
      const result = await outcome(plane.issueSignedInSessionTicket(signedIn.value, "probe-client-public-key"));
      return result.ok ? { ok: true, authEpoch: ticketEpoch(result.value.ticket) } : result;
    }
    case "revoke-sign-in": {
      await env.DB.prepare("UPDATE auth_sessions SET revoked_at = ? WHERE token_hash = ?")
        .bind(options.clock, request.tokenHash)
        .run();
      return { ok: true };
    }
    case "deliver": {
      const result = await outcome(deliverDueRemoteAuthEvents(bindings, options.clock));
      return result.ok ? { ok: true } : result;
    }
    case "delete-host": {
      const result = await outcome(plane.deleteHost(request.ownerUserId, request.hostId));
      return result.ok ? { ok: true } : result;
    }
    case "delete-user": {
      await env.DB.prepare("DELETE FROM users WHERE id = ?").bind(request.userId).run();
      return { ok: true };
    }
    case "ticket": {
      const result = await outcome(
        plane.issueHostTicket(request.hostId, request.token, { signalHome: false, failedSignalUrl: null }),
      );
      return result.ok ? { ok: true, authEpoch: ticketEpoch(result.value.ticket) } : result;
    }
    case "assert": {
      const result = await outcome(plane.assertHostCredential(request.hostId, request.token));
      return result.ok ? { ok: true } : result;
    }
    case "revoke-credential": {
      const result = await outcome(
        plane.revokeHostCredential(request.user, { hostId: request.hostId, machineToken: request.token }),
      );
      return result.ok ? { ok: true } : result;
    }
    case "route": {
      const result = await outcome(plane.routeHost({ platform: "discord", guildId: request.guildId }));
      return result.ok ? { ok: true, hostId: result.value } : result;
    }
    case "retry": {
      await Effect.runPromise(retryPendingHostTruthSyncs(bindings, options.clock));
      return { ok: true, pending: await pendingSyncs(env) };
    }
    case "sweep": {
      await Effect.runPromise(sweepPendingHostTruth(bindings, options.clock));
      return { ok: true };
    }
    case "inject": {
      const result = await env.DB.prepare(request.sql)
        .bind(...request.binds)
        .run();
      return { ok: true, changes: result.meta.changes };
    }
    case "truth": {
      const namespace = probeNamespace(env, options.object);
      const copy = await namespace.get(namespace.idFromName(request.hostId)).truthCopy();
      const d1 = await d1State(env, request.hostId);
      const copied = copyState(copy);
      return { ok: true, source: d1, copy: copied, raw: copy, equal: JSON.stringify(d1) === JSON.stringify(copied) };
    }
    case "old-sync": {
      const stub = env.HOST_STATE.get(env.HOST_STATE.idFromName(request.hostId));
      const copy = await stub.truthCopy();
      if (!copy.host) return { ok: false, code: "no_copy" };
      const { deleted: _deleted, ...host } = copy.host;
      const applied = await stub.syncTruth({
        bookmark: "00000000-00000000",
        host: { ...host, signal_home: request.signalHome },
        memberships: copy.memberships,
        sessions: copy.sessions,
      });
      return { ok: true, applied };
    }
    case "writes": {
      const rows: Record<string, number> = {};
      for (const hostId of request.hostIds) {
        const namespace = probeNamespace(env, options.object);
        rows[hostId] = await namespace.get(namespace.idFromName(hostId)).rowsWritten();
      }
      return { ok: true, rows };
    }
    case "counters": {
      const differences = await env.DB.prepare(
        "SELECT day, kind, count FROM host_truth_differences ORDER BY kind",
      ).all<{
        day: string;
        kind: string;
        count: number;
      }>();
      const sweep = await env.DB.prepare("SELECT cursor, passes FROM host_truth_sweep WHERE slot = 1").first<{
        cursor: string;
        passes: number;
      }>();
      return {
        ok: true,
        counts: Object.fromEntries(differences.results.map((row) => [row.kind, row.count])),
        days: [...new Set(differences.results.map((row) => row.day))],
        sweep: sweep ?? null,
        pending: await pendingSyncs(env),
      };
    }
    case "session-count": {
      const scheduled: Effect.Effect<void>[] = [];
      sessionTruth({ ...bindings, ACCOUNT_LIVE: env.ACCOUNT_LIVE, SESSION_TRUTH_MODE: "shadow" }, (work) => {
        scheduled.push(work);
      })?.count(request.kind, options.clock);
      for (const work of scheduled) await Effect.runPromise(work);
      return { ok: true };
    }
    case "session-counters": {
      const rows = await env.DB.prepare("SELECT kind, count FROM session_truth_counters ORDER BY kind").all<{
        kind: string;
        count: number;
      }>();
      return { ok: true, counts: Object.fromEntries(rows.results.map((row) => [row.kind, row.count])) };
    }
    case "session-sync": {
      await Effect.runPromise(
        syncSessionTruthUsers({ ...bindings, ACCOUNT_LIVE: env.ACCOUNT_LIVE, SESSION_TRUTH_MODE: "read" }, [
          request.userId,
        ]),
      );
      return { ok: true };
    }
    case "session-read": {
      const { result, objectCalls } = await withSessionTruth(env, bindings, request.userId, options.clock, (truth) =>
        Effect.runPromise(
          truth?.read?.({
            userId: request.userId,
            sessionId: request.sessionId,
            now: options.clock,
            changedSince: () => false,
          }) ?? Effect.succeed(null),
        ),
      );
      return { ok: true, valid: result !== null, name: result?.user.name ?? null, objectCalls };
    }
    case "session-revoke": {
      await withSessionTruth(env, bindings, request.userId, options.clock, (truth) =>
        Effect.runPromise(
          new D1AuthRepository(env.DB, { sessionTruth: truth }).revokeSession(request.token, options.clock),
        ),
      );
      return { ok: true };
    }
    case "session-rename": {
      await withSessionTruth(env, bindings, request.userId, options.clock, (truth) =>
        Effect.runPromise(
          new D1AuthRepository(env.DB, { sessionTruth: truth }).updateUserName(
            request.userId,
            request.name,
            options.clock,
          ),
        ),
      );
      return { ok: true };
    }
    case "sink-flush": {
      await env.TRUTH_COUNTERS.get(env.TRUTH_COUNTERS.idFromName(TRUTH_COUNTER_SINK_NAME)).flushNow();
      return { ok: true };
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
    const counters = counterNamespace(env, body.options.counterSink);
    const bindings = {
      DB: database,
      REMOTE_TICKET_PRIVATE_JWK: env.REMOTE_TICKET_PRIVATE_JWK,
      REMOTE_TICKET_PUBLIC_JWKS: env.REMOTE_TICKET_PUBLIC_JWKS,
      REMOTE_TICKET_KEY_ID: env.REMOTE_TICKET_KEY_ID,
      REMOTE_SIGNAL_URL: "wss://signal.probe.test",
      HOST_STATE: probeNamespace(env, body.options.object),
      HOST_STATE_MODE: "off",
      HOST_TRUTH_MODE: body.options.mode,
      HOST_TRUTH_SAMPLE: body.options.sample ?? "1",
      HOST_TRUTH_SWEEP: body.options.sweep ?? "50",
      HOST_TRUTH_READ_WAIT_MS: body.options.readWaitMs ?? "1000",
      TRUTH_COUNTER_SINK: body.options.counterSink ? "object" : "d1",
      TRUTH_LOCAL_CACHE: body.options.localCache ?? "off",
      ...(body.options.localCacheTtl ? { TRUTH_LOCAL_CACHE_TTL_S: body.options.localCacheTtl } : {}),
      ...(body.options.syncLimitMs ? { HOST_TRUTH_SYNC_LIMIT_MS: body.options.syncLimitMs } : {}),
      ...(counters ? { TRUTH_COUNTERS: counters } : {}),
    };
    const plane = new RemoteControlPlane(bindings, {
      now: () => body.options.clock,
      schedule: (effect) => {
        if (!body.options.dropBackground) scheduled.push(effect);
      },
      fetch: async () => new Response(null, { status: 200 }),
      hostState: null,
      hostCredentials: new HostCredentialCache(),
    });
    const result = await run(plane, body.request, env, body.options, bindings);
    let background = 0;
    const cut = body.options.backgroundCutMs;
    for (let effect = scheduled.shift(); effect; effect = scheduled.shift()) {
      background += 1;
      await Effect.runPromise(Effect.exit(cut === undefined ? effect : effect.pipe(Effect.timeout(cut))));
    }
    return Response.json({ ...result, background, d1: calls });
  },
};

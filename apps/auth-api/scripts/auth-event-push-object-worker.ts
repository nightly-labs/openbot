import { Effect } from "effect";
import { HostCredentialCache } from "../src/server/host-credential-cache";
import type { HostTruthEnded, HostTruthEndInput } from "../src/server/host-truth-object";
import {
  deliverPendingRemoteAuthEvents,
  RemoteControlPlane,
  type RemoteFailure,
} from "../src/server/remote-control-plane";
import { remoteControlPlaneErrorResponse } from "../src/server/request-auth";
import { MeasuredHostState } from "./host-state-object-worker";
import { MeasuredAccountLive } from "./measured-account-live";

export { MeasuredAccountLive };

const QUEUED_TABLE = "SELECT COUNT(*) AS count FROM sqlite_master WHERE type = 'table' AND name = 'host_auth_push'";
const QUEUED_ROWS = "SELECT COUNT(*) AS count FROM host_auth_push";

export interface PushObjectState {
  readonly queued: number;
  readonly alarmAt: number | null;
  readonly rowsWritten: number;
}

export class PushHostState extends MeasuredHostState {
  async pushState(): Promise<PushObjectState> {
    const sql = this.ctx.storage.sql;
    const table = sql.exec<{ count: number }>(QUEUED_TABLE).one().count;
    return {
      queued: table === 0 ? 0 : sql.exec<{ count: number }>(QUEUED_ROWS).one().count,
      alarmAt: await this.ctx.storage.getAlarm(),
      rowsWritten: this.rowsWritten(),
    };
  }
}

export class CrashingHostState extends PushHostState {
  override async endTruthSession(input: HostTruthEndInput): Promise<HostTruthEnded> {
    const ended = await super.endTruthSession(input);
    await this.ctx.storage.sync();
    this.ctx.abort("The object stops after the end commit.");
    return ended;
  }
}

export class QuietHostState extends PushHostState {
  constructor(ctx: DurableObjectState, env: ConstructorParameters<typeof PushHostState>[1]) {
    super(ctx, { ...env, AUTH_EVENT_PUSH: "off" });
  }
}

export type PushObject = "object" | "crashing" | "quiet";

interface ProbeEnv {
  DB: D1Database;
  HOST_STATE: DurableObjectNamespace<PushHostState>;
  CRASHING_HOST_STATE: DurableObjectNamespace<CrashingHostState>;
  QUIET_HOST_STATE: DurableObjectNamespace<QuietHostState>;
  ACCOUNT_LIVE: DurableObjectNamespace<MeasuredAccountLive>;
  REMOTE_TICKET_PRIVATE_JWK: string;
  REMOTE_TICKET_PUBLIC_JWKS: string;
  REMOTE_TICKET_KEY_ID: string;
  AUTH_EVENT_PUSH: string;
  REMOTE_AUTH_WEBHOOK_URLS: string;
  REMOTE_AUTH_WEBHOOK_SECRET: string;
}

export type PushProbeRequest =
  | { op: "start"; object: PushObject; userId: string; hostId: string; authSessionHash: string }
  | { op: "end"; object: PushObject; userId: string; sessionId: string; authSessionHash: string }
  | { op: "object"; object: PushObject; hostId: string }
  | { op: "d1-events" }
  | { op: "deliver"; at: number };

export interface PushedEventRow {
  readonly payload: string;
  readonly attempts: number;
  readonly next_attempt_at: number;
  readonly pending_targets: string | null;
}

async function outcome<A>(operation: Effect.Effect<A, RemoteFailure | object>) {
  const result = await Effect.runPromise(Effect.result(operation));
  if (result._tag === "Success") return { ok: true as const, value: result.success };
  const failure = result.failure;
  return {
    ok: false as const,
    code: "code" in failure ? String(failure.code) : failure.constructor.name,
    status: remoteControlPlaneErrorResponse(failure).status,
  };
}

function namespace(env: ProbeEnv, object: PushObject): DurableObjectNamespace<PushHostState> {
  if (object === "crashing") return env.CRASHING_HOST_STATE;
  return object === "quiet" ? env.QUIET_HOST_STATE : env.HOST_STATE;
}

function planeBindings(env: ProbeEnv, object: PushObject) {
  return {
    DB: env.DB,
    REMOTE_TICKET_PRIVATE_JWK: env.REMOTE_TICKET_PRIVATE_JWK,
    REMOTE_TICKET_PUBLIC_JWKS: env.REMOTE_TICKET_PUBLIC_JWKS,
    REMOTE_TICKET_KEY_ID: env.REMOTE_TICKET_KEY_ID,
    REMOTE_SIGNAL_URL: "wss://signal.probe.test",
    HOST_STATE: namespace(env, object),
    HOST_STATE_MODE: "off",
    HOST_TRUTH_MODE: "read",
    HOST_TRUTH_SOURCE: "object",
    HOST_TRUTH_SAMPLE: "1000000",
    ACCOUNT_LIVE: env.ACCOUNT_LIVE,
    SESSION_TRUTH_MODE: "read",
    SESSION_TRUTH_COMPARE_SAMPLE: "1000000",
    TICKET_TRUTH_MODE: "read",
    TICKET_TRUTH_SAMPLE: "1000000",
    TICKET_TRUTH_READ_WAIT_MS: "2000",
    AUTH_EVENT_PUSH: object === "quiet" ? "off" : env.AUTH_EVENT_PUSH,
    REMOTE_AUTH_WEBHOOK_URLS: env.REMOTE_AUTH_WEBHOOK_URLS,
    REMOTE_AUTH_WEBHOOK_SECRET: env.REMOTE_AUTH_WEBHOOK_SECRET,
  };
}

async function run(request: PushProbeRequest, env: ProbeEnv, pushes: string[]) {
  const object: PushObject = "object" in request ? request.object : "object";
  const bindings = planeBindings(env, object);
  const scheduled: Effect.Effect<void, RemoteFailure>[] = [];
  const plane = new RemoteControlPlane(bindings, {
    now: Date.now,
    schedule: (effect) => {
      scheduled.push(effect);
    },
    fetch: (input, init) => {
      pushes.push(String(input instanceof Request ? input.url : input));
      return fetch(input, init);
    },
    hostState: null,
    hostCredentials: new HostCredentialCache(),
  });
  const settle = async () => {
    for (let effect = scheduled.shift(); effect; effect = scheduled.shift()) {
      await Effect.runPromise(Effect.exit(effect));
    }
  };
  switch (request.op) {
    case "start": {
      const result = await outcome(plane.startSession(request.userId, request.hostId, request.authSessionHash));
      await settle();
      return result.ok ? { ok: true, sessionId: result.value.sessionId } : result;
    }
    case "end": {
      const result = await outcome(plane.endSession(request.userId, request.sessionId, request.authSessionHash));
      await settle();
      return result.ok ? { ok: true } : result;
    }
    case "object": {
      const stub = namespace(env, request.object);
      return { ok: true, object: await stub.get(stub.idFromName(request.hostId)).pushState() };
    }
    case "d1-events": {
      const rows = await env.DB.prepare(
        "SELECT payload, attempts, next_attempt_at, pending_targets FROM remote_auth_events ORDER BY created_at, event_id",
      ).all<PushedEventRow>();
      return { ok: true, events: rows.results };
    }
    case "deliver":
      await Effect.runPromise(deliverPendingRemoteAuthEvents(bindings, request.at));
      return { ok: true };
  }
}

export default {
  async fetch(request: Request, env: ProbeEnv): Promise<Response> {
    const body = await request.json<PushProbeRequest>();
    const pushes: string[] = [];
    const result = await run(body, env, pushes);
    return Response.json({ ...result, workerPushes: pushes });
  },
};

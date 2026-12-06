import { Effect } from "effect";
import { HostCredentialCache } from "../src/server/host-credential-cache";
import type {
  HostTruthAnswer,
  HostTruthOutboxRow,
  HostTruthPending,
  HostTruthSessionAnswer,
} from "../src/server/host-truth-object";
import { flushHostTruthOutbox, type HostTruthSource, type OutboxFlush } from "../src/server/host-truth-outbox";
import { RemoteControlPlane, type RemoteFailure } from "../src/server/remote-control-plane";
import { remoteControlPlaneErrorResponse } from "../src/server/request-auth";
import { truthAddBackCuts } from "../src/server/truth-add-back-cuts";
import { countedDatabase, type D1Call, type D1Count, MeasuredHostState } from "./host-state-object-worker";
import { MeasuredAccountLive } from "./measured-account-live";

export { MeasuredAccountLive };

const SOURCE_KEY = "probe:truth-source";
const FAST_OUTBOX_GAP_MS = 1_000;
const ELSEWHERE_EXPIRES_AT = 4_102_444_800_000;

export interface ProbeObjectState {
  pending: HostTruthPending;
  alarmAt: number | null;
  rowsWritten: number;
  staleAt: number | null;
  sessions: string[];
}

function batchCountingDatabase(database: D1Database, batches: number[], failBatch: number | null): D1Database {
  const counted =
    (target: D1Database | D1DatabaseSession) =>
    <T>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> => {
      batches.push(statements.length);
      if (failBatch !== null && batches.length === failBatch) return Promise.reject(new Error("probe batch failed"));
      return target.batch<T>(statements);
    };
  return {
    prepare: (sql) => database.prepare(sql),
    batch: counted(database),
    exec: (sql) => database.exec(sql),
    withSession: (constraint) => {
      const session = database.withSession(constraint);
      return {
        prepare: (sql: string) => session.prepare(sql),
        batch: counted(session),
        getBookmark: () => session.getBookmark(),
      };
    },
    dump: () => database.dump(),
  };
}

export interface ProbeFlush {
  pending: HostTruthPending;
  batches: number[];
  rowsWritten: number;
}

export class SourceHostState extends MeasuredHostState {
  readonly #batches: number[];

  constructor(ctx: DurableObjectState, env: ConstructorParameters<typeof MeasuredHostState>[1]) {
    const batches: number[] = [];
    super(ctx, { ...env, DB: batchCountingDatabase(env.DB, batches, null) });
    this.#batches = batches;
  }

  async probeFlush(): Promise<ProbeFlush> {
    this.#batches.splice(0);
    const before = this.rowsWritten();
    const pending = await this.flushTruth();
    return { pending, batches: this.#batches.splice(0), rowsWritten: this.rowsWritten() - before };
  }

  async probeState(): Promise<ProbeObjectState> {
    const truth = this.truthCopy();
    return {
      pending: this.pendingTruth(),
      alarmAt: await this.ctx.storage.getAlarm(),
      rowsWritten: this.rowsWritten(),
      staleAt: truth.stale_at,
      sessions: truth.sessions.map((session) => session.session_id),
    };
  }
}

export class FastOutboxHostState extends SourceHostState {
  protected override outboxGapMs(): number {
    return FAST_OUTBOX_GAP_MS;
  }
}

export class SwitchHostState extends SourceHostState {
  protected override truthSource(): HostTruthSource {
    const source = this.ctx.storage.kv.get<HostTruthSource>(SOURCE_KEY);
    return source ?? "object";
  }

  useSource(source: HostTruthSource): void {
    this.ctx.storage.kv.put(SOURCE_KEY, source);
  }
}

export class DownHostState extends SourceHostState {
  override async readTruth(): Promise<HostTruthAnswer> {
    throw new Error("host state unavailable");
  }

  override async readTruthSession(): Promise<HostTruthSessionAnswer> {
    throw new Error("host state unavailable");
  }

  override syncTruth(): never {
    throw new Error("host state unavailable");
  }
}

type ProbeObject = "object" | "fast" | "switch" | "down";

interface ProbeEnv {
  DB: D1Database;
  HOST_STATE: DurableObjectNamespace<SourceHostState>;
  FAST_HOST_STATE: DurableObjectNamespace<FastOutboxHostState>;
  SWITCH_HOST_STATE: DurableObjectNamespace<SwitchHostState>;
  DOWN_HOST_STATE: DurableObjectNamespace<DownHostState>;
  ACCOUNT_LIVE: DurableObjectNamespace<MeasuredAccountLive>;
  REMOTE_TICKET_PRIVATE_JWK: string;
  REMOTE_TICKET_PUBLIC_JWKS: string;
  REMOTE_TICKET_KEY_ID: string;
  TRUTH_ADD_BACK_CUTS?: string;
}

export type ProbeRequest =
  | { op: "start"; userId: string; hostId: string; authSessionHash: string }
  | { op: "start-elsewhere"; userId: string; hostId: string; authSessionHash: string }
  | { op: "ticket"; sessionId: string; authSessionHash: string }
  | { op: "end"; userId: string; sessionId: string; authSessionHash: string }
  | { op: "host"; hostId: string; token: string }
  | { op: "object"; hostId: string }
  | { op: "flush"; hostId: string }
  | { op: "flush-counted"; hostId: string }
  | { op: "flush-retry"; rows: HostTruthOutboxRow[]; now: number }
  | { op: "use-source"; hostId: string; source: HostTruthSource }
  | { op: "d1-sessions"; hostId: string }
  | { op: "revoke-sign-in"; userId: string }
  | { op: "remove-member"; hostId: string; membershipId: string }
  | { op: "delete-host"; hostId: string }
  | { op: "d1-events"; hostId: string };

export interface ProbeOptions {
  source: string;
  object: ProbeObject;
  clockOffsetMs?: number;
}

const ENDED_EVENTS = `SELECT json_extract(payload, '$.sessionId') AS session_id FROM remote_auth_events
  WHERE json_extract(payload, '$.type') = 'remote-session-ended' AND json_extract(payload, '$.hostId') = ?
  ORDER BY created_at, event_id`;

async function endedEvents(database: D1Database, hostId: string): Promise<string[]> {
  const rows = await database.prepare(ENDED_EVENTS).bind(hostId).all<{ session_id: string }>();
  return rows.results.map((row) => row.session_id);
}

export interface D1Session {
  session_id: string;
  ended_at: number | null;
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

function binding(env: ProbeEnv, object: ProbeObject): DurableObjectNamespace<SourceHostState> {
  if (object === "fast") return env.FAST_HOST_STATE;
  if (object === "switch") return env.SWITCH_HOST_STATE;
  if (object === "down") return env.DOWN_HOST_STATE;
  return env.HOST_STATE;
}

async function run(plane: RemoteControlPlane, request: ProbeRequest, env: ProbeEnv, options: ProbeOptions) {
  const namespace = binding(env, options.object);
  const stub = (hostId: string) => namespace.get(namespace.idFromName(hostId));
  switch (request.op) {
    case "start": {
      const result = await outcome(plane.startSession(request.userId, request.hostId, request.authSessionHash));
      return result.ok ? { ok: true, sessionId: result.value.sessionId } : result;
    }
    case "start-elsewhere": {
      const started = await stub(request.hostId).startTruthSession({
        host_id: request.hostId,
        session_id: crypto.randomUUID(),
        user_id: request.userId,
        auth_session_hash: request.authSessionHash,
        expires_at: ELSEWHERE_EXPIRES_AT,
        roles: ["owner", "admin", "member"],
        now: Date.now(),
      });
      return started.state === "valid"
        ? { ok: true, sessionId: started.session_id }
        : { ok: false, code: started.state };
    }
    case "ticket": {
      const signedIn = await outcome(
        plane.findSignedInSession({
          authSessionHash: request.authSessionHash,
          sessionId: request.sessionId,
          boundToAuthSession: false,
        }),
      );
      if (!signedIn.ok) return signedIn;
      if (!signedIn.value) return { ok: false, code: "unauthorized" };
      const issued = await outcome(plane.issueSignedInSessionTicket(signedIn.value, "probe-client-public-key"));
      return issued.ok ? { ok: true } : issued;
    }
    case "end": {
      const result = await outcome(plane.endSession(request.userId, request.sessionId, request.authSessionHash));
      return result.ok ? { ok: true } : result;
    }
    case "host": {
      const result = await outcome(plane.authenticateHost(request.hostId, request.token));
      return result.ok ? { ok: true } : result;
    }
    case "object":
      return { ok: true, object: await stub(request.hostId).probeState() };
    case "flush":
      return { ok: true, pending: await stub(request.hostId).flushTruth() };
    case "flush-counted":
      return { ok: true, flush: await stub(request.hostId).probeFlush() };
    case "flush-retry": {
      const lean = truthAddBackCuts(env).has("flush");
      const failedBatches: number[] = [];
      const failing = batchCountingDatabase(env.DB, failedBatches, 2);
      const first: OutboxFlush = await flushHostTruthOutbox(failing, request.rows, request.now, lean);
      const retryBatches: number[] = [];
      const retry: OutboxFlush = await flushHostTruthOutbox(
        batchCountingDatabase(env.DB, retryBatches, null),
        request.rows,
        request.now + 1_000,
        lean,
      );
      const replay: OutboxFlush = await flushHostTruthOutbox(env.DB, request.rows, request.now + 2_000, lean);
      const hostIds = [...new Set(request.rows.map((row) => row.host_id))];
      const ended = (await Promise.all(hostIds.map((hostId) => endedEvents(env.DB, hostId)))).flat();
      return {
        ok: true,
        retry: {
          first: first.copied,
          retry: retry.copied,
          replay: replay.copied,
          failedBatches,
          retryBatches,
          endedSessions: ended,
        },
      };
    }
    case "use-source":
      await env.SWITCH_HOST_STATE.get(env.SWITCH_HOST_STATE.idFromName(request.hostId)).useSource(request.source);
      return { ok: true };
    case "d1-sessions": {
      const rows = await env.DB.prepare(
        "SELECT session_id, ended_at FROM remote_sessions WHERE host_id = ? ORDER BY started_at, session_id",
      )
        .bind(request.hostId)
        .all<D1Session>();
      return { ok: true, sessions: rows.results };
    }
    case "revoke-sign-in":
      await env.DB.prepare("UPDATE auth_sessions SET revoked_at = ? WHERE user_id = ?")
        .bind(Date.now(), request.userId)
        .run();
      return { ok: true };
    case "remove-member": {
      const result = await outcome(
        plane.changeMembership("owner", { hostId: request.hostId, membershipId: request.membershipId, revoke: true }),
      );
      return result.ok ? { ok: true, endedSessions: await endedEvents(env.DB, request.hostId) } : result;
    }
    case "delete-host": {
      const result = await outcome(plane.deleteHost("owner", request.hostId));
      return result.ok ? { ok: true, endedSessions: await endedEvents(env.DB, request.hostId) } : result;
    }
    case "d1-events":
      return { ok: true, endedSessions: await endedEvents(env.DB, request.hostId) };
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
    const offset = body.options.clockOffsetMs ?? 0;
    const bindings = {
      DB: database,
      REMOTE_TICKET_PRIVATE_JWK: env.REMOTE_TICKET_PRIVATE_JWK,
      REMOTE_TICKET_PUBLIC_JWKS: env.REMOTE_TICKET_PUBLIC_JWKS,
      REMOTE_TICKET_KEY_ID: env.REMOTE_TICKET_KEY_ID,
      REMOTE_SIGNAL_URL: "wss://signal.probe.test",
      HOST_STATE: binding(env, body.options.object),
      HOST_STATE_MODE: "off",
      HOST_TRUTH_MODE: "read",
      HOST_TRUTH_SOURCE: body.options.source,
      HOST_TRUTH_SAMPLE: "1000000",
      ACCOUNT_LIVE: env.ACCOUNT_LIVE,
      SESSION_TRUTH_MODE: "read",
      SESSION_TRUTH_COMPARE_SAMPLE: "1000000",
      TICKET_TRUTH_MODE: "read",
      TICKET_TRUTH_SAMPLE: "1000000",
      TICKET_TRUTH_READ_WAIT_MS: "2000",
      ...(env.TRUTH_ADD_BACK_CUTS === undefined ? {} : { TRUTH_ADD_BACK_CUTS: env.TRUTH_ADD_BACK_CUTS }),
    };
    const plane = new RemoteControlPlane(bindings, {
      now: () => Date.now() + offset,
      schedule,
      fetch: async () => new Response(null, { status: 200 }),
      hostState: null,
      hostCredentials: new HostCredentialCache(),
    });
    const result = await run(plane, body.request, env, body.options);
    const foreground = calls.splice(0);
    let background = 0;
    for (let effect = scheduled.shift(); effect; effect = scheduled.shift()) {
      background += 1;
      await Effect.runPromise(Effect.exit(effect));
    }
    return Response.json({ ...result, background, d1: foreground, backgroundD1: calls });
  },
};

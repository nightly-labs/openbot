import {
  ACCOUNT_LIVE_PATH,
  decodeAccountLiveMessage,
  decodeAccountLivePresence,
  hostLiveHostId,
} from "@openbot/contracts/account-live";
import { ApnsProviderToken, HostState } from "../src/objects-entry";
import { accountLiveResponse } from "../src/server/account-live-route";
import { liveActivityLimitKey } from "../src/server/apns-relay-bindings";
import { rememberD1Overload } from "../src/server/observed-d1";
import type { WorkerBindings } from "../src/server/types";
import { createWorkerHandler } from "../src/server/worker-handler";
import { MeasuredAccountLive, measuredRowsWritten, measureRows } from "./measured-account-live";

export { ApnsProviderToken, MeasuredAccountLive };

function probeLimiter(env: ProbeBindings): RateLimit {
  return {
    limit: (options) =>
      options.key === liveActivityLimitKey(env.PROBE_STRICT_LIMIT_HOST_ID)
        ? env.STRICT_LIVE_ACTIVITY_RATE_LIMITER.limit(options)
        : env.LIVE_ACTIVITY_RATE_LIMITER.limit(options),
  };
}

export class MeasuredHostState extends HostState {
  #alarms = 0;

  constructor(ctx: DurableObjectState, env: ProbeBindings) {
    measureRows(ctx);
    super(ctx, { ...env, LIVE_ACTIVITY_RATE_LIMITER: probeLimiter(env) });
  }

  override async alarm(): Promise<void> {
    await super.alarm();
    this.#alarms += 1;
  }

  alarms(): number {
    return this.#alarms;
  }

  rowsWritten(): number {
    return measuredRowsWritten(this.ctx);
  }
}

export class PushHostState extends MeasuredHostState {
  constructor(ctx: DurableObjectState, env: ProbeBindings) {
    super(ctx, { ...env, HOST_LIVE_PUSH: "on" });
  }
}

export class ThrowingHostState extends HostState {
  override async fetch(request: Request): Promise<Response> {
    if (request.headers.get("x-probe-live") === "overload") return new Response(null, { status: 500 });
    throw new Error("DO transport reset");
  }
}

interface ProbeBindings extends WorkerBindings {
  readonly HOST_STATE: DurableObjectNamespace<MeasuredHostState>;
  readonly HOST_STATE_PUSH: DurableObjectNamespace<PushHostState>;
  readonly HOST_STATE_THROWS: DurableObjectNamespace<ThrowingHostState>;
  readonly ACCOUNT_LIVE: DurableObjectNamespace<MeasuredAccountLive>;
  readonly LIVE_ACTIVITY_RATE_LIMITER: RateLimit;
  readonly STRICT_LIVE_ACTIVITY_RATE_LIMITER: RateLimit;
  readonly PROBE_STRICT_LIMIT_HOST_ID: string;
}

export type ProbeRequest =
  | { op: "host"; hostId: string; push?: boolean }
  | { op: "repeat-reads"; hostId: string }
  | { op: "user"; userId: string }
  | { op: "decode"; text: string }
  | { op: "rotate"; hostId: string; hash: string }
  | { op: "close"; hostId: string; keep: string | null; push?: boolean };

export interface ProbeResult {
  ok: true;
  rowsWritten?: number;
  alarms?: number;
  closed?: number;
  releasedDecoderDrops?: boolean;
  presenceDecoded?: boolean;
  reads?: string[];
}

function hostObjects(env: ProbeBindings, push: boolean | undefined): DurableObjectNamespace<MeasuredHostState> {
  return push ? env.HOST_STATE_PUSH : env.HOST_STATE;
}

async function probe(request: ProbeRequest, env: ProbeBindings): Promise<ProbeResult> {
  if (request.op === "repeat-reads") {
    const reads: string[] = [];
    const now = Date.now();
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const stub = env.HOST_STATE.get(env.HOST_STATE.idFromName(request.hostId));
      const host = await stub.readTruth();
      const session = await stub.readTruthSession("absent", now);
      const joined = await stub.readTruthHostSessions(["absent"], now);
      reads.push(host.state, session.state, joined.host.state, joined.sessions[0]?.state ?? "absent");
    }
    return { ok: true, reads };
  }
  if (request.op === "decode")
    return {
      ok: true,
      releasedDecoderDrops: decodeAccountLiveMessage(request.text) === null,
      presenceDecoded: decodeAccountLivePresence(request.text) !== null,
    };
  if (request.op === "rotate") {
    await env.DB.prepare("UPDATE remote_hosts SET machine_token_hash = ? WHERE host_id = ?")
      .bind(request.hash, request.hostId)
      .run();
    return { ok: true };
  }
  if (request.op === "close") {
    const objects = hostObjects(env, request.push);
    const stub = objects.get(objects.idFromName(request.hostId));
    return { ok: true, closed: await stub.closeHostSockets(request.keep) };
  }
  if (request.op === "host") {
    const objects = hostObjects(env, request.push);
    const stub = objects.get(objects.idFromName(request.hostId));
    return { ok: true, rowsWritten: await stub.rowsWritten(), alarms: await stub.alarms() };
  }
  const stub = env.ACCOUNT_LIVE.get(env.ACCOUNT_LIVE.idFromName(request.userId));
  return { ok: true, rowsWritten: await stub.rowsWritten() };
}

const handler = createWorkerHandler(() => new Response(null, { status: 404 }));

export default {
  async fetch(request: Request, env: ProbeBindings): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/__probe" && request.method === "POST") {
      const body: ProbeRequest = await request.json();
      return Response.json(await probe(body, env));
    }
    if (url.pathname === ACCOUNT_LIVE_PATH) return accountLiveResponse(request, env);
    const hostId = hostLiveHostId(url.pathname);
    if (hostId === null) return new Response(null, { status: 404 });
    const mode = request.headers.get("x-probe-live");
    if (mode === "unbound") {
      const { HOST_STATE: _unbound, ...unbound } = env;
      return handler.fetch(request, unbound);
    }
    if (mode === "overload") rememberD1Overload();
    if (mode === "fetch-throws" || mode === "overload")
      return handler.fetch(request, { ...env, HOST_STATE: env.HOST_STATE_THROWS });
    const objects = hostObjects(env, request.headers.get("x-probe-push") === "on");
    return handler.fetch(request, { ...env, HOST_STATE: objects });
  },
};

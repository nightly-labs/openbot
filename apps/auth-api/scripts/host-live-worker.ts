import {
  ACCOUNT_LIVE_PATH,
  decodeAccountLiveMessage,
  decodeAccountLivePresence,
  hostLiveHostId,
} from "@openbot/contracts/account-live";
import { accountLiveResponse } from "../src/server/account-live-route";
import { hostLiveResponse } from "../src/server/host-live-route";
import { HostState } from "../src/server/host-state-object";
import type { WorkerBindings } from "../src/server/types";
import { MeasuredAccountLive, measuredRowsWritten, measureRows } from "./account-live-worker";

export { MeasuredAccountLive };

export class MeasuredHostState extends HostState {
  #alarms = 0;

  constructor(ctx: DurableObjectState, env: WorkerBindings) {
    measureRows(ctx);
    super(ctx, env);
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

interface ProbeBindings extends WorkerBindings {
  readonly HOST_STATE: DurableObjectNamespace<MeasuredHostState>;
  readonly ACCOUNT_LIVE: DurableObjectNamespace<MeasuredAccountLive>;
}

export type ProbeRequest =
  | { op: "host"; hostId: string }
  | { op: "user"; userId: string }
  | { op: "decode"; text: string };

export interface ProbeResult {
  ok: true;
  rowsWritten?: number;
  alarms?: number;
  releasedDecoderDrops?: boolean;
  presenceDecoded?: boolean;
}

async function probe(request: ProbeRequest, env: ProbeBindings): Promise<ProbeResult> {
  if (request.op === "decode")
    return {
      ok: true,
      releasedDecoderDrops: decodeAccountLiveMessage(request.text) === null,
      presenceDecoded: decodeAccountLivePresence(request.text) !== null,
    };
  if (request.op === "host") {
    const stub = env.HOST_STATE.get(env.HOST_STATE.idFromName(request.hostId));
    return { ok: true, rowsWritten: await stub.rowsWritten(), alarms: await stub.alarms() };
  }
  const stub = env.ACCOUNT_LIVE.get(env.ACCOUNT_LIVE.idFromName(request.userId));
  return { ok: true, rowsWritten: await stub.rowsWritten() };
}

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
    const mode = request.headers.get("x-probe-live") === "off" ? "off" : (env.HOST_LIVE_MODE ?? "off");
    return hostLiveResponse(request, hostId, { ...env, HOST_LIVE_MODE: mode });
  },
};

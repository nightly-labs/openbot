import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import { ApnsRelaySender, readLiveActivityRelayPush } from "../src/server/live-activity-relay";

const STATUS = { sent: 204, gone: 410, rejected: 400, unavailable: 503 } as const;

const origin = process.env.APNS_ORIGIN;
if (!origin) throw new Error("APNS_ORIGIN is required.");

const relay = new ApnsRelaySender(
  { topic: "run.openbot.test", origin },
  { read: () => Effect.succeed({ value: "provider-token", issuedAt: Math.floor(Date.now() / 1000) }) },
  (input, init) => fetch(input, init),
);

const server = Bun.serve({
  port: 0,
  async fetch(request) {
    const body = await request.json();
    const push = isDynamicRecord(body) ? readLiveActivityRelayPush(body) : null;
    if (!push) return new Response(null, { status: 400 });
    const result = await Effect.runPromise(relay.send(push));
    return new Response(null, { status: STATUS[result] });
  },
});

process.stdout.write(`${server.port}\n`);

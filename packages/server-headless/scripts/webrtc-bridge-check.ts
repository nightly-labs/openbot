// webrtc-bridge-check — hermetic test of the headless host WebRTC bridge.
//
// No account, no gateway, no phone: a local signal server speaks the real protocol and a
// werift client plays the phone. It proves the parts the Electron host gets from Chromium:
//   hello -> ready -> peer-ready -> offer/answer -> ICE -> four data channels -> v2 framing.
//
// Run: bun packages/server-headless/scripts/webrtc-bridge-check.ts

import { TEAM_PROTOCOL_V2_CHANNELS } from "@openbot/contracts/team-protocol/webrtc-framing";
import { encodeTeamWebRtcPayload, TeamWebRtcPayloadDecoder } from "@openbot/team-client/webrtc-framing";
import { Effect } from "effect";
import { RTCPeerConnection } from "werift";
import { HeadlessTeamWebRtcBridge } from "../src/headless-webrtc-bridge";

const VERSION = 1;
const HOST_TOKEN = "host-ticket-for-test";
const CLIENT_TOKEN = "client-ticket-for-test";
const CONNECTION_ID = "connection-1";
const CHANNEL_LABELS = [
  TEAM_PROTOCOL_V2_CHANNELS.rpc,
  TEAM_PROTOCOL_V2_CHANNELS.events,
  TEAM_PROTOCOL_V2_CHANNELS.files,
  "openbot.remote-desktop.signal.v1",
];

type Socket = import("bun").ServerWebSocket<{ role: "host" | "client" | "unknown" }>;

function log(message: string): void {
  console.log(message);
}

function waitFor<T>(promise: Promise<T>, milliseconds: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out after ${milliseconds} ms`)), milliseconds),
    ),
  ]);
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

// --- local signal server -------------------------------------------------------------

const hostSocket = deferred<Socket>();
const clientSocket = deferred<Socket>();
let hostAnswered = false;

const debug = (message: string): void => {
  if (process.env.DEBUG_SIGNAL) console.log(`[signal] ${message}`);
};

function send(socket: Socket | undefined, message: unknown): void {
  debug(`send ${JSON.stringify((message as Record<string, unknown>).type)}`);
  socket?.send(JSON.stringify(message));
}

const server = Bun.serve<{ role: "host" | "client" | "unknown" }>({
  port: 0,
  fetch(request, bunServer) {
    if (bunServer.upgrade(request, { data: { role: "unknown" } })) return undefined;
    return new Response("signal", { status: 200 });
  },
  websocket: {
    open(socket) {
      // The role is decided by the hello message, like the real gateway.
    },
    message(socket, raw) {
      const message = JSON.parse(String(raw)) as Record<string, unknown>;
      debug(`recv ${String(message.type)} from ${socket.data.role}`);
      if (message.type === "hello") {
        if (message.peer === "host") {
          if (message.token !== HOST_TOKEN || message.multiplex !== true) {
            socket.send(
              JSON.stringify({
                type: "error",
                version: VERSION,
                code: "authentication_required",
                message: "bad host hello",
              }),
            );
            socket.close();
            return;
          }
          socket.data.role = "host";
          hostSocket.resolve(socket);
          // Host slot is ready; the client connection is announced separately.
          send(socket, {
            type: "ready",
            version: VERSION,
            connectionId: null,
            resumeToken: "resume-host",
            iceServers: [],
          });
          send(socket, {
            type: "peer-ready",
            version: VERSION,
            connectionId: CONNECTION_ID,
            sessionId: "session-1",
            userId: "user-1",
            membershipId: "member-1",
            role: "owner",
            sessionExpiresAt: Date.now() + 60_000,
            resumed: false,
          });
          return;
        }
        if (message.peer === "client") {
          if (message.token !== CLIENT_TOKEN) {
            socket.send(
              JSON.stringify({
                type: "error",
                version: VERSION,
                code: "authentication_required",
                message: "bad client hello",
              }),
            );
            socket.close();
            return;
          }
          socket.data.role = "client";
          clientSocket.resolve(socket);
          send(socket, {
            type: "ready",
            version: VERSION,
            connectionId: CONNECTION_ID,
            resumeToken: "resume-client",
            iceServers: [],
          });
          return;
        }
        return;
      }
      // Relay between the two peers, exactly like the gateway does.
      if (socket.data.role === "client") {
        if (message.type === "offer" || message.type === "ice-candidate") {
          void hostSocket.promise.then((host) => send(host, message));
        }
        return;
      }
      if (socket.data.role === "host") {
        if (message.type === "answer" || message.type === "ice-candidate") {
          if (message.type === "answer") hostAnswered = true;
          void clientSocket.promise.then((client) => send(client, message));
        }
        return;
      }
    },
  },
});

// --- host bridge ---------------------------------------------------------------------

const bridge = new HeadlessTeamWebRtcBridge();
const hostSignalReady = deferred<void>();
const hostIncoming = deferred<{ peerId: string; connection: Record<string, unknown> }>();
const hostData = deferred<{ peerId: string; channel: string; data: string | ArrayBuffer }>();
const hostConnected = deferred<{ peerId: string; binding: { localFingerprint: string; remoteFingerprint: string } }>();

bridge.on("signalReady", () => hostSignalReady.resolve());
bridge.on("incoming", (peerId: string, connection: Record<string, unknown>) => {
  hostIncoming.resolve({ peerId, connection });
});
bridge.on("data", (peerId: string, channel: string, data: string | ArrayBuffer) => {
  hostData.resolve({ peerId, channel, data });
});
bridge.on("connected", (peerId: string, binding: { localFingerprint: string; remoteFingerprint: string }) => {
  hostConnected.resolve({ peerId, binding });
});
bridge.on("error", (peerId: string, code: string, message: string) => {
  console.error(`bridge error ${peerId} ${code}: ${message}`);
});

const startedAt = Date.now();
await Effect.runPromise(
  bridge.connect({
    peerId: "host-1",
    signalUrl: `ws://127.0.0.1:${server.port}/signal`,
    token: HOST_TOKEN,
    peer: "host",
  }),
);

await waitFor(hostSignalReady.promise, 5_000, "host signalReady");
const incoming = await waitFor(hostIncoming.promise, 5_000, "incoming connection");
log(`signal=ready incoming=${incoming.connection.connectionId} role=${String(incoming.connection.role)}`);

// --- client (the phone) --------------------------------------------------------------

const client = new RTCPeerConnection();
type Payload = { channel: string; data: string | ArrayBuffer };
const clientPayloads: Payload[] = [];
const payloadWaiters: Array<(value: Payload) => void> = [];

let pushed = 0;
function pushClientPayload(value: Payload): void {
  pushed += 1;
  debug(
    `client payload #${pushed} <- ${value.channel} ${typeof value.data === "string" ? `text ${value.data.length}` : `binary ${(value.data as ArrayBuffer).byteLength}`}`,
  );
  const waiter = payloadWaiters.shift();
  if (waiter) waiter(value);
  else clientPayloads.push(value);
}

function nextClientPayload(milliseconds: number, label: string): Promise<Payload> {
  const queued = clientPayloads.shift();
  if (queued) return Promise.resolve(queued);
  return waitFor(new Promise<Payload>((resolve) => payloadWaiters.push(resolve)), milliseconds, label);
}
const decoders = new Map<string, TeamWebRtcPayloadDecoder>();
const channels = new Map<string, import("werift").RTCDataChannel>();
let openChannels = 0;

// The client opens its own Signal socket and says hello; the gateway then hands it a
// connection id and relays the host's answer.
const clientWs = new WebSocket(`ws://127.0.0.1:${server.port}/signal`);
await new Promise<void>((resolve, reject) => {
  clientWs.addEventListener("open", () => resolve());
  clientWs.addEventListener("error", () => reject(new Error("the client Signal socket failed")));
});
function clientSend(message: unknown): void {
  debug(`client sends ${JSON.stringify((message as Record<string, unknown>).type)}`);
  clientWs.send(JSON.stringify(message));
}

clientSend({ type: "hello", version: VERSION, peer: "client", token: CLIENT_TOKEN });
await waitFor(clientSocket.promise, 5_000, "client socket");
clientWs.addEventListener("message", (event) => {
  const message = JSON.parse(String(event.data)) as Record<string, unknown>;
  if (message.type === "answer") {
    debug("client got answer");
    void client.setRemoteDescription({ type: "answer", sdp: String(message.sdp) });
  } else if (message.type === "ice-candidate") {
    void client
      .addIceCandidate({
        candidate: String(message.candidate),
        sdpMid: message.sdpMid as string | null,
        sdpMLineIndex: message.sdpMLineIndex as number | null,
      })
      .catch(() => undefined);
  }
});

client.onicecandidate = (event: {
  candidate: { candidate?: string; sdpMid?: string | null; sdpMLineIndex?: number | null } | null;
}) => {
  const candidate = event?.candidate;
  if (!candidate?.candidate) return;
  clientSend({
    type: "ice-candidate",
    version: VERSION,
    connectionId: CONNECTION_ID,
    channel: "team",
    candidate: candidate.candidate,
    sdpMid: candidate.sdpMid ?? null,
    sdpMLineIndex: candidate.sdpMLineIndex ?? null,
  });
};

for (const label of CHANNEL_LABELS) {
  const channel = client.createDataChannel(label, { ordered: true });
  channel.binaryType = "arraybuffer";
  channels.set(label, channel);
  decoders.set(label, new TeamWebRtcPayloadDecoder());
  channel.onopen = () => {
    openChannels += 1;
  };
  channel.onmessage = (event: { data: string | ArrayBuffer | Uint8Array }) => {
    const decoder = decoders.get(label);
    if (!decoder) return;
    const raw = event.data instanceof Uint8Array ? event.data.slice().buffer : (event.data as string | ArrayBuffer);
    if (process.env.DEBUG_SIGNAL)
      console.log(
        `[client] frame on ${label} ${typeof raw === "string" ? `text ${raw.length}` : `bin ${(raw as ArrayBuffer).byteLength}`}`,
      );
    const payload = decoder.push(raw);
    if (payload !== undefined) pushClientPayload({ channel: label, data: payload });
  };
}

await waitFor(clientSocket.promise, 5_000, "client socket");
const offer = await client.createOffer();
await client.setLocalDescription(offer);
clientSend({
  type: "offer",
  version: VERSION,
  connectionId: CONNECTION_ID,
  channel: "team",
  sdp: client.localDescription?.sdp ?? offer.sdp,
});

const opened = await waitFor(
  (async () => {
    while (openChannels < CHANNEL_LABELS.length) await new Promise((resolve) => setTimeout(resolve, 25));
    return openChannels;
  })(),
  20_000,
  "four data channels",
);
const binding = await waitFor(hostConnected.promise, 10_000, "host connected event");
log(
  `channels=${opened} answer=${hostAnswered} fingerprints=${binding.binding.localFingerprint.slice(0, 8)}/${binding.binding.remoteFingerprint.slice(0, 8)}`,
);

// Client → host: a framed payload must arrive decoded on the rpc channel.
const rpc = channels.get(TEAM_PROTOCOL_V2_CHANNELS.rpc);
if (!rpc) throw new Error("the rpc channel is not open");
const outgoing = JSON.stringify({ route: "/v1/agents", method: "GET", probe: "client-to-host" });
for (const frame of encodeTeamWebRtcPayload(outgoing, 64 * 1024)) rpc.send(frame);
const received = await waitFor(hostData.promise, 10_000, "host data");
if (received.data !== outgoing) throw new Error(`host received a different payload: ${String(received.data)}`);
log(`host<-client channel=${received.channel} bytes=${(received.data as string).length}`);

// Host → client: bridge.send must come back framed and decoded.
const reply = JSON.stringify({ status: 200, body: "pong from the host bridge" });
await Effect.runPromise(bridge.send(received.peerId, "rpc", reply));
const back = await nextClientPayload(10_000, "client payload");
if (back.data !== reply) throw new Error(`client received a different payload: ${String(back.data)}`);
log(`client<-host channel=${back.channel} bytes=${(back.data as string).length}`);

// Large payload: forces the binary framing path (multi-frame assembly).
const big = "x".repeat(200_000);
await Effect.runPromise(bridge.send(received.peerId, "files", big));
const bigBack = await nextClientPayload(10_000, "large payload");
const bigText = typeof bigBack.data === "string" ? bigBack.data : new TextDecoder().decode(bigBack.data);
if (bigText !== big) throw new Error(`large payload mismatch: ${bigText.length}`);
log(`framing=OK large=${bigText.length} bytes`);

const elapsed = Date.now() - startedAt;
log(`total=${elapsed} ms`);
log("BRIDGE PASS");

await Effect.runPromise(bridge.stop().pipe(Effect.ignore));
client.close();
server.stop(true);
process.exit(0);

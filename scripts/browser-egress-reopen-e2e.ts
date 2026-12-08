import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { mkdirSync, writeFileSync } from "node:fs";
import { connect } from "node:net";
import { join, resolve } from "node:path";
import { Effect } from "effect";
import { openBrowserProxyRelay } from "../src/backend/browser-profiles/browser-proxy-relay";
import { BrowserEgressClient } from "../src/main/browser-egress-client";
import { BrowserEgressHost } from "../src/main/browser-egress-host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/browser-egress-reopen-e2e");
const SERVER_ID = "server-1";
const HOST_PEER_ID = "peer-1";
const MEMBER_ID = "member-1";

type Frame = string | ArrayBuffer;

class ChannelEnd extends EventEmitter {
  other: ChannelEnd | null = null;
  readonly localPeerId: string;
  open = false;

  constructor(localPeerId: string) {
    super();
    this.localPeerId = localPeerId;
  }

  readonly openEgress = () =>
    Effect.sync(() => {
      if (this.open) return;
      this.open = true;
      if (this.other) this.other.open = true;
      this.emit("egressOpen", this.localPeerId);
      this.other?.emit("egressOpen", this.other.localPeerId);
    });

  readonly closeEgress = () => Effect.sync(() => this.closeChannel());

  readonly sendEgress = (_peerId: string, frame: Frame) =>
    Effect.sync(() => {
      if (!this.open) throw new Error("The egress channel is not open.");
      const copy = typeof frame === "string" ? frame : frame.slice(0);
      queueMicrotask(() => this.other?.emit("egressData", this.other.localPeerId, copy));
    });

  closeChannel(): void {
    if (!this.open) return;
    this.open = false;
    if (this.other) this.other.open = false;
    this.emit("egressClosed", this.localPeerId);
    this.other?.emit("egressClosed", this.other.localPeerId);
  }
}

function nextEvent(emitter: EventEmitter, name: string): Promise<void> {
  return new Promise((resolveEvent) => emitter.once(name, () => resolveEvent()));
}

function connectThrough(port: number, authorization: string, host: string): Promise<string> {
  return new Promise((resolveLine, reject) => {
    const socket = connect(port, "127.0.0.1", () => {
      socket.write(
        `CONNECT ${host}:443 HTTP/1.1\r\nHost: ${host}:443\r\nProxy-Authorization: ${authorization}\r\n\r\n`,
      );
    });
    let answer = "";
    socket.on("data", (chunk) => {
      answer += chunk.toString("latin1");
    });
    socket.on("error", reject);
    socket.on("close", () => resolveLine(answer.split("\r\n")[0] ?? ""));
  });
}

async function main(): Promise<void> {
  const clientEnd = new ChannelEnd(SERVER_ID);
  const hostEnd = new ChannelEnd(HOST_PEER_ID);
  clientEnd.other = hostEnd;
  hostEnd.other = clientEnd;
  let sharing = true;
  const host = new BrowserEgressHost(hostEnd);
  const client = new BrowserEgressClient(clientEnd, {
    serverIds: () => [SERVER_ID],
    browserEgressWanted: () => sharing,
  });
  host.peerMemberChanged(HOST_PEER_ID, MEMBER_ID);
  const relay = await Effect.runPromise(openBrowserProxyRelay(host.exit(MEMBER_ID)));
  const authorization = `Basic ${Buffer.from(`${relay.username}:${relay.password}`).toString("base64")}`;
  try {
    const firstConnect = nextEvent(host, "connected");
    client.reconcile();
    await firstConnect;
    const onlineAtStart = host.online(MEMBER_ID);

    const siteStatus = await connectThrough(relay.port, authorization, "openbot-e2e-missing.invalid");
    const siteRefusal = relay.siteRefusal("openbot-e2e-missing.invalid");
    const exitFailureAfterSite = relay.exitFailure();

    const reopened = nextEvent(host, "connected");
    const closedAt = Date.now();
    hostEnd.closeChannel();
    const onlineAfterClose = host.online(MEMBER_ID);
    await reopened;
    const reopenMs = Date.now() - closedAt;
    const onlineAfterReopen = host.online(MEMBER_ID);

    sharing = false;
    client.reconcile();
    const onlineAfterStop = host.online(MEMBER_ID);
    const offlineStatus = await connectThrough(relay.port, authorization, "example.com");
    const exitFailureOffline = relay.exitFailure();

    const report = {
      onlineAtStart,
      siteRefused: { status: siteStatus, siteRefusal, exitFailure: exitFailureAfterSite },
      channelClosedWithPeerConnected: { onlineAfterClose, onlineAfterReopen, reopenMs },
      stopSharing: { onlineAfterStop, status: offlineStatus, exitFailure: exitFailureOffline },
    };
    assert.equal(onlineAtStart, true);
    assert.match(siteStatus, /^HTTP\/1\.1 502 /u);
    assert.equal(siteRefusal, "lookup");
    assert.equal(exitFailureAfterSite, null);
    assert.equal(onlineAfterClose, false);
    assert.equal(onlineAfterReopen, true);
    assert.equal(onlineAfterStop, false);
    assert.match(offlineStatus, /^HTTP\/1\.1 502 /u);
    assert.equal(exitFailureOffline, "unreachable");
    mkdirSync(OUT, { recursive: true });
    writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } finally {
    await Effect.runPromise(relay.close);
    client.dispose();
    host.dispose();
  }
}

await main();

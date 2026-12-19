import { resolve } from "node:path";
import { chromium } from "playwright-core";

const scenarios = [
  "direct",
  "early-candidate",
  "blocked",
  "rejected",
  "stalled",
  "answer-failed",
  "both-failed",
] as const;

interface DesktopConnection {
  scenario: (typeof scenarios)[number];
  signalUrl: string;
  host: string;
  client: string;
}

interface BridgeMessage {
  type: string;
  peerId: string;
  localFingerprint?: string;
  remoteFingerprint?: string;
  data?: string;
}

async function connectDesktop({ scenario, signalUrl, host, client }: DesktopConnection) {
  const { port1, port2 } = new MessageChannel();
  const send = (payload: Record<string, string | boolean>) =>
    port1.postMessage({ ...payload, commandId: crypto.randomUUID() });
  const messages: BridgeMessage[] = [];
  const next = (type: string, peerId?: string) =>
    new Promise<BridgeMessage>((resolveMessage, reject) => {
      const timer = setTimeout(() => reject(new Error(`Missing desktop event ${type} for ${scenario}`)), 10_000);
      const check = () => {
        const match = messages.find((event) => event.type === type && (!peerId || event.peerId === peerId));
        if (!match) return;
        clearTimeout(timer);
        port1.removeEventListener("message", check);
        resolveMessage(match);
      };
      port1.addEventListener("message", check);
      check();
    });
  port1.onmessage = (event: MessageEvent<BridgeMessage>) => messages.push(event.data);
  window.postMessage("openbot-team-webrtc-port", "*", [port2]);
  await next("bridge-ready");
  const connect = (peer: string, token: string) =>
    send({
      type: "connect",
      peerId: peer,
      peer,
      signalUrl,
      token,
      iceTransportPolicy: scenario === "blocked" ? "relay" : "all",
    });
  connect("host", host);
  await next("signal-ready", "host");
  const direct = scenario === "direct" || scenario === "early-candidate";
  let sentCandidateFirst = false;
  if (scenario === "early-candidate") {
    const sendFrame = WebSocket.prototype.send;
    let offer: string | undefined;
    WebSocket.prototype.send = function (data) {
      if (typeof data !== "string") return sendFrame.call(this, data);
      const frame = JSON.parse(data);
      if (frame.type === "hello") {
        delete frame.teamRelay;
        return sendFrame.call(this, JSON.stringify(frame));
      }
      if (frame.type === "offer") {
        offer = data;
        return;
      }
      sendFrame.call(this, data);
      if (frame.type === "ice-candidate" && offer) {
        sentCandidateFirst = true;
        WebSocket.prototype.send = sendFrame;
        sendFrame.call(this, offer);
      }
    };
  }
  if (scenario === "answer-failed")
    RTCPeerConnection.prototype.createAnswer = () => Promise.reject<never>(new Error("RTC answer failed"));
  if (scenario === "both-failed") {
    const sendFrame = WebSocket.prototype.send;
    WebSocket.prototype.send = function (data) {
      if (new URL(this.url).pathname === "/v1/team-relay") this.close();
      else sendFrame.call(this, data);
    };
  }
  if (scenario === "rejected" || scenario === "both-failed")
    RTCPeerConnection.prototype.createOffer = () => Promise.reject<never>(new Error("RTC initialization failed"));
  if (scenario === "stalled") RTCPeerConnection.prototype.createOffer = () => new Promise<never>(() => {});
  connect("client", client);
  const incoming = await next("incoming-peer");
  if (scenario === "both-failed") {
    await next("peer-disconnected", "client");
    if (messages.some((event) => event.type === "peer-connected")) throw new Error("A failed relay connected.");
    return "The client detected failure of both paths";
  }
  const caller = await next("peer-connected", "client");
  if (scenario === "early-candidate" && !sentCandidateFirst) throw new Error("Missing early ICE candidate.");
  if (caller.localFingerprint?.startsWith("team-relay-v1:") !== !direct)
    throw new Error("The client chose the wrong connection.");
  send({ type: "send", peerId: "client", channel: "rpc", data: "first" });
  const receiver = await next("peer-connected", incoming.peerId);
  if (
    !caller.remoteFingerprint ||
    caller.localFingerprint !== receiver.remoteFingerprint ||
    caller.remoteFingerprint !== receiver.localFingerprint
  )
    throw new Error("The peers used different keys.");
  if ((await next("data", incoming.peerId)).data !== "first") throw new Error("The RPC changed.");
  send({ type: "send", peerId: incoming.peerId, channel: "events", data: "response" });
  if ((await next("data", "client")).data !== "response") throw new Error("The event changed.");
  if (scenario === "stalled") {
    messages.length = 0;
    window.dispatchEvent(new Event("online"));
    await next("signal-ready", "client");
    send({ type: "send", peerId: "client", channel: "rpc", data: "after refresh" });
    if ((await next("data", incoming.peerId)).data !== "after refresh") throw new Error("The relay did not recover.");
  }
  send({ type: "set-private-network", peerId: "host", privateNetwork: true });
  await next("peer-disconnected", incoming.peerId);
  send({ type: "disconnect", peerId: "client" });
  send({ type: "disconnect", peerId: "host" });
  return `${scenario} WebRTC used ${direct ? "direct channels" : "the WebSocket relay"}`;
}

export async function checkDesktopRelay(signalUrl: string, tickets: () => Promise<{ host: string; client: string }>) {
  const build = await Bun.build({
    entrypoints: [resolve(import.meta.dirname, "../src/renderer/src/features/team/team-webrtc.ts")],
    target: "browser",
    format: "iife",
  });
  const bundle = build.outputs[0];
  if (!build.success || !bundle) throw new Error("The desktop bridge did not build.");
  const content = await bundle.text();
  const browser = await chromium.launch({ channel: "chrome" });
  const results: string[] = [];
  try {
    for (const scenario of scenarios) {
      const page = await browser.newPage();
      const health = new URL("/health/ready", signalUrl);
      health.protocol = "http:";
      await page.goto(health.href);
      await page.addScriptTag({ content });
      results.push(await page.evaluate(connectDesktop, { scenario, signalUrl, ...(await tickets()) }));
      await page.close();
    }
  } finally {
    await browser.close();
  }
  return results.join(", ");
}

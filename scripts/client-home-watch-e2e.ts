import assert from "node:assert/strict";
import { generateKeyPairSync, randomBytes, randomUUID, sign } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  decodeTeamProtocolV2AuthFrame,
  decodeTeamProtocolV2RpcFrame,
  encodeTeamProtocolV2Frame,
  teamProtocolV2AuthenticationTranscript,
} from "@openbot/contracts/team-protocol/webrtc-framing";
import { sourceText } from "@openbot/i18n/source";
import { plugin } from "bun";
import { Effect, Result } from "effect";
import { runCauseEffect } from "../src/backend/effect-boundary";

const OUT = resolve(import.meta.dirname, "../.openbot-build/client-home-watch");
const APP_VERSION = "0.0.0-e2e";
const MINUTE = 60_000;
const TICKET_TTL_MS = 180_000;
const VIRTUAL_DELAY_MS = 1_000;
const CLIENT_FINGERPRINTS = { localFingerprint: "client-fingerprint", remoteFingerprint: "host-fingerprint" };

delete process.env.ELECTRON_RENDERER_URL;

plugin({
  name: "client-home-watch-electron-boundary",
  setup(build) {
    class Inert {}
    build.module("electron", () => ({
      loader: "object",
      exports: {
        app: { getPath: () => tmpdir(), getVersion: () => APP_VERSION, isPackaged: false, on: () => undefined },
        BrowserWindow: class extends Inert {
          static getAllWindows() {
            return [];
          }
        },
        MessageChannelMain: class extends Inert {},
        Notification: class extends Inert {
          static isSupported() {
            return false;
          }
        },
        clipboard: {},
        desktopCapturer: {},
        dialog: {},
        ipcMain: { handle: () => undefined, removeHandler: () => undefined, on: () => undefined },
        nativeImage: {},
        net: {},
        powerMonitor: { on: () => undefined },
        safeStorage: { isEncryptionAvailable: () => false },
        screen: { getAllDisplays: () => [] },
        session: {},
        shell: { openExternal: async () => undefined },
        systemPreferences: {},
        webContents: { getAllWebContents: () => [] },
      },
    }));
  },
});

interface VirtualTimer {
  dueAt: number;
  order: number;
  run: () => void;
  cleared: boolean;
  unref(): VirtualTimer;
  ref(): VirtualTimer;
  hasRef(): boolean;
}

const realSetTimeout = globalThis.setTimeout;
const realClearTimeout = globalThis.clearTimeout;
const realNow = Date.now.bind(Date);
const clockStart = realNow();
let virtualNow = clockStart;
let timerOrder = 0;
const virtualTimers = new Set<VirtualTimer>();

type TimerHandle = VirtualTimer | ReturnType<typeof realSetTimeout>;

function fakeSetTimeout(handler: (...args: unknown[]) => void, delay?: number, ...args: unknown[]): TimerHandle {
  if ((delay ?? 0) < VIRTUAL_DELAY_MS) return realSetTimeout(handler, delay, ...args);
  const timer: VirtualTimer = {
    dueAt: virtualNow + (delay ?? 0),
    order: timerOrder++,
    run: () => handler(...args),
    cleared: false,
    unref: () => timer,
    ref: () => timer,
    hasRef: () => false,
  };
  virtualTimers.add(timer);
  return timer;
}

function fakeClearTimeout(handle: TimerHandle | undefined): void {
  if (typeof handle === "object" && handle !== null && "dueAt" in handle) {
    handle.cleared = true;
    virtualTimers.delete(handle);
    return;
  }
  realClearTimeout(handle);
}

Object.defineProperty(globalThis, "setTimeout", { value: fakeSetTimeout, configurable: true, writable: true });
Object.defineProperty(globalThis, "clearTimeout", { value: fakeClearTimeout, configurable: true, writable: true });
Date.now = () => virtualNow;

function realPause(ms: number): Promise<void> {
  return new Promise((done) => realSetTimeout(done, ms));
}

async function settle(): Promise<void> {
  for (let round = 0; round < 4; round += 1) await realPause(5);
}

async function advance(ms: number, onMinute?: () => void): Promise<void> {
  const target = virtualNow + ms;
  let nextMinute = virtualNow + MINUTE;
  for (;;) {
    let next: VirtualTimer | null = null;
    for (const timer of virtualTimers)
      if (!next || timer.dueAt < next.dueAt || (timer.dueAt === next.dueAt && timer.order < next.order)) next = timer;
    const nextAt = Math.min(next?.dueAt ?? Number.POSITIVE_INFINITY, onMinute ? nextMinute : Number.POSITIVE_INFINITY);
    if (nextAt > target) break;
    virtualNow = Math.max(virtualNow, nextAt);
    if (onMinute && nextAt === nextMinute) {
      nextMinute += MINUTE;
      onMinute();
    } else if (next) {
      virtualTimers.delete(next);
      next.run();
    }
    await settle();
  }
  virtualNow = target;
  await settle();
}

async function until<T>(read: () => T | null | undefined, label: string): Promise<T> {
  for (let round = 0; round < 400; round += 1) {
    const value = read();
    if (value !== null && value !== undefined) return value;
    await realPause(5);
  }
  throw new Error(`No result for: ${label}`);
}

const { RemoteServerManager } = await import("../src/main/remote-server-manager");
const { RemoteWorkflowError } = await import("../src/main/remote-service-effects");
const { TeamWebRtcBridge } = await import("../src/main/team-webrtc-bridge");
const { TeamWebRtcClientTransport } = await import("../src/main/team-webrtc-client-transport");

type Channel = "rpc" | "events" | "files" | "desktop";

interface IssuedTicket {
  sessionId: string;
  clientPublicKey: string;
  expiresAt: number;
}

class SignalAndHostBridge extends TeamWebRtcBridge {
  hostOnline = false;
  homeWatch = true;
  readonly connects: { token: string; waitForHost: boolean }[] = [];
  readonly moves: { token: string; signalUrl: string }[] = [];
  readonly disconnects: string[] = [];
  readonly authTickets: { ticket: string; expired: boolean }[] = [];
  readonly waiting = new Set<string>();
  readonly #privateKey: string;

  constructor(
    readonly hostId: string,
    readonly tickets: Map<string, IssuedTicket>,
    privateKey: string,
  ) {
    super();
    this.#privateKey = privateKey;
  }

  override readonly start = () => Effect.void;

  override readonly prepareSignal = () => Effect.void;

  override readonly connect = (input: { peerId: string; token: string; waitForHost?: boolean }) =>
    Effect.sync(() => {
      this.connects.push({ token: input.token, waitForHost: input.waitForHost === true });
      this.#dial(input.peerId, input.waitForHost === true);
    });

  override readonly moveSignal = (input: { peerId: string; signalUrl: string; token: string }) =>
    Effect.sync(() => {
      this.moves.push({ token: input.token, signalUrl: input.signalUrl });
      this.#dial(input.peerId, true);
    });

  override readonly disconnect = (hostId: string) =>
    Effect.sync(() => {
      this.disconnects.push(hostId);
      this.waiting.delete(hostId);
    });

  override readonly send = (hostId: string, channel: Channel, data: string | ArrayBuffer) =>
    Effect.sync(() => {
      if (typeof data === "string" && channel === "rpc") this.#hostReceives(hostId, data);
    });

  renewWaitingSockets(): void {
    for (const peerId of this.waiting) this.emit("hostWaiting", peerId, this.homeWatch);
  }

  goAway(withinMs: number): void {
    for (const peerId of this.waiting) this.emit("signalGoAway", peerId, withinMs);
  }

  hostArrives(): void {
    this.hostOnline = true;
    for (const peerId of [...this.waiting]) {
      this.waiting.delete(peerId);
      this.emit("signalReady", peerId);
      this.emit("connected", peerId, CLIENT_FINGERPRINTS);
    }
  }

  hostLeaves(): void {
    this.hostOnline = false;
    this.emit("disconnected", this.hostId);
  }

  #dial(peerId: string, waitForHost: boolean): void {
    queueMicrotask(() => {
      if (this.hostOnline) {
        this.emit("signalReady", peerId);
        this.emit("connected", peerId, CLIENT_FINGERPRINTS);
      } else if (waitForHost) {
        this.waiting.add(peerId);
        this.emit("hostWaiting", peerId, this.homeWatch);
      } else this.emit("error", peerId, "host_unavailable", sourceText("error.remote.hostOffline"));
    });
  }

  #reply(hostId: string, frame: Parameters<typeof encodeTeamProtocolV2Frame>[0]): void {
    const data = encodeTeamProtocolV2Frame(frame);
    queueMicrotask(() => this.emit("data", hostId, "rpc", data));
  }

  #hostReceives(hostId: string, data: string): void {
    if (!data.includes('"type":"auth-')) {
      const request = decodeTeamProtocolV2RpcFrame(data);
      if (request.type !== "request") return;
      this.#reply(hostId, {
        version: 2,
        type: "response",
        requestId: request.requestId,
        error: { code: "not_found", message: "The check host has no routes.", retryable: false, status: 404 },
      });
      return;
    }
    const frame = decodeTeamProtocolV2AuthFrame(data);
    if (frame.type === "auth-init") {
      const issued = this.tickets.get(frame.ticket);
      const expired = !issued || issued.expiresAt <= Date.now() || issued.clientPublicKey !== frame.clientPublicKey;
      this.authTickets.push({ ticket: frame.ticket, expired });
      if (!issued || expired) {
        this.emit("error", hostId, "authentication_failed", "The check host refused an expired or unknown ticket.");
        return;
      }
      const hostNonce = randomBytes(32).toString("base64url");
      const transcript = teamProtocolV2AuthenticationTranscript({
        hostId,
        sessionId: issued.sessionId,
        ticket: frame.ticket,
        clientPublicKey: frame.clientPublicKey,
        clientNonce: frame.clientNonce,
        hostNonce,
        clientFingerprint: CLIENT_FINGERPRINTS.localFingerprint,
        hostFingerprint: CLIENT_FINGERPRINTS.remoteFingerprint,
      });
      this.#reply(hostId, {
        version: 2,
        type: "auth-ready",
        clientNonce: frame.clientNonce,
        hostNonce,
        signature: sign(null, Buffer.from(transcript), this.#privateKey).toString("base64url"),
      });
    } else if (frame.type === "auth-complete")
      this.#reply(hostId, {
        version: 2,
        type: "auth-confirmed",
        clientNonce: frame.clientNonce,
        hostNonce: frame.hostNonce,
      });
  }
}

interface Step {
  name: string;
  passed: boolean;
  detail?: unknown;
  error?: string;
}

const report: { passed: boolean; virtualStart: number; unverified: string[]; steps: Step[] } = {
  passed: false,
  virtualStart: clockStart,
  unverified: [
    "The hidden renderer (team-webrtc.ts): the Signal socket, the hello, the 60 s socket renewal and the move-signal command. The bridge in this check acts as Signal and as the renderer; it sends host-waiting at each virtual minute as the renderer renewal does.",
    "The real Signal Durable Object, its home-watch capability and its go-away drain.",
    "RTCPeerConnection, ICE and DTLS. The check host does the real end-to-end authentication frames and refuses an expired ticket.",
  ],
  steps: [],
};

async function step<T>(name: string, run: () => Promise<T>): Promise<T> {
  process.stdout.write(`- ${name}\n`);
  try {
    const value = await run();
    report.steps.push({ name, passed: true, detail: value });
    return value;
  } catch (error) {
    report.steps.push({
      name,
      passed: false,
      error: error instanceof Error ? (error.stack ?? error.message) : String(error),
    });
    throw error;
  }
}

const unused = () => Effect.die(new Error("Not used by this check."));
const cipher = {
  encrypt: (value: string) => Buffer.from(value, "utf8"),
  decrypt: (value: Buffer) => value.toString("utf8"),
};
const centralAccount = { createTeamAuthTicket: unused, getEmail: () => "e2e@example.invalid" };
const root = await mkdtemp(join(tmpdir(), "openbot-client-home-watch-"));

async function makeClient(name: string, homeWatch: boolean) {
  mkdirSync(join(root, name), { recursive: true });
  const hostId = randomUUID();
  const keys = generateKeyPairSync("ed25519", {
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });
  const tickets = new Map<string, IssuedTicket>();
  const bridge = new SignalAndHostBridge(hostId, tickets, keys.privateKey);
  bridge.homeWatch = homeWatch;
  const counts = { tickets: 0, sessions: 0 };
  const accountUserId = `account-${name}`;
  const membershipId = `member-${name}`;
  let signalHome = 0;
  const home = { pinned: false };
  const transport = new TeamWebRtcClientTransport({
    bridge,
    listHosts: () =>
      Effect.succeed([
        {
          hostId,
          name: `Home watch ${name}`,
          logoKey: null,
          devicePublicKey: keys.publicKey,
          keyHandovers: [],
          authEpoch: 1,
          membershipId,
          role: "owner" as const,
        },
      ]),
    startSession: (target) =>
      Effect.sync(() => {
        counts.sessions += 1;
        return { sessionId: randomUUID(), hostId: target, expiresAt: Date.now() + 30 * 24 * 60 * MINUTE };
      }),
    issueTicket: (sessionId, clientPublicKey) =>
      Effect.sync(() => {
        counts.tickets += 1;
        if (!home.pinned) signalHome += 1;
        const ticket = `ticket-${randomUUID()}`;
        const expiresAt = Date.now() + TICKET_TTL_MS;
        tickets.set(ticket, { sessionId, clientPublicKey, expiresAt });
        return { ticket, expiresAt, signalUrl: `wss://signal-${signalHome}.invalid/v1/connect` };
      }),
    endSession: () => Effect.void,
    createInvite: unused,
    listInvites: unused,
    previewInvite: unused,
    acceptInvite: unused,
    revokeInvite: unused,
    listMembers: unused,
    updateMember: unused,
    removeMember: unused,
    removeOwnedHost: unused,
    setHostHidden: unused,
    getPrincipalId: () => accountUserId,
    controlPlaneUrl: "https://account.invalid/",
    downloadHostLogo: unused,
    transferDirectory: join(root, name, "client-transfers"),
  });
  const manager = new RemoteServerManager(join(root, name, "remote-servers.json"), cipher, centralAccount, {
    appVersion: APP_VERSION,
    webrtcTransport: transport,
    getLocalHostId: () => null,
  });
  await runCauseEffect(manager.initialize());
  await runCauseEffect(manager.awaitHostDirectory());
  await runCauseEffect(manager.select(hostId));
  await runCauseEffect(manager.startEventConnections());
  const summary = () => manager.list().find((entry) => entry.id === hostId);
  const status = () => {
    const entry = summary();
    return { state: entry?.state ?? null, issue: entry?.issue?.message ?? null };
  };
  return { hostId, bridge, transport, manager, counts, home, status };
}

type Client = Awaited<ReturnType<typeof makeClient>>;
const clients: Client[] = [];
const offlineText = sourceText("error.remote.hostOffline");

try {
  const watch = await makeClient("watch", true);
  clients.push(watch);
  await step("home-watch: the first connect waits on Signal and shows offline", async () => {
    const client = watch;
    await until(() => (client.status().issue === offlineText ? true : null), "offline status");
    assert.equal(client.counts.tickets, 1);
    assert.equal(client.counts.sessions, 1);
    assert.equal(client.bridge.connects.length, 1);
    assert.equal(
      client.bridge.connects[0]?.waitForHost,
      true,
      "The client hello must ask Signal to wait for the host.",
    );
    assert.equal(client.transport.isWaitingForHost(client.hostId), true);
    return { tickets: client.counts.tickets, status: client.status() };
  });

  await step(
    "home-watch: a wait of 6 min with focus makes no Worker ticket request; wake and retry make one check",
    async () => {
      const before = watch.counts.tickets;
      await advance(3 * MINUTE, () => watch.bridge.renewWaitingSockets());
      await runCauseEffect(watch.manager.setAppFocused(false));
      await runCauseEffect(watch.manager.setAppFocused(true));
      await runCauseEffect(watch.manager.invalidateDirectory());
      await advance(10_000, () => watch.bridge.renewWaitingSockets());
      assert.equal(watch.counts.tickets, before, "Focus or a directory reload asked the Worker for a ticket.");
      await runCauseEffect(watch.manager.wake());
      const retry = await Effect.runPromise(Effect.result(watch.transport.retry(watch.hostId)));
      assert.ok(Result.isFailure(retry), "A retry while the host is away must fail at once.");
      await advance(3 * MINUTE, () => watch.bridge.renewWaitingSockets());
      assert.equal(watch.counts.tickets, before + 1, "Wake and retry in 30 s must check the host home once.");
      assert.equal(watch.counts.sessions, 1);
      assert.equal(watch.bridge.connects.length, 1, "The wait opened a new bridge connection.");
      assert.equal(watch.bridge.moves.length, 1, "The check must move the waiting socket with the new ticket.");
      assert.equal(watch.status().issue, offlineText);
      assert.equal(watch.transport.isWaitingForHost(watch.hostId), true);
      return {
        virtualMinutes: (Date.now() - clockStart) / MINUTE,
        tickets: watch.counts.tickets,
        status: watch.status(),
      };
    },
  );

  await step("home-watch: the client connects when the host arrives, with a fresh ticket", async () => {
    const before = watch.counts.tickets;
    watch.bridge.hostArrives();
    await until(() => (watch.transport.isConnected(watch.hostId) ? true : null), "connected");
    await settle();
    assert.equal(watch.counts.tickets, before + 1, "The host arrival must refresh the expired ticket once.");
    assert.deepEqual(
      watch.bridge.authTickets.map((entry) => entry.expired),
      [false],
    );
    assert.equal(watch.transport.isWaitingForHost(watch.hostId), false);
    return { tickets: watch.counts.tickets, authTickets: watch.bridge.authTickets.length, status: watch.status() };
  });

  await step("home-watch: after the host goes away, go-away gets one new ticket and moves the socket", async () => {
    watch.bridge.hostLeaves();
    await advance(5_000);
    await until(() => (watch.transport.isWaitingForHost(watch.hostId) ? true : null), "waiting again");
    const before = watch.counts.tickets;
    watch.bridge.goAway(30_000);
    await advance(31_000);
    await until(
      () => (watch.counts.tickets > before && watch.bridge.moves.length >= 2 ? true : null),
      "the go-away ticket and move",
    );
    assert.equal(watch.counts.tickets, before + 1);
    assert.equal(watch.bridge.moves.length, 2);
    assert.ok(watch.bridge.moves[1]?.token, "The move must carry the new ticket.");
    assert.equal(watch.transport.isWaitingForHost(watch.hostId), true);
    return { tickets: watch.counts.tickets, moves: watch.bridge.moves.length };
  });

  await step("home-watch: a go-away ticket for the same home keeps the socket", async () => {
    const before = watch.counts.tickets;
    const moves = watch.bridge.moves.length;
    watch.home.pinned = true;
    watch.bridge.goAway(30_000);
    await advance(31_000);
    await until(() => (watch.counts.tickets > before ? true : null), "the go-away ticket");
    await settle();
    watch.home.pinned = false;
    assert.equal(watch.counts.tickets, before + 1);
    assert.equal(watch.bridge.moves.length, moves, "A ticket for the same home must not move the socket.");
    assert.equal(watch.transport.isWaitingForHost(watch.hostId), true);
    return { tickets: watch.counts.tickets, moves: watch.bridge.moves.length };
  });

  await step("home-watch: the safety ticket comes no more often than every 60 min", async () => {
    const before = watch.counts.tickets;
    await advance(59 * MINUTE, () => watch.bridge.renewWaitingSockets());
    assert.equal(watch.counts.tickets, before, "A ticket came before 60 min.");
    await advance(20 * MINUTE, () => watch.bridge.renewWaitingSockets());
    assert.equal(watch.counts.tickets, before + 1, "The safety ticket did not come between 60 and 79 min.");
    assert.equal(watch.bridge.moves.length, 3);
    assert.equal(watch.status().issue, offlineText);
    return { tickets: watch.counts.tickets, moves: watch.bridge.moves.length };
  });

  await step("home-watch: server removal path ends the waiting socket", async () => {
    const disconnects = watch.bridge.disconnects.length;
    await Effect.runPromise(watch.transport.disconnect(watch.hostId));
    await settle();
    assert.ok(watch.bridge.disconnects.length > disconnects);
    assert.equal(watch.transport.isWaitingForHost(watch.hostId), false);
    return { disconnects: watch.bridge.disconnects.length };
  });

  await step("no home-watch: the old path refuses at once and retries with a new ticket", async () => {
    const client = await makeClient("legacy", false);
    clients.push(client);
    await until(() => (client.status().issue === offlineText ? true : null), "offline status");
    assert.equal(client.counts.tickets, 1);
    assert.equal(client.transport.isWaitingForHost(client.hostId), false);
    await advance(11 * MINUTE);
    assert.ok(client.counts.tickets >= 2, "The old path must retry with a new ticket.");
    assert.ok(client.bridge.connects.length >= 2);
    assert.equal(client.status().issue, offlineText);
    client.bridge.hostOnline = true;
    await runCauseEffect(client.manager.wake());
    await until(() => (client.transport.isConnected(client.hostId) ? true : null), "connected");
    return { tickets: client.counts.tickets, connects: client.bridge.connects.length };
  });

  report.passed = true;
} catch (error) {
  process.exitCode = 1;
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
} finally {
  for (const client of clients)
    await runCauseEffect(client.manager.stop()).catch((error: unknown) => {
      if (!(error instanceof RemoteWorkflowError)) throw error;
    });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${report.passed ? "passed" : "failed"}: ${join(OUT, "report.json")}\n`);
  process.exit();
}

import assert from "node:assert/strict";
import { generateKeyPairSync, randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { sourceText } from "@openbot/i18n/source";
import { plugin } from "bun";
import { Effect } from "effect";
import { runCauseEffect } from "../src/backend/effect-boundary";

const OUT = resolve(import.meta.dirname, "../.openbot-build/remote-connect-timeout-text");
const APP_VERSION = "0.0.0-e2e";
const VIRTUAL_DELAY_MS = 1_000;
const CONNECT_LIMIT_MS = 30_000;

delete process.env.ELECTRON_RENDERER_URL;

plugin({
  name: "remote-connect-timeout-text-electron-boundary",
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
  unref(): VirtualTimer;
  ref(): VirtualTimer;
  hasRef(): boolean;
}

const realSetTimeout = globalThis.setTimeout;
const realClearTimeout = globalThis.clearTimeout;
let virtualNow = Date.now();
let timerOrder = 0;
const virtualTimers = new Set<VirtualTimer>();

type TimerHandle = VirtualTimer | ReturnType<typeof realSetTimeout>;

function fakeSetTimeout(handler: (...args: unknown[]) => void, delay?: number, ...args: unknown[]): TimerHandle {
  if ((delay ?? 0) < VIRTUAL_DELAY_MS) return realSetTimeout(handler, delay, ...args);
  const timer: VirtualTimer = {
    dueAt: virtualNow + (delay ?? 0),
    order: timerOrder++,
    run: () => handler(...args),
    unref: () => timer,
    ref: () => timer,
    hasRef: () => false,
  };
  virtualTimers.add(timer);
  return timer;
}

function fakeClearTimeout(handle: TimerHandle | undefined): void {
  if (typeof handle === "object" && handle !== null && "dueAt" in handle) {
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

async function advance(ms: number): Promise<void> {
  const target = virtualNow + ms;
  for (;;) {
    let next: VirtualTimer | null = null;
    for (const timer of virtualTimers)
      if (!next || timer.dueAt < next.dueAt || (timer.dueAt === next.dueAt && timer.order < next.order)) next = timer;
    if (!next || next.dueAt > target) break;
    virtualNow = Math.max(virtualNow, next.dueAt);
    virtualTimers.delete(next);
    next.run();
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

interface CandidateReport {
  candidates: number;
  privateOnly: boolean;
}

function publicCandidates(candidates: number): CandidateReport {
  return { candidates, privateOnly: false };
}

class SilentHostBridge extends TeamWebRtcBridge {
  answeredConnects = 0;

  constructor(readonly remoteCandidateReports: readonly CandidateReport[]) {
    super();
  }

  override readonly start = () => Effect.void;

  override readonly prepareSignal = () => Effect.void;

  override readonly connect = (input: { peerId: string }) =>
    Effect.sync(() => {
      queueMicrotask(() => {
        this.emit("signalReady", input.peerId);
        for (const { candidates, privateOnly } of this.remoteCandidateReports)
          this.emit("remoteCandidates", input.peerId, candidates, privateOnly);
        this.answeredConnects += 1;
      });
    });

  override readonly disconnect = () => Effect.void;

  override readonly send = () => Effect.void;
}

interface Step {
  name: string;
  passed: boolean;
  detail?: unknown;
  error?: string;
}

const report: { passed: boolean; unverified: string[]; steps: Step[] } = {
  passed: false,
  unverified: [
    "The hidden renderer (team-webrtc.ts) that counts the candidates in the host answer and the trickled candidates. The bridge in this check sends the remote-candidates reports that the renderer sends.",
    "RTCPeerConnection, ICE and the real Signal service.",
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
const root = await mkdtemp(join(tmpdir(), "openbot-remote-connect-timeout-text-"));

async function makeClient(name: string, remoteCandidateReports: readonly CandidateReport[]) {
  mkdirSync(join(root, name), { recursive: true });
  const hostId = randomUUID();
  const keys = generateKeyPairSync("ed25519", {
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });
  const bridge = new SilentHostBridge(remoteCandidateReports);
  const transport = new TeamWebRtcClientTransport({
    bridge,
    listHosts: () =>
      Effect.succeed([
        {
          hostId,
          name: `Timeout ${name}`,
          logoKey: null,
          devicePublicKey: keys.publicKey,
          keyHandovers: [],
          authEpoch: 1,
          membershipId: `member-${name}`,
          role: "owner" as const,
        },
      ]),
    startSession: (target) =>
      Effect.sync(() => ({ sessionId: randomUUID(), hostId: target, expiresAt: Date.now() + 24 * 60 * 60_000 })),
    issueTicket: () =>
      Effect.sync(() => ({
        ticket: `ticket-${randomUUID()}`,
        expiresAt: Date.now() + 180_000,
        signalUrl: "wss://signal.invalid/v1/connect",
      })),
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
    getPrincipalId: () => `account-${name}`,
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
  const status = () => {
    const entry = manager.list().find((server) => server.id === hostId);
    return { state: entry?.state ?? null, issue: entry?.issue?.message ?? null };
  };
  return { bridge, manager, status };
}

type Client = Awaited<ReturnType<typeof makeClient>>;
const clients: Client[] = [];

async function timeoutText(name: string, remoteCandidateReports: readonly CandidateReport[]) {
  const client = await makeClient(name, remoteCandidateReports);
  clients.push(client);
  await until(() => (client.bridge.answeredConnects > 0 ? true : null), "the host answer of the first connect");
  await advance(CONNECT_LIMIT_MS + 1_000);
  return until(() => client.status().issue, "the connect timeout issue");
}

try {
  await step("a host that answers with no ICE candidate shows the server answer text", async () => {
    const issue = await timeoutText("silent-host", [publicCandidates(0)]);
    assert.equal(issue, sourceText("error.remote.serverAnswerTimeout"));
    return { issue };
  });

  await step("a host that sends candidates but no path opens keeps the firewall text", async () => {
    const issue = await timeoutText("blocked-path", [publicCandidates(4)]);
    assert.equal(issue, sourceText("error.remote.iceFailed"));
    return { issue };
  });

  await step("a trickled candidate after an empty answer keeps the firewall text", async () => {
    const issue = await timeoutText("late-candidate", [publicCandidates(0), publicCandidates(1)]);
    assert.equal(issue, sourceText("error.remote.iceFailed"));
    return { issue };
  });

  await step("a host that sends only private network candidates shows the private network text", async () => {
    const issue = await timeoutText("private-network-host", [{ candidates: 3, privateOnly: true }]);
    assert.equal(issue, sourceText("error.remote.hostPrivateNetwork"));
    return { issue };
  });

  await step("a public candidate after private ones keeps the firewall text", async () => {
    const issue = await timeoutText("private-then-public", [{ candidates: 2, privateOnly: true }, publicCandidates(3)]);
    assert.equal(issue, sourceText("error.remote.iceFailed"));
    return { issue };
  });

  await step("a timeout with no candidate report keeps the firewall text", async () => {
    const issue = await timeoutText("no-report", []);
    assert.equal(issue, sourceText("error.remote.iceFailed"));
    return { issue };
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

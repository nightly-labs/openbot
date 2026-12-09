import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { EventEmitter } from "node:events";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentEvent, AgentRuntimeSnapshot } from "@openbot/contracts/ipc";
import type { AndroidLiveUpdateRelayPush } from "@openbot/contracts/live-activity-relay";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import {
  TEAM_APP_VERSION_HEADER,
  TEAM_PROTOCOL_VERSION_HEADER,
  teamCapabilitiesForProtocol,
  teamCapabilityHeaders,
} from "@openbot/contracts/team-protocol";
import {
  ANDROID_LIVE_ACTIVITY_PUSH_CAPABILITY,
  ANDROID_LIVE_ACTIVITY_PUSH_CODECS,
  ANDROID_LIVE_ACTIVITY_PUSH_ROUTES,
  type AndroidLiveActivityPushRegistration,
} from "@openbot/contracts/team-protocol/live-activity-push-android-v1";
import { TEAM_PROTOCOL_V10 } from "@openbot/contracts/team-protocol/v10";
import { createOpenBotLogger } from "@openbot/logging";
import {
  encodeLiveActivityBytes,
  LIVE_ACTIVITY_SECRET_BYTES,
  liveActivityKeys,
} from "@openbot/team-client/live-activity-seal";
import { plugin } from "bun";
import { Effect } from "effect";
import { openSealedLiveActivity } from "../apps/mobile/src/features/live-activity/model/live-activity-open";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { AgentService } from "../src/backend/agent-service";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { SidebarLayoutStore } from "../src/backend/sidebar-layout-store";
import { LiveActivityPushService } from "../src/main/live-activity-push";
import type { TeamApiBrowser } from "../src/main/team-api/dependencies";

const OUT = resolve(import.meta.dirname, "../.openbot-build/live-update-android-e2e");
const APP_VERSION = "0.0.0-e2e";
const STEP_DEADLINE_MS = 30_000;
const OWNER = { username: "owner-user", password: "owner-password-123" };
const FIXTURE_AGENT = "fixture-agent";
const FCM_TOKEN = "fixture-fcm-token:".padEnd(64, "x");
const logger = createOpenBotLogger("live-update-android-e2e");

plugin({
  name: "live-update-android-electron-boundary",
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
const { TeamApiServer } = await import("../src/main/team-api-server");
const { TeamStore } = await import("../src/main/team-store");

interface Step {
  name: string;
  passed: boolean;
  detail?: unknown;
  error?: string;
}

const report: { passed: boolean; unverified: string[]; steps: Step[]; pushes: unknown[] } = {
  passed: false,
  unverified: [
    "The account service route and Firebase. The check gives the host an injected Android sender.",
    "The Android notification itself. `LiveUpdates.kt` opens the same seal as `openSealedLiveActivity`; it needs a device build.",
    "A request over WebRTC. The check sends over HTTP; both paths run the same route codec.",
  ],
  steps: [],
  pushes: [],
};

async function step<T>(
  name: string,
  run: () => Promise<T>,
  summarize: (value: T) => unknown = (value) => value,
): Promise<T> {
  process.stdout.write(`- ${name}\n`);
  let deadline: ReturnType<typeof setTimeout> | undefined;
  try {
    const value = await Promise.race([
      run(),
      new Promise<never>((_, reject) => {
        deadline = setTimeout(() => reject(new Error(`No result within ${STEP_DEADLINE_MS} ms.`)), STEP_DEADLINE_MS);
      }),
    ]);
    report.steps.push({ name, passed: true, detail: summarize(value) });
    return value;
  } catch (error) {
    report.steps.push({ name, passed: false, error: error instanceof Error ? error.message : String(error) });
    throw error;
  } finally {
    clearTimeout(deadline);
  }
}

const events = new EventEmitter<{ event: [AgentEvent] }>();
let working = true;

function snapshot(): AgentRuntimeSnapshot {
  return {
    agents: [
      {
        id: FIXTURE_AGENT,
        name: "Fixture agent",
        notifications: true,
        preview: "Done.",
        updatedAt: "2026-11-30T00:00:00.000Z",
        avatarSeed: FIXTURE_AGENT,
        avatarHue: null,
        avatarUrl: null,
      },
    ],
    activeTurns: working ? [{ agentId: FIXTURE_AGENT, threadId: FIXTURE_AGENT, turnId: "fixture-turn" }] : [],
    work: [],
    latestMessages: working
      ? []
      : [{ agentId: FIXTURE_AGENT, id: "fixture-message", text: "Done.", createdAt: "2026-11-30T00:00:00.000Z" }],
    attentionComplete: true,
    pendingPrompts: [],
    pendingApprovals: [],
    pendingBrowserTakeovers: [],
    failedTurns: [],
  };
}

const pushes: AndroidLiveUpdateRelayPush[] = [];
const pushWaiters = new Set<() => void>();

function pushNumber(count: number): Promise<AndroidLiveUpdateRelayPush> {
  return new Promise((resolvePush) => {
    const check = () => {
      const push = pushes[count - 1];
      if (!push) return;
      pushWaiters.delete(check);
      resolvePush(push);
    };
    pushWaiters.add(check);
    check();
  });
}

const pushAgents = {
  on: (event: "event", listener: (event: AgentEvent) => void) => events.on(event, listener),
  off: (event: "event", listener: (event: AgentEvent) => void) => events.off(event, listener),
  listAgents: () => [],
  getRuntimeSnapshot: snapshot,
  listConversationReads: () => ({
    [FIXTURE_AGENT]: working
      ? { unreadCount: 0, firstUnreadMessageId: null, throughMessageId: null }
      : { unreadCount: 1, firstUnreadMessageId: "fixture-message", throughMessageId: null },
  }),
};

function service(withAndroid: boolean): LiveActivityPushService {
  return new LiveActivityPushService({
    agents: pushAgents,
    send: () => Effect.die(new Error("This check sends no APNs update.")),
    ...(withAndroid
      ? {
          sendAndroid: (push: AndroidLiveUpdateRelayPush) =>
            Effect.sync(() => {
              pushes.push(push);
              for (const wake of [...pushWaiters]) wake();
              return "sent" as const;
            }),
        }
      : {}),
    memberActive: () => true,
    randomBytes: (size) => new Uint8Array(randomBytes(size)),
    logger,
  });
}

const root = await mkdtemp(join(tmpdir(), "openbot-live-update-android-"));
const userData = join(root, "user-data");
const unused = () => Effect.die(new Error("Not used by this check."));
const agentBrowser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unused,
  endTakeover: () => {},
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
  resolveUploadTarget: unused,
  handleDynamicTool: unused,
  onChanged: () => () => {},
  onControlChanged: () => () => {},
  onDocumentChanged: () => () => {},
  clearControls: () => {},
  endControl: () => {},
  close: () => Effect.void,
  clearAgentSession: () => Effect.void,
  shareTab: () => undefined,
  unshareThread: () => undefined,
  agentTab: () => null,
};
const teamBrowser: TeamApiBrowser = {
  listTabs: () => [],
  getControlState: () => ({ sessions: [] }),
  open: unused,
  activate: unused,
  navigate: unused,
  reload: unused,
  stop: unused,
  clearSiteData: unused,
  answerPermission: unused,
  takeUserControl: unused,
  startTeach: unused,
  stopTeach: () => [],
  releaseUserControl: () => {},
  releaseUserControlHeldBy: () => {},
  releaseUserControlRefused: () => {},
  close: unused,
  capturePreview: unused,
  setVisible: unused,
  getDisplayState: () => ({ tabs: [], activeTabId: null }),
  loadUrl: unused,
  isPrivate: () => false,
  startView: unused,
  dispatchViewInput: unused,
  copyViewSelection: unused,
  answerViewDialog: unused,
  importSignIn: unused,
  answerHttpSignIn: unused,
  changeElementNotes: unused,
  takeElementNotes: unused,
};

const database = new OpenBotDatabase(userData);
const agentStore = new AgentStore(userData, join(root, "home"), database);
const mailbox = new MailboxStore(userData, agentStore.sharedRoot, agentStore.database);
const sidebar = new SidebarLayoutStore(join(userData, "sidebar-layout.json"));
const team = new TeamStore(join(userData, "openbot-team-server-v2.json"));
const androidPush = service(true);
const iosOnlyPush = service(false);
let agents: AgentService | undefined;
const servers: InstanceType<typeof TeamApiServer>[] = [];

async function wire(
  port: number,
  input: { method: string; path: string; body?: unknown; token?: string },
): Promise<{ status: number; body: unknown }> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    [TEAM_PROTOCOL_VERSION_HEADER]: String(TEAM_PROTOCOL_V10),
    [TEAM_APP_VERSION_HEADER]: APP_VERSION,
    ...teamCapabilityHeaders(TEAM_PROTOCOL_V10, teamCapabilitiesForProtocol(TEAM_PROTOCOL_V10)),
  };
  if (input.body !== undefined) headers["Content-Type"] = "application/json";
  if (input.token) headers.Authorization = `Bearer ${input.token}`;
  const response = await fetch(`http://127.0.0.1:${port}${input.path}`, {
    method: input.method,
    headers,
    body: input.body === undefined ? null : JSON.stringify(input.body),
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}

function shownMode(push: AndroidLiveUpdateRelayPush, secret: Uint8Array): string {
  assert.equal(push.event, "update");
  assert.ok(push.sealed, "An update must carry sealed content.");
  const keys = liveActivityKeys(secret);
  const opened = openSealedLiveActivity(
    push.sealed,
    encodeLiveActivityBytes(keys.seal),
    encodeLiveActivityBytes(keys.tag),
  );
  assert.ok(opened, "The phone must open the push with the keys of its secret.");
  const props = JSON.parse(opened);
  assert.ok(isDynamicRecord(props) && typeof props.mode === "string");
  return props.mode;
}

function advertised(body: unknown): boolean {
  return isDynamicRecord(body) && Array.isArray(body.capabilities)
    ? body.capabilities.includes(ANDROID_LIVE_ACTIVITY_PUSH_CAPABILITY)
    : false;
}

try {
  const setup = await step(
    "Start two hosts, one with an Android sender, and sign in",
    async () => {
      await runCauseEffect(sidebar.initialize());
      await runCauseEffect(agentStore.initialize());
      await runCauseEffect(mailbox.initialize());
      await runCauseEffect(team.initialize());
      agents = new AgentService({ store: agentStore, mailbox, browser: agentBrowser, sidebarLayout: sidebar });
      await runCauseEffect(team.configure("E2E Host", OWNER.username, OWNER.password));
      const ports: number[] = [];
      for (const liveActivityPush of [androidPush, iosOnlyPush]) {
        const server = new TeamApiServer({
          store: team,
          agents,
          mailbox,
          browser: teamBrowser,
          sidebarLayout: sidebar,
          appVersion: APP_VERSION,
          liveActivityPush,
        });
        servers.push(server);
        ports.push(await Effect.runPromise(server.start()));
      }
      const [port = 0, iosOnlyPort = 0] = ports;
      const login = await wire(port, { method: "POST", path: "/v1/auth/login", body: OWNER });
      assert.equal(login.status, 200, `Login failed: ${JSON.stringify(login.body)}`);
      assert.ok(isDynamicRecord(login.body) && typeof login.body.sessionToken === "string");
      return { port, iosOnlyPort, token: login.body.sessionToken };
    },
    ({ port, iosOnlyPort }) => ({ port, iosOnlyPort }),
  );
  const { port, iosOnlyPort, token } = setup;
  const secret = randomBytes(LIVE_ACTIVITY_SECRET_BYTES);
  const registration = (away: boolean): AndroidLiveActivityPushRegistration => ({
    serverId: "fixture-server",
    token: FCM_TOKEN,
    secret: encodeLiveActivityBytes(secret),
    locale: "en",
    away,
    photos: [{ agentId: FIXTURE_AGENT, file: "avatar-fixture_photo.png" }],
  });
  const codec = ANDROID_LIVE_ACTIVITY_PUSH_CODECS.get(ANDROID_LIVE_ACTIVITY_PUSH_ROUTES.register);
  assert.ok(codec, "The register route has no codec.");

  await step("Only the host with an Android sender advertises the capability", async () => {
    const withSender = await wire(port, { method: "GET", path: TEAM_API_ROUTES.compatibility });
    const withoutSender = await wire(iosOnlyPort, { method: "GET", path: TEAM_API_ROUTES.compatibility });
    assert.equal(advertised(withSender.body), true, "The host with an Android sender does not advertise it.");
    assert.equal(advertised(withoutSender.body), false, "A host with no Android sender advertises it.");
    return { withSender: true, withoutSender: false };
  });

  await step("The route codec refuses a short token and a bad photo name", async () => {
    assert.throws(() => codec.request({ ...registration(true), token: "short-token" }));
    assert.throws(() =>
      codec.request({ ...registration(true), photos: [{ agentId: FIXTURE_AGENT, file: "../x.png" }] }),
    );
    return { refused: 2 };
  });

  await step("A phone in the foreground registers and gets no push", async () => {
    const body = registration(false);
    codec.request(body);
    const response = await wire(port, {
      method: "POST",
      path: ANDROID_LIVE_ACTIVITY_PUSH_ROUTES.register,
      body,
      token,
    });
    assert.equal(response.status, 200, `Register failed: ${JSON.stringify(response.body)}`);
    assert.equal(pushes.length, 0, "The host sent a Live Update to a phone in the foreground.");
    return { status: response.status, pushes: pushes.length };
  });

  const first = await step("A phone away gets the sealed agent state through the Android sender", async () => {
    const body = registration(true);
    const response = await wire(port, {
      method: "POST",
      path: ANDROID_LIVE_ACTIVITY_PUSH_ROUTES.register,
      body,
      token,
    });
    assert.equal(response.status, 200, `Register failed: ${JSON.stringify(response.body)}`);
    const push = await pushNumber(1);
    assert.equal(push.token, FCM_TOKEN);
    assert.ok(push.sessionId.length > 0, "The push names no session for the relay check.");
    assert.ok(push.staleAt !== null && push.staleAt > push.timestamp, "The push has no stale time.");
    const mode = shownMode(push, secret);
    assert.equal(mode, "working");
    return { mode, urgent: push.urgent, sessionId: push.sessionId };
  });

  await step("The end of the turn reaches the phone with a newer timestamp", async () => {
    working = false;
    events.emit("event", {
      type: "turn-completed",
      agentId: FIXTURE_AGENT,
      threadId: FIXTURE_AGENT,
      turnId: "fixture-turn",
      status: "completed",
    });
    const push = await pushNumber(2);
    const before = pushes[0];
    assert.ok(before && push.timestamp > before.timestamp, "The second push is not newer than the first.");
    assert.equal(push.sessionId, first.sessionId);
    const mode = shownMode(push, secret);
    assert.notEqual(mode, "working");
    return { mode, urgent: push.urgent };
  });

  await step("Remove ends the registration", async () => {
    const response = await wire(port, {
      method: "POST",
      path: ANDROID_LIVE_ACTIVITY_PUSH_ROUTES.remove,
      body: {},
      token,
    });
    assert.equal(response.status, 200, `Remove failed: ${JSON.stringify(response.body)}`);
    return { status: response.status };
  });

  await step("A host with no Android sender refuses the registration", async () => {
    const response = await wire(iosOnlyPort, {
      method: "POST",
      path: ANDROID_LIVE_ACTIVITY_PUSH_ROUTES.register,
      body: registration(true),
      token,
    });
    assert.equal(response.status, 400, `The host accepted the registration: ${JSON.stringify(response.body)}`);
    return { status: response.status };
  });

  report.passed = true;
} finally {
  report.pushes = pushes.map((push) => ({ event: push.event, urgent: push.urgent, timestamp: push.timestamp }));
  await Effect.runPromise(androidPush.dispose()).catch(() => undefined);
  await Effect.runPromise(iosOnlyPush.dispose()).catch(() => undefined);
  for (const server of servers) await Effect.runPromise(server.stop()).catch(() => undefined);
  if (agents) await runCauseEffect(agents.stop()).catch(() => undefined);
  database.close();
  await rm(root, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`Report: ${join(OUT, "report.json")}\n`);
}

if (!report.passed) process.exitCode = 1;

import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  type AgentEvent,
  IPC_ENDPOINTS,
  LOCAL_SERVER_ID,
  NOTIFICATION_KINDS,
  type NotificationKind,
  type NotificationRules,
  type ServerNotificationLevel,
  type ServerSummary,
} from "@openbot/contracts/ipc";
import { PUSH_NOTIFICATION_THREADS_CAPABILITY } from "@openbot/contracts/team-protocol/push-notification-threads-v1";
import { createFormat, translateFor } from "@openbot/i18n";
import {
  defaultNotificationDefaults,
  notificationException,
  putNotificationException,
} from "@openbot/team-client/notification-rules";
import { plugin } from "bun";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { AgentService } from "../src/backend/agent-service";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { SidebarLayoutStore } from "../src/backend/sidebar-layout-store";
import type { NotificationRelayRequest } from "../src/main/push-notifications";

const OUT = resolve(import.meta.dirname, "../.openbot-build/desktop-notifications-e2e");
const APP_VERSION = "0.0.0-e2e";
const STEP_DEADLINE_MS = 30_000;
const OWNER_ID = "owner";
const english = translateFor("en");

interface RecordedNotification {
  title: string;
  body: string;
  closed: boolean;
  click: () => void;
  timeOut: () => void;
}

const shown: RecordedNotification[] = [];
const opened: unknown[] = [];
const remindersOpened: unknown[] = [];
const foregroundNotices: unknown[] = [];
let focused = false;
let onShown: (() => void) | undefined;

plugin({
  name: "desktop-notifications-electron-boundary",
  setup(build) {
    class Inert {}
    class RecordingNotification {
      readonly #record: RecordedNotification;
      readonly #listeners = new Map<string, ((details: { reason?: string }) => void)[]>();
      constructor(options: { title: string; body: string }) {
        this.#record = {
          ...options,
          closed: false,
          click: () => this.#emit("click", {}),
          timeOut: () => this.#emit("close", { reason: "timedOut" }),
        };
      }
      #emit(event: string, details: { reason?: string }) {
        for (const listener of this.#listeners.get(event) ?? []) listener(details);
      }
      static isSupported() {
        return true;
      }
      on(event: string, listener: (details: { reason?: string }) => void) {
        this.#listeners.set(event, [...(this.#listeners.get(event) ?? []), listener]);
        return this;
      }
      show() {
        shown.push(this.#record);
        onShown?.();
      }
      close() {
        this.#record.closed = true;
        this.#emit("close", {});
      }
    }
    build.module("electron", () => ({
      loader: "object",
      exports: {
        app: { getPath: () => tmpdir(), getVersion: () => APP_VERSION, isPackaged: false, on: () => undefined },
        BrowserWindow: class TestWindow {
          static getAllWindows() {
            return [];
          }
          readonly webContents = {
            isDestroyed: () => false,
            isLoadingMainFrame: () => false,
            getURL: () => "app://openbot/index.html",
            mainFrame: { isDestroyed: () => false, detached: false },
            send: (channel: string, payload: unknown) => {
              if (channel === IPC_ENDPOINTS.notifications.opened.channel) opened.push(payload);
              if (channel === IPC_ENDPOINTS.notifications.followUpsOpened.channel) remindersOpened.push(payload);
              if (channel === IPC_ENDPOINTS.notifications.followUpsNotice.channel) foregroundNotices.push(payload);
            },
          };
          isDestroyed() {
            return false;
          }
          isFocused() {
            return focused;
          }
        },
        MessageChannelMain: class extends Inert {},
        Notification: RecordingNotification,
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
const { RemoteServerManager } = await import("../src/main/remote-server-manager");
const { createRendererForwarders } = await import("../src/main/renderer-forwarders");
const { desktopRulesAgentEventLevel, desktopShowsAgentEvent } = await import("../src/main/desktop-notifications");
const { PushNotificationService } = await import("../src/main/push-notifications");
const { notificationRulesQuietAgents } = await import("../src/main/notification-rule-filters");
const { BrowserWindow } = await import("electron");
const mainWindow = new BrowserWindow();

interface Step {
  name: string;
  passed: boolean;
  detail?: unknown;
  error?: string;
}

const report: { passed: boolean; unverified: string[]; steps: Step[] } = {
  passed: false,
  unverified: [
    "An answer that arrives while a remote server's agent list is read. For the local server the notification shows before the forwarder returns, so no answer can come between.",
    "The `hostComputerInUse` closure in `application-services.ts`. The phone steps use the same expression with an unfocused window and recent input.",
  ],
  steps: [],
};

async function step<T>(name: string, run: () => Promise<T>): Promise<T> {
  process.stdout.write(`- ${name}\n`);
  let deadline: ReturnType<typeof setTimeout> | undefined;
  try {
    const value = await Promise.race([
      run(),
      new Promise<never>((_, reject) => {
        deadline = setTimeout(() => reject(new Error(`No result within ${STEP_DEADLINE_MS} ms.`)), STEP_DEADLINE_MS);
      }),
    ]);
    report.steps.push({ name, passed: true, detail: value });
    return value;
  } catch (error) {
    report.steps.push({ name, passed: false, error: error instanceof Error ? error.message : String(error) });
    throw error;
  } finally {
    clearTimeout(deadline);
  }
}

const root = await mkdtemp(join(tmpdir(), "openbot-desktop-notifications-"));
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
const cipher = {
  encrypt: (value: string) => Buffer.from(value, "utf8"),
  decrypt: (value: Buffer) => value.toString("utf8"),
};
const centralAccount = { createTeamAuthTicket: unused, getEmail: () => "e2e@example.invalid" };

const database = new OpenBotDatabase(userData);
const agentStore = new AgentStore(userData, join(root, "home"), database);
const mailbox = new MailboxStore(userData, agentStore.sharedRoot, agentStore.database);
const sidebar = new SidebarLayoutStore(join(userData, "sidebar-layout.json"));
const manager = new RemoteServerManager(join(userData, "remote-servers.json"), cipher, centralAccount, {
  appVersion: APP_VERSION,
});
let agents: AgentService | undefined;
const hostEvents = new EventEmitter<{ event: [AgentEvent] }>();
const sent: NotificationRelayRequest[] = [];
const ownLevels = new Map<string, ServerNotificationLevel>();
let ownServerLevel: ServerNotificationLevel | null = null;
let ownRules: NotificationRules | null = null;
let lastUseElsewhere: number | null = null;
const sentWaiters: (() => void)[] = [];
const phone = new PushNotificationService({
  agents: {
    on: (_name, listener) => hostEvents.on("event", listener),
    off: (_name, listener) => hostEvents.off("event", listener),
    listAgents: () => agents?.listAgents() ?? [],
    readConversationPageFor: unused,
    readTask: () => {
      throw new Error("Previews are off in this check.");
    },
    getRuntimeSnapshot: () => {
      throw new Error("Not used by this check.");
    },
    listTaskReads: () => [],
    listConversationReads: () => {
      throw new Error("Not used by this check.");
    },
  },
  store: { list: () => [], replace: () => Effect.void },
  send: (request) =>
    Effect.sync(() => {
      sent.push(request);
      for (const resolve of sentWaiters.splice(0)) resolve();
      return "sent" as const;
    }),
  hiddenAgentIds: () => new Set(),
  memberActive: () => true,
  lastUseElsewhere: () => lastUseElsewhere,
  atHostComputer: (memberId, event) =>
    memberId === OWNER_ID &&
    event !== null &&
    (ownRules
      ? desktopRulesAgentEventLevel(event, localServer(), true, ownRules, { now: Date.now() }) !== null
      : desktopShowsAgentEvent(event, localServer(), true, ownLevels)),
  memberRules: (memberId) => (memberId === OWNER_ID ? ownRules : null),
  memberLevels: (memberId) =>
    memberId === OWNER_ID ? { server: ownServerLevel, agents: ownLevels } : { server: null, agents: new Map() },
  liveActivityShows: () => false,
  randomBytes: (size) => crypto.getRandomValues(new Uint8Array(size)),
});

function localServer(): ServerSummary {
  const server = manager.list().find((candidate) => candidate.id === LOCAL_SERVER_ID);
  assert.ok(server, "The server list has no local server.");
  return server;
}

async function setLevel(level: ServerNotificationLevel, muted = false): Promise<void> {
  await runCauseEffect(manager.setNotificationLevel(LOCAL_SERVER_ID, level));
  await runCauseEffect(manager.setMuted(LOCAL_SERVER_ID, muted));
  assert.equal(localServer().notificationLevel, level);
  assert.equal(localServer().notificationsMuted, muted);
}

function shownSince(from: number): string[] {
  return shown.slice(from).map((notification) => notification.body);
}

try {
  const agentId = await step("Start the manager, an agent, the forwarder and the phone service", async () => {
    await runCauseEffect(sidebar.initialize());
    await runCauseEffect(agentStore.initialize());
    await runCauseEffect(mailbox.initialize());
    const agent = await runCauseEffect(
      agentStore.createAgent({
        name: "Notification fixture",
        description: "Synthetic agent for the notification check",
        avatarSeed: "desktop-notifications",
        avatarHue: null,
      }),
    );
    agents = new AgentService({ store: agentStore, mailbox, browser: agentBrowser, sidebarLayout: sidebar });
    await runCauseEffect(manager.initialize());
    phone.start();
    phone.register(
      "phone-session",
      { memberId: OWNER_ID, protocol: 9, capabilities: new Set([PUSH_NOTIFICATION_THREADS_CAPABILITY]) },
      {
        platform: "android",
        value: {
          serverId: "phone-server-id",
          token: "e2e-token-".padEnd(40, "x"),
          secret: Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url"),
          locale: "en",
          away: true,
          level: "all",
          mutedUntil: null,
          preview: false,
          sound: "default",
        },
      },
    );
    return agent.id;
  });
  const forwarders = createRendererForwarders({
    getMainWindow: () => mainWindow,
    getSecondaryWindows: () => [],
    chatWindowTarget: () => null,
    getAgentService: () => agents ?? null,
    getHostService: () => null,
    getHostAnalytics: () => null,
    getRemoteServerManager: () => manager,
    showMainWindow: () => undefined,
    getTranslate: () => english,
    getFormat: () => createFormat("en"),
    desktopNotificationsEnabled: () => true,
    notificationPreviewEnabled: () => false,
    ownAgentNotificationLevels: () => ownLevels,
    ownNotificationRules: () => ownRules,
  });
  const desktop = (event: AgentEvent) => forwarders.forwardAgentEvent(LOCAL_SERVER_ID, event);
  const ids = { threadId: "thread-1", turnId: "turn-1" };
  const browserStep = (requestId: number): AgentEvent => ({
    type: "browser-takeover-requested",
    request: { requestId, agentId, ...ids, tabId: "tab-1" },
  });
  const prompt = (requestId: number): AgentEvent => ({
    type: "prompt",
    requestId,
    agentId,
    ...ids,
    questions: [{ id: "q", header: "Question", question: "Which one?", options: null, isSecret: false }],
  });
  const startFailure: AgentEvent = { type: "error", agentId, code: "delivery_start_failed", message: "Refused." };
  const finished: AgentEvent = { type: "turn-completed", agentId, ...ids, status: "completed" };
  const routineThreadId = "routine-thread-1";
  const routineFinished: AgentEvent = {
    type: "thread-turn-completed",
    taskId: "routine-task-1",
    routine: true,
    turn: { type: "turn-completed", agentId, threadId: routineThreadId, turnId: "routine-turn-1", status: "completed" },
  };

  const sideThreadFinished: AgentEvent = {
    type: "thread-turn-completed",
    taskId: "side-task-1",
    routine: false,
    turn: { type: "turn-completed", agentId, threadId: "side-thread-1", turnId: "side-turn-1", status: "completed" },
  };

  await step("A browser step notifies, and its end withdraws the notification", async () => {
    await setLevel("all");
    const from = shown.length;
    desktop(browserStep(1));
    assert.deepEqual(shownSince(from), [english("notification.needsBrowserStep")]);
    const notification = shown[from];
    assert.equal(notification?.closed, false);
    desktop({ type: "browser-takeover-resolved", requestId: 1, agentId });
    assert.equal(notification?.closed, true, "The finished browser step left its notification.");
    return { body: notification?.body };
  });

  await step("A check-in opens the main chat. Its private fallback opens Proactivity once", async () => {
    await setLevel("all");
    const from = shown.length;
    const opens = opened.length;
    desktop({ ...finished, origin: "user" });
    shown[from]?.click();
    assert.deepEqual(opened.slice(opens), [{ serverId: LOCAL_SERVER_ID, agentId, threadId: ids.threadId }]);
    desktop({ ...finished, status: "failed", quiet: true });
    const alert = new Promise<void>((resolve) => {
      onShown = resolve;
    });
    desktop({ type: "follow-ups-changed", ready: true, alert: true });
    await alert;
    onShown = undefined;
    assert.deepEqual(shownSince(from), [english("notification.finished"), english("followUps.alert")]);
    shown[from + 1]?.click();
    assert.deepEqual(remindersOpened, [{ serverId: LOCAL_SERVER_ID }]);
    return { chat: opened.slice(opens), reminders: remindersOpened };
  });

  await step("A private follow-up in the active app shows one notice with only the server ID", async () => {
    const from = shown.length;
    focused = true;
    try {
      const offer = { type: "follow-ups-changed", ready: false, alert: true } as const;
      await setLevel("all", true);
      desktop(offer);
      await Promise.resolve();
      await setLevel("nothing");
      desktop(offer);
      await Promise.resolve();
      await setLevel("all");
      desktop({ ...offer, alert: false });
      await Promise.resolve();
      assert.deepEqual(foregroundNotices, []);
      desktop(offer);
      await Promise.resolve();
      assert.deepEqual(foregroundNotices, [{ serverId: LOCAL_SERVER_ID }]);
      assert.deepEqual(shownSince(from), []);
      assert.equal(remindersOpened.length, 1);
      return { notices: foregroundNotices, system: shownSince(from).length };
    } finally {
      focused = false;
    }
  });

  await step("A run in a routine thread notifies at the level All only, and a click opens its thread", async () => {
    await setLevel("all");
    const from = shown.length;
    desktop(routineFinished);
    assert.deepEqual(shownSince(from), [english("notification.finished")]);
    const opens = opened.length;
    shown[from]?.click();
    assert.deepEqual(opened.slice(opens), [{ serverId: LOCAL_SERVER_ID, agentId, threadId: routineThreadId }]);
    await setLevel("needs-me");
    desktop(routineFinished);
    assert.equal(shown.length, from + 1, "The level Only when it needs me showed a routine run.");
    await setLevel("all");
    return { shown: shownSince(from), opened: opened.slice(opens) };
  });

  await step("A turn of a side thread that is not a routine thread shows no desktop notification", async () => {
    await setLevel("all");
    const from = shown.length;
    desktop(sideThreadFinished);
    desktop(routineFinished);
    assert.deepEqual(shownSince(from), [english("notification.finished")]);
    return { shown: shownSince(from) };
  });

  await step("A message that did not start notifies at the level All only", async () => {
    const from = shown.length;
    desktop(startFailure);
    assert.deepEqual(shownSince(from), [english("notification.failed")]);
    await setLevel("needs-me");
    desktop(startFailure);
    assert.equal(shown.length, from + 1, "The level Only when it needs me showed a start failure.");
    return { shown: shownSince(from) };
  });

  await step("Only when it needs me: requests notify, a finished turn does not", async () => {
    const from = shown.length;
    desktop(finished);
    desktop(prompt(2));
    desktop(browserStep(3));
    assert.deepEqual(shownSince(from), [english("notification.needsInput"), english("notification.needsBrowserStep")]);
    return { shown: shownSince(from) };
  });

  await step("An answer on another device withdraws the question", async () => {
    const question = shown.find((notification) => notification.body === english("notification.needsInput"));
    assert.ok(question);
    desktop({ type: "agent-input-resolved", kind: "approval", requestId: 2, agentId });
    assert.equal(question.closed, false, "An approval answer withdrew a question with the same id.");
    desktop({ type: "agent-input-resolved", kind: "prompt", requestId: 2, agentId });
    assert.equal(question.closed, true, "The answered question left its notification.");
    return { closed: question.closed };
  });

  await step("A request id that comes again replaces the notification before it", async () => {
    const from = shown.length;
    desktop(prompt(4));
    desktop(prompt(4));
    assert.equal(shown.length, from + 2);
    assert.equal(shown[from]?.closed, true, "The earlier notification of the same request stayed.");
    assert.equal(shown[from + 1]?.closed, false);
    return { replaced: shown[from]?.closed };
  });

  await step(
    "A question whose banner timed out into the notification center still leaves when it is answered",
    async () => {
      const from = shown.length;
      desktop(prompt(5));
      const question = shown[from];
      assert.ok(question);
      assert.equal(question.body, english("notification.needsInput"));
      question.timeOut();
      assert.equal(question.closed, false);
      desktop({ type: "agent-input-resolved", kind: "prompt", requestId: 5, agentId });
      assert.equal(question.closed, true, "The answered question stayed in the notification center.");
      return { closed: question.closed };
    },
  );

  await step("Muted or Nothing: no desktop notification", async () => {
    const from = shown.length;
    await setLevel("all", true);
    desktop(browserStep(5));
    desktop(finished);
    await setLevel("nothing");
    desktop(browserStep(6));
    desktop(startFailure);
    assert.deepEqual(shownSince(from), []);
    return { shown: shownSince(from).length };
  });

  const phoneSends = async (event: AgentEvent): Promise<void> => {
    const delivered = new Promise<void>((resolve) => sentWaiters.push(resolve));
    hostEvents.emit("event", event);
    await delivered;
  };
  const phoneCount = async (events: AgentEvent[]): Promise<number> => {
    const from = sent.length;
    for (const event of events) hostEvents.emit("event", event);
    await setLevel("all", true);
    await phoneSends(browserStep(99));
    return sent.length - from - 1;
  };

  await step("The phone stays quiet for the events that the desktop shows", async () => {
    await setLevel("all");
    assert.equal(await phoneCount([browserStep(7), finished, routineFinished, startFailure]), 0);
    await setLevel("needs-me");
    assert.equal(await phoneCount([prompt(8)]), 0);
    return { sent: 0 };
  });

  await step("The phone tells the owner about a side thread turn, which the desktop does not show", async () => {
    await setLevel("all");
    assert.equal(await phoneCount([finished, routineFinished, sideThreadFinished]), 1);
    return { sent: 1 };
  });

  await step("The phone tells the owner when the desktop does not", async () => {
    await setLevel("all", true);
    assert.equal(
      await phoneCount([browserStep(9), finished, routineFinished]),
      3,
      "A muted desktop kept the phone quiet.",
    );
    await setLevel("nothing");
    assert.equal(await phoneCount([prompt(10), startFailure]), 2, "The level Nothing kept the phone quiet.");
    await setLevel("needs-me");
    assert.equal(await phoneCount([finished, startFailure]), 2, "Only when it needs me kept a finished turn off both.");
    return { sent: sent.length };
  });

  await step("The level of an agent replaces the server level on the desktop", async () => {
    const from = shown.length;
    await setLevel("needs-me");
    ownLevels.set(agentId, "all");
    desktop(finished);
    ownLevels.set(agentId, "nothing");
    desktop(prompt(11));
    await setLevel("nothing");
    ownLevels.set(agentId, "all");
    desktop(prompt(12));
    ownLevels.clear();
    assert.deepEqual(shownSince(from), [english("notification.finished")]);
    return { shown: shownSince(from) };
  });

  await step("A hidden agent notifies on the desktop only when it needs the user", async () => {
    const service = agents;
    assert.ok(service);
    const from = shown.length;
    await setLevel("all");
    await runCauseEffect(service.setAgentHidden({ agentId, hidden: true }));
    desktop(finished);
    desktop(startFailure);
    desktop(prompt(18));
    ownLevels.set(agentId, "all");
    desktop(finished);
    ownLevels.clear();
    await runCauseEffect(service.setAgentHidden({ agentId, hidden: false }));
    desktop(startFailure);
    assert.deepEqual(shownSince(from), [
      english("notification.needsInput"),
      english("notification.finished"),
      english("notification.failed"),
    ]);
    return { shown: shownSince(from) };
  });

  await step("The owner's phone follows the level of the agent", async () => {
    await setLevel("all", true);
    const count = async (level: ServerNotificationLevel, events: AgentEvent[]): Promise<number> => {
      const from = sent.length;
      ownLevels.set(agentId, level);
      for (const event of events) hostEvents.emit("event", event);
      ownLevels.clear();
      await phoneSends(browserStep(98));
      return sent.length - from - 1;
    };
    assert.equal(await count("nothing", [browserStep(13), finished]), 0, "Nothing for the agent reached the phone.");
    assert.equal(await count("needs-me", [finished, prompt(14)]), 1, "Only when it needs me sent a finished turn.");
    return { sent: sent.length };
  });

  await step("The owner's phone follows the server level that the owner chose for all devices", async () => {
    await setLevel("all", true);
    const count = async (level: ServerNotificationLevel, events: AgentEvent[]): Promise<number> => {
      const from = sent.length;
      ownServerLevel = level;
      for (const event of events) hostEvents.emit("event", event);
      ownServerLevel = null;
      await phoneSends(browserStep(97));
      return sent.length - from - 1;
    };
    assert.equal(await count("needs-me", [finished, prompt(15)]), 1, "The server level of all devices was not used.");
    assert.equal(await count("nothing", [prompt(16), browserStep(17)]), 0, "The server level Nothing sent a request.");
    ownLevels.set(agentId, "all");
    assert.equal(await count("needs-me", [finished]), 1, "The agent level did not replace the server level.");
    assert.equal(await count("nothing", [finished]), 0, "The agent level opened a server set to Nothing.");
    ownLevels.clear();
    return { sent: sent.length };
  });

  const savedRules = (
    kinds: readonly NotificationKind[] = NOTIFICATION_KINDS,
    defaults: Partial<NotificationRules["defaults"]> = {},
  ): NotificationRules => ({
    saved: true,
    defaults: { ...defaultNotificationDefaults(), kinds: [...kinds], updatedAt: 1, ...defaults },
    exceptions: [],
  });
  const withoutKind = (kind: NotificationKind) => NOTIFICATION_KINDS.filter((candidate) => candidate !== kind);
  const rulesPhoneCount = async (rules: NotificationRules, events: AgentEvent[]): Promise<number> => {
    const from = sent.length;
    ownRules = rules;
    for (const event of events) hostEvents.emit("event", event);
    ownRules = savedRules(NOTIFICATION_KINDS, { phoneOnlyWhenAway: false });
    lastUseElsewhere = null;
    await phoneSends(browserStep(96));
    return sent.length - from - 1;
  };

  await step("Saved rules show a side thread turn on the desktop when they allow threads (#15792)", async () => {
    await setLevel("all");
    const from = shown.length;
    ownRules = savedRules();
    desktop(sideThreadFinished);
    const opens = opened.length;
    shown[from]?.click();
    ownRules = savedRules(withoutKind("thread"));
    desktop(sideThreadFinished);
    desktop(routineFinished);
    ownRules = null;
    desktop(sideThreadFinished);
    assert.deepEqual(shownSince(from), [english("notification.finished"), english("notification.finished")]);
    assert.deepEqual(opened.slice(opens), [{ serverId: LOCAL_SERVER_ID, agentId, threadId: "side-thread-1" }]);
    return { shown: shownSince(from) };
  });

  await step("Saved rules replace the levels on the desktop", async () => {
    await setLevel("nothing");
    const from = shown.length;
    ownRules = savedRules();
    desktop(finished);
    ownRules = putNotificationException(savedRules(), notificationException("agent", agentId, "needs-me"));
    desktop(finished);
    desktop(prompt(30));
    ownRules = putNotificationException(savedRules(), {
      ...notificationException("agent", agentId, "default"),
      devices: { computer: false, phone: true },
    });
    desktop(prompt(31));
    ownRules = putNotificationException(savedRules(), {
      ...notificationException("agent", agentId, "default"),
      mute: { until: null },
    });
    desktop(finished);
    desktop(prompt(32));
    ownRules = putNotificationException(savedRules(), {
      ...notificationException("server", "server", "default"),
      mute: { until: Date.now() - 1_000 },
    });
    desktop(startFailure);
    ownRules = null;
    desktop(finished);
    await setLevel("all");
    assert.deepEqual(shownSince(from), [
      english("notification.finished"),
      english("notification.needsInput"),
      english("notification.needsInput"),
      english("notification.failed"),
    ]);
    return { shown: shownSince(from) };
  });

  await step("Saved rules decide the desktop notification of a workflow", async () => {
    const from = shown.length;
    const notice = { kind: "output" as const, workflowId: "workflow-1", workflowTitle: "Report", text: "" };
    ownRules = savedRules(withoutKind("workflow"));
    forwarders.forwardWorkflowNotice(notice);
    ownRules = savedRules();
    forwarders.forwardWorkflowNotice(notice);
    const approval = { ...notice, kind: "approval" as const };
    const quiet = putNotificationException(savedRules(withoutKind("workflow")), {
      ...notificationException("server", "server", "needs-me"),
      mute: { until: null },
    });
    ownRules = quiet;
    forwarders.forwardWorkflowNotice(notice);
    forwarders.forwardWorkflowNotice(approval);
    ownRules = null;
    assert.deepEqual(
      shownSince(from),
      [english("notification.workflowOutput"), english("notification.workflowApproval")],
      "A workflow approval did not show with Needs me, a mute and Routine results off.",
    );
    return { shown: shownSince(from) };
  });

  await step("Saved rules decide what reaches the phone", async () => {
    await setLevel("all", true);
    const phoneOff = putNotificationException(savedRules(), {
      ...notificationException("agent", agentId, "default"),
      devices: { computer: true, phone: false },
    });
    assert.equal(
      await rulesPhoneCount(phoneOff, [prompt(40), finished]),
      0,
      "The phone switch of an agent was not used.",
    );
    assert.equal(await rulesPhoneCount(savedRules(withoutKind("thread")), [sideThreadFinished]), 0);
    assert.equal(await rulesPhoneCount(savedRules(), [sideThreadFinished, finished]), 2);
    const needsMe = putNotificationException(savedRules(), notificationException("server", "server", "needs-me"));
    assert.equal(await rulesPhoneCount(needsMe, [finished, prompt(41)]), 1, "Only when it needs me sent a reply.");
    return { sent: sent.length };
  });

  await step("Saved rules set when the phone counts the owner as away", async () => {
    await setLevel("all");
    assert.equal(
      await rulesPhoneCount(savedRules(NOTIFICATION_KINDS, { phoneOnlyWhenAway: true }), [prompt(50)]),
      0,
      "The phone sent what the desktop showed.",
    );
    assert.equal(
      await rulesPhoneCount(savedRules(NOTIFICATION_KINDS, { phoneOnlyWhenAway: false }), [prompt(51)]),
      1,
      "The phone waited for the owner to be away although the rules said always.",
    );
    await setLevel("all", true);
    lastUseElsewhere = Date.now() - 60_000;
    const away60 = savedRules(NOTIFICATION_KINDS, { awayAfterSeconds: 30 });
    const awayLong = savedRules(NOTIFICATION_KINDS, { awayAfterSeconds: 120 });
    const afterShort = await rulesPhoneCount(away60, [prompt(52)]);
    lastUseElsewhere = Date.now() - 60_000;
    const afterLong = await rulesPhoneCount(awayLong, [prompt(53)]);
    assert.equal(afterShort, 1, "Use 60 seconds ago kept the phone quiet with an away time of 30 seconds.");
    assert.equal(afterLong, 0, "Use 60 seconds ago reached the phone with an away time of 120 seconds.");
    ownRules = null;
    return { afterShort, afterLong };
  });

  await step(
    "Only my agents mutes all notifications of an agent that a role gives to other members (#32685)",
    async () => {
      await setLevel("all");
      const otherMembersAgent = (onlyMyAgents: boolean): NotificationRules => ({
        ...savedRules(NOTIFICATION_KINDS, { onlyMyAgents, phoneOnlyWhenAway: false }),
        otherMembersAgentIds: [agentId],
      });
      const from = shown.length;
      ownRules = otherMembersAgent(true);
      desktop(prompt(60));
      desktop(finished);
      ownRules = otherMembersAgent(false);
      desktop(prompt(61));
      ownRules = null;
      assert.deepEqual(
        shownSince(from),
        [english("notification.needsInput")],
        "The desktop showed a question of another member's agent with Only my agents on, or hid it with the switch off.",
      );
      await setLevel("all", true);
      const quiet = await rulesPhoneCount(otherMembersAgent(true), [prompt(62), finished]);
      const shownOff = await rulesPhoneCount(otherMembersAgent(false), [prompt(63)]);
      ownRules = null;
      await setLevel("all");
      assert.equal(quiet, 0, "The phone got a notification of another member's agent with Only my agents on.");
      assert.equal(shownOff, 1, "The phone stayed quiet for another member's agent with Only my agents off.");
      const liveActivityQuiet = [true, false].map((on) =>
        notificationRulesQuietAgents(otherMembersAgent(on), [agentId], "phone", Date.now()).has(agentId),
      );
      assert.deepEqual(
        liveActivityQuiet,
        [true, false],
        "The Live Activity showed another member's agent with Only my agents on, or hid it with the switch off.",
      );
      return { shown: shownSince(from), quiet, shownOff, liveActivityQuiet };
    },
  );

  await step(
    "Focus clears the notifications left in the notification center, and only when there are some",
    async () => {
      await setLevel("all");
      let historyClears = 0;
      const clearHistory = () => {
        historyClears += 1;
      };
      forwarders.clearShownNotifications(clearHistory);
      assert.equal(historyClears, 1, "The notifications of the earlier steps were not cleared.");
      forwarders.clearShownNotifications(clearHistory);
      assert.equal(historyClears, 1, "A focus with no new notification cleared the history again.");

      const clicked = shown.length;
      desktop(prompt(20));
      shown[clicked]?.click();
      forwarders.clearShownNotifications(clearHistory);
      assert.equal(historyClears, 1, "A clicked notification, which Windows already removed, cleared the history.");

      const from = shown.length;
      desktop(prompt(21));
      desktop(routineFinished);
      assert.deepEqual(shownSince(from), [english("notification.needsInput"), english("notification.finished")]);
      for (const notification of shown.slice(from)) notification.timeOut();
      forwarders.clearShownNotifications(clearHistory);
      assert.equal(historyClears, 2, "Notifications that timed out into the notification center stayed.");
      desktop({ type: "agent-input-resolved", kind: "prompt", requestId: 21, agentId });
      assert.equal(shown[from]?.closed, false, "The forwarder still held a notification that the clear removed.");
      return { historyClears };
    },
  );

  report.passed = true;
} finally {
  await runCauseEffect(phone.dispose()).catch(() => undefined);
  await runCauseEffect(manager.stop()).catch(() => undefined);
  if (agents) await runCauseEffect(agents.stop()).catch(() => undefined);
  database.close();
  await rm(root, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`Report: ${join(OUT, "report.json")}\n`);
}

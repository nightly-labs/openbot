import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentEvent, ChatWindowTarget } from "@openbot/contracts/ipc";
import { SYNC_SNAPSHOT_KEY } from "@openbot/contracts/team-protocol/sync-collections";
import {
  CHANNEL_MESSAGES_SYNC_LOG,
  CHANNEL_PAGE_META_SYNC_COLLECTION,
} from "@openbot/contracts/team-protocol/sync-logs";
import { type SyncClientMessage, type SyncServerMessage, syncName } from "@openbot/contracts/team-protocol/sync-v1";
import { createFormat, translateFor } from "@openbot/i18n";
import { plugin } from "bun";
import { Effect } from "effect";
import type { RemoteEventStreamOptions } from "../src/main/remote-server-event-stream";
import type { RemoteServerDirectory, StoredRemoteServerView } from "../src/main/remote-server-store";

const SERVERS = 5;
const CHANNEL_MESSAGES = 20;
const OUTPUT_DIR = resolve(".openbot-build/multi-instance-sync-bench");
const SELECTED_SERVER = "server-0";
const CHAT_WINDOW_TARGET: ChatWindowTarget = { serverId: "server-1", agentId: "agent-1" };
const SELECTED_SERVER_EVENTS = new Set<AgentEvent["type"]>([
  "conversation-page",
  "conversation-invalidated",
  "channels-changed",
  "waits-changed",
  "usage-changed",
  "thread-turn-completed",
  "sidebar-pins-changed",
  "sidebar-layout-changed",
  "hidden-agents-changed",
]);

delete process.env.ELECTRON_RENDERER_URL;

const windowSends: { window: number; channel: string }[] = [];
let nextWindowId = 1;

plugin({
  name: "multi-instance-sync-bench-electron-boundary",
  setup(build) {
    class Inert {}
    build.module("electron", () => ({
      loader: "object",
      exports: {
        app: { getPath: () => tmpdir(), getVersion: () => "0.0.0", isPackaged: false, on: () => undefined },
        BrowserWindow: class RecordingWindow {
          static getAllWindows() {
            return [];
          }
          readonly id = nextWindowId++;
          readonly webContents = {
            isDestroyed: () => false,
            isLoadingMainFrame: () => false,
            getURL: () => "app://openbot/index.html",
            mainFrame: { isDestroyed: () => false, detached: false },
            send: (channel: string) => windowSends.push({ window: this.id, channel }),
          };
          isDestroyed() {
            return false;
          }
          isFocused() {
            return false;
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

const { BrowserWindow } = await import("electron");
const { RemoteServerSync } = await import("../src/main/remote-server-sync");
const { RemoteEventStream } = await import("../src/main/remote-server-event-stream");
const { createRendererForwarders } = await import("../src/main/renderer-forwarders");

const serverIds = Array.from({ length: SERVERS }, (_, index) => `server-${index}`);

function nextTask(): Promise<void> {
  return new Promise((resolveTask) => setImmediate(resolveTask));
}

function chatMessage(channelId: string, sequence: number) {
  return {
    id: `${channelId}-m${sequence}`,
    channelId,
    sequence,
    author: { kind: "agent", id: "agent-0", name: "Agent 0" },
    taskId: null,
    superseded: false,
    message: {
      id: `${channelId}-c${sequence}`,
      author: "assistant",
      text: `Message ${sequence}`,
      createdAt: new Date(Date.UTC(2026, 11, 1, 0, sequence)).toISOString(),
      status: "completed",
    },
  };
}

function channelMeta(channelId: string, throughSequence: number) {
  return {
    channel: {
      id: channelId,
      name: `Channel ${channelId}`,
      title: "Team",
      instructions: "",
      members: [{ agentId: "agent-0" }],
      leadAgentId: "agent-0",
      archived: false,
      revision: throughSequence,
      createdAt: "2026-12-01T00:00:00.000Z",
    },
    tasks: [],
    olderCursor: null,
    throughSequence,
  };
}

function logRow(channelId: string, sequence: number) {
  return {
    key: `${channelId}-m${sequence}`,
    order: String(sequence).padStart(8, "0"),
    value: chatMessage(channelId, sequence),
  };
}

async function measureSync() {
  const sent = new Map<string, SyncClientMessage[]>();
  const changed: { serverId: string; name: string }[] = [];
  const sync = new RemoteServerSync({
    supports: () => true,
    send: async (serverId, message) => {
      const messages = sent.get(serverId) ?? [];
      messages.push(message);
      sent.set(serverId, messages);
    },
    onChanged: (serverId, name) => changed.push({ serverId, name }),
    focused: (serverId) => serverId === SELECTED_SERVER,
  });
  const subscribed = (serverId: string) =>
    (sent.get(serverId) ?? []).flatMap((message) => (message.type === "sync-subscribe" ? [message.collection] : []));
  for (const serverId of serverIds) sync.online(serverId);
  await nextTask();
  const collectionsPerServer = Object.fromEntries(serverIds.map((serverId) => [serverId, subscribed(serverId)]));
  const initialSubscribeMessages = serverIds.reduce((total, serverId) => total + subscribed(serverId).length, 0);

  const before = subscribed("server-3").length;
  assert.equal(sync.workflows.values("server-3"), null);
  await nextTask();
  const lazyReadOpens = subscribed("server-3").length - before;

  const pages: string[] = [];
  sync.channelPages.onPage((serverId, channelId) => pages.push(`${serverId}:${channelId}`));
  const receive = (serverId: string, message: SyncServerMessage) => sync.receive(serverId, message);
  const metaChange = (channelId: string, sequence: number): SyncServerMessage => ({
    type: "sync-changes",
    collection: syncName(CHANNEL_PAGE_META_SYNC_COLLECTION.name, channelId),
    upserts: [{ key: SYNC_SNAPSHOT_KEY, version: String(sequence), value: channelMeta(channelId, sequence) }],
    deletes: [],
    synced: true,
  });
  const logChange = (channelId: string, sequence: number): SyncServerMessage => ({
    type: "sync-log-changes",
    log: syncName(CHANNEL_MESSAGES_SYNC_LOG.name, channelId),
    rows: [logRow(channelId, sequence)],
    deletes: [],
    cursor: String(sequence),
    reset: sequence === 1,
    olderCursor: null,
    synced: true,
  });
  const measureChannel = async (channelId: string, order: "log-first" | "meta-first") => {
    const names = new Set([
      syncName(CHANNEL_PAGE_META_SYNC_COLLECTION.name, channelId),
      syncName(CHANNEL_MESSAGES_SYNC_LOG.name, channelId),
    ]);
    for (const serverId of serverIds) assert.equal(sync.latestChannelPage(serverId, channelId), null);
    await nextTask();
    for (const serverId of serverIds) {
      receive(serverId, metaChange(channelId, 1));
      receive(serverId, logChange(channelId, 1));
    }
    await nextTask();
    for (const serverId of serverIds)
      assert.ok(sync.latestChannelPage(serverId, channelId), "No channel page was built.");
    const pagesBefore = pages.length;
    const changedBefore = changed.length;
    for (let sequence = 2; sequence <= CHANNEL_MESSAGES + 1; sequence += 1) {
      for (const serverId of serverIds) {
        const both = [logChange(channelId, sequence), metaChange(channelId, sequence)];
        for (const message of order === "log-first" ? both : both.reverse()) receive(serverId, message);
      }
      await nextTask();
    }
    for (const serverId of serverIds)
      assert.equal(sync.latestChannelPage(serverId, channelId)?.messages.length, CHANNEL_MESSAGES + 1);
    return {
      order,
      newMessages: CHANNEL_MESSAGES * SERVERS,
      pageRebuilds: pages.length - pagesBefore,
      syncChangedEvents: changed.slice(changedBefore).filter(({ name }) => names.has(name)).length,
    };
  };
  const channelPages = [
    await measureChannel("channel-0", "log-first"),
    await measureChannel("channel-1", "meta-first"),
  ];
  sync.stop();
  return {
    initialSync: {
      subscribeMessages: initialSubscribeMessages,
      collectionsPerServer,
      lazyReadOpens,
    },
    channelPages,
  };
}

async function measureStartupSnapshots() {
  const requests = new Map(serverIds.map((serverId) => [serverId, 0]));
  const stored = serverIds.map(
    (id): StoredRemoteServerView => ({
      id,
      name: id,
      apiUrl: "http://127.0.0.1:9",
      fingerprint: id,
      username: "owner",
      encryptedToken: "",
      remoteDesktopAvailable: false,
      role: "owner",
      transport: "webrtc-v2",
    }),
  );
  const directory: RemoteServerDirectory = {
    activeServerId: SELECTED_SERVER,
    servers: stored,
    require: (serverId) => {
      const server = stored.find((candidate) => candidate.id === serverId);
      assert.ok(server);
      return server;
    },
    find: (serverId) => stored.find((candidate) => candidate.id === serverId) ?? null,
    has: (serverId) => stored.some((candidate) => candidate.id === serverId),
    token: () => "",
  };
  const ignore = () => undefined;
  const options: RemoteEventStreamOptions = {
    appVersion: null,
    servers: directory,
    client: {
      ensureCompatibility: () => Effect.die(new Error("No compatibility read in the bench.")),
      requestProtocol: () => ({}),
    },
    connections: {
      markConnected: ignore,
      setState: ignore,
      setCompatibility: ignore,
      compatibilityFor: () => null,
      reportError: ignore,
      reportUnreachable: ignore,
    },
    agents: { refreshAgentState: () => Effect.void, forward: () => Effect.void },
    transport: {
      connect: () => Effect.void,
      retry: () => Effect.void,
      isConnected: () => true,
      isWaitingForHost: () => false,
      requestRuntimeSnapshot: (hostId) =>
        Effect.sync(() => {
          requests.set(hostId, (requests.get(hostId) ?? 0) + 1);
        }),
    },
    onServerIdentity: ignore,
    onPresence: ignore,
    onDirectMessage: ignore,
    onDirectTyping: ignore,
    onHostRestart: ignore,
    onHostAppearance: ignore,
    onRemoteChatContent: ignore,
    onMachineAlert: ignore,
    onLiveVoice: ignore,
    onGeminiLive: ignore,
    onClientComputerCommand: ignore,
    onOffline: ignore,
    onChanged: ignore,
    onEventsOpen: ignore,
    onEventsClosed: ignore,
    onSync: ignore,
  };
  const stream = new RemoteEventStream(options);
  await Effect.runPromise(stream.refreshRuntimeSnapshots());
  await Effect.runPromise(stream.refreshRuntimeSnapshots(SELECTED_SERVER));
  await Effect.runPromise(stream.refreshRuntimeSnapshots(CHAT_WINDOW_TARGET.serverId));
  await nextTask();
  await Effect.runPromise(stream.stop());
  return {
    calls: [
      "did-finish-load (all servers)",
      `main window bridge (${SELECTED_SERVER})`,
      "chat window bridge (server-1)",
    ],
    requests: [...requests.values()].reduce((total, count) => total + count, 0),
    byServer: Object.fromEntries(requests),
  };
}

function measureIpcEvents() {
  const mainWindow = new BrowserWindow();
  const chatWindow = new BrowserWindow();
  const forwarders = createRendererForwarders({
    getMainWindow: () => mainWindow,
    getSecondaryWindows: () => [chatWindow],
    chatWindowTarget: (window) => (window === chatWindow ? CHAT_WINDOW_TARGET : null),
    getAgentService: () => null,
    getHostService: () => null,
    getHostAnalytics: () => null,
    getRemoteServerManager: () => null,
    showMainWindow: () => undefined,
    getTranslate: () => translateFor("en"),
    getFormat: () => createFormat("en"),
    desktopNotificationsEnabled: () => false,
    notificationPreviewEnabled: () => false,
    ownAgentNotificationLevels: () => new Map(),
    ownNotificationRules: () => null,
  });
  const events: AgentEvent[] = [
    { type: "hidden-agents-changed", agents: [] },
    { type: "sidebar-pins-changed", items: [], updatedAt: null },
    { type: "conversation-invalidated", agentId: CHAT_WINDOW_TARGET.agentId, revision: 1 },
    {
      type: "conversation-page",
      page: {
        agentId: CHAT_WINDOW_TARGET.agentId,
        threadId: null,
        activeTurnId: null,
        revision: 1,
        messages: [],
        references: {},
        pageInfo: { hasOlder: false, olderCursor: null },
      },
    },
    { type: "agents-changed", agents: [] },
  ];
  const shown = new Map([
    [mainWindow.id, "local"],
    [chatWindow.id, CHAT_WINDOW_TARGET.serverId],
  ]);
  const deliveries: { window: number; serverId: string; event: AgentEvent }[] = [];
  for (const serverId of serverIds) {
    for (const event of events) {
      const start = windowSends.length;
      forwarders.forwardAgentEvent(serverId, event);
      for (const send of windowSends.slice(start)) deliveries.push({ window: send.window, serverId, event });
    }
  }
  const droppedByPreload = deliveries.filter(
    ({ window, serverId, event }) => SELECTED_SERVER_EVENTS.has(event.type) && shown.get(window) !== serverId,
  ).length;
  return {
    windows: { main: "this computer", chat: `${CHAT_WINDOW_TARGET.serverId}/${CHAT_WINDOW_TARGET.agentId}` },
    eventsForwarded: serverIds.length * events.length,
    deliveries: deliveries.length,
    mainWindowDeliveries: deliveries.filter(({ window }) => window === mainWindow.id).length,
    chatWindowDeliveries: deliveries.filter(({ window }) => window === chatWindow.id).length,
    deliveriesThePreloadDrops: droppedByPreload,
  };
}

function revision(): string {
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  } catch {
    return "unknown";
  }
}

const sync = await measureSync();
const startupSnapshots = await measureStartupSnapshots();
const ipcEvents = measureIpcEvents();
const report = {
  generatedAt: new Date().toISOString(),
  revision: revision(),
  label: process.env.MULTI_INSTANCE_SYNC_BENCH_LABEL ?? "current",
  servers: SERVERS,
  selectedServer: SELECTED_SERVER,
  ...sync,
  startupSnapshots,
  ipcEvents,
};
mkdirSync(OUTPUT_DIR, { recursive: true });
const output = join(OUTPUT_DIR, "report.json");
writeFileSync(output, `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(report, null, 2)}\nReport: ${output}\n`);
process.exit(0);

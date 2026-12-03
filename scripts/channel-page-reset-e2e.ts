import { mock } from "bun:test";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  CHANNEL_CHATS_CAPABILITY,
  type ChannelMessage,
  type ChannelPage,
  type ChannelReadInput,
  type ChannelSummary,
  type OpenBotDesktopApi,
} from "@openbot/contracts/ipc";
import { CHANNEL_ROUTES } from "@openbot/contracts/team-protocol/channels-v1";
import { SYNC_SNAPSHOT_KEY } from "@openbot/contracts/team-protocol/sync-collections";
import { SYNC_LOG_META_CAPABILITY } from "@openbot/contracts/team-protocol/sync-log-meta-v1";
import {
  CHANNEL_MESSAGES_SYNC_LOG,
  CHANNEL_PAGE_META_SYNC_COLLECTION,
  type ChannelPageMeta,
} from "@openbot/contracts/team-protocol/sync-logs";
import { SYNC_CAPABILITY, type SyncServerMessage, syncName } from "@openbot/contracts/team-protocol/sync-v1";
import { createClientSync } from "@openbot/team-client/client-sync";
import { mergeChannelPage, restoreChannelHistoryWindow } from "@openbot/team-client/sync-pages";

mock.module("expo-file-system", () => ({
  Directory: class {},
  File: class {},
  Paths: {},
}));
mock.module("react-native", () => ({
  AppState: { addEventListener: () => ({ remove: () => undefined }) },
}));

const channelId = "visibility-reset";
const log = syncName(CHANNEL_MESSAGES_SYNC_LOG.name, channelId);
const collection = syncName(CHANNEL_PAGE_META_SYNC_COLLECTION.name, channelId);
const at = "2026-12-01T00:00:00.000Z";
const meta: ChannelPageMeta = {
  channel: {
    id: channelId,
    name: "Shared",
    title: "",
    instructions: "",
    members: [{ agentId: "visible-author" }],
    leadAgentId: null,
    archived: false,
    revision: 7,
    createdAt: at,
  },
  tasks: [],
  olderCursor: 20,
  throughSequence: 21,
};

function message(sequence: number, authorId: string): ChannelMessage {
  const id = `message-${sequence}`;
  return {
    id,
    channelId,
    sequence,
    author: { kind: "agent", id: authorId, name: "Author" },
    taskId: null,
    superseded: false,
    message: { id, text: id, author: "assistant", createdAt: at, status: "completed" },
  };
}

let invalidations = 0;
let announcedResetVersion: number | undefined;
const capabilities = [SYNC_CAPABILITY, CHANNEL_CHATS_CAPABILITY];
const requestedCursors: (string | null)[] = [];
const client = createClientSync({
  capabilities,
  role: "member",
  focusedAgentId: null,
  focusedChannelId: channelId,
  send: async (message) => {
    if (message.type === "sync-log-subscribe" && message.log === log) requestedCursors.push(message.after);
  },
  emit: (event) => {
    if (event.type !== "channels-changed" || event.channelId !== channelId) return;
    invalidations += 1;
    announcedResetVersion = client?.channelResetVersion(channelId);
  },
  channelsChanged: () => {},
  readsChanged: () => {},
});
assert.ok(client);

const newest = [message(20, "visible-author"), message(21, "visible-author")];
const rows = newest.map((value) => ({ key: value.id, order: String(value.sequence), value }));
const syncedMeta = {
  type: "sync-changes",
  collection,
  upserts: [{ key: SYNC_SNAPSHOT_KEY, version: "1", value: meta }],
  deletes: [],
  synced: true,
} satisfies SyncServerMessage;
client.receive(syncedMeta);
client.receive({
  type: "sync-log-changes",
  log,
  rows,
  deletes: [],
  cursor: "before-visibility-reset",
  reset: true,
  olderCursor: "20",
  synced: true,
});
const initial = await client.channelPage(channelId);
assert.ok(initial?.syncResetVersion);
const hidden = message(19, "deleted-author");
const loaded = { ...initial, messages: [message(18, "visible-author"), hidden, ...initial.messages], olderCursor: 18 };

client.receive({
  type: "sync-log-changes",
  log,
  rows,
  deletes: [],
  cursor: "normal-delta",
  reset: false,
  olderCursor: "20",
  synced: true,
});
const updated = await client.channelPage(channelId);
assert.ok(updated);
assert.equal(updated.syncResetVersion, initial.syncResetVersion);
assert.ok(mergeChannelPage(loaded, updated).messages.some((row) => row.id === hidden.id));

const earlierInvalidations = invalidations;
client.receive({
  type: "sync-log-changes",
  log,
  rows,
  deletes: [],
  cursor: "after-visibility-reset",
  reset: true,
  olderCursor: "20",
  synced: true,
});
assert.equal(invalidations, earlierInvalidations + 1);
const refreshed = await client.channelPage(channelId);
assert.ok(refreshed?.syncResetVersion);
assert.notEqual(refreshed.syncResetVersion, initial.syncResetVersion);
assert.equal(refreshed.channel.revision, initial.channel.revision);
assert.equal(refreshed.olderCursor, initial.olderCursor);
const replaced = mergeChannelPage(loaded, refreshed);
assert.deepEqual(replaced, { messages: newest, takeFetchedCursor: true });

client.pause();
client.resubscribe();
client.receive(syncedMeta);
const beforeReconnectReset = invalidations;
const firstResetChunk = {
  type: "sync-log-changes",
  log,
  rows: rows.slice(0, 1),
  deletes: [],
  cursor: "split-visibility-reset",
  reset: true,
  olderCursor: "20",
  synced: false,
} satisfies SyncServerMessage;
client.receive(firstResetChunk);
assert.equal(invalidations, beforeReconnectReset + 1, "The first reset chunk must invalidate the channel page.");
assert.ok(announcedResetVersion && announcedResetVersion > refreshed.syncResetVersion);
assert.equal(await client.channelPage(channelId), null, "The first chunk must not be readable as a complete page.");
client.pause();
assert.equal(invalidations, beforeReconnectReset + 1, "A disconnect must not repeat the reset notification.");
assert.equal(await client.channelPage(channelId), null);

client.resubscribe();
assert.equal(requestedCursors.at(-1), null, "An interrupted reset must request a new snapshot.");
client.receive(syncedMeta);
client.receive(firstResetChunk);
const beforeFinalChunk = invalidations;
client.receive({ ...firstResetChunk, rows: rows.slice(1), reset: false, synced: true });
assert.equal(invalidations, beforeFinalChunk + 1, "The complete page must trigger a refresh.");
assert.deepEqual((await client.channelPage(channelId))?.messages, newest);

const beforeLiveReset = invalidations;
const liveResetVersion = client.channelResetVersion(channelId) ?? 0;
client.receive({ ...firstResetChunk, cursor: "live-reset" });
assert.equal(invalidations, beforeLiveReset + 1, "An in-session reset must invalidate on the first chunk.");
assert.ok(announcedResetVersion && announcedResetVersion > liveResetVersion);
assert.equal(await client.channelPage(channelId), null, "An in-session reset must not expose a partial page.");
client.receive({ ...firstResetChunk, cursor: "live-reset", rows: rows.slice(1), reset: false, synced: true });
assert.equal(invalidations, beforeLiveReset + 2);
assert.deepEqual((await client.channelPage(channelId))?.messages, newest);
client.dispose();

const inlineEvents: number[] = [];
const inlineSubscriptions: string[] = [];
const inlineClient = createClientSync({
  capabilities: [...capabilities, SYNC_LOG_META_CAPABILITY],
  role: "member",
  focusedAgentId: null,
  focusedChannelId: channelId,
  send: async (message) => {
    if (message.type === "sync-subscribe") inlineSubscriptions.push(message.collection);
  },
  emit: (event) => {
    if (event.type === "channels-changed" && event.channelId === channelId) inlineEvents.push(event.revision);
  },
  channelsChanged: () => {},
  readsChanged: () => {},
});
assert.ok(inlineClient);
assert.ok(!inlineSubscriptions.includes(collection), "Inline metadata must replace the metadata subscription.");
inlineClient.receive({ ...firstResetChunk, rows, meta, synced: true });
const inlinePage = await inlineClient.channelPage(channelId);
assert.ok(inlinePage?.syncResetVersion);
const beforeInlineReset = inlineEvents.length;
inlineClient.receive(firstResetChunk);
assert.equal(inlineEvents.length, beforeInlineReset + 1);
assert.equal(await inlineClient.channelPage(channelId), null);
inlineClient.receive({ ...firstResetChunk, rows: rows.slice(1), meta, reset: false, synced: true });
const inlineReset = await inlineClient.channelPage(channelId);
assert.ok(inlineReset?.syncResetVersion && inlineReset.syncResetVersion > inlinePage.syncResetVersion);
assert.deepEqual(inlineReset.messages, newest);
const revised = { ...meta, channel: { ...meta.channel, revision: meta.channel.revision + 1 } };
inlineClient.receive({ ...firstResetChunk, rows: [], meta: revised, reset: false, synced: true });
assert.equal(inlineEvents.at(-1), revised.channel.revision);
const inlineUpdate = await inlineClient.channelPage(channelId);
assert.equal(inlineUpdate?.syncResetVersion, inlineReset.syncResetVersion);
assert.deepEqual(inlineUpdate?.messages, newest);
inlineClient.dispose();

let webBarrierId: string | undefined;
const webClient = createClientSync({
  capabilities,
  role: "member",
  focusedAgentId: null,
  focusedChannelId: null,
  revalidateChannelHistoryOnOpen: true,
  send: async (message) => {
    if (message.type === "sync-barrier") webBarrierId = message.id;
  },
  emit: () => {},
  channelsChanged: () => {},
  readsChanged: () => {},
});
assert.ok(webClient);
const olderVisible = message(18, "visible-author");
const oldestLoaded = 18;
const olderPage: ChannelPage = {
  ...meta,
  messages: [olderVisible, hidden],
  olderCursor: oldestLoaded,
};
const openWebChannel = async (cursor: string): Promise<ChannelPage> => {
  webClient.focusChannel(channelId);
  webBarrierId = undefined;
  const ready = webClient.prepareChannelHistory(channelId);
  webClient.receive(syncedMeta);
  webClient.receive({ ...firstResetChunk, cursor });
  assert.equal(
    webClient.channelResetVersion(channelId),
    undefined,
    "An initial snapshot must not invalidate a web reopen.",
  );
  assert.equal(await webClient.channelPage(channelId), null, "An initial snapshot remains unreadable mid-reset.");
  webClient.receive({ ...firstResetChunk, cursor, rows: rows.slice(1), reset: false, synced: true });
  assert.ok(webBarrierId, "Web reopening waits for the host to complete the log subscription.");
  webClient.receive({ type: "sync-barrier", id: webBarrierId });
  await ready;
  const latest = await webClient.channelPage(channelId);
  assert.ok(latest);
  return latest;
};
await openWebChannel("web-first-open");
webClient.focusChannel(null);
const reopened = await openWebChannel("web-reopened");
const sameAccess = await restoreChannelHistoryWindow(
  reopened,
  oldestLoaded,
  async (beforeSequence) => {
    assert.equal(beforeSequence, 20);
    return olderPage;
  },
  () => true,
);
assert.ok(sameAccess);
assert.deepEqual(sameAccess.messages, [olderVisible, hidden, ...newest]);
assert.deepEqual(mergeChannelPage(sameAccess, reopened).messages, sameAccess.messages);

webClient.focusChannel(null);
const accessChanged = await openWebChannel("web-visibility-changed-while-closed");
const filteredPage = await restoreChannelHistoryWindow(
  accessChanged,
  oldestLoaded,
  async () => ({ ...olderPage, messages: [olderVisible] }),
  () => true,
);
assert.ok(filteredPage);
assert.deepEqual(filteredPage.messages, [olderVisible, ...newest]);
assert.deepEqual(mergeChannelPage(filteredPage, accessChanged, false, 20).messages, filteredPage.messages);
let isCurrent = true;
const interruptedOpening = await restoreChannelHistoryWindow(
  accessChanged,
  oldestLoaded,
  async () => {
    webClient.receive({ ...firstResetChunk, cursor: "web-live-access-reset" });
    isCurrent = false;
    return olderPage;
  },
  () => isCurrent,
);
assert.ok(webClient.channelResetVersion(channelId), "A live web reset must invalidate restored history.");
assert.equal(interruptedOpening, null, "An older read from before a reset must not publish a page.");
const versionBeforeUnavailable = webClient.channelResetVersion(channelId);
webClient.receive({ type: "sync-unavailable", collection: log });
const unavailableVersion = webClient.channelResetVersion(channelId);
assert.ok(versionBeforeUnavailable && unavailableVersion && unavailableVersion > versionBeforeUnavailable);
webClient.dispose();

mock.module("../src/renderer/src/action-toast.ts", () => ({ actionToast: {} }));
mock.module("../src/renderer/src/analytics.ts", () => ({ desktopAnalytics: {} }));
const solidClient: typeof import("solid-js") = await import(
  new URL("./solid.js", import.meta.resolve("solid-js")).href
);
mock.module("solid-js", () => solidClient);
const renderer = resolve(import.meta.dirname, "../src/renderer/src");
const { createMockOpenBot }: { createMockOpenBot(): { api: OpenBotDesktopApi; dispose(): void } } = await import(
  join(renderer, "preview/mock-openbot.ts")
);
const channelFixture = createMockOpenBot();
const failedOlderRead = Promise.withResolvers<ChannelPage>();
const olderReadStarted = Promise.withResolvers<void>();
let latestPage: ChannelPage = { ...meta, messages: newest };
let readOlderPage = async (_beforeSequence: number) => structuredClone(olderPage);
const channelEnvironment = {
  port: () => ({
    agent: {
      ...channelFixture.api.agent,
      listChannels: async () => [{ ...meta.channel, unreadCount: 0, activeTasks: 0, lastMessage: null }],
      readChannel: async ({ beforeSequence }: ChannelReadInput) => {
        if (beforeSequence === undefined) return structuredClone(latestPage);
        return readOlderPage(beforeSequence);
      },
    },
    browser: channelFixture.api.browser,
    fileActions: "browser" as const,
    openUrl: channelFixture.api.openUrl,
  }),
  agents: () => [],
  scopeKey: () => "web-test",
  readSelection: () => null,
  writeSelection: () => {},
  remote: () => true,
  prepareChannelHistory: async () => {},
  supported: () => true,
  deletionSupported: () => false,
  messageDeletionSupported: () => false,
  deletesAnyMessage: () => false,
  taskCancelSupported: () => false,
  isolationSupported: () => false,
  browserSupported: () => false,
  pictureSupported: () => false,
  contextActionsSupported: () => false,
  foldersMode: () => null,
  beforeOpen: () => {},
  canMarkRead: () => false,
};
interface WebChannelHarness {
  state: { page: ChannelPage | null; loading: boolean; error: string | null };
  open(channelId: string): Promise<void>;
  changed(channelId: string, resetVersion?: number): Promise<void>;
  loadOlder(): Promise<void>;
  close(): void;
}
const { createChannelsController }: { createChannelsController(env: typeof channelEnvironment): WebChannelHarness } =
  await import(join(renderer, "features/channels/channels-controller.ts"));
Object.defineProperty(globalThis, "window", { value: new EventTarget(), configurable: true });
const { controller, dispose } = solidClient.createRoot((dispose) => ({
  controller: createChannelsController(channelEnvironment),
  dispose,
}));
const shownIds = () => Array.from(controller.state.page?.messages ?? [], ({ id }) => id);
const latestIds = newest.map(({ id }) => id);
try {
  solidClient.flush();
  await controller.open(channelId);
  assert.ok(controller.state.page, "The controller did not open the fixture channel.");
  await controller.loadOlder();
  assert.deepEqual(shownIds(), [olderVisible.id, hidden.id, ...latestIds]);
  assert.equal(controller.state.page?.olderCursor, oldestLoaded);
  controller.close();
  solidClient.flush();
  readOlderPage = () => {
    olderReadStarted.resolve();
    return failedOlderRead.promise;
  };
  const reopening = controller.open(channelId);
  const first = await Promise.race([olderReadStarted.promise.then(() => "older read"), reopening.then(() => "open")]);
  assert.equal(first, "older read", "The controller must start restoring the previously loaded history range.");
  assert.deepEqual(shownIds(), latestIds, "The latest rows must show before the older read settles.");
  assert.equal(controller.state.loading, false);
  failedOlderRead.reject(new Error("The older history request failed."));
  await reopening;
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.deepEqual(shownIds(), latestIds, "The failed restore must keep the verified latest rows.");
  assert.equal(controller.state.error, null);

  readOlderPage = async () => structuredClone(olderPage);
  await controller.loadOlder();
  controller.close();
  solidClient.flush();
  const interruptedCloser = Promise.withResolvers<ChannelPage>();
  const requestedAfterClose: number[] = [];
  readOlderPage = (beforeSequence) => {
    requestedAfterClose.push(beforeSequence);
    return interruptedCloser.promise;
  };
  await controller.open(channelId);
  assert.deepEqual(requestedAfterClose, [20]);
  assert.deepEqual(shownIds(), latestIds);
  controller.close();
  solidClient.flush();
  interruptedCloser.resolve(structuredClone(olderPage));
  readOlderPage = async (beforeSequence) => {
    requestedAfterClose.push(beforeSequence);
    return structuredClone({ ...olderPage, messages: [olderVisible] });
  };
  await controller.open(channelId);
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.deepEqual(requestedAfterClose, [20, 20], "Closing an interrupted restore must preserve its requested depth.");
  assert.deepEqual(
    shownIds(),
    [olderVisible.id, ...latestIds],
    "Only the fresh history of the reopened channel can show.",
  );

  readOlderPage = async () => structuredClone(olderPage);
  await controller.loadOlder();
  controller.close();
  solidClient.flush();
  const beforeLiveUpdate = Promise.withResolvers<ChannelPage>();
  const requested: number[] = [];
  const liveMessage = message(22, "visible-author");
  const updatedChannel = { ...meta.channel, revision: meta.channel.revision + 1 };
  readOlderPage = async (beforeSequence) => {
    requested.push(beforeSequence);
    if (requested.length === 1) return beforeLiveUpdate.promise;
    return structuredClone({ ...olderPage, channel: updatedChannel, olderCursor: 19, messages: [hidden] });
  };
  await controller.open(channelId);
  assert.deepEqual(requested, [20]);
  latestPage = {
    ...meta,
    channel: updatedChannel,
    olderCursor: 21,
    throughSequence: 22,
    messages: newest.slice(1).concat(liveMessage),
  };
  await controller.changed(channelId);
  solidClient.flush();
  assert.deepEqual(shownIds(), [...latestIds, liveMessage.id]);
  beforeLiveUpdate.resolve(structuredClone(olderPage));
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.deepEqual(requested, [20, 20], "An ordinary update retries from the current page's older cursor once.");
  assert.deepEqual(shownIds(), [hidden.id, ...latestIds, liveMessage.id]);
  assert.equal(controller.state.error, null);

  controller.close();
  solidClient.flush();
  const beforeAccessReset = Promise.withResolvers<ChannelPage>();
  const preResetPage = structuredClone(latestPage);
  requested.length = 0;
  readOlderPage = (beforeSequence) => {
    requested.push(beforeSequence);
    return beforeAccessReset.promise;
  };
  await controller.open(channelId);
  assert.deepEqual(requested, [21]);
  const resetVersion = 100;
  latestPage = { ...preResetPage, syncResetVersion: resetVersion, messages: [liveMessage] };
  await controller.changed(channelId, resetVersion);
  beforeAccessReset.resolve({ ...preResetPage, olderCursor: 19, messages: [hidden, ...newest.slice(0, 1)] });
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.deepEqual(requested, [21], "An access reset cancels restoration instead of retrying.");
  assert.deepEqual(shownIds(), [liveMessage.id]);
  assert.equal(controller.state.error, null);
} finally {
  dispose();
  channelFixture.dispose();
  Reflect.deleteProperty(globalThis, "window");
}

interface MobileSyncHarness {
  configure(serverId: string, capabilities: readonly string[], send: () => void): void;
  receive(serverId: string, message: SyncServerMessage): void;
  dispose(): void;
}

interface MobileChannelHarness {
  restore(serverId: string, capabilities: readonly string[], channels: ChannelSummary[], pages: ChannelPage[]): void;
  observe(serverId: string, channelId: string): () => void;
  get(serverId: string): { listed: boolean; pages: ReadonlyMap<string, ChannelPage>; error: { cause: unknown } | null };
  restorePages(serverId: string, pages: ChannelPage[], warmedIds: ReadonlySet<string>): void;
  warmedChannelIds(serverId: string): ReadonlySet<string>;
  refresh(serverId: string): Promise<void>;
  refreshHistory(serverId: string, channelId: string): Promise<void>;
  dispose(): void;
}

type ChannelRequestFixture = <T>(method: string, path: string, decode: (value: unknown) => T) => Promise<T>;

const mobileFeatures = resolve(import.meta.dirname, "../apps/mobile/src/features");
const { MobileServerSync }: { MobileServerSync: new () => MobileSyncHarness } = await import(
  join(mobileFeatures, "workspace/sync/server-sync.ts")
);
const {
  MobileChannelStore,
}: {
  MobileChannelStore: new (
    request: ChannelRequestFixture,
    onList: undefined,
    sync: MobileSyncHarness,
  ) => MobileChannelHarness;
} = await import(join(mobileFeatures, "channels/model/channel-store.ts"));

const serverId = "mobile-server";
const otherChannelId = "other-channel";
const summary = { ...meta.channel, unreadCount: 0, activeTasks: 0, lastMessage: null };
const otherSummary = { ...summary, id: otherChannelId };
const diskPages = [
  { ...meta, messages: loaded.messages },
  { ...meta, channel: otherSummary, messages: [] },
];
const requestStarted = Promise.withResolvers<void>();
const pendingList = Promise.withResolvers<ChannelSummary[]>();
const pendingPage = Promise.withResolvers<never>();
const mobileSync = new MobileServerSync();
const mobile = new MobileChannelStore(
  async (_method, path, decode) => {
    if (path === CHANNEL_ROUTES.list) return decode(await pendingList.promise);
    assert.equal(path, CHANNEL_ROUTES.read);
    requestStarted.resolve();
    return pendingPage.promise;
  },
  undefined,
  mobileSync,
);
try {
  mobile.restore(serverId, capabilities, [summary, otherSummary], []);
  mobileSync.configure(serverId, capabilities, () => {});
  mobile.observe(serverId, channelId);
  await requestStarted.promise;

  mobileSync.receive(serverId, firstResetChunk);
  assert.equal(mobile.get(serverId).listed, false);
  assert.equal(mobile.get(serverId).pages.has(channelId), false);
  mobile.restorePages(serverId, diskPages, new Set([channelId, otherChannelId]));
  assert.equal(mobile.get(serverId).pages.has(channelId), false, "A reset must block the late disk page.");
  assert.equal(mobile.get(serverId).pages.has(otherChannelId), true, "Other disk pages must still restore.");
  assert.deepEqual([...mobile.warmedChannelIds(serverId)], [otherChannelId]);

  const reading = mobile.refresh(serverId);
  const readError = new Error("The replacement read failed.");
  pendingList.resolve([summary, otherSummary]);
  pendingPage.reject(readError);
  await reading;
  assert.equal(mobile.get(serverId).listed, true);
  assert.equal(mobile.get(serverId).error?.cause, readError);
  assert.equal(mobile.get(serverId).pages.has(channelId), false);
} finally {
  mobile.dispose();
  mobileSync.dispose();
}

async function checkReadAcrossReopen(oldResult: "page" | "error"): Promise<void> {
  const oldReadStarted = Promise.withResolvers<void>();
  const newReadStarted = Promise.withResolvers<void>();
  const oldRead = Promise.withResolvers<ChannelPage>();
  const newRead = Promise.withResolvers<ChannelPage>();
  let reads = 0;
  const sync = new MobileServerSync();
  const store = new MobileChannelStore(
    async (_method, path, decode) => {
      if (path === CHANNEL_ROUTES.list) return decode([summary]);
      assert.equal(path, CHANNEL_ROUTES.read);
      reads += 1;
      if (reads === 1) {
        oldReadStarted.resolve();
        return decode(await oldRead.promise);
      }
      newReadStarted.resolve();
      return decode(await newRead.promise);
    },
    undefined,
    sync,
  );
  try {
    store.restore(serverId, capabilities, [summary], []);
    sync.configure(serverId, capabilities, () => {});
    const close = store.observe(serverId, channelId);
    await oldReadStarted.promise;
    sync.receive(serverId, firstResetChunk);
    close();
    store.observe(serverId, channelId);

    const reading = store.refresh(serverId);
    const history = store.refreshHistory(serverId, channelId).then(
      () => true,
      () => false,
    );
    if (oldResult === "page") oldRead.resolve({ ...meta, messages: loaded.messages });
    else oldRead.reject(new Error("The pre-reset read failed."));
    await newReadStarted.promise;
    assert.equal(store.get(serverId).pages.has(channelId), false, "A pre-reset read must not appear after reopening.");

    newRead.resolve({ ...meta, messages: newest });
    await reading;
    assert.equal(await history, true, "An old read must not fail the refresh started after reopening.");
    assert.deepEqual(store.get(serverId).pages.get(channelId)?.messages, newest);
  } finally {
    store.dispose();
    sync.dispose();
  }
}

await checkReadAcrossReopen("page");
await checkReadAcrossReopen("error");

{
  const failingReadStarted = Promise.withResolvers<void>();
  const retryReadStarted = Promise.withResolvers<void>();
  const failingRead = Promise.withResolvers<ChannelPage>();
  const retryRead = Promise.withResolvers<ChannelPage>();
  let phase: "setup" | "failing" | "retry" = "setup";
  const sync = new MobileServerSync();
  const store = new MobileChannelStore(
    async (_method, path, decode) => {
      if (path === CHANNEL_ROUTES.list) return decode([summary]);
      assert.equal(path, CHANNEL_ROUTES.read);
      if (phase === "setup") return decode({ ...meta, messages: loaded.messages });
      if (phase === "failing") {
        phase = "retry";
        failingReadStarted.resolve();
        return decode(await failingRead.promise);
      }
      retryReadStarted.resolve();
      return decode(await retryRead.promise);
    },
    undefined,
    sync,
  );
  try {
    store.restore(serverId, capabilities, [summary], []);
    sync.configure(serverId, capabilities, () => {});
    store.observe(serverId, channelId);
    await store.refresh(serverId);
    sync.receive(serverId, firstResetChunk);
    await store.refresh(serverId);

    phase = "failing";
    const history = store.refreshHistory(serverId, channelId).then(
      () => true,
      () => false,
    );
    await failingReadStarted.promise;
    sync.receive(serverId, { ...firstResetChunk, cursor: "throttled-reset" });
    failingRead.reject(new Error("The pre-reset read failed before the throttled retry."));
    await retryReadStarted.promise;
    retryRead.resolve({ ...meta, messages: newest });
    assert.equal(
      await history,
      true,
      "A pre-reset read failure must keep refreshHistory pending until the reset retry succeeds.",
    );
    assert.deepEqual(store.get(serverId).pages.get(channelId)?.messages, newest);
  } finally {
    store.dispose();
    sync.dispose();
  }
}

const out = resolve(import.meta.dirname, "../.openbot-build/channel-page-reset-e2e");
mkdirSync(out, { recursive: true });
const report = join(out, "report.json");
writeFileSync(
  report,
  `${JSON.stringify(
    {
      passed: true,
      checks: [
        "A normal delta keeps older pages.",
        "A reset replaces the cache with the same revision and cursor.",
        "The first reset chunk invalidates the cache before the final chunk, even if the connection drops.",
        "The final chunk makes the page readable and triggers a refresh.",
        "An in-session reset also waits for the final chunk.",
        "Inline metadata arrives with the complete reset. An update with only metadata keeps the rows and reset version.",
        "A normal web reopen restores the older window without treating the initial snapshot as an invalidation.",
        "A web reopen after access changed does not restore unauthorized rows, and live resets cancel a pending restore.",
        "The web controller shows the verified latest page before older restoration and keeps it after an older read fails.",
        "An ordinary channel update retries restoration once from the new cursor, but an access reset cancels it.",
        "Closing an interrupted web restore keeps its requested depth and reopens with only fresh authorized rows.",
        "A mobile reset blocks a late disk page even when the replacement read fails.",
        "Mobile still restores disk pages for other channels.",
        "A pre-reset read cannot appear after a mobile channel reopens.",
        "A pre-reset read failure cannot fail a refresh started after a mobile channel reopens.",
        "A pre-reset read failure keeps refreshHistory pending until the throttled reset retry succeeds.",
      ],
      retainedMessages: replaced.messages.map((row) => row.id),
      olderCursor: refreshed.olderCursor,
    },
    null,
    2,
  )}\n`,
);
process.stdout.write(`Channel page reset passed. Report saved to ${report}\n`);

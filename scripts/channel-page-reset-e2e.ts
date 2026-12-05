import { mock } from "bun:test";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  CHANNEL_CHATS_CAPABILITY,
  type ChannelMessage,
  type ChannelPage,
  type ChannelSummary,
} from "@openbot/contracts/ipc";
import { CHANNEL_ROUTES } from "@openbot/contracts/team-protocol/channels-v1";
import { SYNC_SNAPSHOT_KEY } from "@openbot/contracts/team-protocol/sync-collections";
import {
  CHANNEL_MESSAGES_SYNC_LOG,
  CHANNEL_PAGE_META_SYNC_COLLECTION,
  type ChannelPageMeta,
} from "@openbot/contracts/team-protocol/sync-logs";
import { SYNC_CAPABILITY, type SyncServerMessage, syncName } from "@openbot/contracts/team-protocol/sync-v1";
import { createClientSync } from "@openbot/team-client/client-sync";
import { mergeChannelPage } from "@openbot/team-client/sync-pages";

mock.module("expo-file-system", () => ({
  Directory: class {},
  File: class {},
  Paths: {},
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

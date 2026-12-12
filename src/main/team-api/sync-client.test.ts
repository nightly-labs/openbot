import type { ChannelMessage } from "@openbot/contracts/ipc";
import type { SyncCollectionSpec, SyncLogSpec } from "@openbot/contracts/team-protocol/sync-collections";
import type { ChannelPageMeta } from "@openbot/contracts/team-protocol/sync-logs";
import type { SyncClientMessage, SyncServerMessage } from "@openbot/contracts/team-protocol/sync-v1";
import {
  createSyncClient,
  type SyncClientOptions,
  SyncLogAbortError,
  type SyncLogAbortReason,
} from "@openbot/team-client/sync-client";
import { channelPageFromSync } from "@openbot/team-client/sync-pages";
import { afterEach, describe, expect, it, vi } from "vitest";

interface Item {
  readonly id: string;
  readonly text: string;
}

function decodeItem(value: unknown): Item {
  if (typeof value !== "object" || value === null || !("id" in value) || !("text" in value))
    throw new Error("Invalid item.");
  if (typeof value.id !== "string" || typeof value.text !== "string") throw new Error("Invalid item.");
  return { id: value.id, text: value.text };
}

const ITEMS: SyncCollectionSpec<Item> = {
  name: "items.v1",
  key: (item) => item.id,
  decode: decodeItem,
  compare: (left, right) => (left.id < right.id ? -1 : left.id > right.id ? 1 : 0),
};

const ROWS: SyncLogSpec<Item> = { name: "rows.v1", key: (item) => item.id, decode: decodeItem };
const LOG = "rows.v1:p1";

type LogChanges = Extract<SyncServerMessage, { type: "sync-log-changes" }>;

function harness(options: Partial<SyncClientOptions> = {}) {
  const sent: SyncClientMessage[] = [];
  const errors: unknown[] = [];
  const client = createSyncClient({
    send: async (message) => {
      sent.push(message);
    },
    onError: (error) => errors.push(error),
    ...options,
  });
  return { client, sent, errors };
}

function item(id: string, text = id): Item {
  return { id, text };
}

function changes(upserts: readonly Item[], deletes: readonly string[], synced: boolean): SyncServerMessage {
  return {
    type: "sync-changes",
    collection: ITEMS.name,
    upserts: upserts.map((entity) => ({ key: entity.id, version: entity.text, value: entity })),
    deletes: [...deletes],
    synced,
  };
}

function row(id: string, order = id) {
  return { key: id, order, value: item(id) };
}

function logChanges(fields: Partial<Omit<LogChanges, "type" | "log">>): SyncServerMessage {
  return {
    type: "sync-log-changes",
    log: LOG,
    rows: [],
    deletes: [],
    cursor: "c1",
    reset: false,
    olderCursor: null,
    synced: true,
    ...fields,
  };
}

function keys(list: readonly { readonly key: string }[]): string[] {
  return list.map((entry) => entry.key);
}

function subscribes(sent: readonly SyncClientMessage[]) {
  return sent.filter((message) => message.type === "sync-log-subscribe");
}

function olderRequests(sent: readonly SyncClientMessage[]) {
  return sent.filter((message) => message.type === "sync-log-older");
}

async function abortReason(promise: Promise<void>): Promise<SyncLogAbortReason | null> {
  try {
    await promise;
    return null;
  } catch (error) {
    expect(error).toBeInstanceOf(SyncLogAbortError);
    return error instanceof SyncLogAbortError ? error.reason : null;
  }
}

function syncedLog(options: { limit?: number; maxRows?: number } = {}, clientOptions: Partial<SyncClientOptions> = {}) {
  const setup = harness(clientOptions);
  const log = setup.client.log(ROWS, "p1", options);
  setup.client.resubscribe();
  return { ...setup, log };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("sync collections", () => {
  it("ignores late changes while stale", () => {
    const { client } = harness();
    const items = client.collection(ITEMS);
    client.resubscribe();
    client.receive(changes([item("a")], [], true));
    client.pause();
    expect(items.status()).toBe("stale");
    client.receive(changes([item("b")], [], true));
    expect(items.status()).toBe("stale");
    expect(items.values()).toEqual([item("a")]);
  });

  it("commits a multi-chunk batch once, on the synced chunk", () => {
    const { client } = harness();
    const items = client.collection(ITEMS);
    client.resubscribe();
    client.receive(changes([item("a"), item("x")], [], true));
    const seen: string[][] = [];
    items.subscribe(() => seen.push(items.values().map((entity) => entity.id)));
    client.receive(changes([item("b")], ["x"], false));
    client.receive(changes([item("x", "again")], ["b"], false));
    expect(seen).toEqual([]);
    expect(items.values().map((entity) => entity.id)).toEqual(["a", "x"]);
    client.receive(changes([item("c")], [], true));
    expect(seen).toEqual([["a", "c", "x"]]);
    expect(items.get("x")).toEqual(item("x", "again"));
    expect(items.status()).toBe("synced");
  });

  it("discards an incomplete batch on pause", () => {
    const { client } = harness();
    const items = client.collection(ITEMS);
    client.resubscribe();
    client.receive(changes([item("a")], [], false));
    client.pause();
    client.resubscribe();
    client.receive(changes([item("b")], [], true));
    expect(items.values()).toEqual([item("b")]);
  });

  it("discards an incomplete batch on a decode error", () => {
    const { client, errors, sent } = harness();
    const items = client.collection(ITEMS);
    client.resubscribe();
    client.receive(changes([item("a")], [], false));
    client.receive({
      type: "sync-changes",
      collection: ITEMS.name,
      upserts: [{ key: "bad", version: "1", value: { id: 1 } }],
      deletes: [],
      synced: true,
    });
    expect(items.status()).toBe("unavailable");
    expect(items.values()).toEqual([]);
    expect(errors).toHaveLength(1);
    expect(sent.at(-1)).toEqual({ type: "sync-unsubscribe", collection: ITEMS.name });
  });

  it("fails a batch that is larger than the have limit", () => {
    const { client, errors } = harness();
    const items = client.collection(ITEMS);
    client.resubscribe();
    const deletes = Array.from({ length: 50_001 }, (_, index) => `k${index}`);
    client.receive(changes([], deletes, false));
    expect(items.status()).toBe("unavailable");
    expect(errors).toHaveLength(1);
  });

  it("shows pending mutations over the base values", () => {
    const { client } = harness();
    const items = client.collection(ITEMS);
    client.resubscribe();
    client.receive(changes([item("a")], [], true));
    void items.mutate({ key: "b", apply: () => item("b"), run: () => new Promise<void>(() => undefined) });
    expect(items.values()).toEqual([item("a"), item("b")]);
  });
});

describe("sync logs", () => {
  it("commits a multi-chunk reset once, on the synced chunk", () => {
    const { client, log } = syncedLog();
    let notified = 0;
    log.subscribe(() => {
      notified += 1;
    });
    client.receive(logChanges({ rows: [row("r1"), row("r2")], reset: true, olderCursor: "o1", synced: false }));
    expect(log.rows()).toEqual([]);
    expect(log.status()).toBe("syncing");
    client.receive(logChanges({ rows: [row("r3")], olderCursor: "o1" }));
    expect(keys(log.rows())).toEqual(["r1", "r2", "r3"]);
    expect(log.status()).toBe("synced");
    expect(log.olderCursor()).toBe("o1");
    expect(notified).toBe(1);
  });

  it("fails a reset flag on a later chunk", () => {
    const { client, log, errors } = syncedLog();
    client.receive(logChanges({ rows: [row("r1")], reset: true, synced: false }));
    client.receive(logChanges({ rows: [row("r2")], reset: true }));
    expect(log.status()).toBe("unavailable");
    expect(log.rows()).toEqual([]);
    expect(errors).toHaveLength(1);
  });

  it("keeps the old rows and cursor when a reset stops in the middle", () => {
    const { client, log, sent } = syncedLog();
    client.receive(logChanges({ rows: [row("r1")], reset: true, cursor: "c1" }));
    client.receive(logChanges({ rows: [row("x1")], reset: true, cursor: "c9", synced: false }));
    client.pause();
    expect(keys(log.rows())).toEqual(["r1"]);
    client.resubscribe();
    expect(subscribes(sent).at(-1)).toEqual({ type: "sync-log-subscribe", log: LOG, after: "c1", limit: 50 });
    client.receive(logChanges({ rows: [row("r2")], cursor: "c2" }));
    expect(keys(log.rows())).toEqual(["r1", "r2"]);
  });

  it("re-windows a long log in the background and stays readable", () => {
    const { client, log, sent } = syncedLog({ limit: 2, maxRows: 3 });
    client.receive(logChanges({ rows: [row("r1"), row("r2")], reset: true, olderCursor: "o" }));
    const views: { status: string; rows: number }[] = [];
    log.subscribe(() => views.push({ status: log.status(), rows: log.rows().length }));
    client.receive(logChanges({ rows: [row("r3")], cursor: "c3" }));
    expect(subscribes(sent)).toHaveLength(1);
    client.receive(logChanges({ rows: [row("r4")], cursor: "c4" }));
    expect(subscribes(sent)).toHaveLength(2);
    expect(subscribes(sent).at(-1)).toEqual({ type: "sync-log-subscribe", log: LOG, after: null, limit: 2 });
    client.receive(logChanges({ rows: [row("r5")], cursor: "c5" }));
    expect(subscribes(sent)).toHaveLength(2);
    client.receive(logChanges({ rows: [row("r4")], reset: true, olderCursor: "r3", cursor: "c5", synced: false }));
    expect(keys(log.rows())).toEqual(["r1", "r2", "r3", "r4", "r5"]);
    client.receive(logChanges({ rows: [row("r5")], olderCursor: "r3", cursor: "c5" }));
    expect(keys(log.rows())).toEqual(["r4", "r5"]);
    expect(log.olderCursor()).toBe("r3");
    expect(views.every((view) => view.status === "synced" && view.rows > 0)).toBe(true);
    expect(views.at(-1)).toEqual({ status: "synced", rows: 2 });
  });

  it("does not re-window right after a reset that is longer than the bound", () => {
    const { client, log, sent } = syncedLog({ limit: 2, maxRows: 3 });
    const five = ["r1", "r2", "r3", "r4", "r5"].map((id) => row(id));
    client.receive(logChanges({ rows: five, reset: true, olderCursor: "o" }));
    expect(log.rows()).toHaveLength(5);
    expect(subscribes(sent)).toHaveLength(1);
  });

  it("uses the limit as the bound when the limit is larger", () => {
    const { client, sent } = syncedLog({ limit: 5, maxRows: 2 });
    const five = ["r1", "r2", "r3", "r4", "r5"].map((id) => row(id));
    client.receive(logChanges({ rows: five, reset: true, olderCursor: "o" }));
    client.receive(logChanges({ rows: [row("r5")], cursor: "c2" }));
    expect(subscribes(sent)).toHaveLength(1);
  });

  it("does not re-window after older rows were loaded", async () => {
    const { client, log, sent } = syncedLog({ limit: 2, maxRows: 3 });
    client.receive(logChanges({ rows: [row("r3"), row("r4")], reset: true, olderCursor: "o" }));
    const loading = log.loadOlder(2);
    const request = olderRequests(sent).at(-1);
    expect(request).toBeDefined();
    client.receive({
      type: "sync-log-page",
      log: LOG,
      id: request?.id ?? "",
      rows: [row("r1"), row("r2")],
      olderCursor: null,
      done: true,
    });
    await loading;
    client.receive(logChanges({ rows: [row("r5")], cursor: "c5" }));
    client.receive(logChanges({ rows: [row("r6")], cursor: "c6" }));
    expect(keys(log.rows())).toEqual(["r1", "r2", "r3", "r4", "r5", "r6"]);
    expect(subscribes(sent)).toHaveLength(1);
  });
});

describe("sync log older pages", () => {
  it("rejects with timeout", async () => {
    vi.useFakeTimers();
    const { client, log } = syncedLog({}, { pageTimeoutMs: 1_000 });
    client.receive(logChanges({ rows: [row("r2")], reset: true, olderCursor: "o" }));
    const loading = log.loadOlder();
    const reason = abortReason(loading);
    vi.advanceTimersByTime(1_000);
    expect(await reason).toBe("timeout");
  });

  it("rejects with offline on pause", async () => {
    const { client, log } = syncedLog();
    client.receive(logChanges({ rows: [row("r2")], reset: true, olderCursor: "o" }));
    const reason = abortReason(log.loadOlder());
    client.pause();
    expect(await reason).toBe("offline");
    expect(await abortReason(log.loadOlder())).toBe("offline");
  });

  it("rejects with reset when a reset commits", async () => {
    const { client, log } = syncedLog();
    client.receive(logChanges({ rows: [row("r2")], reset: true, olderCursor: "o" }));
    const reason = abortReason(log.loadOlder());
    client.receive(logChanges({ rows: [row("r3")], reset: true, olderCursor: "o2" }));
    expect(await reason).toBe("reset");
  });

  it("rejects with aborted for an abort signal", async () => {
    const { client, log } = syncedLog();
    client.receive(logChanges({ rows: [row("r2")], reset: true, olderCursor: "o" }));
    const controller = new AbortController();
    const reason = abortReason(log.loadOlder(undefined, { signal: controller.signal }));
    controller.abort();
    expect(await reason).toBe("aborted");
    expect(await abortReason(log.loadOlder(undefined, { signal: controller.signal }))).toBe("aborted");
  });

  it("resolves when the log is complete", async () => {
    const { client, log, sent } = syncedLog();
    client.receive(logChanges({ rows: [row("r1")], reset: true, olderCursor: null }));
    await log.loadOlder();
    expect(olderRequests(sent)).toEqual([]);
  });
});

describe("channel pages from sync", () => {
  const meta: ChannelPageMeta = {
    channel: {
      id: "channel-1",
      name: "general",
      title: "General",
      instructions: "",
      members: [],
      leadAgentId: null,
      archived: false,
      revision: 1,
      createdAt: "2026-12-01T00:00:00.000Z",
    },
    tasks: [],
    olderCursor: 5,
    throughSequence: 10,
  };
  const rows: ChannelMessage[] = [];

  it("returns null for a cursor that is not a sequence", () => {
    expect(channelPageFromSync(rows, meta, { olderCursor: "abc" })).toBeNull();
    expect(channelPageFromSync(rows, meta, { olderCursor: "5.5" })).toBeNull();
  });

  it("accepts a sequence cursor inside the page", () => {
    expect(channelPageFromSync(rows, meta, { olderCursor: "4" })).toEqual({ ...meta, messages: [] });
    expect(channelPageFromSync(rows, meta, { olderCursor: "6" })).toBeNull();
  });
});

import type { SyncLogRow, SyncServerMessage } from "@openbot/contracts/team-protocol/sync-v1";
import { describe, expect, it, vi } from "vitest";
import {
  SYNC_SLOW_CLIENT_BYTES,
  SYNC_STALLED_CLIENT_BYTES,
  type SyncHostCollection,
  type SyncHostLog,
  SyncHub,
} from "./sync-hub";

interface Viewer {
  readonly id: string;
}

interface TestClient {
  readonly messages: SyncServerMessage[];
  readonly state: { buffered: (sent: number) => number; closed: boolean };
  barrier(): Promise<void>;
  subscribe(collection: string): void;
  subscribeLog(log: string, after: string | null, limit: number): void;
}

function createHub(collections: SyncHostCollection<Viewer>[], logs: SyncHostLog<Viewer>[] = []) {
  const errors: unknown[] = [];
  const hub = new SyncHub<Viewer, object>({ collections, logs }, (error) => errors.push(error));
  let barriers = 0;
  const connect = (viewerKey = "member-a"): TestClient => {
    const connection = {};
    const messages: SyncServerMessage[] = [];
    const waiting = new Map<string, () => void>();
    const state = { buffered: (_sent: number) => 0, closed: false };
    hub.open(connection, {
      send(message) {
        messages.push(message);
        if (message.type === "sync-barrier") waiting.get(message.id)?.();
      },
      viewer: () => ({ key: viewerKey, value: { id: viewerKey } }),
      bufferedAmount: () => state.buffered(messages.length),
      close() {
        state.closed = true;
      },
    });
    return {
      messages,
      state,
      barrier() {
        barriers += 1;
        const id = `barrier-${barriers}`;
        return new Promise<void>((resolve) => {
          waiting.set(id, resolve);
          hub.receive(connection, { type: "sync-barrier", id });
        });
      },
      subscribe(collection) {
        hub.receive(connection, { type: "sync-subscribe", collection, have: [], more: false });
      },
      subscribeLog(log, after, limit) {
        hub.receive(connection, { type: "sync-log-subscribe", log, after, limit });
      },
    };
  };
  return { hub, errors, connect };
}

function tableCollection(name: string, rows: Map<string, unknown>) {
  const calls: { read: number; readKeys: string[][] } = { read: 0, readKeys: [] };
  const collection: SyncHostCollection<Viewer> = {
    name,
    read() {
      calls.read += 1;
      return [...rows];
    },
    readKeys(_viewer, _param, keys) {
      calls.readKeys.push([...keys]);
      return keys.flatMap((key) => (rows.has(key) ? [[key, rows.get(key)] as const] : []));
    },
  };
  return { collection, calls };
}

function resettingLog(name: string, total: number) {
  const calls: { latest: number[]; since: number } = { latest: [], since: 0 };
  const row = (index: number): SyncLogRow => ({
    key: `m${index}`,
    order: String(index).padStart(8, "0"),
    value: { id: `m${index}`, text: `message ${index}` },
  });
  const log: SyncHostLog<Viewer> = {
    name,
    latest(_viewer, _param, limit) {
      calls.latest.push(limit);
      const count = Math.min(limit, total);
      return {
        rows: Array.from({ length: count }, (_, index) => row(total - count + index)),
        cursor: `cursor-${total}`,
        olderCursor: count < total ? `older-${total - count}` : null,
      };
    },
    since() {
      calls.since += 1;
      return "reset";
    },
    older() {
      return { rows: [], olderCursor: null };
    },
  };
  return { log, calls };
}

function logChanges(messages: readonly SyncServerMessage[]) {
  return messages.flatMap((message) => (message.type === "sync-log-changes" ? [message] : []));
}

function collectionChanges(messages: readonly SyncServerMessage[]) {
  return messages.flatMap((message) => (message.type === "sync-changes" ? [message] : []));
}

describe("SyncHub log reset", () => {
  it("sends no more rows than the subscriber limit when the log resets", async () => {
    const { log, calls } = resettingLog("messages", 1_500);
    const { hub, connect, errors } = createHub([], [log]);
    const client = connect();
    client.subscribeLog("messages:thread-1", "old-cursor", 10);
    await client.barrier();
    hub.changedLog("messages");
    await client.barrier();
    const changes = logChanges(client.messages);
    const resets = changes.filter((change) => change.reset);
    expect(resets).toHaveLength(2);
    for (const reset of resets) expect(reset.rows.length).toBeLessThanOrEqual(10);
    expect(calls.latest).toEqual([10, 10]);
    expect(errors).toEqual([]);
  });

  it("reads one latest window for the subscribers of one viewer and limit", async () => {
    const { log, calls } = resettingLog("messages", 1_500);
    const { hub, connect, errors } = createHub([], [log]);
    const first = connect();
    const second = connect();
    const other = connect();
    first.subscribeLog("messages:thread-1", null, 10);
    second.subscribeLog("messages:thread-1", "old-cursor", 10);
    other.subscribeLog("messages:thread-1", null, 25);
    await first.barrier();
    expect(calls.latest.sort()).toEqual([10, 25]);
    hub.changedLog("messages");
    await first.barrier();
    await other.barrier();
    expect(calls.latest.sort()).toEqual([10, 10, 25, 25]);
    expect(logChanges(second.messages).filter((change) => change.reset)).toHaveLength(2);
    expect(logChanges(other.messages).every((change) => change.rows.length <= 25)).toBe(true);
    expect(errors).toEqual([]);
  });
});

describe("SyncHub subscribe reads", () => {
  it("reads a collection once for the subscribers of one viewer in one turn", async () => {
    const rows = new Map<string, unknown>([["a", { id: "a" }]]);
    const { collection, calls } = tableCollection("items", rows);
    const { connect } = createHub([collection]);
    const first = connect();
    const second = connect();
    const other = connect("member-b");
    first.subscribe("items");
    second.subscribe("items");
    other.subscribe("items");
    await first.barrier();
    expect(calls.read).toBe(2);
    expect(collectionChanges(second.messages)[0]?.upserts.map((upsert) => upsert.key)).toEqual(["a"]);
  });

  it("reads again after a change or a later turn", async () => {
    const rows = new Map<string, unknown>([["a", { id: "a" }]]);
    const { collection, calls } = tableCollection("items", rows);
    const unrelated = tableCollection("other", new Map());
    const { hub, connect } = createHub([collection, unrelated.collection]);
    const first = connect();
    const second = connect();
    const third = connect();
    first.subscribe("items");
    hub.changed("other");
    rows.set("b", { id: "b" });
    second.subscribe("items");
    await first.barrier();
    expect(calls.read).toBe(2);
    expect(collectionChanges(second.messages)[0]?.upserts.map((upsert) => upsert.key)).toEqual(["a", "b"]);
    third.subscribe("items");
    await third.barrier();
    expect(calls.read).toBe(3);
  });
});

describe("SyncHub key-targeted refresh", () => {
  it("reads only the changed keys and sends their upserts and deletes", async () => {
    const rows = new Map<string, unknown>([
      ["a", { id: "a", name: "first" }],
      ["b", { id: "b", name: "second" }],
      ["c", { id: "c", name: "third" }],
    ]);
    const { collection, calls } = tableCollection("items", rows);
    const { hub, connect, errors } = createHub([collection]);
    const client = connect();
    client.subscribe("items");
    await client.barrier();
    const before = client.messages.length;
    rows.set("a", { id: "a", name: "renamed" });
    rows.delete("b");
    rows.set("d", { id: "d", name: "fourth" });
    hub.changed("items", ["a", "b", "d"]);
    await client.barrier();
    expect(calls.read).toBe(1);
    expect(calls.readKeys).toEqual([["a", "b", "d"]]);
    const [change] = collectionChanges(client.messages.slice(before));
    expect(change?.upserts.map((upsert) => [upsert.key, upsert.value])).toEqual([
      ["a", { id: "a", name: "renamed" }],
      ["d", { id: "d", name: "fourth" }],
    ]);
    expect(change?.deletes).toEqual(["b"]);
    expect(errors).toEqual([]);
  });

  it("reads the whole collection when a change has no keys", async () => {
    const rows = new Map<string, unknown>([["a", { id: "a" }]]);
    const { collection, calls } = tableCollection("items", rows);
    const { hub, connect } = createHub([collection]);
    const client = connect();
    client.subscribe("items");
    await client.barrier();
    rows.delete("a");
    hub.changed("items", ["a"]);
    hub.changed("items");
    await client.barrier();
    expect(calls.read).toBe(2);
    expect(calls.readKeys).toEqual([]);
    expect(collectionChanges(client.messages).at(-1)?.deletes).toEqual(["a"]);
  });
});

describe("SyncHub slow clients", () => {
  function largeRows() {
    return new Map<string, unknown>(
      Array.from({ length: 200 }, (_, index) => [`row-${index}`, { id: `row-${index}`, text: "x".repeat(10_000) }]),
    );
  }

  it("sends every chunk of one response when the buffer passes the hard mark during it", async () => {
    const rows = largeRows();
    const { collection } = tableCollection("items", rows);
    const { connect } = createHub([collection]);
    const fast = connect();
    const healthy = connect();
    fast.state.buffered = (sent) => (sent > 0 ? SYNC_STALLED_CLIENT_BYTES + 1 : 0);
    fast.subscribe("items");
    healthy.subscribe("items");
    await healthy.barrier();
    const fastChanges = collectionChanges(fast.messages);
    expect(fastChanges.length).toBeGreaterThan(1);
    expect(fastChanges).toEqual(collectionChanges(healthy.messages));
    expect(fastChanges.at(-1)?.synced).toBe(true);
    expect(fast.state.closed).toBe(false);
  });

  it("closes a client that stays at the hard mark through the drain check", async () => {
    const rows = largeRows();
    const { collection } = tableCollection("items", rows);
    const { hub, connect } = createHub([collection]);
    const stalled = connect();
    const healthy = connect();
    stalled.subscribe("items");
    healthy.subscribe("items");
    await healthy.barrier();
    const stalledBefore = stalled.messages.length;
    const healthyBefore = healthy.messages.length;
    stalled.state.buffered = () => SYNC_STALLED_CLIENT_BYTES;
    rows.set("row-0", { id: "row-0", text: "renamed" });
    hub.changed("items", ["row-0"]);
    await healthy.barrier();
    expect(stalled.state.closed).toBe(false);
    await vi.waitFor(() => expect(stalled.state.closed).toBe(true));
    expect(stalled.messages.length).toBe(stalledBefore);
    expect(collectionChanges(healthy.messages.slice(healthyBefore))).toHaveLength(1);
  });

  it("runs a second task of the same turn after the hard mark when the buffer drains before the check", async () => {
    const { log } = resettingLog("messages", 2_000);
    const { connect, errors } = createHub([], [log]);
    const fast = connect();
    fast.state.buffered = (sent) => (sent > 0 ? SYNC_STALLED_CLIENT_BYTES : 0);
    fast.subscribeLog("messages:thread-1", null, 1_000);
    fast.subscribeLog("messages:thread-2", null, 1_000);
    expect(logChanges(fast.messages).every((change) => change.log === "messages:thread-1")).toBe(true);
    expect(fast.state.closed).toBe(false);
    fast.state.buffered = () => 0;
    await fast.barrier();
    const second = logChanges(fast.messages).filter((change) => change.log === "messages:thread-2");
    expect(second.flatMap((change) => change.rows)).toHaveLength(1_000);
    expect(second.at(-1)?.synced).toBe(true);
    expect(fast.state.closed).toBe(false);
    expect(errors).toEqual([]);
  });

  it("closes a client whose buffer stays at the hard mark after a task of the same turn", async () => {
    const { log } = resettingLog("messages", 2_000);
    const { connect } = createHub([], [log]);
    const stalled = connect();
    stalled.state.buffered = (sent) => (sent > 0 ? SYNC_STALLED_CLIENT_BYTES : 0);
    stalled.subscribeLog("messages:thread-1", null, 1_000);
    stalled.subscribeLog("messages:thread-2", null, 1_000);
    expect(stalled.state.closed).toBe(false);
    await vi.waitFor(() => expect(stalled.state.closed).toBe(true));
    expect(logChanges(stalled.messages).some((change) => change.log === "messages:thread-2")).toBe(false);
  });

  it("holds live pushes above the soft mark and sends every held change after the buffer drains", async () => {
    const rows = new Map<string, unknown>([
      ["a", { id: "a", name: "first" }],
      ["b", { id: "b", name: "second" }],
    ]);
    const { collection } = tableCollection("items", rows);
    const { hub, connect } = createHub([collection]);
    const slow = connect();
    const healthy = connect();
    slow.subscribe("items");
    healthy.subscribe("items");
    await healthy.barrier();
    const slowBefore = slow.messages.length;
    slow.state.buffered = () => SYNC_SLOW_CLIENT_BYTES;
    rows.set("a", { id: "a", name: "renamed" });
    hub.changed("items", ["a"]);
    rows.delete("b");
    hub.changed("items", ["b"]);
    await healthy.barrier();
    expect(slow.messages.length).toBe(slowBefore);
    expect(slow.state.closed).toBe(false);
    slow.state.buffered = () => 0;
    await vi.waitFor(() => expect(collectionChanges(slow.messages.slice(slowBefore))).toHaveLength(1));
    const [held] = collectionChanges(slow.messages.slice(slowBefore));
    expect(held?.upserts.map((upsert) => [upsert.key, upsert.value])).toEqual([["a", { id: "a", name: "renamed" }]]);
    expect(held?.deletes).toEqual(["b"]);
    expect(slow.state.closed).toBe(false);
  });

  it("sends held live pushes before a barrier answer above the soft mark", async () => {
    const rows = new Map<string, unknown>([["a", { id: "a", name: "first" }]]);
    const { collection } = tableCollection("items", rows);
    const { hub, connect } = createHub([collection]);
    const slow = connect();
    slow.subscribe("items");
    await slow.barrier();
    const slowBefore = slow.messages.length;
    slow.state.buffered = () => SYNC_SLOW_CLIENT_BYTES;
    rows.set("a", { id: "a", name: "renamed" });
    hub.changed("items", ["a"]);
    await slow.barrier();
    const after = slow.messages.slice(slowBefore);
    expect(after.map((message) => message.type)).toEqual(["sync-changes", "sync-barrier"]);
    expect(collectionChanges(after)[0]?.upserts[0]?.value).toEqual({ id: "a", name: "renamed" });
    expect(slow.state.closed).toBe(false);
  });
});

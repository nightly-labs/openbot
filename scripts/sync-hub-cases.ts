import assert from "node:assert/strict";
import type { SyncLogRow, SyncServerMessage } from "@openbot/contracts/team-protocol/sync-v1";
import {
  SYNC_SLOW_CLIENT_BYTES,
  SYNC_STALLED_CLIENT_BYTES,
  type SyncHostCollection,
  type SyncHostLog,
  SyncHub,
} from "../src/main/team-api/sync-hub";

interface Viewer {
  readonly id: string;
}

interface TestClient {
  readonly messages: SyncServerMessage[];
  readonly state: { buffered: (sent: number) => number; closed: boolean };
  readonly closed: Promise<void>;
  barrier(): Promise<void>;
  sent(match: (messages: readonly SyncServerMessage[]) => boolean): Promise<void>;
  subscribe(collection: string): void;
  subscribeLog(log: string, after: string | null, limit: number): void;
}

const MIB = 1_024 * 1_024;

function createHub(collections: SyncHostCollection<Viewer>[], logs: SyncHostLog<Viewer>[] = []) {
  const errors: unknown[] = [];
  const hub = new SyncHub<Viewer, object>({ collections, logs }, (error) => errors.push(error));
  let barriers = 0;
  const connect = (viewerKey = "member-a"): TestClient => {
    const connection = {};
    const messages: SyncServerMessage[] = [];
    const waiting = new Map<string, () => void>();
    const watchers = new Set<() => void>();
    const state = { buffered: (_sent: number) => 0, closed: false };
    let markClosed = () => {};
    const closed = new Promise<void>((resolve) => {
      markClosed = resolve;
    });
    hub.open(connection, {
      send(message) {
        messages.push(message);
        if (message.type === "sync-barrier") waiting.get(message.id)?.();
        for (const watcher of [...watchers]) watcher();
      },
      viewer: () => ({ key: viewerKey, value: { id: viewerKey } }),
      bufferedAmount: () => state.buffered(messages.length),
      close() {
        state.closed = true;
        markClosed();
      },
    });
    return {
      messages,
      state,
      closed,
      barrier() {
        barriers += 1;
        const id = `barrier-${barriers}`;
        return new Promise<void>((resolve) => {
          waiting.set(id, resolve);
          hub.receive(connection, { type: "sync-barrier", id });
        });
      },
      sent(match) {
        return new Promise<void>((resolve) => {
          const check = () => {
            if (!match(messages)) return;
            watchers.delete(check);
            resolve();
          };
          watchers.add(check);
          check();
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

function largeRows() {
  return new Map<string, unknown>(
    Array.from({ length: 200 }, (_, index) => [`row-${index}`, { id: `row-${index}`, text: "x".repeat(10_000) }]),
  );
}

function bufferReadings(levels: readonly number[]) {
  const reads: number[] = [];
  const buffered = () => {
    const level = levels[Math.min(reads.length, levels.length - 1)] ?? 0;
    reads.push(level);
    return level;
  };
  return { reads, buffered };
}

async function liveChangeWithBuffer(levels: readonly number[]) {
  const rows = largeRows();
  const { collection } = tableCollection("items", rows);
  const { hub, connect } = createHub([collection]);
  const client = connect();
  const healthy = connect();
  client.subscribe("items");
  healthy.subscribe("items");
  await healthy.barrier();
  const before = client.messages.length;
  const healthyBefore = healthy.messages.length;
  const readings = bufferReadings(levels);
  client.state.buffered = readings.buffered;
  rows.set("row-0", { id: "row-0", text: "renamed" });
  hub.changed("items", ["row-0"]);
  await healthy.barrier();
  assert.equal(collectionChanges(healthy.messages.slice(healthyBefore)).length, 1);
  return { client, before, readings };
}

export const syncHubCases: readonly { readonly name: string; run(): Promise<unknown> }[] = [
  {
    name: "hub log reset: a reset sends no more rows than the subscriber limit",
    async run() {
      const { log, calls } = resettingLog("messages", 1_500);
      const { hub, connect, errors } = createHub([], [log]);
      const client = connect();
      client.subscribeLog("messages:thread-1", "old-cursor", 10);
      await client.barrier();
      hub.changedLog("messages");
      await client.barrier();
      const resets = logChanges(client.messages).filter((change) => change.reset);
      assert.equal(resets.length, 2);
      for (const reset of resets) assert.ok(reset.rows.length <= 10);
      assert.deepEqual(calls.latest, [10, 10]);
      assert.deepEqual(errors, []);
      return { resets: resets.length, latest: calls.latest };
    },
  },
  {
    name: "hub log reset: one latest window for the subscribers of one viewer and limit",
    async run() {
      const { log, calls } = resettingLog("messages", 1_500);
      const { hub, connect, errors } = createHub([], [log]);
      const first = connect();
      const second = connect();
      const other = connect();
      first.subscribeLog("messages:thread-1", null, 10);
      second.subscribeLog("messages:thread-1", "old-cursor", 10);
      other.subscribeLog("messages:thread-1", null, 25);
      await first.barrier();
      assert.deepEqual([...calls.latest].sort(), [10, 25]);
      hub.changedLog("messages");
      await first.barrier();
      await other.barrier();
      assert.deepEqual([...calls.latest].sort(), [10, 10, 25, 25]);
      assert.equal(logChanges(second.messages).filter((change) => change.reset).length, 2);
      assert.ok(logChanges(other.messages).every((change) => change.rows.length <= 25));
      assert.deepEqual(errors, []);
      return { latest: [...calls.latest].sort() };
    },
  },
  {
    name: "hub subscribe: one collection read for the subscribers of one viewer in one turn",
    async run() {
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
      assert.equal(calls.read, 2);
      assert.deepEqual(
        collectionChanges(second.messages)[0]?.upserts.map((upsert) => upsert.key),
        ["a"],
      );
      return { reads: calls.read };
    },
  },
  {
    name: "hub subscribe: the hub reads again after a change or a later turn",
    async run() {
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
      assert.equal(calls.read, 2);
      assert.deepEqual(
        collectionChanges(second.messages)[0]?.upserts.map((upsert) => upsert.key),
        ["a", "b"],
      );
      third.subscribe("items");
      await third.barrier();
      assert.equal(calls.read, 3);
      return { reads: calls.read };
    },
  },
  {
    name: "hub refresh: a keyed change reads only those keys and sends their upserts and deletes",
    async run() {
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
      assert.equal(calls.read, 1);
      assert.deepEqual(calls.readKeys, [["a", "b", "d"]]);
      const [change] = collectionChanges(client.messages.slice(before));
      assert.deepEqual(
        change?.upserts.map((upsert) => [upsert.key, upsert.value]),
        [
          ["a", { id: "a", name: "renamed" }],
          ["d", { id: "d", name: "fourth" }],
        ],
      );
      assert.deepEqual(change?.deletes, ["b"]);
      assert.deepEqual(errors, []);
      return { readKeys: calls.readKeys };
    },
  },
  {
    name: "hub refresh: a change with no keys reads the whole collection",
    async run() {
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
      assert.equal(calls.read, 2);
      assert.deepEqual(calls.readKeys, []);
      assert.deepEqual(collectionChanges(client.messages).at(-1)?.deletes, ["a"]);
      return { reads: calls.read };
    },
  },
  {
    name: "hub slow client: every chunk of one response is sent when the buffer passes the hard mark during it",
    async run() {
      const { collection } = tableCollection("items", largeRows());
      const { connect } = createHub([collection]);
      const fast = connect();
      const healthy = connect();
      fast.state.buffered = (sent) => (sent > 0 ? SYNC_STALLED_CLIENT_BYTES + 1 : 0);
      fast.subscribe("items");
      healthy.subscribe("items");
      await healthy.barrier();
      const fastChanges = collectionChanges(fast.messages);
      assert.ok(fastChanges.length > 1);
      assert.deepEqual(fastChanges, collectionChanges(healthy.messages));
      assert.equal(fastChanges.at(-1)?.synced, true);
      assert.equal(fast.state.closed, false);
      return { chunks: fastChanges.length };
    },
  },
  {
    name: "hub slow client: a 20 MiB buffer that stays at 20 MiB for the drain check closes the client",
    async run() {
      const { client, before, readings } = await liveChangeWithBuffer([20 * MIB]);
      assert.equal(client.state.closed, false);
      await client.closed;
      assert.equal(client.messages.length, before);
      return { reads: readings.reads.map((level) => level / MIB) };
    },
  },
  {
    name: "hub slow client: a 20 MiB buffer that drops to 18 MiB in 100 ms stays open and gets the held change",
    async run() {
      const { client, before, readings } = await liveChangeWithBuffer([20 * MIB, 18 * MIB, 17 * MIB, 0]);
      await client.sent((messages) => collectionChanges(messages.slice(before)).length > 0);
      assert.equal(client.state.closed, false);
      assert.deepEqual(readings.reads.slice(0, 4), [20 * MIB, 18 * MIB, 17 * MIB, 0]);
      const [held] = collectionChanges(client.messages.slice(before));
      assert.deepEqual(
        held?.upserts.map((upsert) => [upsert.key, upsert.value]),
        [["row-0", { id: "row-0", text: "renamed" }]],
      );
      return { reads: readings.reads.map((level) => level / MIB) };
    },
  },
  {
    name: "hub slow client: a subscribe that adds 15 MiB after a 6 MiB soft hold resets the drain mark to 21 MiB",
    async run() {
      const rows = largeRows();
      const { collection } = tableCollection("items", rows);
      const other = tableCollection("other", largeRows());
      const { hub, connect } = createHub([collection, other.collection]);
      const client = connect();
      const healthy = connect();
      client.subscribe("items");
      healthy.subscribe("items");
      await healthy.barrier();
      const before = client.messages.length;
      client.state.buffered = () => 6 * MIB;
      rows.set("row-0", { id: "row-0", text: "renamed" });
      hub.changed("items", ["row-0"]);
      await healthy.barrier();
      assert.equal(client.messages.length, before);
      const subscribeStart = client.messages.length;
      client.state.buffered = (sent) => (sent > subscribeStart ? 21 * MIB : 6 * MIB);
      client.subscribe("other");
      await client.sent((messages) =>
        collectionChanges(messages.slice(subscribeStart)).some(
          (change) => change.collection === "other" && change.synced,
        ),
      );
      const readings = bufferReadings([20 * MIB, 0]);
      client.state.buffered = readings.buffered;
      await client.sent((messages) =>
        collectionChanges(messages.slice(subscribeStart)).some((change) => change.collection === "items"),
      );
      assert.equal(client.state.closed, false);
      assert.deepEqual(readings.reads.slice(0, 2), [20 * MIB, 0]);
      const [held] = collectionChanges(client.messages.slice(subscribeStart)).filter(
        (change) => change.collection === "items",
      );
      assert.deepEqual(
        held?.upserts.map((upsert) => [upsert.key, upsert.value]),
        [["row-0", { id: "row-0", text: "renamed" }]],
      );
      return { reads: readings.reads.map((level) => level / MIB) };
    },
  },
  {
    name: "hub slow client: a draining client that stops draining above the hard mark is closed",
    async run() {
      const { client, before, readings } = await liveChangeWithBuffer([20 * MIB, 18 * MIB]);
      await client.closed;
      assert.equal(client.messages.length, before);
      assert.deepEqual(readings.reads.slice(0, 3), [20 * MIB, 18 * MIB, 18 * MIB]);
      return { reads: readings.reads.map((level) => level / MIB) };
    },
  },
  {
    name: "hub slow client: a second task of one turn runs when the buffer drains before the check",
    async run() {
      const { log } = resettingLog("messages", 2_000);
      const { connect, errors } = createHub([], [log]);
      const fast = connect();
      fast.state.buffered = (sent) => (sent > 0 ? SYNC_STALLED_CLIENT_BYTES : 0);
      fast.subscribeLog("messages:thread-1", null, 1_000);
      fast.subscribeLog("messages:thread-2", null, 1_000);
      assert.ok(logChanges(fast.messages).every((change) => change.log === "messages:thread-1"));
      assert.equal(fast.state.closed, false);
      fast.state.buffered = () => 0;
      await fast.barrier();
      const second = logChanges(fast.messages).filter((change) => change.log === "messages:thread-2");
      assert.equal(second.flatMap((change) => change.rows).length, 1_000);
      assert.equal(second.at(-1)?.synced, true);
      assert.equal(fast.state.closed, false);
      assert.deepEqual(errors, []);
      return { secondChunks: second.length };
    },
  },
  {
    name: "hub slow client: a buffer that stays at the hard mark after a task of one turn closes the client",
    async run() {
      const { log } = resettingLog("messages", 2_000);
      const { connect } = createHub([], [log]);
      const stalled = connect();
      stalled.state.buffered = (sent) => (sent > 0 ? SYNC_STALLED_CLIENT_BYTES : 0);
      stalled.subscribeLog("messages:thread-1", null, 1_000);
      stalled.subscribeLog("messages:thread-2", null, 1_000);
      assert.equal(stalled.state.closed, false);
      await stalled.closed;
      assert.ok(!logChanges(stalled.messages).some((change) => change.log === "messages:thread-2"));
      return { closed: stalled.state.closed };
    },
  },
  {
    name: "hub slow client: live pushes wait above the soft mark and all held changes go after the drain",
    async run() {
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
      assert.equal(slow.messages.length, slowBefore);
      assert.equal(slow.state.closed, false);
      slow.state.buffered = () => 0;
      await slow.sent((messages) => collectionChanges(messages.slice(slowBefore)).length > 0);
      const held = collectionChanges(slow.messages.slice(slowBefore));
      assert.equal(held.length, 1);
      assert.deepEqual(
        held[0]?.upserts.map((upsert) => [upsert.key, upsert.value]),
        [["a", { id: "a", name: "renamed" }]],
      );
      assert.deepEqual(held[0]?.deletes, ["b"]);
      assert.equal(slow.state.closed, false);
      return { held: held.length };
    },
  },
  {
    name: "hub slow client: held live pushes go before a barrier answer above the soft mark",
    async run() {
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
      assert.deepEqual(
        after.map((message) => message.type),
        ["sync-changes", "sync-barrier"],
      );
      assert.deepEqual(collectionChanges(after)[0]?.upserts[0]?.value, { id: "a", name: "renamed" });
      assert.equal(slow.state.closed, false);
      return { order: after.map((message) => message.type) };
    },
  },
];

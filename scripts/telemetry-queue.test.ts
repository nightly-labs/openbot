import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  openPanelTransport,
  parseRetryAfterMs,
  ReportQueue,
  type ReportStorage,
  type ReportTransportOutcome,
} from "@openbot/telemetry";
import { fileReportStorage } from "@openbot/telemetry/node";
import { Effect } from "effect";
import { afterEach, describe, expect, it, vi } from "vitest";

const CONTEXT = {
  surface: "desktop_host" as const,
  platform: "darwin" as const,
  app_version: "1.0.0",
  event_schema_version: 1,
};

const PROPS = {
  operation: "turn" as const,
  source: "system" as const,
  severity: "error" as const,
  presentation: "banner" as const,
  cause_code: "network" as const,
};

const TEST_IDS = [
  "00000000-0000-0000-0000-000000000001",
  "00000000-0000-0000-0000-000000000002",
  "00000000-0000-0000-0000-000000000003",
];

function memoryStorage() {
  let value: unknown = null;
  let reads = 0;
  let writes = 0;
  let clears = 0;
  const storage: ReportStorage = {
    read: () =>
      Effect.sync(() => {
        reads += 1;
        return value;
      }),
    write: (next) =>
      Effect.sync(() => {
        writes += 1;
        value = structuredClone(next);
      }),
    clear: () =>
      Effect.sync(() => {
        clears += 1;
        value = null;
      }),
  };
  return {
    storage,
    counts: () => ({ reads, writes, clears }),
    snapshot: () => value,
  };
}

describe("telemetry queue and transport backoff", () => {
  let directory = "";

  afterEach(async () => {
    vi.useRealTimers();
    if (directory) {
      await rm(directory, { recursive: true, force: true });
      directory = "";
    }
  });

  it("parses Retry-After seconds and HTTP-date headers", () => {
    const now = Date.UTC(2026, 10, 28, 12, 0, 0);
    expect(parseRetryAfterMs("45", now)).toBe(45_000);
    expect(parseRetryAfterMs("0", now)).toBe(0);
    expect(parseRetryAfterMs("Sat, 28 Nov 2026 12:02:00 GMT", now)).toBe(120_000);
    expect(parseRetryAfterMs("999999", now)).toBe(3_600_000);
    expect(parseRetryAfterMs("not-a-date", now)).toBeUndefined();
    expect(parseRetryAfterMs(null, now)).toBeUndefined();
  });

  it("returns throttled retryAfterMs from openPanelTransport on 429 and 503", async () => {
    const now = Date.UTC(2026, 10, 28, 12, 0, 0);
    const transport = openPanelTransport({
      clientId: "client-1",
      now: () => now,
      fetch: async () => new Response(null, { status: 429, headers: { "Retry-After": "30" } }),
    });
    const report = {
      ...CONTEXT,
      id: "r1",
      timestamp: new Date(now).toISOString(),
      profileId: "user-1",
      name: "notification_shown" as const,
      properties: PROPS,
    };
    const outcome = await Effect.runPromise(transport(report, new AbortController().signal));
    expect(outcome).toEqual({ accepted: false, throttled: true, retryAfterMs: 30_000 });

    const serviceUnavailable = openPanelTransport({
      clientId: "client-1",
      now: () => now,
      fetch: async () => new Response(null, { status: 503 }),
    });
    expect(await Effect.runPromise(serviceUnavailable(report, new AbortController().signal))).toEqual({
      accepted: false,
      throttled: true,
    });
  });

  it("honors Retry-After with jitter and avoids redundant writes during batch flush", async () => {
    vi.useFakeTimers();
    const store = memoryStorage();
    let mode: ReportTransportOutcome = { accepted: false, throttled: true, retryAfterMs: 30_000 };
    const sent: string[] = [];
    let counter = 0;

    const queue = new ReportQueue(
      store.storage,
      (report) =>
        Effect.sync(() => {
          sent.push(report.id);
          return mode;
        }),
      CONTEXT,
      Date.now,
      () => 0.5,
      () => TEST_IDS[counter++] ?? crypto.randomUUID(),
      { batchLimit: 2, flushPaceMs: 1_000, persistDebounceMs: 250 },
    );

    await Effect.runPromise(queue.configure(true, "user-1"));
    expect(store.counts().writes).toBe(0);

    await Effect.runPromise(queue.record("notification_shown", PROPS));
    await Effect.runPromise(queue.record("notification_shown", PROPS));
    await Effect.runPromise(queue.record("notification_shown", PROPS));
    expect(store.counts().writes).toBe(0);

    await vi.advanceTimersByTimeAsync(250);
    expect(sent).toEqual([TEST_IDS[0]]);
    expect(store.counts().writes).toBe(1);

    mode = { accepted: true };
    await vi.advanceTimersByTimeAsync(44_999);
    expect(sent).toEqual([TEST_IDS[0]]);

    await vi.advanceTimersByTimeAsync(1);
    expect(sent).toEqual([TEST_IDS[0], TEST_IDS[1], TEST_IDS[2]]);
    expect(store.counts().writes).toBe(2);

    await vi.advanceTimersByTimeAsync(999);
    expect(sent).toEqual([TEST_IDS[0], TEST_IDS[1], TEST_IDS[2]]);

    await vi.advanceTimersByTimeAsync(1);
    expect(sent).toEqual([TEST_IDS[0], TEST_IDS[1], TEST_IDS[2], TEST_IDS[0]]);
    expect(store.counts().writes).toBe(3);

    await Effect.runPromise(queue.close());
  });

  it("persists and clears fileReportStorage cleanly on disk", async () => {
    directory = await mkdtemp(join(tmpdir(), "openbot-telemetry-"));
    const path = join(directory, "reports.json");
    const storage = fileReportStorage(path);
    await Effect.runPromise(storage.write({ version: 1, profileId: "u1", reports: [] }));
    expect(JSON.parse(await readFile(path, "utf8"))).toEqual({ version: 1, profileId: "u1", reports: [] });
    await Effect.runPromise(storage.clear?.() ?? Effect.void);
    expect(await Effect.runPromise(storage.read())).toBeNull();
  });

  it("retains reports recorded while flush transport or storage.write is in flight with storage.acquire", async () => {
    let value: unknown = null;
    const firstTransportStarted = Promise.withResolvers<void>();
    const releaseFirstTransport = Promise.withResolvers<void>();
    const firstWriteStarted = Promise.withResolvers<void>();
    const releaseFirstWrite = Promise.withResolvers<void>();
    let writes = 0;
    const storage: ReportStorage = {
      acquire: () => Effect.succeed(() => undefined),
      read: () => Effect.sync(() => structuredClone(value)),
      write: (next) =>
        Effect.promise(async () => {
          writes += 1;
          if (writes === 1) {
            firstWriteStarted.resolve();
            await releaseFirstWrite.promise;
          }
          value = structuredClone(next);
        }),
    };

    const sent: string[] = [];
    let counter = 0;
    const queue = new ReportQueue(
      storage,
      (report) =>
        Effect.promise(async () => {
          sent.push(report.id);
          if (sent.length === 1) {
            firstTransportStarted.resolve();
            await releaseFirstTransport.promise;
          }
          return { accepted: true };
        }),
      CONTEXT,
      Date.now,
      () => 0,
      () => TEST_IDS[counter++] ?? crypto.randomUUID(),
      { batchLimit: 10, flushPaceMs: 0, persistDebounceMs: 0 },
    );

    await Effect.runPromise(queue.configure(true, "user-1"));
    await Effect.runPromise(queue.record("notification_shown", PROPS));
    await firstTransportStarted.promise;

    await Effect.runPromise(queue.record("notification_shown", PROPS));
    releaseFirstTransport.resolve();
    await firstWriteStarted.promise;

    await Effect.runPromise(queue.record("notification_shown", PROPS));
    releaseFirstWrite.resolve();

    await vi.waitFor(() => {
      expect(sent).toEqual([TEST_IDS[0], TEST_IDS[1], TEST_IDS[2]]);
    });
    await Effect.runPromise(queue.close());
  });
});

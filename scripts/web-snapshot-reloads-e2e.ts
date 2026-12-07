import assert from "node:assert/strict";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { TEAM_PROTOCOL_V2_CHANNELS } from "@openbot/contracts/team-protocol/v2";
import { createOpenBotLogger } from "@openbot/logging";
import type { RemoteRequestRecord } from "@openbot/team-client/sync-profile";
import { chromium, type Page } from "playwright-core";
import { argument, WAIT_MS } from "./channel-e2e-support";
import { instrumentRemotePeer, MARK_PREFIX, pageNow, settleNetwork, signInDevHost } from "./remote-perf-support";

const NAME = "web-snapshot-reloads";
const ROOT = resolve(import.meta.dirname, "..");
const logger = createOpenBotLogger(NAME);

const label = argument("label") ?? "baseline";
assert.match(label, /^\w[\w.-]*$/, "--label takes a folder name, not a path.");
const snapshots = Number(argument("snapshots") ?? "20");
assert.ok(Number.isInteger(snapshots) && snapshots >= 1, "--snapshots takes a whole number, 1 or more.");
const api = (argument("api") ?? "http://localhost:3100").replace(/\/$/, "");
const browserExecutable = argument("browser-executable");
const SNAPSHOT_REQUEST_GAP_MS = 1_500;
const OUT = resolve(ROOT, ".openbot-build", NAME, label);
const SESSION = resolve(ROOT, ".openbot-build", NAME, "dev-host-session.json");

declare global {
  interface Window {
    __snapshotProbe?: { channel: RTCDataChannel | null; received: number };
  }
}

async function probeEventChannel(page: Page): Promise<void> {
  await page.addInitScript((label: string) => {
    const probe: NonNullable<Window["__snapshotProbe"]> = { channel: null, received: 0 };
    window.__snapshotProbe = probe;
    const create = RTCPeerConnection.prototype.createDataChannel;
    RTCPeerConnection.prototype.createDataChannel = function (
      this: RTCPeerConnection,
      name: string,
      options?: RTCDataChannelInit,
    ) {
      const channel = create.call(this, name, options);
      if (name === label) {
        probe.channel = channel;
        const decoder = new TextDecoder();
        channel.addEventListener("message", (event: MessageEvent) => {
          const text =
            typeof event.data === "string"
              ? event.data
              : event.data instanceof ArrayBuffer
                ? decoder.decode(event.data)
                : "";
          if (text.includes("runtime-snapshot")) probe.received += 1;
        });
      }
      return channel;
    };
  }, TEAM_PROTOCOL_V2_CHANNELS.events);
}

function received(page: Page): Promise<number> {
  return page.evaluate(() => window.__snapshotProbe?.received ?? 0);
}

async function requestSnapshot(page: Page): Promise<void> {
  const before = await received(page);
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const sent = await page.evaluate(() => {
      const channel = window.__snapshotProbe?.channel;
      if (channel?.readyState !== "open") return false;
      channel.send(
        JSON.stringify({ version: 2, type: "event-control", control: { type: "runtime-snapshot-request" } }),
      );
      return true;
    });
    assert.ok(sent, "The events channel of the web client is not open.");
    const answered = await page
      .waitForFunction((count) => (window.__snapshotProbe?.received ?? 0) > count, before, {
        timeout: SNAPSHOT_REQUEST_GAP_MS,
        polling: 50,
      })
      .then(() => true)
      .catch(() => false);
    if (answered) return;
    assert.ok(Date.now() < deadline, "The host sent no runtime snapshot.");
  }
}

function byRoute(records: RemoteRequestRecord[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const record of records) {
    const key = `${record.method} ${record.route}`;
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return Object.fromEntries(Object.entries(counts).sort(([, a], [, b]) => b - a));
}

async function reconnect(page: Page): Promise<RemoteRequestRecord[]> {
  const before = await received(page);
  const from = await pageNow(page);
  await page.evaluate(() => {
    for (const peer of window.__syncPerfPeers ?? []) peer.close();
  });
  await page.waitForFunction((count) => (window.__snapshotProbe?.received ?? 0) > count, before, {
    timeout: WAIT_MS,
    polling: 100,
  });
  return settleNetwork(page, from);
}

async function main(): Promise<void> {
  const browser = await chromium.launch(
    browserExecutable ? { executablePath: browserExecutable } : { channel: "chrome" },
  );
  try {
    const saved = existsSync(SESSION);
    const context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      ...(saved ? { storageState: SESSION } : {}),
    });
    await instrumentRemotePeer(context, 0);
    const page = await context.newPage();
    await probeEventChannel(page);
    if (saved) await page.goto(`${api}/app`);
    else await signInDevHost(page, api, OUT);
    await page.waitForFunction(
      (names) => names.every((name) => performance.getEntriesByName(name).length > 0),
      [`${MARK_PREFIX}workspace-ready`, `${MARK_PREFIX}panels-ready`],
      { timeout: WAIT_MS, polling: 250 },
    );
    if (!saved) {
      mkdirSync(resolve(SESSION, ".."), { recursive: true });
      await context.storageState({ path: SESSION });
    }
    const connected = await pageNow(page);
    const connectRequests = await settleNetwork(page, 0);
    logger.info(`The web client is idle after ${connectRequests.length} requests.`);
    const from = await pageNow(page);
    for (let index = 0; index < snapshots; index += 1) await requestSnapshot(page);
    const records = await settleNetwork(page, from);
    const reconnectRequests = await reconnect(page);
    const report = {
      label,
      snapshots,
      snapshotsReceived: await received(page),
      connectedAt: connected,
      connectRequests: connectRequests.length,
      connectRoutes: byRoute(connectRequests),
      requests: records.length,
      requestsPerSnapshot: records.length / snapshots,
      requestBytes: records.reduce((sum, record) => sum + record.requestBytes, 0),
      responseBytes: records.reduce((sum, record) => sum + record.responseBytes, 0),
      routes: byRoute(records),
      reconnectRoutes: byRoute(reconnectRequests),
    };
    mkdirSync(OUT, { recursive: true });
    writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
    logger.info(
      `${snapshots} snapshots: ${records.length} host requests (${report.requestsPerSnapshot.toFixed(2)} each). Report: ${resolve(OUT, "report.json")}`,
    );
  } finally {
    await browser.close();
  }
}

await main();

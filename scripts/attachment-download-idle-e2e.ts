import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { EventEmitter } from "node:events";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import {
  decodeTeamProtocolV2FileControlFrame,
  encodeTeamProtocolV2FileChunk,
  encodeTeamProtocolV2Frame,
} from "@openbot/contracts/team-protocol/v2";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { createRemoteFileReceiver } from "../packages/team-client/src/file-download";
import type { TeamWebRtcBridge } from "../src/main/team-webrtc-bridge";
import { TeamWebRtcFileTransfer } from "../src/main/team-webrtc-file-transfer";

type BridgeEvents = TeamWebRtcBridge extends EventEmitter<infer Events> ? Events : never;
const directory = await mkdtemp(join(tmpdir(), "openbot-download-idle-"));
const bytes = randomBytes(96 * 1024);
const half = bytes.length / 2;
const digest = createHash("sha256").update(bytes).digest("hex");
const openFrame = (id: string) =>
  encodeTeamProtocolV2Frame(
    {
      version: 2,
      type: "file-open",
      transferId: id,
      requestId: id,
      size: bytes.length,
      name: "test.zip",
      mimeType: "application/zip",
      sha256: digest,
    },
    true,
  );
const chunk = (id: string, offset: number) =>
  new Uint8Array(
    encodeTeamProtocolV2FileChunk({
      transferId: id,
      offset,
      bytes: bytes.subarray(offset, offset + half),
    }),
  ).buffer;

class Link extends EventEmitter<BridgeEvents> {
  readonly cancelled: string[] = [];
  readonly held: string[] = [];
  readonly sendFrame = (data: string) =>
    Effect.sync(() => {
      const frame = decodeTeamProtocolV2FileControlFrame(data);
      if (frame.type === "file-cancel") this.cancelled.push(frame.transferId);
      if (frame.type === "file-ack" && frame.transferId === "first") this.held.push(frame.transferId);
    });
  readonly send: TeamWebRtcBridge["send"] = (_peerId, _channel, data) =>
    typeof data === "string" ? this.sendFrame(data) : Effect.void;
  readonly disconnectPeer: TeamWebRtcBridge["disconnectPeer"] = () => Effect.void;
}

async function exercise(surface: "desktop" | "web") {
  const link = new Link();
  const pending = new Set<string>();
  const progress = new Map<string, number[]>();
  const started = new Map<string, number>();
  const timeouts = new Map<string, number>();
  const expired = Promise.withResolvers<void>();
  function onTimeout(id: string) {
    const start = started.get(id);
    assert.ok(start !== undefined);
    timeouts.set(id, Math.round(performance.now() - start));
    pending.delete(id);
    if (timeouts.size === 3) expired.resolve();
  }
  const desktop = new TeamWebRtcFileTransfer(link, directory, undefined, undefined, (_, id) => pending.has(id));
  desktop.setPeerAuthenticated("host", true);
  let paused = false;
  const web = createRemoteFileReceiver(
    link.sendFrame,
    (id) => pending.has(id),
    () => null,
    (id, cancel) => {
      assert.ok(id);
      Effect.runSync(cancel);
      onTimeout(id);
    },
    () => paused,
  );
  const releases = new Map<string, (answered: string | null) => void>();
  const watch = (id: string) => {
    pending.add(id);
    started.set(id, performance.now());
    const events: number[] = [];
    progress.set(id, events);
    const report = (received: number) => events.push(received);
    if (surface === "web") {
      releases.set(id, web.watch(bytes.length, report, id));
      return;
    }
    const active = desktop.watchIncoming("host", id, bytes.length, report);
    const abort = new AbortController();
    releases.set(id, (answer) => {
      abort.abort();
      active.end(answer);
    });
    void Effect.runPromise(
      active.stalled.pipe(
        Effect.catch((error) =>
          Effect.gen(function* () {
            assert.ok(error.cause instanceof Error);
            assert.equal(error.cause.message, sourceText("error.remote.downloadTimeout"));
            yield* active.stop;
            onTimeout(id);
          }),
        ),
      ),
      { signal: abort.signal },
    ).catch((error) => {
      if (!abort.signal.aborted) expired.reject(error);
    });
  };
  async function deliver(data: string | ArrayBuffer) {
    if (surface === "web") await Effect.runPromise(web.receive(data, true));
    else link.emit("data", "host", "files", data);
  }
  async function finish(id: string) {
    await deliver(chunk(id, half));
    await deliver(encodeTeamProtocolV2Frame({ version: 2, type: "file-complete", transferId: id }));
    const saved =
      surface === "web"
        ? Buffer.from((await Effect.runPromise(web.take(id))).base64, "base64")
        : Buffer.from((await Effect.runPromise(desktop.consume("host", id))).bytes);
    assert.deepEqual(saved, bytes);
    releases.get(id)?.(id);
    releases.delete(id);
    pending.delete(id);
  }
  try {
    watch("paused");
    await deliver(openFrame("paused"));
    await delay(5_000);
    watch("missing");
    watch("first");
    watch("middle");
    watch("slow");
    await deliver(openFrame("middle"));
    await deliver(openFrame("first"));
    await deliver(chunk("middle", 0));
    await deliver(openFrame("slow"));
    await delay(5_000);
    await deliver(openFrame("middle"));
    await deliver(chunk("middle", 0));
    await deliver(chunk("slow", 0));
    await delay(1_000);
    paused = true;
    desktop.setPeerAuthenticated("host", false);
    await delay(51_000);
    paused = false;
    desktop.setPeerAuthenticated("host", true);
    const limit = setTimeout(() => expired.reject(new Error("Missing timeout")), 8_000);
    await expired.promise.finally(() => clearTimeout(limit));
    assert.deepEqual(progress.get("first"), [0]);
    assert.deepEqual(progress.get("middle"), [0, half]);
    assert.deepEqual(progress.get("missing"), []);
    assert.deepEqual(link.held, ["first"]);
    assert.deepEqual(link.cancelled.sort(), ["first", "middle"]);
    for (const ms of timeouts.values()) assert.ok(ms >= 59_900 && ms < 64_000);
    watch("retry");
    await deliver(openFrame("retry"));
    await deliver(chunk("retry", 0));
    await finish("retry");
    await finish("slow");
    await deliver(chunk("paused", 0));
    await finish("paused");
    return {
      surface,
      timeouts: Object.fromEntries(timeouts),
      cancelled: link.cancelled,
      progress: Object.fromEntries(progress),
    };
  } finally {
    for (const release of releases.values()) release(null);
    web.clear();
    await Effect.runPromise(desktop.stop());
  }
}

try {
  const report = await Promise.all([exercise("desktop"), exercise("web")]);
  const out = join(process.cwd(), ".openbot-build");
  await mkdir(out, { recursive: true });
  await writeFile(join(out, "attachment-download-idle.json"), JSON.stringify(report, null, 2));
  process.stdout.write(JSON.stringify(report));
} finally {
  await rm(directory, { recursive: true, force: true });
}

#!/usr/bin/env bun
import { EventEmitter } from "node:events";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { decodeTeamProtocolV2FileControlFrame } from "@openbot/contracts/team-protocol/v2";
import { Effect } from "effect";
import { createRemoteFileReceiver } from "../packages/team-client/src/file-download";
import type { TeamWebRtcBridge } from "../src/main/team-webrtc-bridge";
import { TeamWebRtcFileTransfer } from "../src/main/team-webrtc-file-transfer";

type BridgeEvents = TeamWebRtcBridge extends EventEmitter<infer Events> ? Events : never;

const PEER = "phone";
const REQUEST_ID = "attachment-stall-request";
const FILE_BYTES = 300_000;
const STALL_LIMIT_MS = 75_000;
const HOST_STOP_LIMIT_MS = 5_000;
const reportDirectory = join(process.cwd(), ".openbot-build", "attachment-download-stall");

class StalledLink extends EventEmitter<BridgeEvents> {
  readonly held: (string | ArrayBuffer)[] = [];
  opened = false;
  deliver: (data: string) => Promise<void> = async () => {};
  readonly send: TeamWebRtcBridge["send"] = (_peerId, _channel, data) =>
    Effect.promise(async () => {
      if (this.opened || typeof data !== "string") {
        this.held.push(data);
        return;
      }
      this.opened = decodeTeamProtocolV2FileControlFrame(data).type === "file-open";
      await this.deliver(data);
    });
  readonly disconnectPeer: TeamWebRtcBridge["disconnectPeer"] = () => Effect.void;
}

function withLimit<T>(promise: Promise<T>, limitMs: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} did not happen within ${limitMs} ms`)), limitMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

async function main() {
  const directory = mkdtempSync(join(tmpdir(), "attachment-download-stall-"));
  const link = new StalledLink();
  const phoneFrames: string[] = [];
  const toHost = (data: string) =>
    Effect.sync(() => {
      phoneFrames.push(decodeTeamProtocolV2FileControlFrame(data).type);
      link.emit("data", PEER, "files", data);
    });

  let markStalled: (value: { requestId: string | undefined; at: number }) => void = () => undefined;
  const stalledCall = new Promise<{ requestId: string | undefined; at: number }>((resolve) => {
    markStalled = resolve;
  });
  let cancelSent: Promise<void> = Promise.resolve();
  const receiver = createRemoteFileReceiver(
    toHost,
    (requestId) => requestId === REQUEST_ID,
    () => null,
    (requestId, cancel) => {
      cancelSent = Effect.runPromise(cancel);
      markStalled({ requestId, at: Date.now() });
    },
    () => false,
  );
  link.deliver = (data) => Effect.runPromise(Effect.asVoid(receiver.receive(data, true)));
  const progress: number[] = [];
  const stopWatch = receiver.watch(FILE_BYTES, (received) => progress.push(received), REQUEST_ID);

  const host = new TeamWebRtcFileTransfer(link, join(directory, "spool"));
  host.setPeerAuthenticated(PEER, true);
  const started = Date.now();
  const hostSend = Effect.runPromise(
    Effect.result(
      host.sendStream(PEER, {
        name: "clip.mp4",
        mimeType: "video/mp4",
        body: [new Uint8Array(FILE_BYTES)],
        expectedSize: FILE_BYTES,
        requestId: REQUEST_ID,
      }),
    ),
  ).then((result) => ({ result: String(result).slice(0, 240), at: Date.now() }));

  const stalled = await withLimit(stalledCall, STALL_LIMIT_MS, "The phone stall timer");
  await cancelSent;
  const hostEnd = await withLimit(hostSend, HOST_STOP_LIMIT_MS, "The host stop after file-cancel");
  const cancelsBeforeLateFrames = phoneFrames.filter((type) => type === "file-cancel").length;
  for (const frame of link.held) await Effect.runPromise(receiver.receive(frame, true));
  const cancelsAfterLateFrames = phoneFrames.filter((type) => type === "file-cancel").length;
  stopWatch();
  await Effect.runPromise(host.stop());
  rmSync(directory, { recursive: true, force: true });

  const checks = {
    progressShowedZero: progress[0] === 0,
    stallNamedTheRequest: stalled.requestId === REQUEST_ID,
    hostStoppedAfterCancel: hostEnd.result.startsWith("failure"),
    oneCancelOnly: cancelsBeforeLateFrames === 1 && cancelsAfterLateFrames === 1,
  };
  const report = {
    fileBytes: FILE_BYTES,
    progress,
    stallAfterMs: stalled.at - started,
    hostStoppedAfterStallMs: hostEnd.at - stalled.at,
    hostResult: hostEnd.result,
    heldFrames: link.held.length,
    phoneFrames,
    checks,
    passed: Object.values(checks).every(Boolean),
  };
  mkdirSync(reportDirectory, { recursive: true });
  writeFileSync(join(reportDirectory, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  process.exit(report.passed ? 0 : 1);
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
});

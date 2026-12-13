import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { EventEmitter } from "node:events";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { decodeTeamProtocolV2FileControlFrame, encodeTeamProtocolV2Frame } from "@openbot/contracts/team-protocol/v2";
import { Effect, Result } from "effect";
import { createRemoteFileReceiver } from "../packages/team-client/src/file-download";
import { MOBILE_ATTACHMENT_BYTES } from "../packages/team-client/src/file-upload";
import { RemoteWorkflowError } from "../src/main/remote-service-effects";
import type { TeamWebRtcBridge } from "../src/main/team-webrtc-bridge";
import { TeamWebRtcFileTransfer } from "../src/main/team-webrtc-file-transfer";

type BridgeEvents = TeamWebRtcBridge extends EventEmitter<infer Events> ? Events : never;

const FILE_BYTES = MOBILE_ATTACHMENT_BYTES + 512 * 1024;
const MIME_TYPE = "application/pdf";
const PHONE = "phone";
const STALE_REQUEST = "request-stale";
const RETRY_REQUEST = "request-retry";
const OLD_HOST_REQUEST = "request-old-host";
const RESUMED_REQUEST = "request-resumed";
const STOPPED_REQUEST = "request-stopped";
const REPEATED_RESUMED_CHUNK = 5;
const FAILED_RESUMED_CHUNK = 10;
const HOST_RESUME_MILLISECONDS = 30_000;

interface StaleDownloadReport {
  status: "failed" | "passed";
  fileBytes: number;
  staleOpensSent: number;
  staleResult: string | null;
  retryResult: string | null;
  retryBytesEqual: boolean;
  progressBeforeRetry: number;
  oldHostResult: string | null;
  oldHostBytesEqual: boolean;
  resumedOpensSent: number;
  resumedResult: string | null;
  resumedBytesEqual: boolean;
  stoppedResult: string | null;
  phoneErrors: string[];
  error?: string;
}

const report: StaleDownloadReport = {
  status: "failed",
  fileBytes: FILE_BYTES,
  staleOpensSent: 0,
  staleResult: null,
  retryResult: null,
  retryBytesEqual: false,
  progressBeforeRetry: 0,
  oldHostResult: null,
  oldHostBytesEqual: false,
  resumedOpensSent: 0,
  resumedResult: null,
  resumedBytesEqual: false,
  stoppedResult: null,
  phoneErrors: [],
};

class HostBridge extends EventEmitter<BridgeEvents> {
  deliver: (data: string | ArrayBuffer) => void = () => {};
  chunkFate: () => "deliver" | "refuse" | "repeat" = () => "deliver";
  readonly send: TeamWebRtcBridge["send"] = (_peerId, _channel, data) => {
    const fate = typeof data === "string" ? "deliver" : this.chunkFate();
    if (fate === "refuse")
      return Effect.fail(new RemoteWorkflowError({ cause: new Error("The channel did not take the frame.") }));
    return Effect.sync(() => {
      this.deliver(data);
      if (fate === "repeat") this.deliver(data);
    });
  };
  readonly disconnectPeer: TeamWebRtcBridge["disconnectPeer"] = () => Effect.void;
}

const directory = await mkdtemp(join(tmpdir(), "openbot-webrtc-stale-download-"));
const bridge = new HostBridge();
const host = new TeamWebRtcFileTransfer(bridge, join(directory, "host"), HOST_RESUME_MILLISECONDS);
const pendingRequests = new Set<string>();
const phone = createRemoteFileReceiver(
  (data) => Effect.sync(() => queueMicrotask(() => bridge.emit("data", PHONE, "files", data))),
  (requestId) => pendingRequests.has(requestId),
);

let phoneAway = false;
let phoneQueue: Promise<void> = Promise.resolve();
const staleOpenWaiters: (() => void)[] = [];
bridge.deliver = (data) => {
  if (typeof data === "string") {
    const frame = decodeTeamProtocolV2FileControlFrame(data);
    if (frame.type === "file-open" && frame.name === "stale.pdf") {
      report.staleOpensSent += 1;
      for (const wake of staleOpenWaiters.splice(0)) wake();
    }
    if (frame.type === "file-open" && frame.name === "resumed.pdf") report.resumedOpensSent += 1;
  }
  if (phoneAway) return;
  phoneQueue = phoneQueue.then(() =>
    Effect.runPromise(phone.receive(data, true)).then(
      () => undefined,
      (error: unknown) => {
        report.phoneErrors.push(error instanceof Error ? error.message : String(error));
      },
    ),
  );
};
const nextStaleOpen = () => new Promise<void>((resolve) => staleOpenWaiters.push(resolve));

const bytes = new Uint8Array(randomBytes(FILE_BYTES));
const written: string[] = [];
const target = {
  ref: "file:///retry.pdf",
  write: (base64: string, append: boolean) =>
    Effect.sync(() => {
      if (!append) written.length = 0;
      written.push(base64);
    }),
};
const savedBytesEqual = (file: { base64: string } | { file: { size: number } }) =>
  "file" in file && file.file.size === FILE_BYTES && Buffer.from(written.join(""), "base64").equals(Buffer.from(bytes));
const describe = (result: Result.Result<unknown, { cause: unknown }>) =>
  Result.isSuccess(result)
    ? "delivered"
    : result.failure.cause instanceof Error
      ? result.failure.cause.message
      : String(result.failure.cause);

try {
  const fixtures = new URL("../packages/contracts/src/team-protocol/fixtures/v2/", import.meta.url);
  const fixture = JSON.parse(await readFile(new URL("file-open-request-id.json", fixtures), "utf8"));
  const released = JSON.parse(await readFile(new URL("file-open.json", fixtures), "utf8"));
  assert.deepEqual(decodeTeamProtocolV2FileControlFrame(fixture), released);
  assert.deepEqual(decodeTeamProtocolV2FileControlFrame({ ...fixture, requestId: false }), released);
  const correlated = decodeTeamProtocolV2FileControlFrame(fixture, true);
  assert.deepEqual(correlated, fixture);
  assert.deepEqual(JSON.parse(encodeTeamProtocolV2Frame(correlated)), released);
  assert.deepEqual(JSON.parse(encodeTeamProtocolV2Frame(correlated, true)), fixture);
  assert.throws(() => decodeTeamProtocolV2FileControlFrame({ ...fixture, requestId: false }, true));
  host.setPeerAuthenticated(PHONE, true);
  phoneAway = true;
  pendingRequests.add(STALE_REQUEST);
  const releaseStale = phone.allow(FILE_BYTES, MIME_TYPE, undefined, STALE_REQUEST);
  const firstStaleOpen = nextStaleOpen();
  const stale = Effect.runPromise(
    Effect.result(
      host.sendStream(PHONE, {
        name: "stale.pdf",
        mimeType: MIME_TYPE,
        body: [bytes],
        expectedSize: FILE_BYTES,
        requestId: STALE_REQUEST,
      }),
    ),
  );
  await firstStaleOpen;

  host.setPeerAuthenticated(PHONE, false);
  pendingRequests.delete(STALE_REQUEST);
  releaseStale();
  phone.clear();

  phoneAway = false;
  pendingRequests.add(RETRY_REQUEST);
  const releaseRetry = phone.allow(FILE_BYTES, MIME_TYPE, target, RETRY_REQUEST);
  let retryStarted = false;
  const stopWatch = phone.watch(
    FILE_BYTES,
    () => {
      if (!retryStarted) report.progressBeforeRetry += 1;
    },
    RETRY_REQUEST,
  );
  const resentStaleOpen = nextStaleOpen();
  host.setPeerAuthenticated(PHONE, true);
  await resentStaleOpen;
  await phoneQueue;

  retryStarted = true;
  const retry = await Effect.runPromise(
    Effect.result(
      host.sendStream(PHONE, {
        name: "retry.pdf",
        mimeType: MIME_TYPE,
        body: [bytes],
        expectedSize: FILE_BYTES,
        requestId: RETRY_REQUEST,
      }),
    ),
  );
  report.retryResult = describe(retry);
  if (Result.isSuccess(retry)) {
    const file = await Effect.runPromise(phone.take(retry.success.transferId));
    report.retryBytesEqual = savedBytesEqual(file);
  }
  pendingRequests.delete(RETRY_REQUEST);
  releaseRetry();
  stopWatch();
  report.staleResult = describe(await stale);

  written.length = 0;
  pendingRequests.add(OLD_HOST_REQUEST);
  const releaseOldHost = phone.allow(FILE_BYTES, MIME_TYPE, target, OLD_HOST_REQUEST);
  const oldHost = await Effect.runPromise(
    Effect.result(host.sendStream(PHONE, { name: "old-host.pdf", mimeType: MIME_TYPE, body: [bytes] })),
  );
  report.oldHostResult = describe(oldHost);
  if (Result.isSuccess(oldHost))
    report.oldHostBytesEqual = savedBytesEqual(await Effect.runPromise(phone.take(oldHost.success.transferId)));
  pendingRequests.delete(OLD_HOST_REQUEST);
  releaseOldHost();

  written.length = 0;
  pendingRequests.add(RESUMED_REQUEST);
  const releaseResumed = phone.allow(FILE_BYTES, MIME_TYPE, target, RESUMED_REQUEST);
  let resumedChunks = 0;
  bridge.chunkFate = () => {
    resumedChunks += 1;
    if (resumedChunks === REPEATED_RESUMED_CHUNK) return "repeat";
    return resumedChunks === FAILED_RESUMED_CHUNK ? "refuse" : "deliver";
  };
  const resumed = await Effect.runPromise(
    Effect.result(
      host.sendStream(PHONE, {
        name: "resumed.pdf",
        mimeType: MIME_TYPE,
        body: [bytes],
        expectedSize: FILE_BYTES,
        requestId: RESUMED_REQUEST,
      }),
    ),
  );
  bridge.chunkFate = () => "deliver";
  report.resumedResult = describe(resumed);
  if (Result.isSuccess(resumed))
    report.resumedBytesEqual = savedBytesEqual(await Effect.runPromise(phone.take(resumed.success.transferId)));
  pendingRequests.delete(RESUMED_REQUEST);
  releaseResumed();

  written.length = 0;
  pendingRequests.add(STOPPED_REQUEST);
  const releaseStopped = phone.allow(FILE_BYTES, MIME_TYPE, target, STOPPED_REQUEST);
  let stoppedChunks = 0;
  bridge.chunkFate = () => {
    stoppedChunks += 1;
    if (stoppedChunks !== FAILED_RESUMED_CHUNK) return "deliver";
    pendingRequests.delete(STOPPED_REQUEST);
    return "refuse";
  };
  const stopped = await Effect.runPromise(
    Effect.result(
      host.sendStream(PHONE, {
        name: "stopped.pdf",
        mimeType: MIME_TYPE,
        body: [bytes],
        expectedSize: FILE_BYTES,
        requestId: STOPPED_REQUEST,
      }),
    ),
  );
  bridge.chunkFate = () => "deliver";
  report.stoppedResult = describe(stopped);
  releaseStopped();

  assert.ok(report.staleOpensSent >= 2, "The host must send the stale file-open again after the reconnect.");
  assert.equal(report.retryResult, "delivered", "The retried download must not lose its place to the stale one.");
  assert.ok(report.retryBytesEqual, "The phone must save the same bytes for the retried download.");
  assert.equal(
    report.staleResult,
    "The attachment download is no longer active.",
    "The phone must refuse the transfer of a download it stopped.",
  );
  assert.equal(report.progressBeforeRetry, 0, "The stale transfer must not show progress on the retried download.");
  assert.equal(report.oldHostResult, "delivered", "A host that sends no request ID must still deliver.");
  assert.ok(report.oldHostBytesEqual, "The phone must save the same bytes from a host that sends no request ID.");
  assert.ok(report.resumedOpensSent >= 2, "The host must send the file-open again after a failed chunk.");
  assert.equal(report.resumedResult, "delivered", "The phone must resume a transfer that it still has.");
  assert.ok(report.resumedBytesEqual, "The phone must save the same bytes after the resume.");
  assert.equal(
    report.stoppedResult,
    "The attachment download is no longer active.",
    "The phone must not resume a download that it stopped.",
  );
  assert.deepEqual(report.phoneErrors, [], "The phone must not fail a frame.");
  report.status = "passed";
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
  process.stderr.write(`${report.error}\n`);
  process.exitCode = 1;
} finally {
  phone.clear();
  await Effect.runPromise(host.stop());
  await rm(directory, { recursive: true, force: true });
  const artifactDirectory = new URL("../.openbot-build/", import.meta.url);
  await mkdir(artifactDirectory, { recursive: true });
  await writeFile(new URL("webrtc-stale-download-e2e.json", artifactDirectory), `${JSON.stringify(report, null, 2)}\n`);
}
process.stdout.write(`${JSON.stringify(report)}\n`);

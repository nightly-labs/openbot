#!/usr/bin/env bun
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  decodeTeamProtocolV2FileChunk,
  decodeTeamProtocolV2FileControlFrame,
  encodeTeamProtocolV2Frame,
} from "@openbot/contracts/team-protocol/v2";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { createRemoteFileSender } from "../packages/team-client/src/file-upload";

const UPLOAD_IDLE_MS = 60_000;
const FILE_BYTES = 3 * 1024 * 1024;
const reportDirectory = join(process.cwd(), ".openbot-build", "upload-background-stall");

const realSetTimeout = globalThis.setTimeout;
const realClearTimeout = globalThis.clearTimeout;
const stallTimers = new Map<symbol, () => void>();
function stallAwareSetTimeout(handler: () => void, delay?: number, ...rest: unknown[]) {
  if (delay !== UPLOAD_IDLE_MS) return realSetTimeout(handler, delay, ...rest);
  const id = Symbol("stall");
  stallTimers.set(id, handler);
  return id;
}
function stallAwareClearTimeout(id: symbol | Parameters<typeof clearTimeout>[0]) {
  if (typeof id === "symbol") stallTimers.delete(id);
  else realClearTimeout(id);
}
Reflect.set(globalThis, "setTimeout", stallAwareSetTimeout);
Reflect.set(globalThis, "clearTimeout", stallAwareClearTimeout);

function letStallTimePass() {
  const due = [...stallTimers.values()];
  stallTimers.clear();
  for (const handler of due) handler();
  return due.length;
}

class HeldHost {
  readonly bytes = new Uint8Array(randomBytes(FILE_BYTES));
  received = 0;
  completed: Promise<void>;
  #complete: () => void = () => {};
  receive: (data: string) => void = () => {};

  constructor() {
    this.completed = new Promise((resolve) => {
      this.#complete = resolve;
    });
  }

  send = (data: string | ArrayBuffer) =>
    Effect.sync(() => {
      if (typeof data !== "string") {
        const chunk = decodeTeamProtocolV2FileChunk(data);
        this.received = Math.max(this.received, chunk.offset + chunk.bytes.length);
        return;
      }
      const frame = decodeTeamProtocolV2FileControlFrame(data);
      if (frame.type === "file-open") this.ack(frame.transferId, 0);
      if (frame.type === "file-complete") this.#complete();
    });

  ack(transferId: string, receivedThrough: number) {
    this.receive(encodeTeamProtocolV2Frame({ version: 2, type: "file-ack", transferId, receivedThrough }));
  }
}

function uploadThroughHeldHost(transferId: string) {
  const host = new HeldHost();
  const sender = createRemoteFileSender(host.send, () => transferId);
  host.receive = (data) => sender.receive(data);
  const upload = Effect.runPromise(
    Effect.result(
      sender.upload({ name: "video.mp4", mimeType: "video/mp4", base64: "", bytes: host.bytes, maxBytes: FILE_BYTES }),
    ),
  );
  return { host, sender, upload };
}

async function uploadSurvivesBackground() {
  const transferId = "background";
  const { host, sender, upload } = uploadThroughHeldHost(transferId);
  await host.completed;
  assert.equal(stallTimers.size, 1);
  sender.setActive(false);
  assert.equal(stallTimers.size, 0);
  const firedWhileAway = letStallTimePass();
  sender.setActive(true);
  sender.setActive(true);
  assert.equal(stallTimers.size, 1);
  host.ack(transferId, host.received);
  const result = await upload;
  assert.equal(firedWhileAway, 0);
  assert.equal(result._tag, "Success");
  return { firedWhileAway, bytes: host.received, outcome: result._tag };
}

async function foregroundStallStillFails() {
  const { host, upload } = uploadThroughHeldHost("foreground");
  await host.completed;
  const fired = letStallTimePass();
  const result = await upload;
  assert.equal(fired, 1);
  assert.equal(result._tag, "Failure");
  assert.equal(result._tag === "Failure" ? result.failure.message : "", sourceText("error.remote.uploadTimeout"));
  return { fired, outcome: result._tag, message: result._tag === "Failure" ? result.failure.message : null };
}

async function uploadStartedInBackgroundWaitsForReturn() {
  const transferId = "started-away";
  const host = new HeldHost();
  const sender = createRemoteFileSender(host.send, () => transferId);
  host.receive = (data) => sender.receive(data);
  sender.setActive(false);
  const upload = Effect.runPromise(
    Effect.result(sender.upload({ name: "photo.jpg", mimeType: "image/jpeg", base64: "", bytes: host.bytes })),
  );
  await host.completed;
  const firedWhileAway = letStallTimePass();
  sender.setActive(true);
  assert.equal(stallTimers.size, 1);
  host.ack(transferId, host.received);
  const result = await upload;
  assert.equal(firedWhileAway, 0);
  assert.equal(result._tag, "Success");
  return { firedWhileAway, outcome: result._tag };
}

const report = {
  background: await uploadSurvivesBackground(),
  foregroundStall: await foregroundStallStillFails(),
  startedInBackground: await uploadStartedInBackgroundWaitsForReturn(),
};
mkdirSync(reportDirectory, { recursive: true });
writeFileSync(join(reportDirectory, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(report)}\n`);

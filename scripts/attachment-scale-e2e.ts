import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  decodeTeamProtocolV2FileChunk,
  decodeTeamProtocolV2FileControlFrame,
  encodeTeamProtocolV2Frame,
} from "@openbot/contracts/team-protocol/v2";
import { base64ToBytes, bytesToBase64 } from "@openbot/team-client/base64";
import { Effect } from "effect";
import { createRemoteFileSender } from "../packages/team-client/src/file-upload";
import { withTransaction } from "../src/backend/database/sqlite-transaction";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { StorageUsageScanner } from "../src/backend/storage-usage";
import { fileResponse } from "../src/main/file-response";
import { RemoteAttachmentCache } from "../src/main/remote-attachment-cache";

const output = resolve(".openbot-build/attachment-scale");
const messages = 25_000;
const placements = 50_000;
const createdAt = "2026-10-01T00:00:00.000Z";
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9ZlS8AAAAASUVORK5CYII=",
  "base64",
);
const timings: Record<string, number[]> = {};

async function measure<T>(name: string, operation: () => T | Promise<T>): Promise<T> {
  const start = performance.now();
  const result = await operation();
  timings[name] ??= [];
  timings[name].push(performance.now() - start);
  return result;
}

async function mailboxReads(root: string, database: OpenBotDatabase) {
  await runCauseEffect(database.initialize());
  const shared = join(root, "shared");
  const directory = join(shared, "Transfers", "photos");
  await mkdir(directory, { recursive: true });
  const photos = Array.from({ length: 20 }, (_, index) => {
    const name = `image-${index}.png`;
    return {
      id: name,
      name,
      size: png.length,
      kind: "image",
      previewKind: "image",
      mimeType: "image/png",
      previewUrl: name,
      sha256: createHash("sha256").update(png).digest("hex"),
      path: join(directory, name),
    };
  });
  for (const photo of photos) await writeFile(photo.path, png);
  const firstPhoto = messages - photos.length;
  database.replaceMailboxState(
    "seed",
    {
      messages: Array.from({ length: messages }, (_, index) => ({
        id: `msg-${index}`,
        sender: { kind: "user" },
        text: "Photo",
        createdAt,
        replyToMessageId: null,
        attachments: index < firstPhoto ? [] : photos.slice(index - firstPhoto, index - firstPhoto + 1),
      })),
      drafts: [],
      generatedAttachments: [],
      deliveries: [],
      pausedAgentIds: [],
      reactions: [],
      idempotency: {},
    },
    "mailbox.seeded",
  );
  const mailbox = new MailboxStore(root, shared, database);
  await runCauseEffect(mailbox.initialize());
  const db = database.connection;
  db.prepare(
    "INSERT INTO projection_threads (thread_id, agent_id, title, created_at, updated_at, last_event_sequence) VALUES ('chat','agent','Pictures',?,?,0)",
  ).run(createdAt, createdAt);
  const add = db.prepare(
    "INSERT INTO projection_attachments (attachment_id, owner_kind, owner_id, name, path, metadata_json, created_at, last_event_sequence) VALUES (?, 'thread-message', ?, 'photo.png', '', '{}', ?, 0)",
  );
  withTransaction(db, () => {
    for (let i = 0; i < placements; i++) add.run(`chat-2:m${i}:image-1.png`, `chat-2:m${i}`, createdAt);
    for (let i = 0; i < 501; i++) add.run(`chat:m${i}:image-0.png`, `chat:m${i}`, createdAt);
    add.run("chat:z:image-19.png", "chat:z", createdAt);
  });
  const scanner = new StorageUsageScanner({
    roots: { database: database.path, downloads: root, caches: [], logs: [], runtimes: null, data: root },
    database: () => db,
    mailbox,
    agents: () => [],
  });
  const scan = () => runCauseEffect(scanner.scan({ scope: "conversation", agentId: "agent", conversationId: "chat" }));
  for (let pass = 0; pass < 5; pass++) {
    await measure("read20ChatImagesMs", async () => {
      for (const photo of photos) {
        const file = await runCauseEffect(mailbox.resolveAttachment(photo.id));
        assert.ok(file);
        const response = await runCauseEffect(fileResponse(file.path, {}));
        assert.deepEqual(Buffer.from(await response.arrayBuffer()), png);
      }
    });
    await measure("lookup20PathsAndHashesMs", () => {
      for (const photo of photos) {
        assert.equal(mailbox.attachmentPath(photo.id), photo.path);
        assert.equal(mailbox.attachmentSha256(photo.id), photo.sha256);
      }
    });
    const result = await measure("chatFilesMs", scan);
    assert.deepEqual(
      result.files.map((file) => file.id),
      ["image-0.png", "image-19.png"],
    );
    assert.equal(result.usage.conversations[0]?.fileCount, 2);
  }
  await runCauseEffect(mailbox.deleteStoredFile("image-0.png"));
  assert.equal(await runCauseEffect(mailbox.resolveAttachment("image-0.png")), null);
  assert.equal(mailbox.attachmentPath("image-0.png"), null);
  assert.deepEqual(
    (await scan()).files.map((file) => file.id),
    ["image-19.png"],
  );
  await rm(join(directory, "image-19.png"));
  assert.equal((await scan()).files[0]?.status, "missing");
  const [first, replacement] = await runCauseEffect(
    mailbox.prepareImportedAttachments(
      [],
      ["a.png", "b.png"].map((name) => ({ name, mimeType: "image/png", bytes: png })),
    ),
  );
  assert.ok(first && replacement);
  const receipt = await runCauseEffect(
    mailbox.enqueue({ sender: { kind: "user" }, recipientAgentIds: ["agent"], text: "Image", draftIds: [first.id] }),
  );
  const delivery = receipt.deliveries[0];
  const old = mailbox.listQueue("agent").deliveries[0]?.attachments[0];
  assert.ok(delivery && old && mailbox.attachmentPath(old.id));
  mailbox.beginQueueEdit("agent", delivery.id, "edit");
  await runCauseEffect(mailbox.updateQueuedMessage("agent", delivery.id, "Edit", [], [replacement.id], "edit"));
  const edited = mailbox.listQueue("agent").deliveries[0]?.attachments[0];
  assert.ok(edited && mailbox.attachmentPath(edited.id));
  assert.equal(mailbox.attachmentPath(old.id), null);
  assert.equal((await runCauseEffect(mailbox.resolveAttachment(edited.id)))?.name, "b.png");
  await composerFiles(root, mailbox);
}

async function composerFiles(root: string, mailbox: MailboxStore) {
  const source = join(root, "large.jpg");
  const bytes = randomBytes(5 * 1024 * 1024);
  await writeFile(source, bytes);
  const range = await runCauseEffect(fileResponse(source, {}, "bytes=17-70000"));
  assert.equal(range.status, 206);
  assert.deepEqual(Buffer.from(await range.arrayBuffer()), bytes.subarray(17, 70001));
  assert.equal((await runCauseEffect(fileResponse(source, {}, "bytes=9999999-"))).status, 416);
  const digest = createHash("sha256").update(bytes).digest("hex");
  for (let pass = 0; pass < 5; pass++) {
    const drafts = await measure("prepareFour5MiBMs", () =>
      runCauseEffect(mailbox.prepareAttachments(Array(4).fill(source))),
    );
    const sent = await measure("sendFour5MiBMs", () =>
      runCauseEffect(
        mailbox.commitChannelAttachments({
          channelId: "test",
          messageId: `send-${pass}`,
          text: "Pictures",
          draftIds: drafts.map((draft) => draft.id),
        }),
      ),
    );
    const photo = sent.attachments[0];
    assert.ok(photo);
    for (const item of sent.attachments) assert.equal(mailbox.attachmentSha256(item.id), digest);
    const path = mailbox.attachmentPath(photo.id);
    assert.ok(path);
    assert.deepEqual(await readFile(path), bytes);
    await runCauseEffect(sent.revert);
    assert.equal(mailbox.attachmentPath(photo.id), null);
    for (const draft of drafts) await runCauseEffect(mailbox.discardDraft(draft.id));
  }
}

async function clientTransfers() {
  const bytes = new Uint8Array(randomBytes(2 * 1024 * 1024 + 4)).subarray(3);
  const transferId = "upload";
  const expectedHash = createHash("sha256").update(bytes).digest("hex");
  const sender = createRemoteFileSender(
    (data) =>
      Effect.sync(() => {
        if (typeof data === "string") {
          const frame = decodeTeamProtocolV2FileControlFrame(data);
          if (frame.type === "file-complete") return;
          assert.equal(frame.type, "file-open");
          assert.equal(frame.sha256, expectedHash);
          assert.equal(frame.size, bytes.byteLength);
        }
        const chunk = typeof data === "string" ? null : decodeTeamProtocolV2FileChunk(data);
        if (chunk) assert.deepEqual(chunk.bytes, bytes.subarray(chunk.offset, chunk.offset + chunk.bytes.length));
        sender.receive(
          encodeTeamProtocolV2Frame({
            version: 2,
            type: "file-ack",
            transferId,
            receivedThrough: chunk ? chunk.offset + chunk.bytes.length : 0,
          }),
        );
      }),
    () => transferId,
  );
  const cache = new RemoteAttachmentCache();
  const keep = cache.holdUpload("host");
  const ids = Array.from({ length: 4096 }, (_, i) => String(i));
  for (const id of ids) keep(id, { name: id, bytes: new Uint8Array(4096), mimeType: "image/jpeg" });
  for (let pass = 0; pass < 5; pass++) {
    const base64 = await measure("encode2MiBMs", () => bytesToBase64(bytes));
    assert.deepEqual(base64ToBytes(base64), bytes);
    await measure("uploadLoopback2MiBMs", () =>
      Effect.runPromise(sender.upload({ name: "photo.jpg", mimeType: "image/jpeg", base64 })),
    );
    await measure("uploadBinaryLoopback2MiBMs", () =>
      Effect.runPromise(sender.upload({ name: "photo.jpg", mimeType: "image/jpeg", base64: "", bytes })),
    );
    await measure("cache4096HitsMs", () => {
      for (const id of ids) assert.ok(cache.has("host", id));
    });
  }
  await assert.rejects(
    Effect.runPromise(
      sender.upload({
        name: "clip.mp4",
        mimeType: "video/mp4",
        base64: "",
        bytes,
        maxBytes: bytes.byteLength - 1,
      }),
    ),
  );
  cache.finishDraft("host", "1", "saved");
  assert.ok(!cache.has("host", "1") && cache.has("host", "saved") && !cache.has("other", "saved"));
  cache.finishDraft("host", "2");
  assert.ok(!cache.has("host", "2"));
  cache.forget("host");
  cache.finishDraft("host", "3", "stale");
  assert.ok(!cache.has("host", "stale") && !cache.has("host", "saved"));
  assert.ok(!cache.has("host", "1"));
  let now = 0;
  const small = new RemoteAttachmentCache(() => now, { bytes: png.length * 2, ttlMs: 100, previewsPerServer: 1 });
  const save = small.holdUpload("host");
  const photo = { name: "picture.png", bytes: png, mimeType: "image/png" };
  save("a", photo);
  save("b", photo);
  now = 50;
  assert.equal(await Effect.runPromise(small.get("host", "a", () => Effect.die("unexpected download"))), photo);
  now = 100;
  assert.ok(!small.has("host", "b") && small.has("host", "a"));
  save("b", photo);
  save("c", photo);
  assert.ok(!small.has("host", "a"));
  small.clear();
  save("a", photo);
  assert.ok(!small.has("host", "a"));
}

await mkdir(output, { recursive: true });
const root = await mkdtemp(join(output, "run-"));
const database = new OpenBotDatabase(root);
try {
  await mailboxReads(root, database);
  await clientTransfers();
  const medianMs = Object.fromEntries(
    Object.entries(timings).map(([key, values]) => [key, values.toSorted((a, b) => a - b)[2]]),
  );
  const report = { messages, placements, medianMs, timings };
  await writeFile(join(output, "report.json"), JSON.stringify(report, null, 2));
  process.stdout.write(`${JSON.stringify(medianMs, null, 2)}\n`);
} finally {
  database.close();
  await rm(root, { recursive: true, force: true });
}

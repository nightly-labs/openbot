import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { decodeTeamProtocolV2FileChunk, encodeTeamProtocolV2Frame } from "@openbot/contracts/team-protocol/v2";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { uploadChatAttachments } from "../apps/mobile/src/features/chat/model/upload-chat-attachments";
import { createRemoteFileSender, type RemoteFileUpload } from "../packages/team-client/src/file-upload";

const UPLOAD_IDLE_MS = 60_000;
const SHORT_IDLE_MS = 200;
const GUARD_MS = 5_000;
const STALLED_CHUNK = 3;
const IMAGE_BYTES = 512 * 1024;
const OUTBOX_STORE_MODULE = "../apps/mobile/src/features/chat/model/outbox-store";

type Image = RemoteFileUpload & { id: string; size: number };

interface Delivery {
  files: Image[];
  cancelled: () => boolean;
  signal: AbortSignal;
  progress: (completed: number) => void;
  fileProgress: (fraction: number) => void;
  uploaded: readonly string[];
  keepUploaded: (ids: readonly string[]) => void;
}

interface QueuedMessage {
  clientMessageId: string;
  state: string;
  returned: boolean;
  error: string | null;
}

interface Store {
  load(): Promise<void>;
  setOnline(serverIds: ReadonlySet<string>): void;
  add(
    target: { kind: "agent"; serverId: string; agentId: string },
    input: { text: string; replyToMessageId: null; files: Image[] },
  ): { clientMessageId: string };
  cancelUpload(clientMessageId: string): void;
  snapshot(): { messages: readonly QueuedMessage[]; uploads: ReadonlyMap<string, { completed: number }> };
}

type Deliver = (message: unknown, delivery: Delivery) => Promise<{ messageId: string | null }>;

interface OutboxStoreModule {
  OutboxStore: new (options: {
    storage: null;
    deliver: Deliver;
    describeError: (error: unknown) => string;
    randomId: () => string;
  }) => Store;
}

const { OutboxStore }: OutboxStoreModule = await import(OUTBOX_STORE_MODULE);

const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = Object.assign(
  (handler: () => void, delay?: number, ...rest: unknown[]) =>
    realSetTimeout(handler, delay === UPLOAD_IDLE_MS ? SHORT_IDLE_MS : delay, ...rest),
  realSetTimeout,
);

type Settled = { state: "resolved"; value: unknown } | { state: "rejected"; message: string } | { state: "pending" };

function settleWithin(promise: Promise<unknown>, ms = GUARD_MS): Promise<Settled> {
  return Promise.race([
    promise.then(
      (value): Settled => ({ state: "resolved", value }),
      (error: unknown): Settled => ({
        state: "rejected",
        message: error instanceof Error ? error.message : String(error),
      }),
    ),
    new Promise<Settled>((resolve) => realSetTimeout(() => resolve({ state: "pending" }), ms)),
  ]);
}

function waitUntil(check: () => boolean, ms = GUARD_MS): Promise<boolean> {
  return new Promise((resolve) => {
    const started = Date.now();
    const poll = () => {
      if (check()) resolve(true);
      else if (Date.now() - started > ms) resolve(false);
      else realSetTimeout(poll, 10);
    };
    poll();
  });
}

function image(index: number): Image {
  return {
    id: `image-${index}`,
    name: `image-${index}.jpg`,
    mimeType: "image/jpeg",
    base64: Buffer.alloc(IMAGE_BYTES, index).toString("base64"),
    size: IMAGE_BYTES,
  };
}

function openedTransferId(frame: unknown): string | null {
  if (typeof frame !== "object" || frame === null) return null;
  if (!("type" in frame) || frame.type !== "file-open") return null;
  return "transferId" in frame && typeof frame.transferId === "string" ? frame.transferId : null;
}

function stalledSender() {
  let chunks = 0;
  let stall = true;
  const sender = createRemoteFileSender(
    (data) => {
      if (typeof data === "string") {
        const transferId = openedTransferId(JSON.parse(data));
        if (transferId)
          queueMicrotask(() =>
            sender.receive(
              encodeTeamProtocolV2Frame({
                version: 2,
                type: "file-ack",
                transferId,
                receivedThrough: 0,
              }),
            ),
          );
        return Effect.void;
      }
      chunks += 1;
      if (stall && chunks >= STALLED_CHUNK) return Effect.never;
      const chunk = decodeTeamProtocolV2FileChunk(data);
      queueMicrotask(() =>
        sender.receive(
          encodeTeamProtocolV2Frame({
            version: 2,
            type: "file-ack",
            transferId: chunk.transferId,
            receivedThrough: chunk.offset + chunk.bytes.length,
          }),
        ),
      );
      return Effect.void;
    },
    (() => {
      let id = 0;
      return () => `transfer-${++id}`;
    })(),
  );
  return {
    sender,
    release: () => {
      stall = false;
    },
  };
}

const target = { kind: "agent" as const, serverId: "server", agentId: "agent" };

function outbox(deliver: Deliver): {
  store: Store;
  message: () => QueuedMessage | undefined;
  send: () => string;
} {
  let id = 0;
  const store = new OutboxStore({
    storage: null,
    deliver,
    describeError: (error) => (error instanceof Error ? error.message : String(error)),
    randomId: () => `message-${++id}`,
  });
  let clientMessageId = "";
  return {
    store,
    message: () => store.snapshot().messages.find((item) => item.clientMessageId === clientMessageId),
    send: () => {
      clientMessageId = store.add(target, {
        text: "",
        replyToMessageId: null,
        files: [image(1), image(2), image(3)],
      }).clientMessageId;
      return clientMessageId;
    },
  };
}

type Report = {
  status: "failed" | "passed";
  error: string | null;
  stalledUpload: Settled | null;
  nextUploadAfterStall: Settled | null;
  cancelledUpload: Settled | null;
  outboxCancel: { state: string | null; returned: boolean | null; uploadEntry: boolean } | null;
  lateDraftDiscarded: boolean;
  outboxStall: { state: string | null; error: string | null; returned: boolean | null } | null;
};

const report: Report = {
  status: "failed",
  error: null,
  stalledUpload: null,
  nextUploadAfterStall: null,
  cancelledUpload: null,
  outboxCancel: null,
  lateDraftDiscarded: false,
  outboxStall: null,
};

try {
  {
    const { sender, release } = stalledSender();
    report.stalledUpload = await settleWithin(Effect.runPromise(sender.upload(image(1))));
    release();
    report.nextUploadAfterStall = await settleWithin(Effect.runPromise(sender.upload(image(2))));
  }
  {
    const { sender } = stalledSender();
    const upload = Effect.runPromise(sender.upload(image(1)));
    await new Promise((resolve) => realSetTimeout(resolve, SHORT_IDLE_MS / 4));
    await Effect.runPromise(sender.cancelUpload());
    report.cancelledUpload = await settleWithin(upload, SHORT_IDLE_MS / 2);
  }
  {
    const discarded: string[] = [];
    let finishLate: (value: { id: string }) => void = () => {};
    const { store, message, send } = outbox((_message, delivery) =>
      uploadChatAttachments(delivery.files, {
        ...delivery,
        upload: (file) =>
          file.name === "image-1.jpg"
            ? Promise.resolve({ id: "draft-1" })
            : new Promise((resolve) => {
                finishLate = resolve;
              }),
        discard: async (id) => {
          discarded.push(id);
        },
        send: async () => "sent",
      }).then((messageId) => ({ messageId })),
    );
    await store.load();
    store.setOnline(new Set([target.serverId]));
    const clientMessageId = send();
    await waitUntil(() => store.snapshot().uploads.get(clientMessageId)?.completed === 1);
    store.cancelUpload(clientMessageId);
    await waitUntil(() => message()?.state === "failed");
    report.outboxCancel = {
      state: message()?.state ?? null,
      returned: message()?.returned ?? null,
      uploadEntry: store.snapshot().uploads.has(clientMessageId),
    };
    finishLate({ id: "draft-late" });
    await waitUntil(() => discarded.includes("draft-late"), SHORT_IDLE_MS);
    report.lateDraftDiscarded = discarded.includes("draft-1") && discarded.includes("draft-late");
  }
  {
    const { sender } = stalledSender();
    const { store, message, send } = outbox((_message, delivery) =>
      uploadChatAttachments(delivery.files, {
        ...delivery,
        upload: async (file) => ({ id: await Effect.runPromise(sender.upload(file)) }),
        discard: async () => {},
        send: async () => "sent",
      }).then((messageId) => ({ messageId })),
    );
    await store.load();
    store.setOnline(new Set([target.serverId]));
    send();
    await waitUntil(() => message()?.state === "failed");
    report.outboxStall = {
      state: message()?.state ?? null,
      error: message()?.error ?? null,
      returned: message()?.returned ?? null,
    };
  }

  assert.deepEqual(
    report.stalledUpload,
    { state: "rejected", message: sourceText("error.remote.uploadTimeout") },
    "A transfer whose send never returns must fail after the idle time.",
  );
  assert.equal(report.nextUploadAfterStall?.state, "resolved", "The next upload must start after a stalled one.");
  assert.deepEqual(
    report.cancelledUpload,
    { state: "rejected", message: sourceText("error.remote.uploadCancelled") },
    "Cancel must stop a transfer whose send never returns.",
  );
  assert.deepEqual(
    report.outboxCancel,
    { state: "failed", returned: true, uploadEntry: false },
    "Cancel must return the message to the composer while an upload does not settle.",
  );
  assert.ok(report.lateDraftDiscarded, "Drafts that finish after cancel must be discarded.");
  assert.deepEqual(
    report.outboxStall,
    { state: "failed", error: sourceText("error.remote.uploadTimeout"), returned: false },
    "A stalled upload must show an error with retry.",
  );
  report.status = "passed";
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
  process.stderr.write(`${report.error}\n`);
  process.exitCode = 1;
} finally {
  const artifactDirectory = new URL("../.openbot-build/", import.meta.url);
  await mkdir(artifactDirectory, { recursive: true });
  await writeFile(
    new URL("mobile-upload-stall-cancel-e2e.json", artifactDirectory),
    `${JSON.stringify(report, null, 2)}\n`,
  );
}
process.stdout.write(`${JSON.stringify(report)}\n`);
process.exit();

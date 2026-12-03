import { open } from "node:fs/promises";
import { Worker } from "node:worker_threads";
import { Effect, Semaphore } from "effect";
import { LRUCache } from "lru-cache";

const ENCRYPT_MARKER = Buffer.from("/Encrypt");
const EDGE_BYTES = 1024 * 1024;
const MAX_CHECKED_BYTES = 256 * 1024 * 1024;
const CHECK_TIMEOUT_MS = 20_000;

const checked = new LRUCache<string, boolean>({ max: 2000 });
const workerPermits = Semaphore.makeUnsafe(1);

export interface PdfAttachment {
  id: string;
  previewKind: string;
}

export function needsPdfPassword(attachmentId: string): boolean {
  return checked.get(attachmentId) === true;
}

export function promptAttachments(
  context: { delivery: { replyToMessageId?: string | null }; managedAttachments: readonly PdfAttachment[] },
  messages: readonly { id: string; attachments?: readonly PdfAttachment[] | undefined }[],
): PdfAttachment[] {
  const replyTo = context.delivery.replyToMessageId;
  const referenced = replyTo ? messages.find((message) => message.id === replyTo) : undefined;
  return [...context.managedAttachments, ...(referenced?.attachments ?? [])];
}

async function hasEncryptMarker(path: string): Promise<boolean> {
  const file = await open(path, "r");
  try {
    const { size } = await file.stat();
    if (size > MAX_CHECKED_BYTES) return false;
    const read = async (position: number) => {
      const bytes = Buffer.alloc(Math.min(EDGE_BYTES, size));
      const { bytesRead } = await file.read(bytes, 0, bytes.length, position);
      return bytes.subarray(0, bytesRead);
    };
    if ((await read(0)).includes(ENCRYPT_MARKER)) return true;
    return size > EDGE_BYTES && (await read(Math.max(EDGE_BYTES, size - EDGE_BYTES))).includes(ENCRYPT_MARKER);
  } finally {
    await file.close();
  }
}

const askWorker = (workerPath: string, path: string) =>
  workerPermits.withPermits(1)(
    Effect.callback<boolean | null>((resume) => {
      let worker: Worker;
      try {
        worker = new Worker(workerPath, { workerData: path });
      } catch {
        resume(Effect.succeed(null));
        return;
      }
      worker.once("message", (locked: unknown) => {
        resume(Effect.succeed(typeof locked === "boolean" ? locked : null));
        void worker.terminate();
      });
      worker.once("error", () => resume(Effect.succeed(null)));
      worker.once("exit", () => resume(Effect.succeed(null)));
      return Effect.promise(async () => {
        await worker.terminate();
      });
    }).pipe(Effect.timeout(CHECK_TIMEOUT_MS), Effect.interruptible),
  );

const isLockedPdf = (workerPath: string, path: string) =>
  Effect.tryPromise(() => hasEncryptMarker(path)).pipe(
    Effect.timeout(CHECK_TIMEOUT_MS),
    Effect.interruptible,
    Effect.flatMap((marked) => (marked ? askWorker(workerPath, path) : Effect.succeed(false))),
    Effect.catch(() => Effect.succeed(null)),
  );

export const checkPdfPasswords = Effect.fn("PdfPasswords.check")(function* (
  workerPath: string | null,
  attachments: Iterable<PdfAttachment>,
  pathsOf: (ids: ReadonlySet<string>) => ReadonlyMap<string, string>,
) {
  if (!workerPath) return;
  const ids = new Set<string>();
  for (const attachment of attachments) {
    if (attachment.previewKind === "pdf" && !checked.has(attachment.id)) ids.add(attachment.id);
  }
  if (!ids.size) return;
  yield* Effect.forEach(
    pathsOf(ids),
    ([id, path]) =>
      isLockedPdf(workerPath, path).pipe(
        Effect.tap((locked) =>
          Effect.sync(() => {
            if (locked !== null) checked.set(id, locked);
          }),
        ),
      ),
    { concurrency: 1, discard: true },
  );
});

import { sha256 } from "@noble/hashes/sha2.js";
import {
  decodeTeamProtocolV2FileControlFrame,
  encodeTeamProtocolV2FileChunk,
  encodeTeamProtocolV2Frame,
  TEAM_PROTOCOL_V2_MAX_FILE_BYTES,
} from "@openbot/contracts/team-protocol/v2";
import { sourceText } from "@openbot/i18n/source";
import { Deferred, Effect, Schema, Semaphore } from "effect";
import { base64ToBytes } from "./base64";
import { type ClientTimer, clientRuntime } from "./client-runtime";

export class FileTransferError extends Schema.TaggedError<FileTransferError>()("FileTransferError", {
  message: Schema.String,
}) {}

export function fileTransferError(error: unknown): FileTransferError {
  return error instanceof FileTransferError
    ? error
    : new FileTransferError({
        message: error instanceof Error ? error.message : String(error),
      });
}

export const MOBILE_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export type RemoteFileUpload = {
  name: string;
  mimeType: string;
  base64: string;
  maxBytes?: number;
  file?: { ref: string; size: number };
};

export type RemoteFileUploadSource = RemoteFileUpload & { bytes?: Uint8Array<ArrayBuffer> };

export type RemoteFileReader = {
  digest: (ref: string) => Effect.Effect<string, FileTransferError>;
  read: (ref: string, offset: number, length: number) => Effect.Effect<Uint8Array, FileTransferError>;
};

const CHUNK_BYTES = 60 * 1024;
const FILE_PART_BYTES = 16 * CHUNK_BYTES;
const SHA256_HEX = /^[0-9a-f]{64}$/;

const UPLOAD_IDLE_MS = 60_000;

type PendingUpload = {
  acknowledged: (receivedThrough: number) => void;
  reject: (error: Error) => void;
  restartStall: () => void;
  error: Error | null;
};

export function createRemoteFileSender<E, R>(
  send: (data: string | ArrayBuffer) => Effect.Effect<void, E, R>,
  createId: () => string,
  reader?: RemoteFileReader,
) {
  const pending = new Map<string, PendingUpload>();
  let generation = 0;
  let appActive = true;
  const uploadTurn = Semaphore.makeUnsafe(1);
  const sendFrame = (data: string | ArrayBuffer) => send(data).pipe(Effect.mapError(fileTransferError));
  const transfer = Effect.fnUntraced(function* (
    input: RemoteFileUploadSource,
    onProgress?: (sent: number, total: number) => void,
  ) {
    const started = generation;
    const source = yield* uploadSource(input);
    if (started !== generation)
      return yield* new FileTransferError({ message: sourceText("error.remote.uploadCancelled") });
    const transferId = createId();
    const opened = Deferred.makeUnsafe<void, FileTransferError>();
    const delivered = Deferred.makeUnsafe<void, FileTransferError>();
    const stopped = Deferred.makeUnsafe<never, FileTransferError>();
    const reject = (error: Error) => {
      Deferred.doneUnsafe(opened, Effect.fail(fileTransferError(error)));
      Deferred.doneUnsafe(delivered, Effect.fail(fileTransferError(error)));
      Deferred.doneUnsafe(stopped, Effect.fail(fileTransferError(error)));
    };
    const stall = () => {
      transfer.error = new Error(sourceText("error.remote.uploadTimeout"));
      reject(transfer.error);
    };
    let timer: ClientTimer | undefined;
    const restartStall = () => {
      clientRuntime.clearTimeout(timer);
      timer = appActive ? clientRuntime.setTimeout(stall, UPLOAD_IDLE_MS) : undefined;
    };
    restartStall();
    let receivedByHost = -1;
    const transfer: PendingUpload = {
      acknowledged: (receivedThrough) => {
        Deferred.doneUnsafe(opened, Effect.void);
        if (receivedThrough <= receivedByHost || transfer.error) return;
        receivedByHost = receivedThrough;
        restartStall();
        if (receivedThrough >= source.size) Deferred.doneUnsafe(delivered, Effect.void);
      },
      reject,
      restartStall,
      error: null,
    };
    pending.set(transferId, transfer);
    return yield* Effect.gen(function* () {
      yield* Effect.all(
        [
          Deferred.await(opened),
          sendFrame(
            encodeTeamProtocolV2Frame({
              version: 2,
              type: "file-open",
              transferId,
              name: input.name,
              mimeType: input.mimeType,
              size: source.size,
              sha256: source.sha256,
            }),
          ),
        ],
        { concurrency: "unbounded" },
      );
      for (let partOffset = 0; partOffset < source.size; partOffset += FILE_PART_BYTES) {
        if (transfer.error) return yield* fileTransferError(transfer.error);
        const part = yield* source.read(partOffset, Math.min(FILE_PART_BYTES, source.size - partOffset));
        for (let index = 0; index < part.length; index += CHUNK_BYTES) {
          if (transfer.error) return yield* fileTransferError(transfer.error);
          const offset = partOffset + index;
          const chunk = encodeTeamProtocolV2FileChunk({
            transferId,
            offset,
            bytes: part.subarray(index, index + CHUNK_BYTES),
          });
          yield* sendFrame(chunk.buffer instanceof ArrayBuffer ? chunk.buffer : new Uint8Array(chunk).buffer);
          onProgress?.(Math.min(offset + CHUNK_BYTES, source.size), source.size);
        }
      }
      if (transfer.error) return yield* fileTransferError(transfer.error);
      yield* sendFrame(encodeTeamProtocolV2Frame({ version: 2, type: "file-complete", transferId }));
      yield* Deferred.await(delivered);
      return transferId;
    }).pipe(
      Effect.raceFirst(Deferred.await(stopped)),
      Effect.ensuring(
        Effect.sync(() => {
          clientRuntime.clearTimeout(timer);
          pending.delete(transferId);
        }),
      ),
    );
  });
  const upload = Effect.fn("RemoteFileSender.upload")(function* (
    input: RemoteFileUploadSource,
    onProgress?: (sent: number, total: number) => void,
  ) {
    return yield* uploadTurn.withPermits(1)(transfer(input, onProgress));
  });
  const uploadSource = Effect.fn("RemoteFileSender.source")(function* (input: RemoteFileUploadSource) {
    const tooLarge = () => new FileTransferError({ message: sourceText("error.remote.attachmentTooLarge") });
    const unavailable = () => new FileTransferError({ message: sourceText("error.remote.attachmentChanged") });
    const file = input.file;
    if (file) {
      if (!reader || !Number.isSafeInteger(file.size) || file.size < 0) return yield* unavailable();
      if (input.maxBytes !== undefined && file.size > input.maxBytes) return yield* tooLarge();
      if (file.size > TEAM_PROTOCOL_V2_MAX_FILE_BYTES)
        return yield* new FileTransferError({ message: sourceText("error.remote.fileTooLarge") });
      const digest = yield* reader.digest(file.ref);
      if (!SHA256_HEX.test(digest)) return yield* unavailable();
      return {
        size: file.size,
        sha256: digest,
        read: (offset: number, length: number) =>
          reader
            .read(file.ref, offset, length)
            .pipe(Effect.filterOrFail((bytes) => bytes.length === length, unavailable)),
      };
    }
    const maxBytes = Math.min(input.maxBytes ?? MOBILE_ATTACHMENT_BYTES, TEAM_PROTOCOL_V2_MAX_FILE_BYTES);
    if (input.base64.length > Math.ceil(maxBytes / 3) * 4) return yield* tooLarge();
    const bytes =
      input.bytes ?? (yield* Effect.try({ try: () => base64ToBytes(input.base64), catch: fileTransferError }));
    if (bytes.length > maxBytes) return yield* tooLarge();
    const digest =
      input.bytes && globalThis.crypto?.subtle
        ? new Uint8Array(
            yield* Effect.tryPromise({ try: () => crypto.subtle.digest("SHA-256", bytes), catch: fileTransferError }),
          )
        : sha256(bytes);
    return {
      size: bytes.length,
      sha256: Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join(""),
      read: (offset: number, length: number) => Effect.succeed(bytes.subarray(offset, offset + length)),
    };
  });
  const cancelUpload = Effect.fn("RemoteFileSender.cancel")(function* () {
    generation += 1;
    for (const [transferId, transfer] of pending) {
      transfer.error = new FileTransferError({ message: sourceText("error.remote.uploadCancelled") });
      transfer.reject(transfer.error);
      yield* sendFrame(encodeTeamProtocolV2Frame({ version: 2, type: "file-cancel", transferId, reason: "Cancelled" }));
    }
  });
  return {
    upload,
    cancelUpload,
    setActive(active: boolean) {
      if (appActive === active) return;
      appActive = active;
      for (const transfer of pending.values()) transfer.restartStall();
    },
    receive(data: string) {
      const frame = decodeTeamProtocolV2FileControlFrame(data);
      const transfer = pending.get(frame.transferId);
      if (!transfer) return;
      if (frame.type === "file-ack") transfer.acknowledged(frame.receivedThrough);
      if (frame.type === "file-cancel") {
        transfer.error = new Error(sourceText("error.remote.attachmentRejected"));
        transfer.reject(transfer.error);
      }
    },
    cancel() {
      generation += 1;
      for (const transfer of pending.values()) {
        transfer.error = new Error(sourceText("error.remote.attachmentConnectionClosed"));
        transfer.reject(transfer.error);
      }
      pending.clear();
    },
  };
}

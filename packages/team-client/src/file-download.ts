import { sha256 } from "@noble/hashes/sha2.js";
import {
  decodeTeamProtocolV2FileChunk,
  decodeTeamProtocolV2FileControlFrame,
  encodeTeamProtocolV2Frame,
} from "@openbot/contracts/team-protocol/v2";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { bytesToBase64 } from "./base64";
import { type ClientTimer, clientRuntime } from "./client-runtime";
import { FileTransferError, fileTransferError, MOBILE_ATTACHMENT_BYTES } from "./file-upload";

function transferFailure(message: string): FileTransferError {
  return new FileTransferError({ message });
}

const SAVED_PART_BYTES = 960 * 1024;
const DOWNLOAD_IDLE_MS = 60_000;
const ACK_BYTES = 1024 * 1024;

export interface DownloadTarget {
  ref: string;
  write: (base64: string, append: boolean) => Effect.Effect<void, FileTransferError>;
  writeBytes?: ((bytes: Uint8Array, append: boolean) => Effect.Effect<void, FileTransferError>) | undefined;
}

export interface NativeDownloadDigest {
  bytes: (bytes: Uint8Array) => Effect.Effect<string, FileTransferError>;
  file: (ref: string) => Effect.Effect<string, FileTransferError>;
}

function joinedBytes(parts: readonly Uint8Array[]): Uint8Array {
  if (parts.length === 1 && parts[0]) return parts[0];
  const joined = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    joined.set(part, offset);
    offset += part.length;
  }
  return joined;
}

const hexDigest = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

interface Download {
  name: string;
  mimeType: string;
  size: number;
  received: number;
  acknowledged: number;
  hash: ReturnType<typeof sha256.create> | null;
  native: NativeDownloadDigest | null;
  parts: Uint8Array[];
  base64: string[];
  buffered: number;
  carry: Uint8Array;
  target: DownloadTarget | undefined;
  saved: boolean;
  digest: string;
  complete: boolean;
  saving: boolean;
  allowed: boolean;
  requestId: string | undefined;
  timer: ClientTimer;
}

type ReceivedFile =
  | { name: string; mimeType: string; base64: string }
  | { name: string; mimeType: string; base64: string; file: { ref: string; size: number } };

function receivedFile(entry: Download): ReceivedFile {
  if (!entry.target)
    return {
      name: entry.name,
      mimeType: entry.mimeType,
      base64: entry.hash ? entry.base64.join("") : bytesToBase64(joinedBytes(entry.parts)),
    };
  return { name: entry.name, mimeType: entry.mimeType, base64: "", file: { ref: entry.target.ref, size: entry.size } };
}

interface DownloadAllowance {
  maxBytes: number;
  mimeType: string | undefined;
  target: DownloadTarget | undefined;
  taken: boolean;
  requestId: string | undefined;
}

interface DownloadWatch {
  timer: ClientTimer | undefined;
  size: number;
  onProgress: (received: number, size: number) => void;
  transferId: string | null;
  requestId: string | undefined;
}

const forRequest = (entry: { requestId: string | undefined }, requestId: string | undefined) =>
  requestId === undefined || entry.requestId === requestId;

export function createRemoteFileReceiver<E, R>(
  send: (data: string) => Effect.Effect<void, E, R>,
  isRequestPending: (requestId: string) => boolean = () => true,
  nativeDigest: () => NativeDownloadDigest | null = () => null,
  stalled: (requestId: string | undefined, cancel: Effect.Effect<void, FileTransferError, R>) => void = () => undefined,
  paused: () => boolean = () => false,
) {
  const downloads = new Map<string, Download>();
  const cancelled = new Set<string>();
  const allowances = new Set<DownloadAllowance>();
  const waiters = new Map<string, { resolve: () => void; reject: (error: Error) => void; timer: ClientTimer }>();
  const ended = new Map<string, string>();
  const watches = new Set<DownloadWatch>();
  function report(id: string, received: number, size: number) {
    for (const watch of watches) if (watch.transferId === id) watch.onProgress(received, size);
  }
  function remove(id: string) {
    const entry = downloads.get(id);
    if (entry) clientRuntime.clearTimeout(entry.timer);
    downloads.delete(id);
  }
  function fail(id: string, message: string) {
    remove(id);
    const waiter = waiters.get(id);
    if (waiter) {
      clientRuntime.clearTimeout(waiter.timer);
      waiters.delete(id);
      waiter.reject(new Error(message));
      return;
    }
    ended.set(id, message);
    for (const old of ended.keys()) {
      if (ended.size <= 32) break;
      ended.delete(old);
    }
  }
  function rememberCancelled(id: string) {
    cancelled.add(id);
    for (const old of cancelled) {
      if (cancelled.size <= 32) break;
      cancelled.delete(old);
    }
  }
  function expire(id: string) {
    const entry = downloads.get(id);
    if (entry?.saving) return;
    const stopped = entry !== undefined && !entry.complete;
    if (stopped && !waiters.has(id) && paused()) return touch(id);
    fail(id, sourceText("error.remote.downloadTimeout"));
    if (!stopped) return;
    rememberCancelled(id);
    stalled(entry.requestId, cancelInactive(id).pipe(Effect.tapError(() => Effect.sync(() => cancelled.delete(id)))));
  }
  function touch(id: string) {
    const entry = downloads.get(id);
    if (entry) {
      clientRuntime.clearTimeout(entry.timer);
      entry.timer = clientRuntime.setTimeout(() => expire(id), DOWNLOAD_IDLE_MS);
    }
    const waiter = waiters.get(id);
    if (waiter) {
      clientRuntime.clearTimeout(waiter.timer);
      waiter.timer = clientRuntime.setTimeout(() => expire(id), DOWNLOAD_IDLE_MS);
    }
  }
  const sendFrame = (data: string) => send(data).pipe(Effect.mapError(fileTransferError));
  const cancelInactive = (transferId: string) =>
    sendFrame(
      encodeTeamProtocolV2Frame({
        version: 2,
        type: "file-cancel",
        transferId,
        reason: "The attachment download is no longer active.",
      }),
    );
  const writePart = (entry: Download, target: DownloadTarget) => {
    if (entry.hash) {
      const base64 = entry.base64.join("");
      entry.base64 = [];
      return target.write(base64, entry.saved);
    }
    const bytes = joinedBytes(entry.parts);
    entry.parts = [];
    return target.writeBytes ? target.writeBytes(bytes, entry.saved) : target.write(bytesToBase64(bytes), entry.saved);
  };
  const save = Effect.fn("RemoteFileReceiver.save")(function* (id: string, entry: Download) {
    if (!entry.target) return true;
    const part = writePart(entry, entry.target);
    entry.buffered = 0;
    const saved = yield* part.pipe(
      Effect.as(true),
      Effect.catch(() => Effect.succeed(false)),
    );
    if (saved) {
      entry.saved = true;
      return true;
    }
    fail(id, sourceText("error.remote.downloadIncompleteRetry"));
    yield* sendFrame(
      encodeTeamProtocolV2Frame({
        version: 2,
        type: "file-cancel",
        transferId: id,
        reason: "The device could not save the attachment.",
      }),
    );
    return false;
  });
  const nativeFileDigest = (entry: Download): Effect.Effect<string | null, FileTransferError> => {
    if (!entry.native) return Effect.succeed(null);
    if (entry.target) return entry.native.file(entry.target.ref);
    return entry.native.bytes(entry.parts[0] ?? new Uint8Array(0));
  };
  const take = Effect.fn("RemoteFileReceiver.take")(function* (id: string) {
    const reason = ended.get(id);
    if (reason !== undefined) {
      ended.delete(id);
      return yield* transferFailure(reason);
    }
    if (!downloads.get(id)?.complete) {
      if (waiters.has(id) || waiters.size >= 10)
        return yield* transferFailure(sourceText("error.remote.tooManyDownloads"));
      yield* Effect.callback<void, FileTransferError>((resume) => {
        const timer = clientRuntime.setTimeout(() => expire(id), DOWNLOAD_IDLE_MS);
        const waiter = {
          resolve: () => resume(Effect.void),
          reject: (error: Error) => resume(Effect.fail(fileTransferError(error))),
          timer,
        };
        waiters.set(id, waiter);
        return Effect.sync(() => {
          clientRuntime.clearTimeout(timer);
          if (waiters.get(id) === waiter) waiters.delete(id);
        });
      });
    }
    const entry = downloads.get(id);
    if (!entry?.complete) return yield* transferFailure(sourceText("error.remote.downloadIncompleteRetry"));
    remove(id);
    return receivedFile(entry);
  });
  const receive = Effect.fn("RemoteFileReceiver.receive")(function* (
    data: string | ArrayBuffer,
    fileRequestId: boolean = false,
  ) {
    if (typeof data !== "string") {
      const chunk = yield* Effect.try({ try: () => decodeTeamProtocolV2FileChunk(data), catch: fileTransferError });
      const entry = downloads.get(chunk.transferId);
      if (!entry) {
        if (!cancelled.has(chunk.transferId)) yield* cancelInactive(chunk.transferId);
        return true;
      }
      if (chunk.offset < entry.received && chunk.offset + chunk.bytes.length <= entry.received) return true;
      if (entry.complete || chunk.offset !== entry.received || chunk.offset + chunk.bytes.length > entry.size)
        return yield* transferFailure("The host sent an invalid attachment chunk.");
      entry.received += chunk.bytes.length;
      if (entry.hash) {
        entry.hash.update(chunk.bytes);
        let pending = chunk.bytes;
        if (entry.carry.length > 0) {
          pending = new Uint8Array(entry.carry.length + chunk.bytes.length);
          pending.set(entry.carry);
          pending.set(chunk.bytes, entry.carry.length);
        }
        const whole = pending.length - (pending.length % 3);
        entry.base64.push(bytesToBase64(pending.subarray(0, whole)));
        entry.buffered += whole;
        entry.carry = pending.slice(whole);
      } else {
        entry.parts.push(chunk.bytes);
        entry.buffered += chunk.bytes.length;
      }
      if (entry.target && entry.buffered >= SAVED_PART_BYTES) {
        entry.saving = true;
        if (!(yield* save(chunk.transferId, entry))) return true;
        entry.saving = false;
      }
      if (chunk.bytes.length > 0) touch(chunk.transferId);
      report(chunk.transferId, entry.received, entry.size);
      if (entry.received < entry.size && entry.received - entry.acknowledged < ACK_BYTES) return true;
      entry.acknowledged = entry.received;
      yield* sendFrame(
        encodeTeamProtocolV2Frame({
          version: 2,
          type: "file-ack",
          transferId: chunk.transferId,
          receivedThrough: entry.received,
        }),
      );
      return true;
    }
    const frame = yield* Effect.try({
      try: () => decodeTeamProtocolV2FileControlFrame(data, fileRequestId),
      catch: fileTransferError,
    });
    if (frame.type === "file-open") {
      const resumed = downloads.get(frame.transferId);
      if (resumed) {
        if (resumed.size !== frame.size || resumed.digest !== frame.sha256)
          return yield* transferFailure("The host repeated an attachment transfer.");
        if (frame.requestId !== undefined && !isRequestPending(frame.requestId)) {
          fail(frame.transferId, sourceText("error.remote.downloadStopped"));
          yield* cancelInactive(frame.transferId);
          return true;
        }
        yield* sendFrame(
          encodeTeamProtocolV2Frame({
            version: 2,
            type: "file-ack",
            transferId: frame.transferId,
            receivedThrough: resumed.received,
          }),
        );
        return true;
      }
      if (frame.requestId !== undefined && !isRequestPending(frame.requestId)) {
        yield* cancelInactive(frame.transferId);
        return true;
      }
      const total = [...downloads.values()]
        .filter((entry) => !entry.allowed)
        .reduce((sum, entry) => sum + entry.size, 0);
      const open = [...allowances].filter(
        (entry) =>
          !entry.taken &&
          forRequest(entry, frame.requestId) &&
          (entry.mimeType === undefined || entry.mimeType === frame.mimeType),
      );
      const targeted = open.filter((entry) => entry.target && frame.size === entry.maxBytes);
      const onlyTarget = targeted.length === 1 ? targeted[0] : undefined;
      const allowance =
        frame.size > MOBILE_ATTACHMENT_BYTES
          ? (onlyTarget ??
            open.find((entry) => !entry.target && frame.size <= entry.maxBytes) ??
            open.find((entry) => frame.size <= entry.maxBytes))
          : frame.requestId === undefined
            ? undefined
            : onlyTarget;
      if (allowance) allowance.taken = true;
      else if (
        frame.size > MOBILE_ATTACHMENT_BYTES ||
        total + frame.size > MOBILE_ATTACHMENT_BYTES * 2 ||
        downloads.size >= 10
      ) {
        yield* sendFrame(
          encodeTeamProtocolV2Frame({
            version: 2,
            type: "file-cancel",
            transferId: frame.transferId,
            reason: "Attachments must be 10 MB or smaller. Download fewer files at once.",
          }),
        );
        fail(
          frame.transferId,
          sourceText(
            frame.size <= MOBILE_ATTACHMENT_BYTES
              ? "error.remote.tooManyDownloads"
              : open.length > 0
                ? "error.remote.fileTooLarge"
                : "error.remote.attachmentTooLarge",
          ),
        );
        return true;
      }
      const watch = [...watches].find(
        (item) =>
          item.transferId === null &&
          (frame.requestId === undefined ? item.size === frame.size : item.requestId === frame.requestId),
      );
      const native = nativeDigest();
      downloads.set(frame.transferId, {
        name: frame.name,
        mimeType: frame.mimeType,
        size: frame.size,
        received: 0,
        acknowledged: 0,
        hash: native ? null : sha256.create(),
        native,
        parts: [],
        base64: [],
        buffered: 0,
        carry: new Uint8Array(0),
        target: allowance !== undefined && allowance === onlyTarget ? allowance.target : undefined,
        saved: false,
        digest: frame.sha256,
        complete: false,
        saving: false,
        allowed: allowance !== undefined,
        requestId: frame.requestId ?? watch?.requestId,
        timer: watch?.timer ?? clientRuntime.setTimeout(() => expire(frame.transferId), DOWNLOAD_IDLE_MS),
      });
      if (watch) {
        watch.timer = undefined;
        watch.transferId = frame.transferId;
        watch.onProgress(0, frame.size);
      }
      yield* sendFrame(
        encodeTeamProtocolV2Frame({ version: 2, type: "file-ack", transferId: frame.transferId, receivedThrough: 0 }),
      );
      return true;
    }
    if (frame.type === "file-complete") {
      const entry = downloads.get(frame.transferId);
      if (!entry || entry.complete) return true;
      if (entry.received !== entry.size) {
        fail(frame.transferId, sourceText("error.remote.downloadIncomplete"));
        return yield* transferFailure(sourceText("error.remote.downloadIncomplete"));
      }
      entry.saving = true;
      if (entry.hash) {
        if (hexDigest(entry.hash.digest()) !== entry.digest) {
          fail(frame.transferId, sourceText("error.remote.downloadDamaged"));
          return yield* transferFailure(sourceText("error.remote.downloadDamaged"));
        }
        if (entry.carry.length > 0) entry.base64.push(bytesToBase64(entry.carry));
        entry.carry = new Uint8Array(0);
        if (!(yield* save(frame.transferId, entry))) return true;
      } else {
        if (!(yield* save(frame.transferId, entry))) return true;
        if (!entry.target) entry.parts = [joinedBytes(entry.parts)];
        const digest = yield* nativeFileDigest(entry).pipe(Effect.catch(() => Effect.succeed(null)));
        if (digest?.toLowerCase() !== entry.digest) {
          fail(frame.transferId, sourceText("error.remote.downloadDamaged"));
          return yield* transferFailure(sourceText("error.remote.downloadDamaged"));
        }
      }
      entry.saving = false;
      entry.complete = true;
      touch(frame.transferId);
      const waiter = waiters.get(frame.transferId);
      if (waiter) {
        clientRuntime.clearTimeout(waiter.timer);
        waiters.delete(frame.transferId);
        waiter.resolve();
      }
      return true;
    }
    if (frame.type === "file-cancel" && (downloads.has(frame.transferId) || waiters.has(frame.transferId))) {
      fail(frame.transferId, sourceText("error.remote.downloadStopped"));
      return true;
    }
    return false;
  });
  return {
    allow(maxBytes: number, mimeType?: string, target?: DownloadTarget, requestId?: string) {
      const allowance: DownloadAllowance = { maxBytes, mimeType, target, taken: false, requestId };
      allowances.add(allowance);
      return () => {
        allowances.delete(allowance);
      };
    },
    watch(size: number, onProgress: (received: number, size: number) => void, requestId?: string) {
      const watch: DownloadWatch = { size, onProgress, transferId: null, requestId, timer: undefined };
      const expireWatch = () => {
        if (watch.transferId !== null) return expire(watch.transferId);
        if (paused()) watch.timer = clientRuntime.setTimeout(expireWatch, DOWNLOAD_IDLE_MS);
        else if (requestId !== undefined && isRequestPending(requestId)) stalled(requestId, Effect.void);
      };
      if (requestId !== undefined) watch.timer = clientRuntime.setTimeout(expireWatch, DOWNLOAD_IDLE_MS);
      watches.add(watch);
      return () => {
        if (watch.timer !== undefined) clientRuntime.clearTimeout(watch.timer);
        watches.delete(watch);
      };
    },
    clear() {
      for (const watch of watches) if (watch.timer !== undefined) clientRuntime.clearTimeout(watch.timer);
      watches.clear();
      for (const id of downloads.keys()) remove(id);
      ended.clear();
      cancelled.clear();
      for (const waiter of waiters.values()) {
        clientRuntime.clearTimeout(waiter.timer);
        waiter.reject(new Error(sourceText("error.remote.attachmentConnectionClosed")));
      }
      waiters.clear();
    },
    take,
    receive,
  };
}

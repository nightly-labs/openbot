import type { AttachmentByteRange } from "@openbot/contracts/team-protocol/attachment-ranges-v1";
import { Deferred, Effect } from "effect";
import type { RemoteAttachment } from "./remote-attachment-cache";
import type { RemoteWorkflowError } from "./remote-service-effects";

export const REMOTE_ATTACHMENT_PIECE_BYTES = 512 * 1024;
export const REMOTE_ATTACHMENT_BUFFER_PIECES = 64;
const READ_AHEAD_BUDGET_MS = 2_000;
const SAFE_DOWNLOAD_SHARE = 0.75;
const SAFE_MARGIN_SECONDS = 3;
const MAX_MEDIA_SECONDS = 7 * 24 * 60 * 60;
const MIN_READ_AHEAD = 2;
const MAX_READ_AHEAD = 6;
const PIECE_CACHE_BYTES = 48 * 1024 * 1024;
const PIECE_TTL_MS = 10 * 60_000;

interface StoredPiece {
  serverId: string;
  piece: RemoteAttachment;
  storedAt: number;
}

interface PieceFlow {
  inFlight: number;
  busySince: number;
  bytes: number;
  msPerPiece: number;
}

interface PendingPiece {
  serverId: string;
  request: Deferred.Deferred<RemoteAttachment, RemoteWorkflowError>;
}

export function attachmentPieceRange(index: number, size: number): AttachmentByteRange {
  const start = index * REMOTE_ATTACHMENT_PIECE_BYTES;
  return { start, length: Math.min(REMOTE_ATTACHMENT_PIECE_BYTES, size - start) };
}

interface Mp4Box {
  type: string;
  size: number;
  headerSize: number;
}

const MP4_FIRST_BOXES = new Set(["ftyp", "moov", "mdat", "free", "skip", "wide", "pnot"]);

function dataView(bytes: Uint8Array): DataView {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

function readMp4Box(view: DataView, at: number): Mp4Box | null {
  if (at < 0 || at + 8 > view.byteLength) return null;
  const size = view.getUint32(at);
  const type = String.fromCharCode(
    view.getUint8(at + 4),
    view.getUint8(at + 5),
    view.getUint8(at + 6),
    view.getUint8(at + 7),
  );
  if (size !== 1) return size >= 8 ? { type, size, headerSize: 8 } : null;
  if (at + 16 > view.byteLength) return null;
  const largeSize = Number(view.getBigUint64(at + 8));
  return largeSize >= 16 ? { type, size: largeSize, headerSize: 16 } : null;
}

function mp4MoovOffset(first: Uint8Array, size: number): number | null {
  const view = dataView(first);
  if (!MP4_FIRST_BOXES.has(readMp4Box(view, 0)?.type ?? "")) return null;
  for (let at = 0; at < size; ) {
    if (at + 16 > first.byteLength) return at;
    const box = readMp4Box(view, at);
    if (!box) return null;
    if (box.type === "moov") return at;
    at += box.size;
  }
  return null;
}

function mvhdSeconds(view: DataView, from: number, end: number): number | null {
  for (let at = from; at < Math.min(end, view.byteLength); ) {
    const box = readMp4Box(view, at);
    if (!box) return null;
    if (box.type === "mvhd") {
      const body = at + box.headerSize;
      const version = body < view.byteLength ? view.getUint8(body) : -1;
      let timescale = 0;
      let duration = 0;
      if (version === 0 && body + 20 <= view.byteLength) {
        timescale = view.getUint32(body + 12);
        duration = view.getUint32(body + 16);
      } else if (version === 1 && body + 32 <= view.byteLength) {
        timescale = view.getUint32(body + 20);
        duration = Number(view.getBigUint64(body + 24));
      }
      const seconds = timescale > 0 ? duration / timescale : 0;
      return seconds > 0 && seconds < MAX_MEDIA_SECONDS ? seconds : null;
    }
    at += box.size;
  }
  return null;
}

function mp4DurationSeconds(bytes: Uint8Array, base: number, from: number): number | null {
  const view = dataView(bytes);
  for (let at = from - base; ; ) {
    const box = readMp4Box(view, at);
    if (!box) return null;
    if (box.type === "moov") return mvhdSeconds(view, at + box.headerSize, at + box.size);
    at += box.size;
  }
}

function joinBytes(first: Uint8Array, second: Uint8Array): Uint8Array {
  const joined = new Uint8Array(first.byteLength + second.byteLength);
  joined.set(first);
  joined.set(second, first.byteLength);
  return joined;
}

function isTimedMedia(mimeType: string): boolean {
  return mimeType.startsWith("video/") || mimeType.startsWith("audio/");
}

export class RemoteAttachmentPieces {
  readonly #entries = new Map<string, StoredPiece>();
  readonly #pending = new Map<string, PendingPiece>();
  readonly #generations = new Map<string, number>();
  readonly #flows = new Map<string, PieceFlow>();
  readonly #durations = new Map<string, { serverId: string; seconds: number | null }>();
  readonly #now: () => number;
  #epoch = 0;
  #bytes = 0;

  constructor(now: () => number = Date.now) {
    this.#now = now;
  }

  readonly get = Effect.fn("RemoteAttachmentPieces.get")(function* (
    this: RemoteAttachmentPieces,
    serverId: string,
    attachmentId: string,
    index: number,
    download: () => Effect.Effect<RemoteAttachment, RemoteWorkflowError>,
  ) {
    this.#removeExpired();
    const key = JSON.stringify([serverId, attachmentId, index]);
    const entry = this.#entries.get(key);
    if (entry) {
      this.#entries.delete(key);
      this.#entries.set(key, { ...entry, storedAt: this.#now() });
      return entry.piece;
    }
    const pending = this.#pending.get(key);
    if (pending) return yield* Deferred.await(pending.request);
    const generation = this.#generation(serverId);
    const request = Deferred.makeUnsafe<RemoteAttachment, RemoteWorkflowError>();
    this.#pending.set(key, { serverId, request });
    const flow = this.#startPiece(serverId);
    return yield* download().pipe(
      Effect.tap((piece) =>
        Effect.sync(() => {
          flow.bytes += piece.bytes.byteLength;
          if (this.#generation(serverId) === generation) this.#store(key, serverId, piece);
        }),
      ),
      Effect.onExit((exit) => Deferred.done(request, exit)),
      Effect.ensuring(
        Effect.sync(() => {
          this.#endPiece(flow);
          if (this.#pending.get(key)?.request === request) this.#pending.delete(key);
        }),
      ),
    );
  });

  readAhead(serverId: string): number {
    const msPerPiece = this.#flows.get(serverId)?.msPerPiece ?? 0;
    if (msPerPiece <= 0) return MIN_READ_AHEAD;
    return Math.min(MAX_READ_AHEAD, Math.max(MIN_READ_AHEAD, Math.round(READ_AHEAD_BUDGET_MS / msPerPiece)));
  }

  readonly learnDuration = Effect.fn("RemoteAttachmentPieces.learnDuration")(
    function* (
      this: RemoteAttachmentPieces,
      serverId: string,
      attachmentId: string,
      size: number,
      piece: (index: number) => Effect.Effect<RemoteAttachment, RemoteWorkflowError>,
    ) {
      const key = JSON.stringify([serverId, attachmentId]);
      if (this.#durations.has(key)) return;
      const generation = this.#generation(serverId);
      const first = yield* piece(0);
      const moovAt = isTimedMedia(first.mimeType) ? mp4MoovOffset(first.bytes, size) : null;
      let seconds: number | null = null;
      if (moovAt !== null) {
        const index = Math.floor(moovAt / REMOTE_ATTACHMENT_PIECE_BYTES);
        const base = index * REMOTE_ATTACHMENT_PIECE_BYTES;
        const near = index === 0 ? first.bytes : (yield* piece(index)).bytes;
        seconds = mp4DurationSeconds(near, base, moovAt);
        if (seconds === null && base + near.byteLength < size)
          seconds = mp4DurationSeconds(joinBytes(near, (yield* piece(index + 1)).bytes), base, moovAt);
      }
      if (this.#generation(serverId) === generation) this.#durations.set(key, { serverId, seconds });
    },
    (operation) => operation.pipe(Effect.catch(() => Effect.void)),
  );

  safeBufferBytes(serverId: string, attachmentId: string, size: number, remainingBytes: number): number {
    const seconds = this.#durations.get(JSON.stringify([serverId, attachmentId]))?.seconds;
    const msPerPiece = this.#flows.get(serverId)?.msPerPiece ?? 0;
    if (!seconds || msPerPiece <= 0) return 0;
    const mediaBytesPerSecond = size / seconds;
    const downloadBytesPerSecond = (SAFE_DOWNLOAD_SHARE * REMOTE_ATTACHMENT_PIECE_BYTES * 1000) / msPerPiece;
    const needed =
      mediaBytesPerSecond * (remainingBytes / downloadBytesPerSecond + SAFE_MARGIN_SECONDS) - remainingBytes;
    return Math.ceil(Math.max(needed, mediaBytesPerSecond * SAFE_MARGIN_SECONDS));
  }

  #startPiece(serverId: string): PieceFlow {
    let flow = this.#flows.get(serverId);
    if (!flow) {
      flow = { inFlight: 0, busySince: 0, bytes: 0, msPerPiece: 0 };
      this.#flows.set(serverId, flow);
    }
    if (flow.inFlight === 0) {
      flow.busySince = this.#now();
      flow.bytes = 0;
    }
    flow.inFlight += 1;
    return flow;
  }

  #endPiece(flow: PieceFlow): void {
    flow.inFlight -= 1;
    if (flow.bytes > 0)
      flow.msPerPiece = (Math.max(1, this.#now() - flow.busySince) * REMOTE_ATTACHMENT_PIECE_BYTES) / flow.bytes;
  }

  forget(serverId: string): void {
    this.#flows.delete(serverId);
    for (const [key, duration] of this.#durations) if (duration.serverId === serverId) this.#durations.delete(key);
    this.#generations.set(serverId, (this.#generations.get(serverId) ?? 0) + 1);
    for (const [key, entry] of this.#entries) if (entry.serverId === serverId) this.#delete(key, entry);
    for (const [key, pending] of this.#pending) if (pending.serverId === serverId) this.#pending.delete(key);
  }

  clear(): void {
    this.#epoch += 1;
    this.#flows.clear();
    this.#durations.clear();
    this.#entries.clear();
    this.#pending.clear();
    this.#bytes = 0;
  }

  #generation(serverId: string): string {
    return `${this.#epoch}:${this.#generations.get(serverId) ?? 0}`;
  }

  #removeExpired(): void {
    const now = this.#now();
    for (const [key, entry] of this.#entries) if (now - entry.storedAt >= PIECE_TTL_MS) this.#delete(key, entry);
  }

  #store(key: string, serverId: string, piece: RemoteAttachment): void {
    for (const [oldestKey, oldest] of this.#entries) {
      if (this.#bytes + piece.bytes.byteLength <= PIECE_CACHE_BYTES) break;
      this.#delete(oldestKey, oldest);
    }
    this.#entries.set(key, { serverId, piece, storedAt: this.#now() });
    this.#bytes += piece.bytes.byteLength;
  }

  #delete(key: string, entry: StoredPiece): void {
    this.#entries.delete(key);
    this.#bytes -= entry.piece.bytes.byteLength;
  }
}

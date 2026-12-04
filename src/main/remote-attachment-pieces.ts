import type { AttachmentByteRange } from "@openbot/contracts/team-protocol/attachment-ranges-v1";
import { Deferred, Effect } from "effect";
import type { RemoteAttachment } from "./remote-attachment-cache";
import type { RemoteWorkflowError } from "./remote-service-effects";

export const REMOTE_ATTACHMENT_PIECE_BYTES = 512 * 1024;
const READ_AHEAD_BUDGET_MS = 2_000;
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

export class RemoteAttachmentPieces {
  readonly #entries = new Map<string, StoredPiece>();
  readonly #pending = new Map<string, PendingPiece>();
  readonly #generations = new Map<string, number>();
  readonly #flows = new Map<string, PieceFlow>();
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
    if (msPerPiece <= 0) return 1;
    return Math.min(MAX_READ_AHEAD, Math.max(1, Math.round(READ_AHEAD_BUDGET_MS / msPerPiece)));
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
    this.#generations.set(serverId, (this.#generations.get(serverId) ?? 0) + 1);
    for (const [key, entry] of this.#entries) if (entry.serverId === serverId) this.#delete(key, entry);
    for (const [key, pending] of this.#pending) if (pending.serverId === serverId) this.#pending.delete(key);
  }

  clear(): void {
    this.#epoch += 1;
    this.#flows.clear();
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

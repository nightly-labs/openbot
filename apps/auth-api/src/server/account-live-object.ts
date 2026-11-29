import { DurableObject } from "cloudflare:workers";
import {
  ACCOUNT_LIVE_PING,
  ACCOUNT_LIVE_PONG,
  ACCOUNT_LIVE_REPLACED_CLOSE_CODE,
  ACCOUNT_LIVE_SESSION_ENDED_CLOSE_CODE,
  ACCOUNT_LIVE_SOCKETS_PER_USER,
  type AccountLiveTopic,
  encodeAccountLiveMessage,
} from "@openbot/contracts/account-live";
import { Option, Schema } from "effect";
import type { WorkerBindings } from "./types";

export const ACCOUNT_LIVE_SOCKET_MAX_AGE_MS = 24 * 60 * 60_000;

interface AccountLiveSocket {
  connectedAt: number;
}

const SCHEMA_EXISTS = "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'live_state'";
const SCHEMA =
  "CREATE TABLE IF NOT EXISTS live_state (slot INTEGER PRIMARY KEY CHECK (slot = 1), version INTEGER NOT NULL)";
const VERSION = "SELECT version FROM live_state WHERE slot = 1";
const NEXT_VERSION = `INSERT INTO live_state(slot, version) VALUES (1, 1)
ON CONFLICT(slot) DO UPDATE SET version = live_state.version + 1
RETURNING version`;

const decodeSocketInfo = Schema.decodeUnknownOption(Schema.Struct({ connectedAt: Schema.Number }));

function socketInfo(socket: WebSocket): AccountLiveSocket {
  return Option.getOrElse(decodeSocketInfo(socket.deserializeAttachment()), () => ({ connectedAt: 0 }));
}

function closeSocket(socket: WebSocket, code: number, reason: string): void {
  try {
    socket.close(code, reason);
  } catch {}
}

export class AccountLive extends DurableObject<WorkerBindings> {
  #version: number;
  #schema: boolean;

  constructor(ctx: DurableObjectState, env: WorkerBindings) {
    super(ctx, env);
    this.#schema = ctx.storage.sql.exec(SCHEMA_EXISTS).toArray().length > 0;
    const [row] = this.#schema ? ctx.storage.sql.exec<{ version: number }>(VERSION).toArray() : [];
    this.#version = row?.version ?? 0;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(ACCOUNT_LIVE_PING, ACCOUNT_LIVE_PONG));
  }

  override async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") return new Response(null, { status: 426 });
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ connectedAt: Date.now() } satisfies AccountLiveSocket);
    this.#closeOldest();
    server.send(encodeAccountLiveMessage({ type: "state", version: this.#version }));
    return new Response(null, { status: 101, webSocket: client });
  }

  override webSocketMessage(): void {}

  override webSocketClose(socket: WebSocket, code: number): void {
    closeSocket(socket, code === 1005 || code === 1006 ? 1000 : code, "");
  }

  override webSocketError(socket: WebSocket): void {
    closeSocket(socket, 1011, "");
  }

  changed(topics: readonly AccountLiveTopic[], bookmark: string | null): number {
    if (!this.#schema) {
      this.ctx.storage.sql.exec(SCHEMA);
      this.#schema = true;
    }
    const [row] = this.ctx.storage.sql.exec<{ version: number }>(NEXT_VERSION).toArray();
    this.#version = row?.version ?? this.#version + 1;
    const message = encodeAccountLiveMessage({ type: "changed", version: this.#version, topics, bookmark });
    const expiredBefore = Date.now() - ACCOUNT_LIVE_SOCKET_MAX_AGE_MS;
    for (const socket of this.ctx.getWebSockets()) {
      try {
        socket.send(message);
      } catch {
        continue;
      }
      if (socketInfo(socket).connectedAt < expiredBefore)
        closeSocket(socket, ACCOUNT_LIVE_SESSION_ENDED_CLOSE_CODE, "Check the session again.");
    }
    return this.#version;
  }

  #closeOldest(): void {
    const sockets = this.ctx.getWebSockets();
    const extra = sockets.length - ACCOUNT_LIVE_SOCKETS_PER_USER;
    if (extra <= 0) return;
    const oldest = sockets
      .map((socket) => ({ socket, connectedAt: socketInfo(socket).connectedAt }))
      .sort((left, right) => left.connectedAt - right.connectedAt)
      .slice(0, extra);
    for (const { socket } of oldest)
      closeSocket(socket, ACCOUNT_LIVE_REPLACED_CLOSE_CODE, "A newer connection replaced this one.");
  }
}

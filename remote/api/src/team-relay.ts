import { createHash, randomBytes } from "node:crypto";
import {
  SIGNAL_TEAM_RELAY_FRAME_LIMIT,
  SIGNAL_TEAM_RELAY_GRANT_PATTERN,
  SIGNAL_TEAM_RELAY_READY,
} from "@openbot/contracts/signal-protocol/messages";

const GRANT_LIFETIME_MS = 20_000;
const JOIN_DEADLINE_MS = 5_000;
const MAX_PENDING_SOCKETS = 1_024;
const MAX_PAIRS = 4_096;

export interface TeamRelaySocket {
  id: string;
  sendText(data: string): number;
  sendBinary(data: Uint8Array): number;
  close(code: number): void;
}

interface WaitingSocket {
  socket: TeamRelaySocket;
  ip: string;
  timer: ReturnType<typeof setTimeout>;
}

interface RelayPair {
  connectionId: string;
  active(): boolean;
  expiresAt: number;
  timer: ReturnType<typeof setTimeout>;
  host: RelayEnd;
  client: RelayEnd;
}

interface RelayEnd {
  digest: string;
  socket?: TeamRelaySocket;
}

function grantDigest(grant: string) {
  return createHash("sha256").update(grant).digest("base64url");
}

export class TeamRelays {
  readonly #pairs = new Map<string, RelayPair>();
  readonly #grants = new Map<string, RelayPair>();
  readonly #waiting = new Map<string, WaitingSocket>();
  readonly #waitingPerIp = new Map<string, number>();
  readonly #joined = new Map<string, RelayPair>();

  #forwardedBytes = 0;

  get reservedPairs(): number {
    return this.#pairs.size;
  }

  get forwardedBytes(): number {
    return this.#forwardedBytes;
  }

  get available(): boolean {
    return this.#pairs.size < MAX_PAIRS;
  }

  issue(connectionId: string, active: () => boolean) {
    if (!this.available || this.#pairs.has(connectionId) || !active()) return null;
    const host = `r_${randomBytes(32).toString("base64url")}`;
    const client = `r_${randomBytes(32).toString("base64url")}`;
    const timer = setTimeout(() => this.revoke(connectionId), GRANT_LIFETIME_MS);
    timer.unref();
    const pair = {
      connectionId,
      active,
      expiresAt: Date.now() + GRANT_LIFETIME_MS,
      timer,
      host: { digest: grantDigest(host) },
      client: { digest: grantDigest(client) },
    };
    this.#pairs.set(connectionId, pair);
    this.#grants.set(pair.host.digest, pair);
    this.#grants.set(pair.client.digest, pair);
    return { host, client };
  }

  open(socket: TeamRelaySocket, ip: string, limit: number) {
    const pending = this.#waitingPerIp.get(ip) ?? 0;
    if (pending >= limit || this.#waiting.size >= MAX_PENDING_SOCKETS) {
      socket.close(1013);
      return;
    }
    const timer = setTimeout(() => {
      this.#removeWaiting(socket.id);
      socket.close(1008);
    }, JOIN_DEADLINE_MS);
    timer.unref();
    this.#waiting.set(socket.id, { socket, ip, timer });
    this.#waitingPerIp.set(ip, pending + 1);
  }

  #removeWaiting(id: string) {
    const waiting = this.#waiting.get(id);
    if (!waiting) return;
    clearTimeout(waiting.timer);
    this.#waiting.delete(id);
    const count = this.#waitingPerIp.get(waiting.ip) ?? 0;
    if (count > 1) this.#waitingPerIp.set(waiting.ip, count - 1);
    else this.#waitingPerIp.delete(waiting.ip);
  }

  receive(id: string, data: unknown) {
    const waiting = this.#waiting.get(id);
    if (waiting) {
      this.#removeWaiting(id);
      this.#join(waiting.socket, data);
      return;
    }
    const pair = this.#joined.get(id);
    if (!pair) return;
    const target = pair.host.socket?.id === id ? pair.client.socket : pair.host.socket;
    if (!target || !pair.active() || !(data instanceof Uint8Array) || data.byteLength === 0) {
      this.revoke(pair.connectionId, 1008);
      return;
    }
    if (data.byteLength > SIGNAL_TEAM_RELAY_FRAME_LIMIT) {
      this.revoke(pair.connectionId, 1009);
      return;
    }
    if (target.sendBinary(data) === 0) this.revoke(pair.connectionId, 1013);
    else this.#forwardedBytes += data.byteLength;
  }

  #join(socket: TeamRelaySocket, grant: unknown) {
    if (typeof grant !== "string" || !SIGNAL_TEAM_RELAY_GRANT_PATTERN.test(grant)) {
      socket.close(1008);
      return;
    }
    const digest = grantDigest(grant);
    const pair = this.#grants.get(digest);
    if (!pair) {
      socket.close(1008);
      return;
    }
    if (Date.now() >= pair.expiresAt || !pair.active()) {
      this.revoke(pair.connectionId);
      socket.close(1008);
      return;
    }
    this.#grants.delete(digest);
    const end = pair.host.digest === digest ? pair.host : pair.client;
    end.socket = socket;
    this.#joined.set(socket.id, pair);
    if (!pair.host.socket || !pair.client.socket) return;
    clearTimeout(pair.timer);
    if (
      pair.host.socket.sendText(SIGNAL_TEAM_RELAY_READY) === 0 ||
      pair.client.socket.sendText(SIGNAL_TEAM_RELAY_READY) === 0
    )
      this.revoke(pair.connectionId, 1013);
  }

  disconnect(id: string) {
    this.#removeWaiting(id);
    const pair = this.#joined.get(id);
    if (pair) this.revoke(pair.connectionId);
  }

  revoke(connectionId: string, code = 1000) {
    const pair = this.#pairs.get(connectionId);
    if (!pair) return;
    this.#pairs.delete(connectionId);
    clearTimeout(pair.timer);
    for (const end of [pair.host, pair.client]) {
      this.#grants.delete(end.digest);
      if (end.socket) {
        this.#joined.delete(end.socket.id);
        end.socket.close(code);
      }
    }
  }

  checkAccess() {
    for (const pair of this.#pairs.values()) if (!pair.active()) this.revoke(pair.connectionId);
  }

  close() {
    for (const connectionId of this.#pairs.keys()) this.revoke(connectionId);
    for (const { socket } of this.#waiting.values()) {
      this.#removeWaiting(socket.id);
      socket.close(1001);
    }
  }
}

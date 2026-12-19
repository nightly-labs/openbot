import {
  ACCOUNT_LIVE_CAPS_PARAM,
  ACCOUNT_LIVE_PING,
  ACCOUNT_LIVE_PONG,
  ACCOUNT_LIVE_PRESENCE_CAP,
  ACCOUNT_LIVE_REPLACED_CLOSE_CODE,
  ACCOUNT_LIVE_TOPICS,
  type AccountLiveFeature,
  type AccountLiveHosts,
  type AccountLivePresence,
  type AccountLiveTicket,
  type AccountLiveTopic,
  decodeAccountLiveHostsReply,
  decodeAccountLiveMessage,
  decodeAccountLivePresence,
  decodeAccountLiveTicketReply,
  encodeAccountLiveHostsRequest,
  encodeAccountLiveTicketRequest,
  isAccountLiveSignInRequests,
} from "@openbot/contracts/account-live";
import { decodeRemoteSessionTicket, type RemoteSessionTicket } from "@openbot/contracts/remote-control-plane";

export const ACCOUNT_LIVE_PING_INTERVAL_MS = 45_000;
export const ACCOUNT_LIVE_PONG_LIMIT_MS = 15_000;
const OPEN_LIMIT_MS = 60_000;
const INITIAL_STATE_LIMIT_MS = 20_000;
const MAX_RETRY_AFTER_MS = 5 * 60_000;
export const ACCOUNT_LIVE_RETRY_MIN_MS = 2_000;
export const ACCOUNT_LIVE_RETRY_MAX_MS = 60 * 60_000;
export const ACCOUNT_LIVE_RETRY_LIMIT = 12;
export const ACCOUNT_LIVE_RECONNECT_SPREAD_MS = 30_000;
export const ACCOUNT_LIVE_REPLACED_RETRY_MS = 10 * 60_000;
export const ACCOUNT_LIVE_WAKE_AFTER_MS = 30_000;
export const ACCOUNT_LIVE_CHECK_INTERVAL_MS = 60 * 60_000;
export const ACCOUNT_LIVE_TICKET_LIMIT_MS = 3_000;
export const ACCOUNT_LIVE_TICKETS_IN_FLIGHT = 8;
export const ACCOUNT_LIVE_HOSTS_LIMIT_MS = 5_000;
export const ACCOUNT_LIVE_HOSTS_IN_FLIGHT = 4;

export type AccountLiveHostList = Pick<AccountLiveHosts, "body" | "bookmark">;

export interface AccountLiveSocket {
  onopen: (() => void) | null;
  onmessage: ((event: { readonly data: unknown }) => void) | null;
  onclose: ((event: { readonly code: number }) => void) | null;
  onerror: ((retryAfterMs?: number) => void) | null;
  expireBearer?: (() => void) | null;
  send(text: string): void;
  close(code?: number): void;
}

export interface AccountLiveClientOptions {
  readonly open: () => AccountLiveSocket | null;
  readonly changed: (topics: ReadonlySet<AccountLiveTopic>, bookmark: string | null) => void;
  readonly liveChanged?: (live: boolean) => void;
  readonly presence?: (presence: AccountLivePresence) => void;
  readonly signInRequests?: () => void;
}

export interface AccountLiveClient {
  readonly live: boolean;
  requestTicket(sessionId: string, clientPublicKey: string): Promise<RemoteSessionTicket | null>;
  requestHosts(bookmark: string | null): Promise<AccountLiveHostList | null>;
  wake(): void;
  suspend(): void;
  resume(): void;
  stop(): void;
}

export function accountLivePresenceUrl(url: URL): string {
  const next = new URL(url);
  next.searchParams.set(ACCOUNT_LIVE_CAPS_PARAM, ACCOUNT_LIVE_PRESENCE_CAP);
  return next.toString();
}

export function liveRetryAfterMs(status: number | undefined, seconds: string | undefined): number {
  if (status !== 429 && status !== 500 && status !== 503) return 0;
  if (!seconds || !/^\d+$/u.test(seconds)) return 0;
  return Math.min(Number(seconds) * 1_000, MAX_RETRY_AFTER_MS);
}

const ALL_TOPICS: ReadonlySet<AccountLiveTopic> = new Set(ACCOUNT_LIVE_TOPICS);

type Timer = ReturnType<typeof setTimeout>;

interface Pending<Value> {
  readonly resolve: (value: Value | null) => void;
  readonly timer: Timer;
}

function settlePending<Value>(pending: Map<string, Pending<Value>>, id: string, value: Value | null): void {
  const waiting = pending.get(id);
  if (!waiting) return;
  pending.delete(id);
  clearTimeout(waiting.timer);
  waiting.resolve(value);
}

function settleAllPending<Value>(pending: Map<string, Pending<Value>>): void {
  for (const id of [...pending.keys()]) settlePending(pending, id, null);
}

function sendPending<Value>(
  pending: Map<string, Pending<Value>>,
  id: string,
  limitMs: number,
  send: () => void,
): Promise<Value | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => settlePending(pending, id, null), limitMs);
    pending.set(id, { resolve, timer });
    try {
      send();
    } catch {
      settlePending(pending, id, null);
    }
  });
}

function sessionTicket(reply: AccountLiveTicket): RemoteSessionTicket | null {
  try {
    return decodeRemoteSessionTicket({ ticket: reply.ticket, expiresAt: reply.expiresAt, signalUrl: reply.signalUrl });
  } catch {
    return null;
  }
}

export function startAccountLiveClient(options: AccountLiveClientOptions): AccountLiveClient {
  let socket: AccountLiveSocket | null = null;
  let stopped = false;
  let suspended = false;
  let live = false;
  let everLive = false;
  let version: number | null = null;
  let failures = 0;
  let closesBeforePong = 0;
  let exhausted = false;
  let retryTimer: Timer | null = null;
  let retryAt = 0;
  let retryNotBefore = 0;
  let initialStateTimer: Timer | null = null;
  let pingTimer: Timer | null = null;
  let pongTimer: Timer | null = null;
  let lastAttemptAt = 0;
  let features: ReadonlySet<AccountLiveFeature> = new Set();
  let requestSequence = 0;
  const pendingTickets = new Map<string, Pending<RemoteSessionTicket>>();
  const pendingHosts = new Map<string, Pending<AccountLiveHostList>>();
  const presenceAt = new Map<string, number>();

  const receivedPresence = (presence: AccountLivePresence) => {
    const newest = presenceAt.get(presence.host);
    if (newest !== undefined && presence.at <= newest) return;
    presenceAt.set(presence.host, presence.at);
    options.presence?.(presence);
  };

  const setLive = (next: boolean) => {
    if (live === next) return;
    live = next;
    if (next) everLive = true;
    options.liveChanged?.(next);
  };

  const clearTimer = (handle: Timer | null) => {
    if (handle !== null) clearTimeout(handle);
  };

  const clearHeartbeat = () => {
    clearTimer(pingTimer);
    clearTimer(pongTimer);
    pingTimer = null;
    pongTimer = null;
  };

  const schedulePing = (current: AccountLiveSocket) => {
    clearHeartbeat();
    pingTimer = setTimeout(() => {
      pingTimer = null;
      if (socket !== current) return;
      try {
        current.send(ACCOUNT_LIVE_PING);
      } catch {
        drop(current, 1006);
        return;
      }
      pongTimer = setTimeout(() => {
        pongTimer = null;
        if (socket === current) drop(current, 1006);
      }, ACCOUNT_LIVE_PONG_LIMIT_MS);
    }, ACCOUNT_LIVE_PING_INTERVAL_MS);
  };

  const retryDelay = (code: number): number => {
    if (code === ACCOUNT_LIVE_REPLACED_CLOSE_CODE) return ACCOUNT_LIVE_REPLACED_RETRY_MS;
    const base = Math.min(ACCOUNT_LIVE_RETRY_MAX_MS, ACCOUNT_LIVE_RETRY_MIN_MS * 2 ** Math.max(0, failures - 1));
    return Math.round(base / 2 + (Math.random() * base) / 2);
  };

  const scheduleRetry = (delayMs: number) => {
    clearTimer(retryTimer);
    retryAt = Date.now() + delayMs;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      connect();
    }, delayMs);
  };

  const retryOrStop = (delayMs: number) => {
    if (failures < ACCOUNT_LIVE_RETRY_LIMIT) {
      scheduleRetry(delayMs);
      return;
    }
    clearTimer(retryTimer);
    retryTimer = null;
    exhausted = true;
  };

  const retryAfterLimit = () => {
    if (Date.now() - lastAttemptAt < ACCOUNT_LIVE_RETRY_MAX_MS) return;
    exhausted = false;
    failures = ACCOUNT_LIVE_RETRY_LIMIT - 1;
    connect();
  };

  function drop(current: AccountLiveSocket, code: number, retryAfterMs = 0) {
    if (socket !== current) return;
    socket = null;
    clearTimer(initialStateTimer);
    initialStateTimer = null;
    clearHeartbeat();
    current.onopen = null;
    current.onmessage = null;
    current.onclose = null;
    current.onerror = null;
    try {
      current.close();
    } catch {}
    const wasLive = live;
    features = new Set();
    settleAllPending(pendingTickets);
    settleAllPending(pendingHosts);
    setLive(false);
    if (stopped || suspended) return;
    const replaced = code === ACCOUNT_LIVE_REPLACED_CLOSE_CODE;
    if (wasLive) {
      closesBeforePong = replaced ? 0 : closesBeforePong + 1;
      failures = Math.max(1, closesBeforePong);
    } else {
      failures += 1;
    }
    const spread =
      wasLive && !replaced
        ? ACCOUNT_LIVE_RETRY_MIN_MS + Math.round(Math.random() * ACCOUNT_LIVE_RECONNECT_SPREAD_MS)
        : 0;
    const delay = Math.min(ACCOUNT_LIVE_RETRY_MAX_MS, retryAfterMs + Math.max(spread, retryDelay(code)));
    retryNotBefore = Date.now() + (replaced ? delay : retryAfterMs);
    retryOrStop(delay);
  }

  const expire = (current: AccountLiveSocket) => {
    current.expireBearer?.();
    drop(current, 1006);
  };

  const received = (current: AccountLiveSocket, data: unknown) => {
    if (socket !== current) return;
    if (data === ACCOUNT_LIVE_PONG) {
      if (pongTimer !== null) {
        if (live) closesBeforePong = 0;
        schedulePing(current);
      }
      return;
    }
    const reply = decodeAccountLiveTicketReply(data);
    if (reply) {
      if (reply.type === "ticket-error" && reply.status === 401 && pendingTickets.has(reply.id)) return expire(current);
      settlePending(pendingTickets, reply.id, reply.type === "ticket" ? sessionTicket(reply) : null);
      return;
    }
    const hosts = decodeAccountLiveHostsReply(data);
    if (hosts) {
      if (hosts.type === "hosts-error" && hosts.status === 401 && pendingHosts.has(hosts.id)) return expire(current);
      settlePending(
        pendingHosts,
        hosts.id,
        hosts.type === "hosts" ? { body: hosts.body, bookmark: hosts.bookmark } : null,
      );
      return;
    }
    const presence = decodeAccountLivePresence(data);
    if (presence) {
      receivedPresence(presence);
      return;
    }
    if (isAccountLiveSignInRequests(data)) {
      options.signInRequests?.();
      return;
    }
    const message = decodeAccountLiveMessage(data);
    if (!message) return;
    if (message.type === "state") {
      clearTimer(initialStateTimer);
      initialStateTimer = null;
      const previous = version;
      version = message.version;
      features = new Set(message.features);
      failures = 0;
      setLive(true);
      if (!features.has("sign-in-requests")) options.signInRequests?.();
      if (previous !== null && previous !== message.version) options.changed(ALL_TOPICS, null);
      return;
    }
    const previous = version;
    if (previous !== null && message.version <= previous) return;
    version = message.version;
    const missed = previous !== null && message.version > previous + 1;
    options.changed(missed ? ALL_TOPICS : new Set(message.topics), message.bookmark);
  };

  function connect() {
    if (stopped || suspended || socket) return;
    lastAttemptAt = Date.now();
    let next: AccountLiveSocket | null;
    try {
      next = options.open();
    } catch {
      next = null;
    }
    if (!next) {
      failures += 1;
      retryOrStop(retryDelay(1006));
      return;
    }
    const current = next;
    socket = current;
    initialStateTimer = setTimeout(() => drop(current, 1006), OPEN_LIMIT_MS);
    current.onopen = () => {
      if (socket !== current) return;
      clearTimer(initialStateTimer);
      initialStateTimer = setTimeout(() => drop(current, 1006), INITIAL_STATE_LIMIT_MS);
      schedulePing(current);
    };
    current.onmessage = (event) => received(current, event.data);
    current.onclose = (event) => drop(current, event.code);
    current.onerror = (retryAfterMs) => drop(current, 1006, retryAfterMs);
  }

  connect();

  return {
    get live() {
      return live;
    },
    requestTicket(sessionId, clientPublicKey) {
      const current = socket;
      if (!current || !live || !features.has("tickets") || pendingTickets.size >= ACCOUNT_LIVE_TICKETS_IN_FLIGHT) {
        return Promise.resolve(null);
      }
      requestSequence += 1;
      const id = `ticket-${requestSequence}`;
      return sendPending(pendingTickets, id, ACCOUNT_LIVE_TICKET_LIMIT_MS, () =>
        current.send(encodeAccountLiveTicketRequest({ id, sessionId, clientPublicKey })),
      );
    },
    requestHosts(bookmark) {
      const current = socket;
      if (!current || !live || !features.has("hosts") || pendingHosts.size >= ACCOUNT_LIVE_HOSTS_IN_FLIGHT) {
        return Promise.resolve(null);
      }
      requestSequence += 1;
      const id = `hosts-${requestSequence}`;
      return sendPending(pendingHosts, id, ACCOUNT_LIVE_HOSTS_LIMIT_MS, () =>
        current.send(encodeAccountLiveHostsRequest({ id, bookmark })),
      );
    },
    wake() {
      if (!everLive || stopped || suspended || socket) return;
      if (exhausted) {
        retryAfterLimit();
        return;
      }
      if (retryTimer === null) return;
      const at = Date.now();
      if (at < retryNotBefore) return;
      if (retryAt - at < ACCOUNT_LIVE_WAKE_AFTER_MS || at - lastAttemptAt < ACCOUNT_LIVE_WAKE_AFTER_MS) return;
      clearTimer(retryTimer);
      retryTimer = null;
      connect();
    },
    suspend() {
      if (stopped || suspended) return;
      suspended = true;
      clearTimer(retryTimer);
      retryTimer = null;
      const current = socket;
      if (current) drop(current, 1000);
    },
    resume() {
      if (stopped || !suspended) return;
      suspended = false;
      if (exhausted) {
        retryAfterLimit();
        return;
      }
      const wait = retryAt - Date.now();
      if (failures > 0 && wait > 0) scheduleRetry(wait);
      else connect();
    },
    stop() {
      if (stopped) return;
      stopped = true;
      presenceAt.clear();
      clearTimer(retryTimer);
      retryTimer = null;
      const current = socket;
      if (current) drop(current, 1000);
      setLive(false);
    },
  };
}

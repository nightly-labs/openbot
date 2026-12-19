import { ACCOUNT_LIVE_PATH, type AccountLivePresence, type AccountLiveTopic } from "@openbot/contracts/account-live";
import type { CentralAuthState } from "@openbot/contracts/ipc";
import type { RemoteSessionTicket } from "@openbot/contracts/remote-control-plane";
import { accountBookmark, adoptAccountBookmark } from "@openbot/team-client/account-bookmark";
import {
  type AccountLiveClient,
  type AccountLiveSocket,
  accountLivePresenceUrl,
  liveRetryAfterMs,
  startAccountLiveClient,
} from "@openbot/team-client/account-live";
import { Effect } from "effect";
import { HttpsProxyAgent } from "https-proxy-agent";
import WebSocket from "ws";
import { proxyUrlFromRules } from "./signal-ingress";

const HANDSHAKE_TIMEOUT_MS = 15_000;

export interface AccountLiveConnectionOptions {
  readonly apiUrl: () => string;
  readonly bearer: () => Effect.Effect<string | null>;
  readonly refused: (bearer: string) => void;
  readonly resolveProxy: (url: string) => Effect.Effect<string>;
  readonly changed: (topics: ReadonlySet<AccountLiveTopic>) => void;
  readonly presence: (presence: AccountLivePresence) => void;
  readonly presenceLost: () => void;
  readonly signInRequests: () => void;
}

export interface AccountLiveConnection {
  readonly live: boolean;
  authChanged(state: CentralAuthState): void;
  requestTicket(sessionId: string, clientPublicKey: string): Effect.Effect<RemoteSessionTicket | null>;
  requestHosts(): Effect.Effect<unknown>;
  wake(): void;
  stop(): void;
}

interface LiveTarget {
  readonly url: string;
  readonly bearer: string;
  readonly proxyUrl: string | null;
}

function accountLiveUrl(apiUrl: string): string {
  const url = new URL(ACCOUNT_LIVE_PATH, apiUrl);
  url.protocol = url.protocol === "http:" ? "ws:" : "wss:";
  return accountLivePresenceUrl(url);
}

function messageText(data: WebSocket.RawData, isBinary: boolean): string | null {
  if (isBinary) return null;
  if (Buffer.isBuffer(data)) return data.toString("utf8");
  if (Array.isArray(data)) return Buffer.concat(data).toString("utf8");
  return Buffer.from(data).toString("utf8");
}

class DesktopAccountLiveSocket implements AccountLiveSocket {
  onopen: (() => void) | null = null;
  onmessage: ((event: { readonly data: unknown }) => void) | null = null;
  onclose: ((event: { readonly code: number }) => void) | null = null;
  onerror: AccountLiveSocket["onerror"] = null;
  #socket: WebSocket | null = null;
  #closed = false;

  constructor(target: Promise<LiveTarget | null>, refused: (bearer: string) => void) {
    void target.then(
      (resolved) => this.#connect(resolved, refused),
      () => this.#connect(null, refused),
    );
  }

  send(text: string): void {
    const socket = this.#socket;
    if (!socket || socket.readyState !== WebSocket.OPEN) throw new Error("The account live socket is not open.");
    socket.send(text);
  }

  close(): void {
    this.#closed = true;
    const socket = this.#socket;
    this.#socket = null;
    if (!socket) return;
    socket.removeAllListeners();
    socket.on("error", () => undefined);
    socket.terminate();
  }

  #connect(target: LiveTarget | null, refused: (bearer: string) => void): void {
    if (this.#closed) return;
    if (!target) {
      this.onclose?.({ code: 1006 });
      return;
    }
    const socket = new WebSocket(target.url, {
      headers: { Authorization: `Bearer ${target.bearer}` },
      handshakeTimeout: HANDSHAKE_TIMEOUT_MS,
      ...(target.proxyUrl ? { agent: new HttpsProxyAgent(target.proxyUrl) } : {}),
    });
    this.#socket = socket;
    socket.on("unexpected-response", (_request, response) => {
      if (response.statusCode === 401) refused(target.bearer);
      response.resume();
      if (this.#socket === socket)
        this.onerror?.(liveRetryAfterMs(response.statusCode, response.headers["retry-after"]));
    });
    socket.on("open", () => this.onopen?.());
    socket.on("message", (data, isBinary) => this.onmessage?.({ data: messageText(data, isBinary) }));
    socket.on("close", (code) => this.onclose?.({ code }));
    socket.on("error", () => this.onerror?.());
  }
}

export function createAccountLiveConnection(options: AccountLiveConnectionOptions): AccountLiveConnection {
  let client: AccountLiveClient | null = null;
  let userId: string | null = null;

  const target = Effect.fn("AccountLive.target")(function* () {
    const bearer = yield* options.bearer();
    if (!bearer) return null;
    const url = accountLiveUrl(options.apiUrl());
    const rules = yield* options.resolveProxy(url.replace(/^ws/u, "http"));
    return { url, bearer, proxyUrl: proxyUrlFromRules(rules) } satisfies LiveTarget;
  });

  const stop = () => {
    client?.stop();
    client = null;
    userId = null;
  };

  const start = (nextUserId: string) => {
    stop();
    userId = nextUserId;
    client = startAccountLiveClient({
      open: () => new DesktopAccountLiveSocket(Effect.runPromise(target()), options.refused),
      changed: (topics, bookmark) => {
        adoptAccountBookmark(options.apiUrl(), bookmark);
        options.changed(topics);
      },
      presence: options.presence,
      signInRequests: options.signInRequests,
      liveChanged: (live) => {
        if (!live) options.presenceLost();
      },
    });
  };

  return {
    get live() {
      return client?.live ?? false;
    },
    authChanged(state) {
      if (state.status !== "signed_in") {
        stop();
        return;
      }
      if (userId !== state.user.id) start(state.user.id);
    },
    requestTicket(sessionId, clientPublicKey) {
      const current = client;
      return current ? Effect.promise(() => current.requestTicket(sessionId, clientPublicKey)) : Effect.succeed(null);
    },
    requestHosts() {
      const current = client;
      if (!current) return Effect.succeed(null);
      const apiUrl = options.apiUrl();
      return Effect.promise(() => current.requestHosts(accountBookmark(apiUrl))).pipe(
        Effect.map((listed) => {
          if (!listed) return null;
          adoptAccountBookmark(apiUrl, listed.bookmark);
          return listed.body;
        }),
      );
    },
    wake() {
      client?.wake();
    },
    stop,
  };
}

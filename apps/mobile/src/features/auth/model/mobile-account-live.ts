import { ACCOUNT_LIVE_PATH, type AccountLivePresence, type AccountLiveTopic } from "@openbot/contracts/account-live";
import { runTeamEffect } from "@openbot/team-client";
import { type AccountAccessRequest, accountAccessTokens } from "@openbot/team-client/account-access-token";
import { adoptAccountBookmark } from "@openbot/team-client/account-bookmark";
import {
  type AccountLiveClient,
  type AccountLiveSocket,
  accountLivePresenceUrl,
  startAccountLiveClient,
} from "@openbot/team-client/account-live";
import { fetch } from "../../support/model/logged-fetch";

interface MobileAccountLiveCredential {
  readonly apiUrl: string;
  readonly sessionToken: string;
}

export interface MobileAccountLiveOptions {
  readonly changed: (topics: ReadonlySet<AccountLiveTopic>) => void;
  readonly liveChanged: (live: boolean) => void;
  readonly presence: (presence: AccountLivePresence) => void;
  readonly signInRequests: () => void;
}

const REFUSED_STATUS = /(?:^|\b(?:http|response|status)\b[^\r\n]{0,80})\b401\b/iu;

type NativeWebSocketConstructor = new (
  uri: string,
  protocols: undefined,
  options: { readonly headers: Readonly<Record<string, string>> },
) => WebSocket;

const NativeWebSocket: NativeWebSocketConstructor = WebSocket;

function errorText(event: Event): string {
  return "message" in event && typeof event.message === "string" ? event.message : "";
}

function accountLiveUrl(apiUrl: string): string {
  const url = new URL(ACCOUNT_LIVE_PATH, apiUrl);
  url.protocol = url.protocol === "http:" ? "ws:" : "wss:";
  return accountLivePresenceUrl(url);
}

class MobileAccountLiveSocket implements AccountLiveSocket {
  onopen: (() => void) | null = null;
  onmessage: ((event: { readonly data: unknown }) => void) | null = null;
  onclose: ((event: { readonly code: number }) => void) | null = null;
  onerror: (() => void) | null = null;
  expireBearer: (() => void) | null = null;
  #socket: WebSocket | null = null;
  #closed = false;

  constructor(url: string, bearer: Promise<string>, refused: (bearer: string) => void) {
    void bearer.then((resolved) => this.#connect(url, resolved, refused)).catch(() => this.#fail());
  }

  send(text: string): void {
    const socket = this.#socket;
    if (!socket || socket.readyState !== WebSocket.OPEN) throw new Error("The account live socket is not open.");
    socket.send(text);
  }

  close(): void {
    this.#closed = true;
    this.expireBearer = null;
    const socket = this.#socket;
    this.#socket = null;
    if (!socket) return;
    socket.onopen = socket.readyState === WebSocket.CONNECTING ? () => socket.close() : null;
    socket.onmessage = null;
    socket.onclose = null;
    socket.onerror = null;
    socket.close();
  }

  #fail(): void {
    if (!this.#closed) this.onclose?.({ code: 1006 });
  }

  #connect(url: string, bearer: string, refused: (bearer: string) => void): void {
    if (this.#closed) return;
    const socket = new NativeWebSocket(url, undefined, { headers: { Authorization: `Bearer ${bearer}` } });
    this.#socket = socket;
    this.expireBearer = () => refused(bearer);
    let opened = false;
    socket.onopen = () => {
      opened = true;
      this.onopen?.();
    };
    socket.onmessage = (event) => this.onmessage?.({ data: event.data });
    socket.onclose = (event) => {
      if (!opened && event.code === 1006 && REFUSED_STATUS.test(event.reason)) this.expireBearer?.();
      this.onclose?.({ code: event.code ?? 1006 });
    };
    socket.onerror = (event) => {
      if (!opened && REFUSED_STATUS.test(errorText(event))) {
        this.expireBearer?.();
        this.onerror?.();
        return;
      }
      queueMicrotask(() => {
        if (this.#socket === socket) this.onerror?.();
      });
    };
  }
}

export function startMobileAccountLive(
  credential: MobileAccountLiveCredential,
  options: MobileAccountLiveOptions,
): AccountLiveClient {
  const request: AccountAccessRequest = {
    apiUrl: credential.apiUrl,
    sessionToken: credential.sessionToken,
    path: ACCOUNT_LIVE_PATH,
    method: "GET",
    fetch: (input, init) => fetch(input, init),
  };
  return startAccountLiveClient({
    open: () =>
      new MobileAccountLiveSocket(
        accountLiveUrl(credential.apiUrl),
        runTeamEffect(accountAccessTokens.bearer(request)),
        (bearer) => accountAccessTokens.expire(request, bearer),
      ),
    changed: (topics, bookmark) => {
      adoptAccountBookmark(credential.apiUrl, bookmark);
      options.changed(topics);
    },
    liveChanged: options.liveChanged,
    presence: options.presence,
    signInRequests: options.signInRequests,
  });
}

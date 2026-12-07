import {
  ACCOUNT_LIVE_BROWSER_PATH,
  type AccountLivePresence,
  type AccountLiveTopic,
} from "@openbot/contracts/account-live";
import type { RemoteSessionTicket } from "@openbot/contracts/remote-control-plane";
import { adoptAccountBookmark } from "@openbot/team-client/account-bookmark";
import {
  type AccountLiveHostList,
  type AccountLiveSocket,
  accountLivePresenceUrl,
  startAccountLiveClient,
} from "@openbot/team-client/account-live";

export interface WebAccountLive {
  requestTicket(sessionId: string, clientPublicKey: string): Promise<RemoteSessionTicket | null>;
  requestHosts(bookmark: string | null): Promise<AccountLiveHostList | null>;
  wake(): void;
  stop(): void;
}

interface WebAccountLiveOptions {
  readonly changed: (topics: ReadonlySet<AccountLiveTopic>) => void;
  readonly liveChanged: (live: boolean) => void;
  readonly presence: (presence: AccountLivePresence) => void;
  readonly signInRequests: () => void;
}

export type WebAccountLiveFactory = (options: WebAccountLiveOptions) => WebAccountLive;

function browserAccountLiveUrl(): string {
  const url = new URL(ACCOUNT_LIVE_BROWSER_PATH, window.location.origin);
  url.protocol = url.protocol === "http:" ? "ws:" : "wss:";
  return accountLivePresenceUrl(url);
}

class BrowserAccountLiveSocket implements AccountLiveSocket {
  onopen: (() => void) | null = null;
  onmessage: ((event: { readonly data: unknown }) => void) | null = null;
  onclose: ((event: { readonly code: number }) => void) | null = null;
  onerror: (() => void) | null = null;
  readonly #socket: WebSocket;

  constructor(url: string) {
    const socket = new WebSocket(url);
    this.#socket = socket;
    socket.onopen = () => this.onopen?.();
    socket.onmessage = (event) => this.onmessage?.({ data: event.data });
    socket.onclose = (event) => this.onclose?.({ code: event.code });
    socket.onerror = () => this.onerror?.();
  }

  send(text: string): void {
    this.#socket.send(text);
  }

  close(): void {
    const socket = this.#socket;
    socket.onopen = null;
    socket.onmessage = null;
    socket.onclose = null;
    socket.onerror = null;
    socket.close();
  }
}

export const startWebAccountLive: WebAccountLiveFactory = (options) =>
  startAccountLiveClient({
    open: () => new BrowserAccountLiveSocket(browserAccountLiveUrl()),
    changed: (topics, bookmark) => {
      adoptAccountBookmark(window.location.origin, bookmark);
      options.changed(topics);
    },
    liveChanged: options.liveChanged,
    presence: options.presence,
    signInRequests: options.signInRequests,
  });

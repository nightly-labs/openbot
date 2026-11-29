import { CLIENT_BROWSER_CAPABILITY, CLIENT_BROWSER_ROUTES } from "@openbot/contracts/team-protocol/client-browser-v1";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createClientBrowserLink } from "./client-browser-link";
import {
  BROWSER_CHANGED_MESSAGE,
  BROWSER_PRESENCE_MESSAGE,
  BROWSER_RUN_MESSAGE,
  decodeSharingEnabled,
  nextOffscreenHoldDelayMs,
  nextOffscreenRetryDelayMs,
  SHARING_KEY,
  sanitizePresenceUrl,
} from "./client-browser-messages";
import { buildBrowserPresence, startClientBrowser } from "./client-browser-worker";
import { SESSION_KEY } from "./extension-storage";

type StorageChangeListener = (changes: { [key: string]: chrome.storage.StorageChange }, area: string) => void;
type MessageListener = chrome.runtime.MessageListener;

function installFakeChrome(tabs: chrome.tabs.Tab[], initialStorage: Record<string, chrome.storage.StoredValue> = {}) {
  const storage = new Map<string, chrome.storage.StoredValue>(Object.entries(initialStorage));
  const storageListeners = new Set<StorageChangeListener>();
  const messageListeners = new Set<MessageListener>();
  const tabUpdatedListeners: Array<
    (tabId: number, change: { url?: string; title?: string; groupId?: number }) => void
  > = [];
  const sentMessages: unknown[] = [];

  const stub = {
    storage: {
      local: {
        get: async (keys: string | string[] | null) => {
          const list = keys === null ? [...storage.keys()] : Array.isArray(keys) ? keys : [keys];
          return Object.fromEntries(list.flatMap((key) => (storage.has(key) ? [[key, storage.get(key)]] : [])));
        },
        set: async (items: { [key: string]: chrome.storage.StoredValue }) => {
          const changes: { [key: string]: chrome.storage.StorageChange } = {};
          for (const [key, value] of Object.entries(items)) {
            changes[key] = { oldValue: storage.get(key), newValue: value };
            storage.set(key, value);
          }
          for (const listener of storageListeners) listener(changes, "local");
        },
        remove: async (keys: string | string[]) => {
          const changes: { [key: string]: chrome.storage.StorageChange } = {};
          for (const key of Array.isArray(keys) ? keys : [keys]) {
            if (storage.has(key)) {
              changes[key] = { oldValue: storage.get(key), newValue: undefined };
              storage.delete(key);
            }
          }
          if (Object.keys(changes).length > 0) {
            for (const listener of storageListeners) listener(changes, "local");
          }
        },
      },
      onChanged: {
        addListener: (listener: StorageChangeListener) => storageListeners.add(listener),
        removeListener: (listener: StorageChangeListener) => storageListeners.delete(listener),
      },
    },
    runtime: {
      id: "ext-test",
      getURL: (path: string) => `chrome-extension://ext-test/${path}`,
      sendMessage: async (message: unknown) => {
        sentMessages.push(message);
        for (const listener of messageListeners) {
          let called = false;
          const asyncAnswer = new Promise<unknown>((resolve) => {
            const keepOpen = listener(message, { url: "chrome-extension://ext-test/sidepanel.html" }, (response) => {
              called = true;
              resolve(response);
            });
            if (!keepOpen && !called) resolve(undefined);
          });
          const value = await asyncAnswer;
          if (value !== undefined) return value;
        }
        return undefined;
      },
      onMessage: {
        addListener: (listener: MessageListener) => messageListeners.add(listener),
        removeListener: (listener: MessageListener) => messageListeners.delete(listener),
      },
    },
    tabs: {
      query: async (filter: { active?: boolean; lastFocusedWindow?: boolean }) =>
        filter.active ? tabs.filter((tab) => tab.active) : tabs,
      onUpdated: {
        addListener: (listener: (tabId: number, change: { url?: string; title?: string; groupId?: number }) => void) =>
          tabUpdatedListeners.push(listener),
      },
      onRemoved: {
        addListener: () => undefined,
        removeListener: () => undefined,
      },
      onActivated: {
        addListener: () => undefined,
      },
    },
    tabGroups: {
      TAB_GROUP_ID_NONE: -1,
      get: async () => null,
      query: async () => [],
    },
    debugger: {
      onDetach: { addListener: () => undefined },
    },
    downloads: {
      onDeterminingFilename: { addListener: () => undefined },
    },
    notifications: {
      onClicked: { addListener: () => undefined },
    },
  };

  Object.defineProperty(globalThis, "chrome", { value: stub, configurable: true, writable: true });
  return {
    storage,
    sentMessages,
    emitTabUpdated: (tabId: number, change: { url?: string; title?: string; groupId?: number }) => {
      for (const listener of tabUpdatedListeners) listener(tabId, change);
    },
  };
}

describe("browser extension opt-in tab sharing and offscreen backoff", () => {
  afterEach(() => {
    vi.useRealTimers();
    Reflect.deleteProperty(globalThis, "chrome");
  });

  it("defaults tab sharing to off and strips query strings, fragments, and credentials", () => {
    expect(decodeSharingEnabled(undefined)).toBe(false);
    expect(decodeSharingEnabled({ groupId: 7 })).toBe(false);
    expect(decodeSharingEnabled({ groupId: 7, enabled: false })).toBe(false);
    expect(decodeSharingEnabled({ groupId: 7, enabled: true })).toBe(true);

    expect(sanitizePresenceUrl("https://user:pass@example.com/app/chat?token=secret&x=1#section")).toBe(
      "https://example.com/app/chat",
    );
    expect(sanitizePresenceUrl("chrome://settings/passwords")).toBe("");

    const tabs: chrome.tabs.Tab[] = [
      {
        id: 1,
        url: "https://mail.example.com/inbox?session=abc#msg-1",
        title: "Inbox",
        active: true,
        windowId: 1,
        groupId: -1,
        lastAccessed: 100,
      },
    ];
    expect(buildBrowserPresence(false, tabs, 1)).toEqual({ sharing: false, tabs: [] });
    expect(buildBrowserPresence(true, tabs, 1)).toEqual({
      sharing: true,
      tabs: [{ id: "1", url: "https://mail.example.com/inbox", title: "Inbox", active: true }],
    });
  });

  it("does not wake offscreen until signed in and opt-in is enabled", async () => {
    vi.useFakeTimers();
    const fake = installFakeChrome([
      {
        id: 10,
        url: "https://docs.example.com/doc?code=secret#top",
        title: "Doc",
        active: true,
        windowId: 1,
        groupId: -1,
        lastAccessed: 500,
      },
    ]);
    let ensureCalls = 0;
    let closeCalls = 0;

    startClientBrowser({
      panelOpen: () => false,
      ensureOffscreen: async () => {
        ensureCalls += 1;
      },
      closeOffscreenIfIdle: async () => {
        closeCalls += 1;
      },
      hasPendingOutbox: async () => false,
    });

    await vi.advanceTimersByTimeAsync(2_500);
    expect(ensureCalls).toBe(0);

    fake.emitTabUpdated(10, { url: "https://docs.example.com/doc?code=secret#top" });
    await vi.advanceTimersByTimeAsync(500);
    expect(ensureCalls).toBe(0);

    const offPresence = await chrome.runtime.sendMessage({ kind: BROWSER_PRESENCE_MESSAGE });
    expect(offPresence).toEqual({ sharing: false, tabs: [] });

    const refused = await chrome.runtime.sendMessage({
      kind: BROWSER_RUN_MESSAGE,
      event: {
        type: "client-browser-command",
        id: "cmd-1",
        agentId: "a1",
        agentName: "Chief",
        command: { kind: "snapshot", tabId: "10" },
      },
      labels: { title: "Title", body: "Body", working: "Working" },
    });
    expect(refused).toMatchObject({ id: "cmd-1", ok: false, code: "not-shared" });

    await chrome.storage.local.set({ [SHARING_KEY]: { enabled: true, groupId: null } });
    await vi.advanceTimersByTimeAsync(0);
    expect(ensureCalls).toBe(0);

    await chrome.storage.local.set({
      [SESSION_KEY]: {
        token: "session-token",
        user: { id: "user-1", email: "user@example.com", name: null, avatarUrl: null, analyticsEnabled: null },
      },
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(ensureCalls).toBe(1);

    const onPresence = await chrome.runtime.sendMessage({ kind: BROWSER_PRESENCE_MESSAGE });
    expect(onPresence).toEqual({
      sharing: true,
      tabs: [{ id: "10", url: "https://docs.example.com/doc", title: "Doc", active: true }],
    });

    const closeBeforeSignOut = closeCalls;
    await chrome.storage.local.remove(SESSION_KEY);
    await vi.advanceTimersByTimeAsync(0);
    expect(closeCalls).toBeGreaterThan(closeBeforeSignOut);

    await chrome.storage.local.set({ [SHARING_KEY]: { enabled: false, groupId: null } });
    await vi.advanceTimersByTimeAsync(2_100);
    expect(closeCalls).toBeGreaterThanOrEqual(2);
  });

  it("only posts presence and runs heartbeat while tab sharing is enabled", async () => {
    vi.useFakeTimers();
    let sharing = false;
    installFakeChrome([]);
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (
        typeof message === "object" &&
        message !== null &&
        "kind" in message &&
        message.kind === BROWSER_PRESENCE_MESSAGE
      ) {
        sendResponse(
          sharing
            ? { sharing: true, tabs: [{ id: "1", url: "https://example.com/", title: "Example", active: true }] }
            : { sharing: false, tabs: [] },
        );
        return true;
      }
      return undefined;
    });

    const posted: unknown[] = [];
    const link = createClientBrowserLink({
      capabilities: [CLIENT_BROWSER_CAPABILITY],
      random: () => 0.5,
      request: async (_method, path, decode, body) => {
        if (path === CLIENT_BROWSER_ROUTES.presence) posted.push(body);
        return decode(undefined);
      },
    });

    await vi.advanceTimersByTimeAsync(120_000);
    expect(posted).toHaveLength(0);

    sharing = true;
    await chrome.runtime.sendMessage({ kind: BROWSER_CHANGED_MESSAGE });
    await vi.advanceTimersByTimeAsync(0);
    expect(posted).toHaveLength(1);
    expect(posted[0]).toMatchObject({ sharing: true });

    sharing = false;
    await chrome.runtime.sendMessage({ kind: BROWSER_CHANGED_MESSAGE });
    await vi.advanceTimersByTimeAsync(0);
    expect(posted).toHaveLength(2);
    expect(posted[1]).toEqual({ sharing: false, tabs: [] });

    await vi.advanceTimersByTimeAsync(120_000);
    expect(posted).toHaveLength(2);
    link.dispose();
  });

  it("retries initial presence POST failure and reposts on minimum jittered heartbeat", async () => {
    vi.useFakeTimers();
    installFakeChrome([]);
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (
        typeof message === "object" &&
        message !== null &&
        "kind" in message &&
        message.kind === BROWSER_PRESENCE_MESSAGE
      ) {
        sendResponse({
          sharing: true,
          tabs: [{ id: "1", url: "https://example.com/", title: "Example", active: true }],
        });
        return true;
      }
      return undefined;
    });

    let attempts = 0;
    const link = createClientBrowserLink({
      capabilities: [CLIENT_BROWSER_CAPABILITY],
      random: () => 0,
      request: async (_method, path, decode) => {
        if (path === CLIENT_BROWSER_ROUTES.presence) {
          attempts += 1;
          if (attempts === 1) throw new Error("transient");
        }
        return decode(undefined);
      },
    });

    await vi.advanceTimersByTimeAsync(0);
    expect(attempts).toBe(1);

    await vi.advanceTimersByTimeAsync(24_000);
    expect(attempts).toBe(2);

    await vi.advanceTimersByTimeAsync(24_000);
    expect(attempts).toBe(3);

    link.dispose();
  });

  it("jitters offscreen reconnect backoff and hold timers", () => {
    expect(nextOffscreenRetryDelayMs(null, () => 0)).toEqual({ baseDelayMs: 30_000, delayMs: 15_000 });
    expect(nextOffscreenRetryDelayMs(null, () => 1)).toEqual({ baseDelayMs: 30_000, delayMs: 30_000 });
    expect(nextOffscreenRetryDelayMs(30_000, () => 0)).toEqual({ baseDelayMs: 60_000, delayMs: 30_000 });
    expect(nextOffscreenRetryDelayMs(300_000, () => 1)).toEqual({ baseDelayMs: 300_000, delayMs: 300_000 });

    expect(nextOffscreenHoldDelayMs(() => 0)).toBe(21_000);
    expect(nextOffscreenHoldDelayMs(() => 1)).toBe(39_000);
  });
});

// @vitest-environment node

import {
  type AgentDockInputRect,
  type DynamicIslandAction,
  type DynamicIslandPreference,
  IDLE_DYNAMIC_ISLAND_PRESENTATION,
} from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { dynamicIslandIpcHandlers } from "./dynamic-island-handlers";

const { registrations } = vi.hoisted(() => ({
  registrations: new Map<string, (event: unknown, payload?: unknown) => unknown>(),
}));

vi.mock("electron", () => ({
  ipcMain: {
    handle(channel: string, listener: (event: unknown, payload?: unknown) => unknown) {
      registrations.set(channel, listener);
    },
  },
}));

const MAIN_ID = 1;
const ISLAND_ID = 2;
const OTHER_ID = 3;
const CHAT_ID = 4;

const PREFERENCE: DynamicIslandPreference = {
  enabled: true,
  hapticsEnabled: true,
  idleVisible: true,
  additionalDisplaysEnabled: false,
  widthPercent: 100,
  heightPercent: 100,
  serverVisibility: {},
  newServersVisible: true,
};

const sent: Array<[string, unknown]> = [];

function event(senderId: number, url = "openbot-app://app/helper.html?surface=dynamic-island") {
  return {
    senderFrame: { url },
    sender: {
      id: senderId,
      isDestroyed: () => false,
      isLoadingMainFrame: () => false,
      getURL: () => url,
      mainFrame: { isDestroyed: () => false, detached: false },
      send: (channel: string, payload: unknown) => sent.push([channel, payload]),
    },
  };
}

function register() {
  const regions: Array<[number, AgentDockInputRect[]]> = [];
  const xwayland: boolean[] = [];
  const saved: DynamicIslandPreference[] = [];
  const actions: DynamicIslandAction[] = [];
  const { dynamicIsland } = dynamicIslandIpcHandlers({
    dynamicIsland: {
      mainRendererIds: new Set([MAIN_ID]),
      overlayRendererIds: new Set([ISLAND_ID]),
      preference: PREFERENCE,
      presentation: IDLE_DYNAMIC_ISLAND_PRESENTATION,
      builtInDisplayGeometry: null,
      setPreference: (preference) =>
        Effect.sync(() => {
          saved.push(preference);
          return preference;
        }),
      publish: () => undefined,
      performAction: (action) =>
        Effect.sync(() => {
          actions.push(action);
        }),
      performHaptic: () => undefined,
      setInteractive: () => undefined,
      setInputRegion: (rendererId, rects) => {
        regions.push([rendererId, rects]);
      },
    },
    setXWayland: (enabled) =>
      Effect.sync(() => {
        xwayland.push(enabled);
      }),
    chatRendererIds: () => new Set([CHAT_ID]),
    keepXWayland: () => Effect.void,
  });
  for (const [name, bind] of Object.entries(dynamicIsland)) bind(`dynamicIsland:${name}`);
  const call = (name: string, senderId: number, payload?: unknown) => {
    const listener = registrations.get(`dynamicIsland:${name}`);
    if (!listener) throw new Error(`No handler for ${name}.`);
    return listener(event(senderId), payload);
  };
  return { regions, xwayland, saved, actions, call };
}

beforeEach(() => {
  registrations.clear();
  sent.length = 0;
});

describe("dynamic island handlers", () => {
  it("takes the input region only from the island window, with whole px inside the limits", () => {
    const { regions, call } = register();
    const shape = [{ x: 200, y: 0, width: 214, height: 32 }];
    expect(() => call("setInputRegion", MAIN_ID, shape)).toThrow("outside the Dynamic Island renderer");
    expect(() => call("setInputRegion", OTHER_ID, shape)).toThrow("outside the Dynamic Island renderer");
    for (const rect of [
      { x: 0, y: 0, width: 0, height: 10 },
      { x: -1, y: 0, width: 10, height: 10 },
      { x: 0.5, y: 0, width: 10, height: 10 },
    ]) {
      expect(() => call("setInputRegion", ISLAND_ID, [rect])).toThrow("input region is invalid");
    }
    expect(() => call("setInputRegion", ISLAND_ID, { rects: shape })).toThrow("input region is invalid");
    call("setInputRegion", ISLAND_ID, shape);
    call("setInputRegion", ISLAND_ID, []);
    expect(regions).toEqual([
      [ISLAND_ID, shape],
      [ISLAND_ID, []],
    ]);
  });

  it("starts on XWayland only for the main renderer, with a boolean state", async () => {
    const { xwayland, call } = register();
    expect(() => call("setXWayland", ISLAND_ID, { enabled: true })).toThrow("outside the main renderer");
    expect(() => call("setXWayland", OTHER_ID, { enabled: true })).toThrow("outside the main renderer");
    expect(() => call("setXWayland", MAIN_ID, { enabled: "yes" })).toThrow("XWayland state is required");
    await call("setXWayland", MAIN_ID, { enabled: true });
    expect(xwayland).toEqual([true]);
  });

  it("opens a takeover page in the main window only for a chat window, with a whole page", async () => {
    const { actions, call } = register();
    const page = { serverId: "local", agentId: "agent-1", tabId: "tab-1" };
    expect(() => call("openBrowserTakeover", MAIN_ID, page)).toThrow("outside the chat windows");
    expect(() => call("openBrowserTakeover", ISLAND_ID, page)).toThrow("outside the chat windows");
    expect(() => call("openBrowserTakeover", OTHER_ID, page)).toThrow("outside the chat windows");
    expect(() => call("openBrowserTakeover", CHAT_ID, { ...page, tabId: "" })).toThrow("page is invalid");
    expect(() => call("openBrowserTakeover", CHAT_ID, { serverId: "local", agentId: "agent-1" })).toThrow(
      "page is invalid",
    );
    await call("openBrowserTakeover", CHAT_ID, page);
    expect(actions).toEqual([{ type: "open-browser-takeover", ...page }]);
  });

  it("wakes only the main renderer for a delayed island update, once for its last request", () => {
    vi.useFakeTimers();
    try {
      const { call } = register();
      const wake = { token: 1, delayMs: 80 };
      expect(() => call("requestPublishWake", ISLAND_ID, wake)).toThrow("outside the main renderer");
      expect(() => call("requestPublishWake", OTHER_ID, wake)).toThrow("outside the main renderer");
      for (const invalid of [
        { token: -1, delayMs: 80 },
        { token: 1, delayMs: 5000 },
        { token: 1.5, delayMs: 80 },
      ]) {
        expect(() => call("requestPublishWake", MAIN_ID, invalid)).toThrow("publish wake is invalid");
      }
      call("requestPublishWake", MAIN_ID, wake);
      call("requestPublishWake", MAIN_ID, { token: 2, delayMs: 40 });
      vi.advanceTimersByTime(39);
      expect(sent).toEqual([]);
      vi.advanceTimersByTime(100);
      expect(sent).toEqual([["dynamic-island:publish-wake", 2]]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("rejects a renderer outside the app", () => {
    const { regions } = register();
    const listener = registrations.get("dynamicIsland:setInputRegion");
    expect(() => listener?.(event(ISLAND_ID, "https://evil.example/"), [])).toThrow("untrusted renderer");
    expect(regions).toEqual([]);
  });
});

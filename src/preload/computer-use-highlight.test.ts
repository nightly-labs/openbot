import type { OpenBotDesktopApi } from "@openbot/contracts/ipc";
import { IPC_ENDPOINTS } from "@openbot/contracts/ipc";
import { expect, it, vi } from "vitest";

const bridge = vi.hoisted(() => {
  vi.stubGlobal("window", { addEventListener: () => {}, location: { search: "" } });
  const api: { current: OpenBotDesktopApi | null } = { current: null };
  return {
    api,
    invoke: vi.fn<() => Promise<unknown>>(),
    listeners: new Map<string, Set<(event: null, payload: unknown) => void>>(),
  };
});
vi.mock("electron", () => ({
  contextBridge: {
    exposeInMainWorld: (_name: string, api: OpenBotDesktopApi) => {
      bridge.api.current = api;
    },
  },
  webUtils: {},
  ipcRenderer: {
    invoke: bridge.invoke,
    on: (channel: string, callback: (event: null, payload: unknown) => void) => {
      const listeners = bridge.listeners.get(channel) ?? new Set();
      listeners.add(callback);
      bridge.listeners.set(channel, listeners);
    },
    removeListener: (channel: string, callback: (event: null, payload: unknown) => void) =>
      bridge.listeners.get(channel)?.delete(callback),
  },
}));

import "./index";

const send = (payload: unknown) => {
  for (const handler of bridge.listeners.get(IPC_ENDPOINTS.computerUse.highlightPlacement.channel) ?? [])
    handler(null, payload);
};

const placement = {
  id: "agent-a",
  x: 10,
  y: 20,
  width: 800,
  height: 600,
  cornerRadius: 12,
  windowTitle: "Notes",
  cursor: { x: 40, y: 60 },
  covered: [{ x: 100, y: 200, width: 300, height: 400 }],
};

const other = { ...placement, id: "agent-b", x: 900, cursor: null, covered: [] };

const named = { ...other, id: "agent-c", agent: { name: "Scout", color: "#3b93f0" } };

const pressed = { ...placement, id: "agent-d", cursor: { x: 40, y: 60, pressedAt: 1_765_000_000_000 } };

it("delivers the placements of each agent and refuses a list that has an invalid placement", () => {
  if (!bridge.api.current) throw new Error("The preload API was not exposed.");
  const drawn = vi.fn();
  const stop = bridge.api.current.computerUse.onHighlightPlacement(drawn);

  send([placement, other, named, pressed]);
  expect(drawn).toHaveBeenCalledWith([placement, other, named, pressed]);

  expect(() => send(placement)).toThrow("Invalid Computer Use highlight placement.");
  expect(() => send([{ ...placement, id: 7 }])).toThrow("Invalid Computer Use highlight placement.");
  expect(() => send([{ ...placement, width: "wide" }])).toThrow("Invalid Computer Use highlight placement.");
  expect(() => send([other, { ...placement, windowTitle: undefined }])).toThrow(
    "Invalid Computer Use highlight placement.",
  );
  expect(() => send([{ ...placement, cursor: { x: 40 } }])).toThrow("Invalid Computer Use highlight placement.");
  expect(() => send([{ ...placement, cursor: { x: 40, y: 60, pressedAt: "now" } }])).toThrow(
    "Invalid Computer Use highlight placement.",
  );
  expect(() => send([{ ...placement, cursor: { x: 40, y: 60, pressedAt: Number.NaN } }])).toThrow(
    "Invalid Computer Use highlight placement.",
  );
  expect(() => send([{ ...placement, covered: {} }])).toThrow("Invalid Computer Use highlight placement.");
  expect(() => send([{ ...placement, covered: [{ x: 100, y: 200, width: 300 }] }])).toThrow(
    "Invalid Computer Use highlight placement.",
  );
  expect(() => send([{ ...named, agent: { name: "Scout" } }])).toThrow("Invalid Computer Use highlight placement.");
  expect(() => send([{ ...named, agent: { name: 7, color: "#3b93f0" } }])).toThrow(
    "Invalid Computer Use highlight placement.",
  );
  expect(() => send([{ ...named, agent: { name: "Scout", color: "red; background: url(x)" } }])).toThrow(
    "Invalid Computer Use highlight placement.",
  );
  expect(() => send([{ ...named, agent: null }])).toThrow("Invalid Computer Use highlight placement.");
  expect(drawn).toHaveBeenCalledTimes(1);

  send([]);
  expect(drawn).toHaveBeenLastCalledWith([]);

  stop();
  send([placement]);
  expect(drawn).toHaveBeenCalledTimes(2);
});

it("accepts only a boolean for OpenBot's Screen Recording access", async () => {
  if (!bridge.api.current) throw new Error("The preload API was not exposed.");
  const { computerUse } = bridge.api.current;
  bridge.invoke.mockResolvedValueOnce(false).mockResolvedValueOnce(true).mockResolvedValueOnce("false");
  await expect(computerUse.hasScreenRecordingAccess()).resolves.toBe(false);
  await expect(computerUse.hasScreenRecordingAccess()).resolves.toBe(true);
  await expect(computerUse.hasScreenRecordingAccess()).rejects.toThrow("Invalid Screen Recording permission.");
});

it("rejects a non-boolean browser profile permission from the main process", async () => {
  if (!bridge.api.current) throw new Error("The preload API was not exposed.");
  const state = { status: "ready", permissions: [], message: null, browserProfileAccess: true };
  bridge.invoke.mockResolvedValueOnce({ ...state, browserProfileAccess: "true" }).mockResolvedValueOnce(state);
  await expect(bridge.api.current.computerUse.getState()).rejects.toThrow("Invalid Computer Use state.");
  await expect(bridge.api.current.computerUse.setBrowserProfileAccess(true)).resolves.toEqual(state);
});

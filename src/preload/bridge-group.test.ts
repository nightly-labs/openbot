import type { OpenBotDesktopApi } from "@openbot/contracts/ipc";
import { IPC_ENDPOINTS, LOCAL_SERVER_ID } from "@openbot/contracts/ipc";
import { beforeEach, expect, it, vi } from "vitest";

const bridge = vi.hoisted(() => {
  vi.stubGlobal("window", { addEventListener: () => {}, location: { search: "" } });
  const api: { current: OpenBotDesktopApi | null } = { current: null };
  return {
    api,
    invoke: vi.fn<(channel: string, ...args: unknown[]) => Promise<unknown>>(),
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

function api(): OpenBotDesktopApi {
  if (!bridge.api.current) throw new Error("The preload API was not exposed.");
  return bridge.api.current;
}

function send(channel: string, payload: unknown): void {
  for (const handler of bridge.listeners.get(channel) ?? []) handler(null, payload);
}

const status = { modelId: "parakeet-tdt-0.6b-v3", phase: "ready", progress: 100, message: null };

beforeEach(() => {
  bridge.invoke.mockReset();
});

it("sends at most one input, and none when the caller passes none", async () => {
  bridge.invoke.mockResolvedValue({ text: "Hello" });
  const input = { audio: new Uint8Array([1, 2]) };

  const transcribe: (value: typeof input, extra: string) => Promise<unknown> = api().voice.transcribe;
  await expect(transcribe(input, "extra")).resolves.toEqual({ text: "Hello" });
  expect(bridge.invoke).toHaveBeenLastCalledWith(IPC_ENDPOINTS.voice.transcribe.channel, input);

  bridge.invoke.mockResolvedValue(status);
  await expect(api().voice.getModelStatus()).resolves.toEqual(status);
  expect(bridge.invoke).toHaveBeenLastCalledWith(IPC_ENDPOINTS.voice.getModelStatus.channel);
});

it("scopes a request to the selected server unless the caller names one", async () => {
  bridge.invoke.mockResolvedValue([]);

  await api().agent.listMemories("agent-1");
  expect(bridge.invoke).toHaveBeenLastCalledWith(IPC_ENDPOINTS.agentMemories.listMemories.channel, {
    serverId: LOCAL_SERVER_ID,
    payload: "agent-1",
  });
  await api().agent.listMemories("agent-1", "remote-1");
  expect(bridge.invoke).toHaveBeenLastCalledWith(IPC_ENDPOINTS.agentMemories.listMemories.channel, {
    serverId: "remote-1",
    payload: "agent-1",
  });

  await api().agent.listAgents();
  expect(bridge.invoke).toHaveBeenLastCalledWith(IPC_ENDPOINTS.agent.listAgents.channel, {
    serverId: LOCAL_SERVER_ID,
    payload: null,
  });
  await api().agent.listAgents("remote-1");
  expect(bridge.invoke).toHaveBeenLastCalledWith(IPC_ENDPOINTS.agent.listAgents.channel, {
    serverId: "remote-1",
    payload: null,
  });
});

it("rejects a result that does not decode", async () => {
  bridge.invoke.mockResolvedValue({ phase: "unknown", progress: 100, message: null });

  await expect(api().voice.getModelStatus()).rejects.toThrow("Invalid voice model status.");
});

it("decodes an event and stops at unsubscribe", () => {
  const channel = IPC_ENDPOINTS.voice.modelStatus.channel;
  const listener = vi.fn();
  const stop = api().voice.onModelStatus(listener);

  send(channel, status);
  expect(listener).toHaveBeenCalledWith(status);
  expect(() => send(channel, { phase: "unknown", progress: 100, message: null })).toThrow(
    "Invalid voice model status.",
  );

  stop();
  expect(bridge.listeners.get(channel)?.size).toBe(0);
  send(channel, status);
  expect(listener).toHaveBeenCalledTimes(1);
});

it("shares an IPC listener across scoped and selected-server subscriptions without sharing their lifetime", () => {
  const channel = IPC_ENDPOINTS.agent.scopedEvent.channel;
  const event = { type: "queue-invalidated", agentId: "agent-1" };
  const scoped = vi.fn();
  const local = vi.fn();
  const stops = Array.from({ length: 12 }, () => api().agent.onScopedEvent(scoped));
  const stopLocal = api().agent.onEvent(local);
  expect(bridge.listeners.get(channel)?.size).toBe(1);
  expect(() => send(channel, { serverId: LOCAL_SERVER_ID, event: { type: "invalid" } })).toThrow();
  expect(scoped).not.toHaveBeenCalled();
  expect(local).not.toHaveBeenCalled();

  send(channel, { serverId: "remote-1", event });
  expect(scoped).toHaveBeenCalledTimes(12);
  expect(scoped).toHaveBeenCalledWith({ serverId: "remote-1", event });
  expect(local).not.toHaveBeenCalled();
  for (const stop of stops) stop();
  send(channel, { serverId: LOCAL_SERVER_ID, event });
  expect(scoped).toHaveBeenCalledTimes(12);
  expect(local).toHaveBeenCalledWith(event);
  stopLocal();
  expect(bridge.listeners.get(channel)?.size).toBe(0);

  const stopAgain = api().agent.onEvent(local);
  stopLocal();
  send(channel, { serverId: LOCAL_SERVER_ID, event });
  expect(local).toHaveBeenCalledTimes(2);
  stopAgain();
  expect(bridge.listeners.get(channel)?.size).toBe(0);
});

it("drops a deep-link event that does not decode", () => {
  const channel = IPC_ENDPOINTS.plugins.openListing.channel;
  const listener = vi.fn();
  api().plugins.onOpenListing(listener);

  expect(() => send(channel, "Not A Slug")).not.toThrow();
  expect(() => send(channel, 42)).not.toThrow();
  expect(listener).not.toHaveBeenCalled();

  send(channel, "weather-tools");
  expect(listener).toHaveBeenCalledWith("weather-tools");
});

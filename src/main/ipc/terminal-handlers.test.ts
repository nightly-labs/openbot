// @vitest-environment node

import { TERMINAL_INPUT_LIMIT } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { terminalIpcHandlers } from "./terminal-handlers";

// Same reason as define-ipc-group.test.ts: electron cannot be imported outside an Electron process, so
// registrations are captured.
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
const OTHER_ID = 2;

function event(senderId: number, url = "openbot-app://app/index.html") {
  return { senderFrame: { url }, sender: { id: senderId } };
}

function register(mainRendererId: number | null = MAIN_ID) {
  const calls: unknown[][] = [];
  const { terminal } = terminalIpcHandlers({
    terminals: {
      open: (input) =>
        Effect.sync(() => {
          calls.push(["open", input]);
          return { agentId: input.agentId, cwd: "~", data: "", seq: 0, running: true };
        }),
      write: (agentId, data) => {
        calls.push(["write", agentId, data]);
      },
      resize: (agentId, size) => {
        calls.push(["resize", agentId, size.cols, size.rows]);
      },
      close: (agentId) =>
        Effect.sync(() => {
          calls.push(["close", agentId]);
        }),
    },
    mainRendererId: () => mainRendererId,
  });
  for (const [name, bind] of Object.entries(terminal)) bind(`terminal:${name}`);
  const call = (name: string, senderId: number, payload?: unknown, url?: string) => {
    const listener = registrations.get(`terminal:${name}`);
    if (!listener) throw new Error(`No handler for ${name}.`);
    return listener(event(senderId, url), payload);
  };
  return { calls, call };
}

beforeEach(() => registrations.clear());

describe("terminal handlers", () => {
  it("runs a shell only for the main window", () => {
    const { calls, call } = register();
    const open = { agentId: "agent-1", cols: 80, rows: 24 };
    for (const [name, payload] of [
      ["open", open],
      ["write", { agentId: "agent-1", data: "ls\r" }],
      ["resize", open],
      ["close", "agent-1"],
    ] as const) {
      expect(() => call(name, OTHER_ID, payload)).toThrow("outside the main window");
    }
    expect(calls).toEqual([]);
  });

  it("refuses every window while the main window is closed", () => {
    const { calls, call } = register(null);
    expect(() => call("write", MAIN_ID, { agentId: "agent-1", data: "ls\r" })).toThrow("outside the main window");
    expect(calls).toEqual([]);
  });

  it("rejects a renderer outside the app", () => {
    const { calls, call } = register();
    expect(() => call("write", MAIN_ID, { agentId: "agent-1", data: "ls\r" }, "https://evil.example/")).toThrow(
      "untrusted renderer",
    );
    expect(calls).toEqual([]);
  });

  it("decodes bounded input and passes only the known fields", async () => {
    const { calls, call } = register();
    expect(() => call("write", MAIN_ID, { agentId: "agent-1", data: "x".repeat(TERMINAL_INPUT_LIMIT + 1) })).toThrow(
      "Invalid terminal write input",
    );
    expect(() => call("open", MAIN_ID, { agentId: "agent-1", cols: 0, rows: 24 })).toThrow(
      "Invalid terminal open input",
    );
    expect(() => call("resize", MAIN_ID, { agentId: "agent-1", cols: 80, rows: 10_000 })).toThrow(
      "Invalid terminal resize input",
    );
    expect(() => call("close", MAIN_ID, { agentId: "agent-1" })).toThrow();
    await call("open", MAIN_ID, { agentId: "agent-1", cols: 80, rows: 24, cwd: "/" });
    await call("write", MAIN_ID, { agentId: "agent-1", data: "ls\r" });
    await call("resize", MAIN_ID, { agentId: "agent-1", cols: 100, rows: 30 });
    await call("close", MAIN_ID, "agent-1");
    expect(calls).toEqual([
      ["open", { agentId: "agent-1", cols: 80, rows: 24 }],
      ["write", "agent-1", "ls\r"],
      ["resize", "agent-1", 100, 30],
      ["close", "agent-1"],
    ]);
  });
});

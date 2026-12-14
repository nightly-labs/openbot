import type { ScreenAskSnapshot, ScreenAskWorkspace } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { screenAskIpcHandlers } from "./screen-ask-handlers";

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

const MAIN = 1;
const DOCK = 2;
const PICKER = 3;
const OTHER = 4;
const agent = {
  id: "agent-1",
  name: "Ada",
  title: "Researcher",
  description: "",
  avatarSeed: "agent-1",
  avatarHue: null,
  avatarColor: null,
  avatarUrl: null,
};
const target = { serverId: "local", agentId: agent.id };
const shortcut = { code: "Space", meta: false, alt: true, ctrl: false, shift: false };
const workspace: ScreenAskWorkspace = { ...target, serverName: "Local", agents: [agent], shortcut };
const selection = { x: 10, y: 30, width: 120, height: 60 };
const chat = { ...target, messageId: "message-1", selection };
const snapshot: ScreenAskSnapshot = {
  workspace,
  png: Uint8Array.of(1, 2, 3),
  workArea: { x: 0, y: 0, width: 1920, height: 1080 },
  cursor: { x: 20, y: 40 },
};

function frame(id: number, embedded = false, url = "openbot-app://app/helper.html?surface=screen-ask") {
  const mainFrame = { url };
  return { senderFrame: embedded ? { url } : mainFrame, sender: { id, mainFrame } };
}

function register() {
  const controller = {
    rendererId: PICKER,
    configure: vi.fn(() => "on" as const),
    open: vi.fn(),
    previewShortcut: vi.fn(() => "on" as const),
    takeSnapshot: vi.fn(() => Effect.succeed(snapshot)),
    ready: vi.fn(),
    rememberDraft: vi.fn(),
    setSending: vi.fn(),
    showChat: vi.fn(),
    openMainChat: vi.fn(),
    publishReplies: vi.fn(),
  };
  const system = {
    shortcut: vi.fn(() => ({ command: "/opt/OpenBot.AppImage --ask-screen", settings: true })),
    openSettings: vi.fn(),
  };
  const { screenAsk } = screenAskIpcHandlers({
    screenAsk: controller,
    mainRendererIds: () => new Set([MAIN]),
    dockRendererIds: () => new Set([DOCK]),
    systemShortcut: system.shortcut,
    openKeyboardSettings: system.openSettings,
  });
  for (const [name, bind] of Object.entries(screenAsk)) bind(name);
  const call = (name: keyof typeof screenAsk, event: ReturnType<typeof frame>, payload?: unknown) => {
    const listener = registrations.get(name);
    if (!listener) throw new Error(`Missing handler for ${name}.`);
    return listener(event, payload);
  };
  return { controller, system, call };
}

beforeEach(() => registrations.clear());

describe("screen selection access", () => {
  it("only sends the image to the current picker main frame", async () => {
    const { call, controller } = register();
    for (const sender of [
      frame(MAIN),
      frame(DOCK),
      frame(OTHER),
      frame(PICKER, true),
      frame(PICKER, false, "https://example.com/"),
    ]) {
      expect(() => call("previewShortcut", sender, shortcut)).toThrow();
      expect(() => call("takeSnapshot", sender)).toThrow();
      expect(() => call("ready", sender)).toThrow();
      expect(() => call("rememberDraft", sender, { ...target, text: "question" })).toThrow();
      expect(() => call("setSending", sender, true)).toThrow();
      expect(() => call("openMainChat", sender)).toThrow();
      expect(() => call("showChat", sender, chat)).toThrow();
    }
    expect(() => call("previewShortcut", frame(PICKER), { ...shortcut, alt: false })).toThrow();
    expect(() => call("previewShortcut", frame(PICKER), "Alt+Space")).toThrow();
    expect(controller.previewShortcut).not.toHaveBeenCalled();
    call("previewShortcut", frame(PICKER), null);
    call("previewShortcut", frame(PICKER), shortcut);
    expect(controller.previewShortcut.mock.calls).toEqual([[null], [shortcut]]);
    expect(controller.takeSnapshot).not.toHaveBeenCalled();
    expect(controller.ready).not.toHaveBeenCalled();
    expect(controller.showChat).not.toHaveBeenCalled();
    expect(controller.setSending).not.toHaveBeenCalled();
    expect(controller.openMainChat).not.toHaveBeenCalled();
    expect(await call("takeSnapshot", frame(PICKER))).toEqual(snapshot);
    call("ready", frame(PICKER));
    expect(() => call("setSending", frame(PICKER), "false")).toThrow();
    call("setSending", frame(PICKER), true);
    expect(controller.setSending).toHaveBeenCalledWith(true);
    call("openMainChat", frame(PICKER));
    expect(controller.openMainChat).toHaveBeenCalledOnce();
    call("showChat", frame(PICKER), chat);
    expect(controller.showChat).toHaveBeenCalledWith(chat);
    controller.rendererId = OTHER;
    expect(() => call("takeSnapshot", frame(PICKER))).toThrow();
  });

  it("only permits the main window and dock to start selection", () => {
    const { call, controller } = register();
    for (const sender of [frame(MAIN, true), frame(DOCK, true), frame(PICKER), frame(OTHER)]) {
      expect(() => call("open", sender, target)).toThrow();
    }
    expect(() => call("open", frame(MAIN), { serverId: "local" })).toThrow();
    expect(controller.open).not.toHaveBeenCalled();
    call("open", frame(MAIN), target);
    call("open", frame(DOCK), target);
    expect(controller.open.mock.calls).toEqual([[target], [target]]);
  });

  it("only accepts workspace and reply data from the main window", () => {
    const { call, controller } = register();
    const update = { ...target, messageId: "message-1", messages: [], state: "working", wait: null };
    for (const sender of [frame(MAIN, true), frame(DOCK), frame(PICKER), frame(OTHER)]) {
      expect(() => call("configure", sender, workspace)).toThrow();
      expect(() => call("configure", sender, null)).toThrow();
      expect(() => call("publishReplies", sender, update)).toThrow();
    }
    expect(() => call("configure", frame(MAIN), { ...workspace, agents: [] })).toThrow();
    expect(() => call("publishReplies", frame(MAIN), { ...update, messages: [{}] })).toThrow();
    expect(controller.configure).not.toHaveBeenCalled();
    expect(controller.publishReplies).not.toHaveBeenCalled();
    call("configure", frame(MAIN), workspace);
    call("publishReplies", frame(MAIN), update);
    call("configure", frame(MAIN), null);
    expect(controller.configure.mock.calls).toEqual([[workspace], [null]]);
    expect(controller.publishReplies).toHaveBeenCalledWith(update);
  });

  it("only gives the system shortcut command and opens keyboard settings for the main window", () => {
    const { call, system } = register();
    for (const sender of [frame(MAIN, true), frame(DOCK), frame(PICKER), frame(OTHER)]) {
      expect(() => call("systemShortcut", sender)).toThrow();
      expect(() => call("openShortcutSettings", sender)).toThrow();
    }
    expect(system.shortcut).not.toHaveBeenCalled();
    expect(system.openSettings).not.toHaveBeenCalled();
    expect(call("systemShortcut", frame(MAIN))).toEqual({
      command: "/opt/OpenBot.AppImage --ask-screen",
      settings: true,
    });
    call("openShortcutSettings", frame(MAIN));
    expect(system.openSettings).toHaveBeenCalledOnce();
  });

  it("only accepts supported global keys and rejects bare typing or accelerator strings", () => {
    const { call, controller } = register();
    for (const invalid of [
      true,
      "Alt+Space",
      { ...shortcut, code: "KeyA+Space" },
      { ...shortcut, code: "ControlLeft" },
      { ...shortcut, code: "F25" },
      { ...shortcut, code: "constructor" },
      { ...shortcut, meta: 1 },
      { ...shortcut, alt: false },
      { ...shortcut, alt: false, shift: true, code: "KeyA" },
    ]) {
      expect(() => call("configure", frame(MAIN), { ...workspace, shortcut: invalid })).toThrow();
    }
    expect(controller.configure).not.toHaveBeenCalled();
    for (const valid of [null, shortcut, { ...shortcut, alt: false, code: "F8" }, { ...shortcut, code: "KeyP" }]) {
      const input = { ...workspace, shortcut: valid };
      call("configure", frame(MAIN), input);
      expect(controller.configure).toHaveBeenLastCalledWith(input);
    }
  });

  it("only keeps bounded text for the selected agent", () => {
    const { call, controller } = register();
    for (const patch of [{ text: 0 }, { text: "a".repeat(100_001) }, { serverId: "" }, { agentId: null }]) {
      expect(() => call("rememberDraft", frame(PICKER), { ...target, text: "question", ...patch })).toThrow();
    }
    expect(controller.rememberDraft).not.toHaveBeenCalled();
    const draft = { ...target, text: "Which room?" };
    call("rememberDraft", frame(PICKER), draft);
    expect(controller.rememberDraft).toHaveBeenCalledWith(draft);
  });

  it("rejects invalid coordinates before changing the window", () => {
    const { call, controller } = register();
    for (const invalid of [{ width: 0 }, { height: Infinity }, { x: -1 }, { y: 1.5 }]) {
      expect(() => call("showChat", frame(PICKER), { ...chat, selection: { ...selection, ...invalid } })).toThrow();
    }
    expect(controller.showChat).not.toHaveBeenCalled();
  });
});

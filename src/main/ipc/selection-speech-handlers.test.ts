import { SPEECH_LIMITS } from "@openbot/contracts/ipc";
import { describe, expect, it, vi } from "vitest";
import { selectionSpeechIpcHandlers } from "./selection-speech-handlers";

const { registrations } = vi.hoisted(() => ({
  registrations: new Map<string, (event: unknown, payload: unknown) => unknown>(),
}));

vi.mock("electron", () => ({
  ipcMain: {
    handle(channel: string, listener: (event: unknown, payload: unknown) => unknown) {
      registrations.set(channel, listener);
    },
  },
}));

function register() {
  const controller = {
    popupRendererId: 2,
    popupReady: vi.fn(),
    popupAction: vi.fn(),
    publishLevel: vi.fn(() => true),
    configure: vi.fn(() => "on" as const),
    speak: vi.fn(),
    finish: vi.fn(),
  };
  const { selectionSpeech } = selectionSpeechIpcHandlers({
    selectionSpeech: controller,
    mainRendererIds: () => new Set([1]),
  });
  for (const [name, bind] of Object.entries(selectionSpeech)) bind(name);
  const call = (name: keyof typeof selectionSpeech, event: unknown, payload: unknown) => {
    const listener = registrations.get(name);
    if (!listener) throw new Error("Missing handler.");
    return listener(event, payload);
  };
  return { controller, call };
}

const mainFrame = { url: "openbot-app://app/index.html" };
const main = { senderFrame: mainFrame, sender: { id: 1, mainFrame } };
const shortcut = { code: "KeyR", ctrl: false, alt: true, shift: true, meta: false };
const config = { shortcut, controls: null };
const part = { id: 1, text: "Selected text" };
const result = { id: 1, outcome: "finished" };

describe("selection speech IPC", () => {
  it("only lets the main window configure the shortcut, request audio and finish a reading", () => {
    const { call, controller } = register();
    for (const event of [
      { ...main, sender: { id: 2, mainFrame } },
      { ...main, senderFrame: { ...mainFrame } },
      { ...main, senderFrame: null },
      { ...main, senderFrame: { url: "https://example.com" } },
    ]) {
      expect(() => call("configure", event, config)).toThrow();
      expect(() => call("speak", event, part)).toThrow();
      expect(() => call("publishLevel", event, { id: 1, level: 0.6 })).toThrow();
      expect(() => call("finish", event, result)).toThrow();
    }
    expect(controller.configure).not.toHaveBeenCalled();
    expect(controller.speak).not.toHaveBeenCalled();
    expect(controller.publishLevel).not.toHaveBeenCalled();
    expect(controller.finish).not.toHaveBeenCalled();
    call("configure", main, config);
    const withoutShortcut = { shortcut: null, controls: null };
    call("configure", main, withoutShortcut);
    call("configure", main, null);
    expect(controller.configure.mock.calls).toEqual([[config], [withoutShortcut], [null]]);
    call("speak", main, { ...part, language: "en", localOnly: false });
    expect(controller.speak).toHaveBeenCalledWith(part);
    call("finish", main, result);
    expect(controller.finish).toHaveBeenCalledWith(result);
  });

  it("only sends a bounded level and a reading ID to the meter", () => {
    const { call, controller } = register();
    for (const level of [-0.1, 1.1, Number.NaN, Number.POSITIVE_INFINITY, "0.5", null, undefined])
      expect(() => call("publishLevel", main, { id: 1, level })).toThrow();
    expect(() => call("publishLevel", main, { id: 0, level: 0.6 })).toThrow();
    expect(controller.publishLevel).not.toHaveBeenCalled();
    for (const level of [0, 0.4, 1]) {
      expect(call("publishLevel", main, { id: 1, level, text: "private" })).toBe(true);
      expect(controller.publishLevel).toHaveBeenLastCalledWith({ id: 1, level });
    }
  });

  it("only accepts local voices and supported speeds from the main window", () => {
    const { call, controller } = register();
    const frame = { url: "openbot-app://app/helper.html?surface=selection-speech" };
    const popup = { senderFrame: frame, sender: { id: 2, mainFrame: frame } };
    for (const voice of ["alice", "F0", "M6", null, 3]) {
      expect(() => call("popupAction", popup, { id: 1, action: "voice", voice })).toThrow();
      expect(() => call("configure", main, { shortcut, controls: { voice, speed: 1 } })).toThrow();
    }
    for (const speed of [0, 3, 1.1, "1.5", Number.NaN]) {
      expect(() => call("popupAction", popup, { id: 1, action: "speed", speed })).toThrow();
      expect(() => call("configure", main, { shortcut, controls: { voice: "F1", speed } })).toThrow();
    }
    expect(controller.popupAction).not.toHaveBeenCalled();
    expect(controller.configure).not.toHaveBeenCalled();
    expect(() => call("popupAction", popup, { id: 1, action: "speed", speed: 1.5 })).toThrow();
    expect(() => call("popupAction", popup, { id: 1, action: "voice", voice: "M5" })).toThrow();
    expect(() => call("popupAction", popup, { id: 1, action: "controls" })).toThrow();
    const controls = { speed: 1.5, voice: "M5" };
    call("configure", main, { shortcut, controls: { ...controls, modelId: "ignored" } });
    expect(controller.configure).toHaveBeenCalledWith({ shortcut, controls });
  });

  it("only lets the current popup send its size and control its own reading", () => {
    const { call, controller } = register();
    const frame = { url: "openbot-app://app/helper.html?surface=selection-speech" };
    const popup = { senderFrame: frame, sender: { id: 2, mainFrame: frame } };
    const action = { id: 3, action: "read" };
    for (const event of [main, { ...popup, senderFrame: { ...frame } }, { ...popup, senderFrame: null }]) {
      expect(() => call("popupReady", event, 140)).toThrow();
      expect(() => call("popupAction", event, action)).toThrow();
    }
    for (const width of [0, -1, 359.2, 361, "140", Number.NaN]) {
      expect(() => call("popupReady", popup, width)).toThrow();
    }
    for (const input of [{ id: 0 }, { id: 1.2 }, { action: "toggle" }, { action: null }])
      expect(() => call("popupAction", popup, { ...action, ...input })).toThrow();
    expect(controller.popupAction).not.toHaveBeenCalled();
    expect(controller.popupReady).not.toHaveBeenCalled();
    call("popupReady", popup, 140);
    expect(controller.popupReady).toHaveBeenCalledWith(140);
    call("popupAction", popup, { ...action, text: "ignored" });
    expect(controller.popupAction).toHaveBeenCalledWith(action);
    call("popupAction", popup, { id: 3, action: "settings", tab: "ignored" });
    expect(controller.popupAction).toHaveBeenLastCalledWith({ id: 3, action: "settings" });
    controller.popupRendererId = 4;
    expect(() => call("popupAction", popup, action)).toThrow();
  });

  it("rejects malformed, unmodified and unknown keys and invalid playback results", () => {
    const { call, controller } = register();
    for (const key of [
      undefined,
      "Alt+R",
      {
        code: "KeyC",
        ctrl: process.platform !== "darwin",
        meta: process.platform === "darwin",
        alt: false,
        shift: false,
      },
      { ...shortcut, code: "KeyR+Alt" },
      { ...shortcut, alt: false },
      { ...shortcut, ctrl: 1 },
    ])
      expect(() => call("configure", main, { shortcut: key, controls: null })).toThrow();
    for (const patch of [
      { id: 0 },
      { id: Number.MAX_SAFE_INTEGER + 1 },
      { text: [] },
      { text: " " },
      { text: "x".repeat(SPEECH_LIMITS.maximumTextLength + 1) },
    ])
      expect(() => call("speak", main, { ...part, ...patch })).toThrow();
    for (const patch of [{ id: 0 }, { id: 1.5 }, { id: "1" }, { outcome: "speak" }])
      expect(() => call("finish", main, { ...result, ...patch })).toThrow();
    expect(controller.configure).not.toHaveBeenCalled();
    expect(controller.speak).not.toHaveBeenCalled();
    expect(controller.finish).not.toHaveBeenCalled();
  });
});

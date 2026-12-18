import { SELECTION_POPUP_GROWTH, SELECTION_SPEECH_LIMIT } from "@openbot/contracts/ipc";
import { describe, expect, it } from "vitest";
import {
  decodeGlobalShortcutStatus,
  decodeSelectionChange,
  decodeSelectionMeterActive,
  decodeSelectionPopup,
  decodeSelectionSpeech,
} from "./shortcut-decoding";

describe("desktop shortcuts", () => {
  it("refuses an unknown shortcut status", () => {
    expect(decodeGlobalShortcutStatus("taken")).toBe("taken");
    expect(() => decodeGlobalShortcutStatus("invalid")).toThrow();
  });

  it("only exposes the reading state and active volume level to the popup", () => {
    const state = { id: 2, reading: false };
    expect(decodeSelectionPopup({ ...state, text: "private", voice: "M5", speed: 1.25 })).toEqual(state);
    for (const patch of [{ id: 0 }, { id: 1.5 }, { reading: "yes" }, { reading: null }])
      expect(() => decodeSelectionPopup({ ...state, ...patch })).toThrow();
    expect(() => decodeSelectionPopup({ ...state, level: 0.3 })).toThrow();
    for (const level of [null, Number.NaN, 1.1, -1, "0.4"])
      expect(() => decodeSelectionPopup({ ...state, reading: true, level })).toThrow();
    const playing = { ...state, id: 3, reading: true, level: 0.4 };
    expect(decodeSelectionPopup({ ...playing, text: "private", audio: [1, 2] })).toEqual(playing);
    expect(decodeSelectionMeterActive(false)).toBe(false);
    expect(() => decodeSelectionMeterActive("yes")).toThrow();
  });

  it("only exposes offsets inside the expanded player and a close signal during playback", () => {
    const state = { id: 8, reading: true };
    const origin = { x: SELECTION_POPUP_GROWTH.width, y: SELECTION_POPUP_GROWTH.height };
    expect(decodeSelectionPopup({ ...state, origin: { ...origin, text: "private" } })).toEqual({ ...state, origin });
    expect(decodeSelectionPopup({ ...state, closing: true, text: "private" })).toEqual({ ...state, closing: true });
    for (const patch of [
      { reading: false, origin },
      { reading: false, closing: true },
      { closing: "true" },
      { closing: true, origin },
      { closing: true, level: 0.3 },
      { origin, level: 0.5 },
      { origin: null },
      { origin: { x: origin.x + 1, y: 0 } },
      { origin: { x: 0, y: origin.y + 1 } },
      { origin: { x: -1, y: 0 } },
      { origin: { x: 0, y: 1.5 } },
      { origin: { x: Number.NaN, y: 0 } },
      { origin: { x: 1, y: "0" } },
    ])
      expect(() => decodeSelectionPopup({ ...state, ...patch })).toThrow();
  });

  it("drops unrelated values from local speech changes and rejects invalid settings", () => {
    const value = { id: 3, speed: 1.25, voice: "M2" };
    expect(decodeSelectionChange({ ...value, text: "private" })).toEqual(value);
    expect(() => decodeSelectionChange({ ...value, id: null })).toThrow();
    for (const patch of [{ id: 0 }, { voice: "eve" }, { speed: 1.75 }])
      expect(() => decodeSelectionChange({ ...value, ...patch })).toThrow();
  });

  it("only exposes a stop or a bounded reading with a positive request id", () => {
    expect(decodeSelectionSpeech(null)).toBeNull();
    const reading = { id: 1, text: "Selected text", language: "en", voice: "M1", speed: 1.5 };
    expect(decodeSelectionSpeech({ ...reading, other: "private" })).toEqual(reading);
    for (const patch of [
      { id: -1 },
      { id: 0 },
      { id: 1.5 },
      { id: Number.POSITIVE_INFINITY },
      { id: "1" },
      { language: undefined },
      { language: "invalid" },
      { text: [] },
      { text: "  " },
      { text: "x".repeat(SELECTION_SPEECH_LIMIT + 1) },
    ])
      expect(() => decodeSelectionSpeech({ ...reading, ...patch })).toThrow();
    expect(() => decodeSelectionSpeech("stop")).toThrow();
  });
});

import { type ScreenAskStatus, type ScreenAskSystemShortcut, screenAskShortcutActive } from "@openbot/contracts/ipc";
import {
  defaultShortcut,
  resolveShortcut,
  type ShortcutChord,
  shortcutRefusal,
} from "@openbot/ui/features/settings/keyboard-shortcuts";
import { createSignal } from "solid-js";
import {
  resetShortcuts,
  setShortcut,
  shortcutEnvironment,
  useShortcutOverrides,
} from "../../keyboard-shortcut-preference";
import { screenAskPort } from "./screen-ask-port";

const KEY = "openbot:screen-ask-shortcut";

function readEnabled(): boolean {
  try {
    return window.localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

interface ScreenShortcutChange {
  key: ShortcutChord | null;
  resetAll: boolean;
}

const overrides = useShortcutOverrides();
const [enabled, setEnabled] = createSignal(readEnabled());
const [recording, setRecording] = createSignal(false);
const [pending, setPending] = createSignal<ScreenShortcutChange | null>(null);
const [rejected, setRejected] = createSignal<ShortcutChord | null>(null);
const [status, setStatus] = createSignal<ScreenAskStatus>("unavailable");
const [blocked, setBlocked] = createSignal<ShortcutChord | null>(null);
const [systemShortcut, setSystemShortcut] = createSignal<ScreenAskSystemShortcut | null>(null);
let systemShortcutRequested = false;

function loadSystemShortcut(): void {
  if (systemShortcutRequested) return;
  systemShortcutRequested = true;
  void screenAskPort()
    .screenAsk.systemShortcut()
    .then(setSystemShortcut)
    .catch(() => {
      systemShortcutRequested = false;
    });
}

export { blocked as blockedScreenShortcut, pending as pendingScreenShortcut, status as screenShortcutStatus };

export function screenAskAvailable(): boolean {
  return status() !== "unavailable";
}

function requestedKey(change: ScreenShortcutChange): ShortcutChord {
  return change.key ?? defaultShortcut("askScreen", shortcutEnvironment());
}

export function screenAskShortcut(): ShortcutChord | null {
  if (!enabled() || recording()) return null;
  const change = pending();
  if (change) return requestedKey(change);
  const environment = shortcutEnvironment();
  const key = resolveShortcut("askScreen", overrides(), environment);
  return shortcutRefusal("askScreen", key, overrides(), environment) ? null : key;
}

function applyChange(change: ScreenShortcutChange): void {
  if (change.resetAll) resetShortcuts();
  else setShortcut("askScreen", change.key);
}

export function changeScreenShortcut(key: ShortcutChord | null, resetAll = false): void {
  const change = { key, resetAll };
  setRejected(null);
  if (enabled() && screenAskAvailable() && (!resetAll || overrides().askScreen)) setPending(change);
  else applyChange(change);
}

export function configuredScreenShortcut(next: ScreenAskStatus, change: ScreenShortcutChange | null): void {
  if (change !== pending()) return;
  setStatus(next);
  if (next === "foreground") loadSystemShortcut();
  setBlocked(!change && next === "taken" ? screenAskShortcut() : null);
  if (!change) return;
  if (screenAskShortcutActive(next)) applyChange(change);
  else {
    if (change.resetAll) resetShortcuts("askScreen");
    if (next === "taken") setRejected(requestedKey(change));
  }
  setPending(null);
}

function setShortcutEnabled(value: boolean): void {
  setPending(null);
  setRejected(null);
  setEnabled(value);
  try {
    window.localStorage.setItem(KEY, value ? "on" : "off");
  } catch {}
}

export function screenShortcutSettings() {
  if (!screenAskAvailable()) return;
  const unavailable = enabled() && !recording() && (status() === "taken" || !screenAskShortcut());
  const system = enabled() && status() === "foreground" ? systemShortcut() : null;
  return {
    enabled: enabled(),
    unavailable: rejected() ?? (unavailable ? resolveShortcut("askScreen", overrides(), shortcutEnvironment()) : null),
    inFrontOnly: system && {
      command: system.command,
      onOpenSettings: system.settings ? openKeyboardSettings : undefined,
    },
    onEnabledChange: setShortcutEnabled,
    onRecordingChange: (value: boolean) => {
      if (value) setRejected(null);
      setRecording(value);
    },
  };
}

function openKeyboardSettings(): void {
  void screenAskPort()
    .screenAsk.openShortcutSettings()
    .catch(() => undefined);
}

export function openScreenAsk(serverId: string, agentId: string): void {
  void screenAskPort()
    .screenAsk.open({ serverId, agentId })
    .catch(() => undefined);
}

export function screenAskForChat(serverId: string | undefined, agentId: string | undefined) {
  if (!serverId || !agentId || !screenAskAvailable()) return;
  return () => openScreenAsk(serverId, agentId);
}

import type { GlobalShortcutStatus } from "@openbot/contracts/ipc";
import {
  defaultShortcut,
  type GlobalShortcutCommand,
  resolveShortcut,
  type ShortcutChord,
  shortcutRefusal,
} from "@openbot/ui/features/settings/keyboard-shortcuts";
import { createSignal, flush } from "solid-js";
import {
  globalShortcutSwitches,
  resetShortcuts,
  setShortcut,
  shortcutEnvironment,
  useShortcutOverrides,
} from "./keyboard-shortcut-preference";

interface ShortcutChange {
  key: ShortcutChord | null;
}

function globalShortcutPreference(command: GlobalShortcutCommand) {
  const overrides = useShortcutOverrides();
  const { enabled, change: setEnabled } = globalShortcutSwitches[command];
  const [suspended, setSuspended] = createSignal(false);
  const [pending, setPending] = createSignal<ShortcutChange | null>(null);
  const [rejected, setRejected] = createSignal<ShortcutChord | null>(null);
  const [status, setStatus] = createSignal<GlobalShortcutStatus>("unavailable");
  const [blocked, setBlocked] = createSignal<ShortcutChord | null>(null);

  const available = () => status() !== "unavailable";
  const current = () => resolveShortcut(command, overrides(), shortcutEnvironment());
  const requested = (change: ShortcutChange) => change.key ?? defaultShortcut(command, shortcutEnvironment());

  function shortcut(): ShortcutChord | null {
    if (!enabled() || suspended()) return null;
    const change = pending();
    if (change) return requested(change);
    const key = current();
    return shortcutRefusal(command, key, overrides(), shortcutEnvironment()) ? null : key;
  }

  function change(key: ShortcutChord | null): void {
    setRejected(null);
    if (enabled() && available()) setPending({ key });
    else setShortcut(command, key);
  }

  function configured(next: GlobalShortcutStatus, change: ShortcutChange | null): void {
    if (change !== pending()) return;
    setStatus(next);
    setBlocked(!change && next === "taken" ? shortcut() : null);
    if (!change) return;
    if (next === "on") setShortcut(command, change.key);
    else if (next === "taken") setRejected(requested(change));
    setPending(null);
  }

  function setShortcutEnabled(value: boolean): void {
    setPending(null);
    setRejected(null);
    setEnabled(value);
  }

  function settings() {
    if (!available()) return;
    const unavailable = enabled() && !suspended() && (status() === "taken" || !shortcut());
    return {
      enabled: enabled(),
      unavailable: rejected() ?? (unavailable ? current() : null),
      onEnabledChange: setShortcutEnabled,
      onRecordingChange: (value: boolean) => {
        if (value) setRejected(null);
        setSuspended(value);
      },
    };
  }

  return {
    command,
    available,
    blocked,
    change,
    configured,
    enabled,
    pending,
    settings,
    setSuspended,
    shortcut,
    status,
  };
}

export const screenShortcut = globalShortcutPreference("askScreen");
export const selectionShortcut = globalShortcutPreference("readSelection");

export function resetKeyboardShortcuts(): void {
  const overrides = useShortcutOverrides()();
  const active = [screenShortcut, selectionShortcut].filter(
    (item) => item.enabled() && item.available() && overrides[item.command],
  );
  if (active.length > 1) {
    flush(() => {
      for (const item of active) item.setSuspended(true);
    });
    for (const item of active) item.setSuspended(false);
  }
  resetShortcuts(active.map((item) => item.command));
  for (const item of active) item.change(null);
}

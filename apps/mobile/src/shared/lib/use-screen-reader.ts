import { useSyncExternalStore } from "react";
import { AccessibilityInfo } from "react-native";

let enabled: boolean | null = null;
let started = false;
const listeners = new Set<() => void>();

function update(value: boolean): void {
  if (enabled === value) return;
  enabled = value;
  for (const notify of listeners) notify();
}

function subscribe(listener: () => void) {
  if (!started) {
    started = true;
    void AccessibilityInfo.isScreenReaderEnabled().then(update, () => update(false));
    AccessibilityInfo.addEventListener("screenReaderChanged", update);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function snapshot(): boolean {
  return enabled ?? false;
}

export function useScreenReaderOn(): boolean {
  return useSyncExternalStore(subscribe, snapshot);
}

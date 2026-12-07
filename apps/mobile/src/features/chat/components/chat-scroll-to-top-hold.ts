import { useSyncExternalStore } from "react";

const RELEASE_AFTER_TOUCH_MS = 400;

const listeners = new Set<() => void>();
let held = false;
let release: ReturnType<typeof setTimeout> | undefined;

function setHeld(next: boolean) {
  if (held === next) return;
  held = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function readHeld() {
  return held;
}

export function holdChatScrollToTop() {
  clearTimeout(release);
  release = undefined;
  setHeld(true);
}

export function releaseChatScrollToTop() {
  clearTimeout(release);
  release = setTimeout(() => setHeld(false), RELEASE_AFTER_TOUCH_MS);
}

export function useChatScrollToTopHeld() {
  return useSyncExternalStore(subscribe, readHeld);
}

import { isNumber } from "@openbot/contracts/runtime-values";
import { AppState } from "react-native";

declare global {
  interface Performance {
    readonly rnStartupTiming?: {
      readonly startTime?: number | null;
    };
  }
}

type StartupMark = "preferences" | "session" | "content";

export interface StartupDurations {
  preferences_ms?: number;
  session_ms?: number;
  content_ms?: number;
}

const STARTUP_LIMIT_MS = 10 * 60 * 1_000;
let foregroundUntilContent = AppState.currentState !== "background";
const marks = new Map<StartupMark, number>();
const backgroundBeforeContent = AppState.addEventListener("change", (state) => {
  if (state === "background") foregroundUntilContent = false;
});
const listeners = new Set<() => void>();
let reported = false;

function nativeStartTiming() {
  try {
    return performance.rnStartupTiming ?? null;
  } catch {
    return null;
  }
}

export function appStartTime(): number | null {
  const start = nativeStartTiming()?.startTime;
  return isNumber(start) && Number.isFinite(start) && start > 0 ? start : null;
}

function since(start: number, at: number | null | undefined): number | undefined {
  if (!isNumber(at) || !Number.isFinite(at) || at < start || at - start > STARTUP_LIMIT_MS) return undefined;
  return Math.round(at - start);
}

export function markStartup(mark: StartupMark): void {
  if (marks.has(mark)) return;
  marks.set(mark, performance.now());
  if (mark === "content") backgroundBeforeContent.remove();
  for (const listener of listeners) listener();
}

export function subscribeStartup(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function startupContentShown(): boolean {
  return marks.has("content");
}

export function takeStartupDurations(): StartupDurations | null {
  if (reported || !marks.has("content")) return null;
  reported = true;
  if (!foregroundUntilContent) return null;
  const start = appStartTime();
  if (start === null) return null;
  return {
    preferences_ms: since(start, marks.get("preferences")),
    session_ms: since(start, marks.get("session")),
    content_ms: since(start, marks.get("content")),
  };
}

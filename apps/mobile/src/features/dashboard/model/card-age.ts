import type { AppFormat, MobileTranslate } from "@openbot/i18n/mobile";
import { useSyncExternalStore } from "react";
import { AppState, type AppStateStatus, type NativeEventSubscription } from "react-native";
import { formatUpdatedAt } from "@/shared/lib/format-updated-at";

const MINUTE_MS = 60_000;
const DAYS_IN_AGE = 7;

const listeners = new Set<() => void>();
let clockNow = Date.now();
let timer: ReturnType<typeof setTimeout> | null = null;
let appStateSubscription: NativeEventSubscription | null = null;

function minuteOf(time: number) {
  return Math.floor(time / MINUTE_MS);
}

function readClock() {
  const time = Date.now();
  if (minuteOf(time) !== minuteOf(clockNow)) clockNow = time;
  return clockNow;
}

function tick() {
  clockNow = Date.now();
  for (const listener of listeners) listener();
}

function scheduleTick() {
  timer = setTimeout(
    () => {
      tick();
      scheduleTick();
    },
    MINUTE_MS - (Date.now() % MINUTE_MS),
  );
}

function startTimer() {
  if (timer === null) scheduleTick();
}

function stopTimer() {
  if (timer === null) return;
  clearTimeout(timer);
  timer = null;
}

function followAppState(state: AppStateStatus) {
  if (state !== "active") {
    stopTimer();
    return;
  }
  tick();
  startTimer();
}

function subscribeMinute(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    appStateSubscription = AppState.addEventListener("change", followAppState);
    if (AppState.currentState === "active") startTimer();
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    stopTimer();
    appStateSubscription?.remove();
    appStateSubscription = null;
  };
}

function subscribeNever() {
  return () => {};
}

export function useMinuteClock(active: boolean): number {
  return useSyncExternalStore(active ? subscribeMinute : subscribeNever, readClock);
}

export function cardAgeText(
  updatedAt: string,
  now: number,
  text: { t: MobileTranslate; format: AppFormat },
): string | null {
  const time = Date.parse(updatedAt);
  if (Number.isNaN(time)) return null;
  const minutes = Math.max(0, Math.floor((now - time) / MINUTE_MS));
  if (minutes < 1) return text.t("mobile.server.dashboard.updatedNow");
  if (minutes < 60) return text.t("mobile.server.dashboard.updatedMinutes", { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return text.t("mobile.server.dashboard.updatedHours", { count: hours });
  const days = Math.floor(hours / 24);
  if (days < DAYS_IN_AGE) return text.t("mobile.server.dashboard.updatedDays", { count: days });
  return text.t("mobile.server.dashboard.updatedOn", { date: formatUpdatedAt(updatedAt, text.format) });
}

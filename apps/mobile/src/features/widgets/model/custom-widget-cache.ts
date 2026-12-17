import { decodeWidgetValues, type WidgetValue } from "@openbot/contracts/custom-widget-design";
import { type CustomWidget, decodeCustomWidgetSnapshot } from "@openbot/contracts/custom-widgets";
import { isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { File } from "expo-file-system";
import { create } from "zustand";
import { useAppLock } from "@/features/app-lock/model/app-lock";
import { appLockEnabled } from "@/features/app-lock/model/app-lock-storage";
import { supportLog, supportLogValue } from "@/features/support/model/support-log";

const CACHE_FILE = "custom-widgets.json";
const CACHE_VERSION = 1;

interface SavedHealthValues {
  values: Readonly<Record<string, WidgetValue>>;
  at: number;
}

export interface SavedCustomWidgets {
  servers: Readonly<Record<string, readonly CustomWidget[]>>;
  androidChoice: string;
  health: Readonly<Record<string, SavedHealthValues>>;
}

const EMPTY: SavedCustomWidgets = { servers: {}, androidChoice: "", health: {} };

export const useSavedCustomWidgets = create<SavedCustomWidgets & { loadedFrom: string | null }>(() => ({
  ...EMPTY,
  loadedFrom: null,
}));

function cacheFile(dir: string): File | null {
  return dir ? new File(dir, CACHE_FILE) : null;
}

function decodeServers(value: unknown): Record<string, readonly CustomWidget[]> {
  if (!isDynamicRecord(value)) return {};
  return Object.fromEntries(
    Object.entries(value).flatMap(([serverId, widgets]) => {
      try {
        return [[serverId, decodeCustomWidgetSnapshot({ revision: 0, widgets }).widgets]];
      } catch {
        return [];
      }
    }),
  );
}

function decodeHealth(value: unknown): Record<string, SavedHealthValues> {
  if (!isDynamicRecord(value)) return {};
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, entry]) => {
      if (!isDynamicRecord(entry) || !isNumber(entry.at)) return [];
      try {
        return [[key, { values: decodeWidgetValues(entry.values), at: entry.at }]];
      } catch {
        return [];
      }
    }),
  );
}

function readCache(file: File): SavedCustomWidgets {
  try {
    if (!file.exists) return EMPTY;
    const saved = JSON.parse(file.textSync());
    if (!isDynamicRecord(saved) || saved.version !== CACHE_VERSION) return EMPTY;
    return {
      servers: decodeServers(saved.servers),
      androidChoice: isString(saved.androidChoice) ? saved.androidChoice : "",
      health: decodeHealth(saved.health),
    };
  } catch {
    return EMPTY;
  }
}

function writeCache(dir: string, next: SavedCustomWidgets): void {
  const file = cacheFile(dir);
  if (!file) return;
  try {
    if (Object.keys(next.servers).length === 0 && !next.androidChoice && Object.keys(next.health).length === 0) {
      if (file.exists) file.delete();
      return;
    }
    file.writeSync(JSON.stringify({ version: CACHE_VERSION, ...next }));
  } catch (error) {
    supportLog.add("warn", "app", `Widget data not saved: ${supportLogValue(error)}`);
  }
}

export function loadSavedCustomWidgets(dir: string): void {
  if (useSavedCustomWidgets.getState().loadedFrom === dir) return;
  const file = cacheFile(dir);
  useSavedCustomWidgets.setState({ ...(file ? readCache(file) : EMPTY), loadedFrom: dir });
}

export function customWidgetDataLocked(): boolean {
  const lock = useAppLock.getState();
  return lock.status !== "ready" || appLockEnabled(lock.config);
}

function update(dir: string, change: (current: SavedCustomWidgets) => SavedCustomWidgets): void {
  if (customWidgetDataLocked()) return;
  const { loadedFrom: _loaded, ...current } = useSavedCustomWidgets.getState();
  const next = change(current);
  if (
    next.servers === current.servers &&
    next.androidChoice === current.androidChoice &&
    next.health === current.health
  )
    return;
  useSavedCustomWidgets.setState(next);
  writeCache(dir, next);
}

export function saveServerCustomWidgets(dir: string, serverId: string, widgets: readonly CustomWidget[]): void {
  update(dir, (current) => {
    const before = current.servers[serverId];
    if (before && JSON.stringify(before) === JSON.stringify(widgets)) return current;
    const choiceGone =
      current.androidChoice.startsWith(`${serverId}/`) &&
      !widgets.some((widget) => current.androidChoice === `${serverId}/${widget.id}`);
    const healthKeys = new Set(
      widgets.filter((widget) => widget.refresh?.source === "health").map((widget) => `${serverId}/${widget.id}`),
    );
    return {
      servers: { ...current.servers, [serverId]: widgets },
      androidChoice: choiceGone ? "" : current.androidChoice,
      health: keptHealth(current.health, (key) => !key.startsWith(`${serverId}/`) || healthKeys.has(key)),
    };
  });
}

export function keepCustomWidgetServers(dir: string, serverIds: ReadonlySet<string>): void {
  update(dir, (current) => {
    const kept = Object.entries(current.servers).filter(([serverId]) => serverIds.has(serverId));
    const keys = new Set(kept.flatMap(([serverId, widgets]) => widgets.map((widget) => `${serverId}/${widget.id}`)));
    const servers = kept.length === Object.keys(current.servers).length ? current.servers : Object.fromEntries(kept);
    const androidChoice = current.androidChoice && keys.has(current.androidChoice) ? current.androidChoice : "";
    const health = keptHealth(current.health, (key) => keys.has(key));
    return servers === current.servers && androidChoice === current.androidChoice && health === current.health
      ? current
      : { servers, androidChoice, health };
  });
}

function keptHealth(
  health: SavedCustomWidgets["health"],
  keep: (key: string) => boolean,
): SavedCustomWidgets["health"] {
  const kept = Object.entries(health).filter(([key]) => keep(key));
  return kept.length === Object.keys(health).length ? health : Object.fromEntries(kept);
}

export function saveCustomWidgetHealthValues(dir: string, key: string, values: Record<string, WidgetValue>): void {
  update(dir, (current) => ({ ...current, health: { ...current.health, [key]: { values, at: Date.now() } } }));
}

export function withHealthValues(
  serverId: string,
  widget: CustomWidget,
  health: SavedCustomWidgets["health"],
): CustomWidget {
  const saved = health[`${serverId}/${widget.id}`];
  if (!saved || widget.refresh?.source !== "health" || widget.body.layout !== "design") return widget;
  const design = widget.body.design;
  return {
    ...widget,
    body: { layout: "design", design: { ...design, values: { ...design.values, ...saved.values } } },
    updatedAt: new Date(Math.max(saved.at, Date.parse(widget.updatedAt))).toISOString(),
  };
}

export function chooseAndroidCustomWidget(dir: string, key: string): void {
  update(dir, (current) => (current.androidChoice === key ? current : { ...current, androidChoice: key }));
}

export function deleteSavedCustomWidgets(dir: string): void {
  useSavedCustomWidgets.setState({ ...EMPTY, loadedFrom: dir });
  const file = cacheFile(dir);
  try {
    if (file?.exists) file.delete();
  } catch (error) {
    supportLog.add("warn", "app", `Widget data not removed: ${supportLogValue(error)}`);
  }
}

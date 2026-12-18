import type { NotificationRules } from "@openbot/contracts/ipc";
import { create } from "zustand";

export const useNotificationRules = create<{
  servers: Readonly<Record<string, NotificationRules>>;
  loadFailed: readonly string[];
}>(() => ({ servers: {}, loadFailed: [] }));

let epoch = 0;
let nextChangeId = 0;
const saves = new Map<string, number>();
const loads = new Map<string, symbol>();
const pending = new Map<string, { id: number; change: (rules: NotificationRules) => NotificationRules }[]>();
const queues = new Map<string, Promise<void>>();
const confirmed = new Map<string, NotificationRules>();

function withPending(serverId: string, rules: NotificationRules): NotificationRules {
  return (pending.get(serverId) ?? []).reduce((shown, entry) => entry.change(shown), rules);
}

export async function loadNotificationRules(serverId: string, load: () => Promise<NotificationRules>): Promise<void> {
  const read = Symbol();
  const saveGeneration = saves.get(serverId);
  const current = () => loads.get(serverId) === read && saves.get(serverId) === saveGeneration;
  loads.set(serverId, read);
  try {
    const rules = await load();
    if (!current()) return;
    confirmed.set(serverId, rules);
    put(serverId, withPending(serverId, rules));
  } catch (cause) {
    if (!current()) return;
    useNotificationRules.setState((state) => ({
      loadFailed: state.loadFailed.includes(serverId) ? state.loadFailed : [...state.loadFailed, serverId],
    }));
    throw cause;
  } finally {
    if (loads.get(serverId) === read) loads.delete(serverId);
  }
}

export function setNotificationRules(serverId: string, rules: NotificationRules): void {
  confirmed.set(serverId, rules);
  showConfirmed(serverId);
}

function showConfirmed(serverId: string): void {
  const rules = confirmed.get(serverId);
  if (!rules) return;
  saves.set(serverId, (saves.get(serverId) ?? 0) + 1);
  put(serverId, withPending(serverId, rules));
}

export async function writeNotificationRules(
  serverId: string,
  change: (rules: NotificationRules) => NotificationRules,
  request: () => Promise<NotificationRules>,
): Promise<void> {
  if (!confirmed.has(serverId)) return;
  const started = epoch;
  const id = nextChangeId++;
  pending.set(serverId, [...(pending.get(serverId) ?? []), { id, change }]);
  showConfirmed(serverId);
  const forget = () => {
    const left = (pending.get(serverId) ?? []).filter((entry) => entry.id !== id);
    if (left.length > 0) pending.set(serverId, left);
    else pending.delete(serverId);
  };
  const run = (queues.get(serverId) ?? Promise.resolve()).then(async () => {
    if (started !== epoch) return;
    try {
      const saved = await request();
      forget();
      if (started === epoch) setNotificationRules(serverId, saved);
    } catch (cause) {
      forget();
      if (started === epoch) showConfirmed(serverId);
      throw cause;
    }
  });
  const queued = run.catch(() => undefined);
  queues.set(serverId, queued);
  void queued.then(() => {
    if (queues.get(serverId) === queued) queues.delete(serverId);
  });
  await run;
}

export function clearNotificationRules(): void {
  epoch += 1;
  saves.clear();
  loads.clear();
  pending.clear();
  queues.clear();
  confirmed.clear();
  useNotificationRules.setState({ servers: {}, loadFailed: [] });
}

function put(serverId: string, rules: NotificationRules): void {
  useNotificationRules.setState((state) => ({
    servers: { ...state.servers, [serverId]: rules },
    loadFailed: state.loadFailed.filter((id) => id !== serverId),
  }));
}

import type { NotificationRules } from "@openbot/contracts/ipc";
import { create } from "zustand";

export const useNotificationRules = create<{
  servers: Readonly<Record<string, NotificationRules>>;
  loadFailed: readonly string[];
}>(() => ({ servers: {}, loadFailed: [] }));

let epoch = 0;
let nextChangeId = 0;
const saves = new Map<string, number>();
const pending = new Map<string, { id: number; change: (rules: NotificationRules) => NotificationRules }[]>();
const queues = new Map<string, Promise<void>>();

function withPending(serverId: string, rules: NotificationRules): NotificationRules {
  return (pending.get(serverId) ?? []).reduce((shown, entry) => entry.change(shown), rules);
}

export async function loadNotificationRules(serverId: string, load: () => Promise<NotificationRules>): Promise<void> {
  const started = { epoch, saves: saves.get(serverId) ?? 0 };
  try {
    const rules = await load();
    if (started.epoch !== epoch || started.saves !== (saves.get(serverId) ?? 0)) return;
    put(serverId, withPending(serverId, rules));
  } catch (cause) {
    if (started.epoch !== epoch) return;
    useNotificationRules.setState((state) => ({
      loadFailed: state.loadFailed.includes(serverId) ? state.loadFailed : [...state.loadFailed, serverId],
    }));
    throw cause;
  }
}

export function setNotificationRules(serverId: string, rules: NotificationRules): void {
  saves.set(serverId, (saves.get(serverId) ?? 0) + 1);
  put(serverId, withPending(serverId, rules));
}

export async function writeNotificationRules(
  serverId: string,
  change: (rules: NotificationRules) => NotificationRules,
  request: () => Promise<NotificationRules>,
): Promise<void> {
  const previous = useNotificationRules.getState().servers[serverId];
  if (!previous) return;
  const started = epoch;
  const id = nextChangeId++;
  pending.set(serverId, [...(pending.get(serverId) ?? []), { id, change }]);
  setNotificationRules(serverId, previous);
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
      if (started === epoch) setNotificationRules(serverId, previous);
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
  pending.clear();
  queues.clear();
  useNotificationRules.setState({ servers: {}, loadFailed: [] });
}

function put(serverId: string, rules: NotificationRules): void {
  useNotificationRules.setState((state) => ({
    servers: { ...state.servers, [serverId]: rules },
    loadFailed: state.loadFailed.filter((id) => id !== serverId),
  }));
}

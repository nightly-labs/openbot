import type { ChannelSummary } from "@openbot/contracts/ipc";
import { createSignal, onSettled } from "solid-js";
import { z } from "zod";

const seenChannels = z.record(z.string(), z.boolean());

function readSeen(key: string) {
  try {
    return new Map(Object.entries(seenChannels.parse(JSON.parse(window.localStorage.getItem(key) ?? "{}"))));
  } catch {
    return new Map<string, boolean>();
  }
}

export function createChannelNotices() {
  const [newIds, setNewIds] = createSignal<ReadonlySet<string>>(new Set());
  let key = "";
  let connection: number | undefined;
  let seen = new Map<string, boolean>();

  function syncSeen() {
    const stored = readSeen(key);
    for (const [id, visited] of seen) {
      if (!visited && stored.get(id)) seen.set(id, true);
    }
    setNewIds(new Set([...seen].flatMap(([id, visited]) => (visited ? [] : [id]))));
  }

  onSettled(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === key) syncSeen();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  });

  function publish() {
    syncSeen();
    try {
      window.localStorage.setItem(key, JSON.stringify(Object.fromEntries(seen)));
    } catch {}
  }

  function markSeen(ids: readonly string[]) {
    if (!key) return;
    let changed = false;
    for (const id of ids) {
      if (seen.get(id) === true) continue;
      seen.set(id, true);
      changed = true;
    }
    if (changed) publish();
  }

  function list(
    [account, server, sequence]: readonly [string, string, number?],
    channels: ChannelSummary[],
    selected: string | null,
  ) {
    const nextKey = `openbot:seen-channels:v1:${JSON.stringify([account, server])}`;
    const initial = nextKey !== key || sequence !== connection;
    if (initial) {
      connection = sequence;
      key = nextKey;
      seen = readSeen(key);
    }
    const next = new Map<string, boolean>();
    let changed = initial || channels.length !== seen.size;
    for (const channel of channels) {
      const previous = seen.get(channel.id);
      const visited = channel.archived || channel.id === selected || (previous ?? initial);
      next.set(channel.id, visited);
      if (previous !== visited) changed = true;
    }
    if (!changed) return;
    seen = next;
    publish();
  }

  function reset() {
    key = "";
    seen.clear();
    setNewIds(new Set<string>());
  }

  return { newIds, markSeen, list, reset };
}

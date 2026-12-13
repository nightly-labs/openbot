import * as SecureStore from "expo-secure-store";
import { z } from "zod";
import { create } from "zustand";

const VALUE_LIMIT = 2048;

const allowedSchema = z.array(z.string().min(1));

function withinStoreLimit(keys: readonly string[]): string[] {
  const kept = [...keys];
  while (kept.length > 0 && JSON.stringify(kept).length > VALUE_LIMIT) kept.shift();
  return kept;
}

function serverOf(entry: string): string {
  return entry.slice(0, entry.indexOf("\n"));
}

export function createAlwaysAllowedStore(storageKey: string) {
  function read(): string[] {
    try {
      const parsed = allowedSchema.safeParse(JSON.parse(SecureStore.getItem(storageKey) ?? "[]"));
      return parsed.success ? withinStoreLimit(parsed.data) : [];
    } catch {
      return [];
    }
  }

  const useStore = create<{ keys: readonly string[] }>(() => ({ keys: read() }));

  function knownKeys(): string[] {
    return [...useStore.getState().keys];
  }

  function save(keys: readonly string[]): void {
    const kept = withinStoreLimit(keys);
    if (JSON.stringify(kept) === JSON.stringify(useStore.getState().keys)) return;
    useStore.setState({ keys: kept });
    SecureStore.setItemAsync(storageKey, JSON.stringify(kept)).catch(() => undefined);
  }

  return {
    useAllowed: (entry: string | undefined): boolean =>
      useStore((state) => (entry ? state.keys.includes(entry) : false)),
    set: (entry: string, allowed: boolean): void => {
      const rest = knownKeys().filter((candidate) => candidate !== entry);
      save(allowed ? [...rest, entry] : rest);
    },
    forget: (serverIds: ReadonlySet<string>): void => {
      save(knownKeys().filter((entry) => !serverIds.has(serverOf(entry))));
    },
    retain: (serverIds: readonly string[]): void => {
      save(knownKeys().filter((entry) => serverIds.includes(serverOf(entry))));
    },
    clear: (): void => {
      useStore.setState({ keys: [] });
      SecureStore.deleteItemAsync(storageKey).catch(() => undefined);
    },
  };
}

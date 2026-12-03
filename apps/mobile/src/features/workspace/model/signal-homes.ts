import * as SecureStore from "expo-secure-store";
import { z } from "zod";
import { create } from "zustand";

const key = "openbot.mobile.signal-homes.v1";
const VALUE_LIMIT = 2048;

function isSignalUrl(value: string): boolean {
  try {
    const protocol = new URL(value).protocol;
    return protocol === "wss:" || protocol === "ws:";
  } catch {
    return false;
  }
}

const signalUrlSchema = z.string().refine(isSignalUrl);
const homesSchema = z.array(z.tuple([z.string().min(1), signalUrlSchema]));

type SignalHome = readonly [hostId: string, signalUrl: string];

function withinStoreLimit(homes: readonly SignalHome[]): SignalHome[] {
  const kept = [...homes];
  while (kept.length > 0 && JSON.stringify(kept).length > VALUE_LIMIT) kept.shift();
  return kept;
}

function read(): SignalHome[] {
  try {
    const parsed = homesSchema.safeParse(JSON.parse(SecureStore.getItem(key) ?? "[]"));
    return parsed.success ? withinStoreLimit(parsed.data) : [];
  } catch {
    return [];
  }
}

const useSignalHomesStore = create<{ homes: readonly SignalHome[] }>(() => ({ homes: read() }));
let generation = 0;

function save(homes: readonly SignalHome[]): void {
  const kept = withinStoreLimit(homes);
  if (JSON.stringify(kept) === JSON.stringify(useSignalHomesStore.getState().homes)) return;
  useSignalHomesStore.setState({ homes: kept });
  SecureStore.setItemAsync(key, JSON.stringify(kept)).catch(() => undefined);
}

export function signalHomeOf(hostId: string): string | undefined {
  return useSignalHomesStore.getState().homes.find(([id]) => id === hostId)?.[1];
}

export function signalHomesGeneration() {
  return generation;
}

export function rememberSignalHome(hostId: string, signalUrl: string, from: number): void {
  if (from !== generation || signalHomeOf(hostId) === signalUrl || !isSignalUrl(signalUrl)) return;
  const rest = useSignalHomesStore.getState().homes.filter(([id]) => id !== hostId);
  save([...rest, [hostId, signalUrl]]);
}

export function forgetSignalHomes(serverIds: ReadonlySet<string>): void {
  save(useSignalHomesStore.getState().homes.filter(([id]) => !serverIds.has(id)));
}

export function retainSignalHomes(serverIds: readonly string[]): void {
  save(useSignalHomesStore.getState().homes.filter(([id]) => serverIds.includes(id)));
}

export function deleteSignalHomes(): void {
  generation += 1;
  useSignalHomesStore.setState({ homes: [] });
  SecureStore.deleteItemAsync(key).catch(() => undefined);
}

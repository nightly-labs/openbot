import * as SecureStore from "expo-secure-store";
import { z } from "zod";
import { create } from "zustand";

export type HealthAccess = "read" | "write";

const key = "openbot.mobile.health-always-allowed.v1";
const VALUE_LIMIT = 2048;

const allowedSchema = z.array(z.string().min(1));

function agentKey(serverId: string, agentId: string, access: HealthAccess): string {
  return `${serverId}\n${agentId}\n${access}`;
}

function withinStoreLimit(keys: readonly string[]): string[] {
  const kept = [...keys];
  while (kept.length > 0 && JSON.stringify(kept).length > VALUE_LIMIT) kept.shift();
  return kept;
}

function read(): string[] {
  try {
    const parsed = allowedSchema.safeParse(JSON.parse(SecureStore.getItem(key) ?? "[]"));
    return parsed.success ? withinStoreLimit(parsed.data) : [];
  } catch {
    return [];
  }
}

const useHealthAlwaysAllowedStore = create<{ keys: readonly string[] }>(() => ({ keys: read() }));

export function useHealthAlwaysAllowed(serverId: string, agentId: string | undefined, access: HealthAccess): boolean {
  return useHealthAlwaysAllowedStore((state) =>
    agentId ? state.keys.includes(agentKey(serverId, agentId, access)) : false,
  );
}

function knownKeys(): string[] {
  return [...useHealthAlwaysAllowedStore.getState().keys];
}

function save(keys: readonly string[]): void {
  const kept = withinStoreLimit(keys);
  if (JSON.stringify(kept) === JSON.stringify(useHealthAlwaysAllowedStore.getState().keys)) return;
  useHealthAlwaysAllowedStore.setState({ keys: kept });
  SecureStore.setItemAsync(key, JSON.stringify(kept)).catch(() => undefined);
}

function serverOf(entry: string): string {
  return entry.slice(0, entry.indexOf("\n"));
}

export function setHealthAlwaysAllowed(
  serverId: string,
  agentId: string,
  access: HealthAccess,
  allowed: boolean,
): void {
  const entry = agentKey(serverId, agentId, access);
  const rest = knownKeys().filter((candidate) => candidate !== entry);
  save(allowed ? [...rest, entry] : rest);
}

export function forgetHealthAlwaysAllowed(serverIds: ReadonlySet<string>): void {
  save(knownKeys().filter((entry) => !serverIds.has(serverOf(entry))));
}

export function retainHealthAlwaysAllowed(serverIds: readonly string[]): void {
  save(knownKeys().filter((entry) => serverIds.includes(serverOf(entry))));
}

export function deleteHealthAlwaysAllowed(): void {
  useHealthAlwaysAllowedStore.setState({ keys: [] });
  SecureStore.deleteItemAsync(key).catch(() => undefined);
}

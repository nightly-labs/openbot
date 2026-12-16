import { createAlwaysAllowedStore } from "./always-allowed-store";

const store = createAlwaysAllowedStore("openbot.mobile.location-always-allowed.v1");

function agentKey(serverId: string, agentId: string): string {
  return `${serverId}\n${agentId}`;
}

export function useLocationAlwaysAllowed(serverId: string, agentId: string | undefined): boolean {
  return store.useAllowed(agentId ? agentKey(serverId, agentId) : undefined);
}

export function setLocationAlwaysAllowed(serverId: string, agentId: string, allowed: boolean): void {
  store.set(agentKey(serverId, agentId), allowed);
}

export function forgetLocationAlwaysAllowed(serverIds: ReadonlySet<string>): void {
  store.forget(serverIds);
}

export function retainLocationAlwaysAllowed(serverIds: readonly string[]): void {
  store.retain(serverIds);
}

export function deleteLocationAlwaysAllowed(): void {
  store.clear();
}

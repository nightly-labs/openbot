import { createAlwaysAllowedStore } from "./always-allowed-store";

export type HealthAccess = "read" | "write";

const store = createAlwaysAllowedStore("openbot.mobile.health-always-allowed.v1");

function agentKey(serverId: string, agentId: string, access: HealthAccess): string {
  return `${serverId}\n${agentId}\n${access}`;
}

export function useHealthAlwaysAllowed(serverId: string, agentId: string | undefined, access: HealthAccess): boolean {
  return store.useAllowed(agentId ? agentKey(serverId, agentId, access) : undefined);
}

export function setHealthAlwaysAllowed(
  serverId: string,
  agentId: string,
  access: HealthAccess,
  allowed: boolean,
): void {
  store.set(agentKey(serverId, agentId, access), allowed);
}

export function forgetHealthAlwaysAllowed(serverIds: ReadonlySet<string>): void {
  store.forget(serverIds);
}

export function retainHealthAlwaysAllowed(serverIds: readonly string[]): void {
  store.retain(serverIds);
}

export function deleteHealthAlwaysAllowed(): void {
  store.clear();
}

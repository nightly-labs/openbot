import { canAdministerServer } from "@openbot/contracts/ipc";
import { useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import { showsOnline } from "@/features/workspace/model/server-status";
import type { MobileServer, MobileWorkspaceState, ServerChecks } from "@/features/workspace/model/workspace-types";
import type { UnavailableCause } from "@/shared/components/states/state-views";

export type ServerAccessRole = "member" | "admin" | "owner";

function roleAllows(role: MobileServer["role"], needed: ServerAccessRole): boolean {
  if (needed === "owner") return role === "owner";
  if (needed === "admin") return canAdministerServer(role);
  return true;
}

export function serverUnavailableCause(
  workspace: Pick<MobileWorkspaceState, "knownServerChecks" | "servers"> & ServerChecks,
  serverId: string,
  permits: (checks: ServerChecks) => unknown,
  needed: ServerAccessRole = "admin",
): UnavailableCause | null {
  const server = workspace.servers.find((item) => item.id === serverId);
  if (!server || permits(workspace)) return null;
  if (!roleAllows(server.role, needed)) return "permission";
  const known = workspace.knownServerChecks(serverId);
  if (known && !permits(known)) return "update";
  return showsOnline(server) ? "update" : "offline";
}

export function useServerUnavailableCause(
  serverId: string,
  permits: (checks: ServerChecks) => unknown,
  needed: ServerAccessRole = "admin",
): UnavailableCause | null {
  return useMobileWorkspaceSelector((workspace) => serverUnavailableCause(workspace, serverId, permits, needed));
}

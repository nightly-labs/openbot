import type { ChatWindowTarget, DashboardWindowTarget, EmailWindowTarget } from "@openbot/contracts/ipc";

export function readChatWindowTarget(search: string): ChatWindowTarget | null {
  const query = new URLSearchParams(search);
  const serverId = query.get("server");
  const agentId = query.get("agent");
  if (query.get("window") !== "chat" || !serverId || !agentId) return null;
  return { serverId, agentId };
}

export function readEmailWindowTarget(search: string): EmailWindowTarget | null {
  const query = new URLSearchParams(search);
  const serverId = query.get("server");
  if (query.get("window") !== "email" || !serverId) return null;
  return { serverId };
}

export function readDashboardWindowTarget(search: string): DashboardWindowTarget | null {
  const query = new URLSearchParams(search);
  const serverId = query.get("server");
  if (query.get("window") !== "dashboard" || !serverId) return null;
  return { serverId };
}

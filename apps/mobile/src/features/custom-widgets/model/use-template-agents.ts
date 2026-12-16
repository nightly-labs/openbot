import { useMemo } from "react";
import { useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import { showsOnline } from "@/features/workspace/model/server-status";
import type { MobileAgent } from "@/features/workspace/model/workspace-types";

export function useTemplateAgents(): MobileAgent[] {
  const agents = useMobileWorkspaceSelector((workspace) => workspace.agents);
  const serverKey = useMobileWorkspaceSelector((workspace) =>
    workspace.servers
      .filter((server) => showsOnline(server) && workspace.canUseCustomWidgets(server.id))
      .map((server) => server.id)
      .join("\n"),
  );
  return useMemo(() => {
    const servers = new Set(serverKey ? serverKey.split("\n") : []);
    return agents.filter((agent) => servers.has(agent.serverId));
  }, [agents, serverKey]);
}

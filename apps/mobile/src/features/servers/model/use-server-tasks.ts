import type { AgentTask } from "@openbot/contracts/ipc";
import { isAgentTaskListed } from "@openbot/team-client/agent-tasks";
import { useQueries } from "@tanstack/react-query";
import { useMemo } from "react";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import type { MobileAgent, MobileWorkspaceContextValue } from "@/features/workspace/model/workspace-types";

export interface ServerTasks {
  agents: MobileAgent[];
  tasks: AgentTask[];
  online: boolean;
  supported: boolean;
  ready: boolean;
  retry: (() => void) | null;
}

export type ServerTaskLists = Omit<ServerTasks, "agents">;

const NO_AGENT_IDS: readonly string[] = [];

function serverAgentsOf(
  current: MobileWorkspaceContextValue,
  serverId: string,
  agentId: string | undefined,
): MobileAgent[] {
  const hiddenIds =
    current.activeServer.id === serverId ? new Set(current.hiddenAgents.map((agent) => agent.id)) : null;
  return current.agents.filter(
    (agent) => agent.serverId === serverId && !hiddenIds?.has(agent.id) && (!agentId || agent.id === agentId),
  );
}

export function useServerTaskLists(
  serverId: string,
  options: { agentId?: string; enabled?: boolean } = {},
): ServerTaskLists {
  const { agentId, enabled = true } = options;
  const queryScope = useQueryScope();
  const { loadAgentTasks } = useMobileWorkspaceActions();
  const online = useMobileWorkspaceSelector((current) =>
    current.servers.some((server) => server.id === serverId && server.state === "online"),
  );
  const supported = useMobileWorkspaceSelector((current) => current.canUseTasks(serverId));
  const agentIdsKey = useMobileWorkspaceSelector((current) =>
    serverAgentsOf(current, serverId, agentId)
      .map((agent) => agent.id)
      .join("\n"),
  );
  const agentIds = useMemo(() => (agentIdsKey ? agentIdsKey.split("\n") : NO_AGENT_IDS), [agentIdsKey]);
  const lists = useQueries({
    queries: agentIds.map((id) => ({
      queryKey: queryKeys.agentTasks(queryScope, serverId, id),
      enabled: enabled && online && supported,
      retry: false,
      queryFn: () => loadAgentTasks(id, serverId),
    })),
  });
  const known = new Set(agentIds);
  const failed = lists.filter((list) => list.isError);
  return {
    tasks: lists
      .flatMap((list) => list.data?.tasks ?? [])
      .filter((task) => known.has(task.agentId) && isAgentTaskListed(task)),
    online,
    supported,
    ready: lists.every((list) => list.data !== undefined || list.isError),
    retry:
      failed.length > 0
        ? () => {
            for (const list of failed) void list.refetch();
          }
        : null,
  };
}

function sameAgents(previous: readonly MobileAgent[], next: readonly MobileAgent[]): boolean {
  return previous.length === next.length && previous.every((agent, index) => agent === next[index]);
}

export function useServerTasks(serverId: string, options: { agentId?: string; enabled?: boolean } = {}): ServerTasks {
  const { agentId } = options;
  const serverAgents = useMobileWorkspaceSelector((current) => serverAgentsOf(current, serverId, agentId), sameAgents);
  return { agents: serverAgents, ...useServerTaskLists(serverId, options) };
}

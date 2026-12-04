import type { AgentTasksSnapshot } from "@openbot/contracts/ipc";
import { useQuery } from "@tanstack/react-query";
import type { Href } from "expo-router";
import { useCallback } from "react";
import { agentChatHref } from "@/features/agents/components/agent-context-menu";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import {
  type MobileAgent,
  useMobileWorkspaceReader,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import type { MobileAgentActivity } from "@/features/workspace/model/agent-activity";
import { queryKeys } from "@/features/workspace/model/query-keys";

export function useWaitingThreadTaskId(agent: MobileAgent, activity: MobileAgentActivity | undefined): string | null {
  const queryScope = useQueryScope();
  const workspace = useMobileWorkspaceReader();
  const threadId = activity?.phase === "waiting" ? (activity.threadId ?? null) : null;
  const tasksReadable = useMobileWorkspaceSelector(
    (current) =>
      current.servers.some((server) => server.id === agent.serverId && server.state === "online") &&
      current.canUseTasks(agent.serverId),
  );
  const select = useCallback(
    (snapshot: AgentTasksSnapshot) => snapshot.tasks.find((task) => task.threadId === threadId)?.id ?? null,
    [threadId],
  );
  return (
    useQuery({
      queryKey: queryKeys.agentTasks(queryScope, agent.serverId, agent.id),
      enabled: threadId !== null && tasksReadable,
      staleTime: Number.POSITIVE_INFINITY,
      retry: false,
      queryFn: () => workspace().loadAgentTasks(agent.id, agent.serverId),
      select,
    }).data ?? null
  );
}

export function agentOpenHref(agent: MobileAgent, waitingThreadTaskId: string | null): Href {
  if (!waitingThreadTaskId) return agentChatHref(agent);
  return {
    pathname: "/task/[taskId]",
    params: { serverId: agent.serverId, agentId: agent.id, taskId: waitingThreadTaskId },
  };
}

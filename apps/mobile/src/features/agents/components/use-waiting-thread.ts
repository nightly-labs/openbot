import type { AgentTaskReadState, AgentTasksSnapshot } from "@openbot/contracts/ipc";
import { isAgentTaskListed } from "@openbot/team-client/agent-tasks";
import { useQuery } from "@tanstack/react-query";
import type { Href } from "expo-router";
import { useCallback, useMemo } from "react";
import { agentChatHref } from "@/features/agents/components/agent-context-menu";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { useAgentThreadReadsSelect } from "@/features/chat/components/use-agent-thread-reads";
import {
  type MobileAgent,
  useMobileWorkspaceReader,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { agentActivityMood, type MobileAgentActivity } from "@/features/workspace/model/agent-activity";
import { queryKeys } from "@/features/workspace/model/query-keys";

function unreadTaskIdList(reads: readonly AgentTaskReadState[]): string {
  return reads
    .filter((read) => read.unreadCount > 0)
    .map((read) => read.taskId)
    .join("\n");
}

export function useAgentOpenThread(
  agent: MobileAgent,
  activity: MobileAgentActivity | undefined,
  unreadCount: number,
  unreadThreads: number,
): { taskId: string | null; unreadInThreads: boolean } {
  const queryScope = useQueryScope();
  const workspace = useMobileWorkspaceReader();
  const threadId = activity?.phase === "waiting" ? (activity.threadId ?? null) : null;
  const unreadInThreads =
    activity?.phase !== "waiting" &&
    agentActivityMood(activity) !== "working" &&
    unreadCount === 0 &&
    unreadThreads > 0;
  const unreadReads = useAgentThreadReadsSelect(agent.serverId, agent.id, unreadTaskIdList);
  const unreadTaskIds = useMemo(
    () => (unreadInThreads && unreadReads ? unreadReads.split("\n") : []),
    [unreadInThreads, unreadReads],
  );
  const tasksReadable = useMobileWorkspaceSelector(
    (current) =>
      current.servers.some((server) => server.id === agent.serverId && server.state === "online") &&
      current.canUseTasks(agent.serverId),
  );
  const select = useCallback(
    (snapshot: AgentTasksSnapshot) => {
      if (threadId !== null) return snapshot.tasks.find((task) => task.threadId === threadId)?.id ?? null;
      const newest = snapshot.tasks
        .filter((task) => isAgentTaskListed(task) && unreadTaskIds.includes(task.id))
        .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))[0];
      return newest?.id ?? unreadTaskIds.find((id) => !snapshot.tasks.some((task) => task.id === id)) ?? null;
    },
    [threadId, unreadTaskIds],
  );
  const taskId =
    useQuery({
      queryKey: queryKeys.agentTasks(queryScope, agent.serverId, agent.id),
      enabled: (threadId !== null || unreadTaskIds.length > 0) && tasksReadable,
      staleTime: Number.POSITIVE_INFINITY,
      retry: false,
      queryFn: () => workspace().loadAgentTasks(agent.id, agent.serverId),
      select,
    }).data ?? null;
  return { taskId, unreadInThreads };
}

export function agentOpenHref(agent: MobileAgent, waitingThreadTaskId: string | null): Href {
  if (!waitingThreadTaskId) return agentChatHref(agent);
  return {
    pathname: "/task/[taskId]",
    params: { serverId: agent.serverId, agentId: agent.id, taskId: waitingThreadTaskId },
  };
}

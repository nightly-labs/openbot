import type { AgentTaskReadState, AgentTasksSnapshot } from "@openbot/contracts/ipc";
import { useQuery } from "@tanstack/react-query";
import type { Href } from "expo-router";
import { useCallback, useMemo } from "react";
import { agentChatHref } from "@/features/agents/components/agent-context-menu";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import {
  type MobileAgent,
  useMobileWorkspaceReader,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { agentActivityMood, type MobileAgentActivity } from "@/features/workspace/model/agent-activity";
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

function useUnreadThreadTaskId(agent: MobileAgent, wanted: boolean): string | null {
  const queryScope = useQueryScope();
  const workspace = useMobileWorkspaceReader();
  const reads = useQuery({
    queryKey: queryKeys.agentThreadReads(queryScope, agent.serverId, agent.id),
    enabled: false,
    queryFn: () => workspace().loadAgentThreadReads(agent.id, agent.serverId),
    select: (stored: AgentTaskReadState[]) =>
      stored
        .filter((read) => read.unreadCount > 0)
        .map((read) => read.taskId)
        .join("\n"),
  }).data;
  const unreadTaskIds = useMemo(() => (reads ? reads.split("\n") : []), [reads]);
  const tasksReadable = useMobileWorkspaceSelector(
    (current) =>
      current.servers.some((server) => server.id === agent.serverId && server.state === "online") &&
      current.canUseTasks(agent.serverId),
  );
  const select = useCallback(
    (snapshot: AgentTasksSnapshot) =>
      snapshot.tasks
        .filter((task) => unreadTaskIds.includes(task.id))
        .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))[0]?.id ?? null,
    [unreadTaskIds],
  );
  const newest = useQuery({
    queryKey: queryKeys.agentTasks(queryScope, agent.serverId, agent.id),
    enabled: wanted && unreadTaskIds.length > 0 && tasksReadable,
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
    queryFn: () => workspace().loadAgentTasks(agent.id, agent.serverId),
    select,
  }).data;
  if (!wanted) return null;
  return newest ?? unreadTaskIds[0] ?? null;
}

export function useAgentOpenThread(
  agent: MobileAgent,
  activity: MobileAgentActivity | undefined,
  unreadCount: number,
  unreadThreads: number,
): { taskId: string | null; unreadInThreads: boolean } {
  const waitingThreadTaskId = useWaitingThreadTaskId(agent, activity);
  const unreadInThreads =
    activity?.phase !== "waiting" &&
    agentActivityMood(activity) !== "working" &&
    unreadCount === 0 &&
    unreadThreads > 0;
  const unreadThreadTaskId = useUnreadThreadTaskId(agent, unreadInThreads);
  return { taskId: waitingThreadTaskId ?? unreadThreadTaskId, unreadInThreads };
}

export function agentOpenHref(agent: MobileAgent, waitingThreadTaskId: string | null): Href {
  if (!waitingThreadTaskId) return agentChatHref(agent);
  return {
    pathname: "/task/[taskId]",
    params: { serverId: agent.serverId, agentId: agent.id, taskId: waitingThreadTaskId },
  };
}

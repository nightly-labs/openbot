import type { AgentTask, AgentTaskReadState } from "@openbot/contracts/ipc";
import type { AttentionQueueSnapshot } from "@openbot/contracts/team-protocol/attention-queue-v1";
import type { AgentThreadUnread } from "@openbot/team-client/team-api-requests";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import {
  useMobileWorkspaceReader,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";

const NO_READS: ReadonlyMap<string, AgentTaskReadState> = new Map();
const NO_READ_LIST: readonly AgentTaskReadState[] = [];

type ThreadUnreadByAgent = Readonly<Record<string, readonly AgentTaskReadState[]>>;
type ThreadReadsData = readonly AgentTaskReadState[] | ThreadUnreadByAgent;

function isReadList(data: ThreadReadsData): data is readonly AgentTaskReadState[] {
  return Array.isArray(data);
}

function unreadByAgent(agents: readonly AgentThreadUnread[]): ThreadUnreadByAgent {
  return Object.fromEntries(agents.map((entry) => [entry.agentId, entry.reads]));
}

function unreadSum(reads: readonly AgentTaskReadState[]): number {
  return reads.reduce((sum, read) => sum + read.unreadCount, 0);
}

function withThreadUnread(
  stored: ThreadUnreadByAgent | undefined,
  agentId: string,
  state: AgentTaskReadState,
): ThreadUnreadByAgent | undefined {
  if (!stored) return stored;
  const others = (stored[agentId] ?? NO_READ_LIST).filter((read) => read.taskId !== state.taskId);
  const reads = state.unreadCount > 0 ? [...others, state] : others;
  if (reads.length === 0) {
    if (!(agentId in stored)) return stored;
    return Object.fromEntries(Object.entries(stored).filter(([id]) => id !== agentId));
  }
  return { ...stored, [agentId]: reads };
}

export function useApplyThreadRead() {
  const queryScope = useQueryScope();
  const queryClient = useQueryClient();
  return useCallback(
    (serverId: string, agentId: string, state: AgentTaskReadState) => {
      queryClient.setQueryData<ThreadUnreadByAgent>(queryKeys.agentThreadUnread(queryScope, serverId), (stored) =>
        withThreadUnread(stored, agentId, state),
      );
    },
    [queryClient, queryScope],
  );
}

function readsByTask(data: ThreadUnreadByAgent): ReadonlyMap<string, AgentTaskReadState> {
  return new Map(Object.values(data).flatMap((reads) => reads.map((read) => [read.taskId, read])));
}

function useThreadReadsEnabled(serverId: string): boolean {
  return useMobileWorkspaceSelector(
    (current) =>
      current.servers.some((server) => server.id === serverId && server.state === "online") &&
      current.canReadThreads(serverId),
  );
}

function useThreadUnreadInBulk(serverId: string): boolean {
  return useMobileWorkspaceSelector((current) => current.canReadThreadUnread(serverId));
}

function threadUnreadQuery(
  queryScope: ReturnType<typeof useQueryScope>,
  workspace: ReturnType<typeof useMobileWorkspaceReader>,
  serverId: string,
  enabled: boolean,
) {
  return {
    queryKey: queryKeys.agentThreadUnread(queryScope, serverId),
    enabled,
    retry: false,
    queryFn: async (): Promise<ThreadUnreadByAgent> => unreadByAgent(await workspace().loadAgentThreadUnread(serverId)),
  };
}

export function useAgentThreadReadsSelect<T>(
  serverId: string,
  agentId: string,
  select: (reads: readonly AgentTaskReadState[]) => T,
): T | undefined {
  const queryScope = useQueryScope();
  const workspace = useMobileWorkspaceReader();
  const bulk = useThreadUnreadInBulk(serverId);
  return useQuery<ThreadReadsData, Error, T>({
    queryKey: bulk
      ? queryKeys.agentThreadUnread(queryScope, serverId)
      : queryKeys.agentThreadReads(queryScope, serverId, agentId),
    enabled: false,
    retry: false,
    queryFn: bulk
      ? async () => unreadByAgent(await workspace().loadAgentThreadUnread(serverId))
      : () => workspace().loadAgentThreadReads(agentId, serverId),
    select: (data) => select(isReadList(data) ? data : (data[agentId] ?? NO_READ_LIST)),
  }).data;
}

export function useAgentThreadReads(serverId: string, agentId: string): ReadonlyMap<string, AgentTaskReadState> {
  const queryScope = useQueryScope();
  const workspace = useMobileWorkspaceReader();
  const enabled = useThreadReadsEnabled(serverId);
  const reads = useQuery({
    queryKey: queryKeys.agentThreadReads(queryScope, serverId, agentId),
    enabled,
    retry: false,
    staleTime: 0,
    queryFn: () => workspace().loadAgentThreadReads(agentId, serverId),
  }).data;
  return useMemo(() => (reads ? new Map(reads.map((read) => [read.taskId, read])) : NO_READS), [reads]);
}

export function useMarkThreadRead(
  serverId: string,
  agentId: string,
  taskId: string | null,
  messageId: string | null,
  version: string | null,
): void {
  const queryScope = useQueryScope();
  const queryClient = useQueryClient();
  const workspace = useMobileWorkspaceReader();
  const enabled = useThreadReadsEnabled(serverId);
  const marked = useRef<string | null>(null);
  useEffect(() => {
    if (!enabled || !taskId || !messageId) return;
    const mark = `${taskId}:${messageId}:${version}`;
    if (marked.current === mark) return;
    marked.current = mark;
    workspace()
      .markAgentThreadRead({ agentId, taskId, throughMessageId: messageId }, serverId)
      .then((state) => {
        const key = queryKeys.agentThreadReads(queryScope, serverId, agentId);
        queryClient.setQueryData<AgentTaskReadState[]>(
          key,
          (stored) => stored?.map((read) => (read.taskId === state.taskId ? state : read)) ?? stored,
        );
        void queryClient.invalidateQueries({ queryKey: key });
        queryClient.setQueryData<ThreadUnreadByAgent>(queryKeys.agentThreadUnread(queryScope, serverId), (stored) =>
          withThreadUnread(stored, agentId, state),
        );
        if (state.unreadCount > 0) return;
        const queueKey = queryKeys.attentionQueue(queryScope, serverId);
        queryClient.setQueryData<AttentionQueueSnapshot>(queueKey, (stored) =>
          stored
            ? {
                items: stored.items.filter(
                  (item) => item.taskId !== state.taskId || (item.kind !== "failed" && item.kind !== "reply"),
                ),
              }
            : stored,
        );
        void queryClient.invalidateQueries({ queryKey: queueKey, exact: true });
      })
      .catch(() => {
        if (marked.current === mark) marked.current = null;
      });
  }, [enabled, taskId, messageId, version, agentId, serverId, queryScope, queryClient, workspace]);
}

export function useServerThreadReads(
  serverId: string,
  tasks: readonly AgentTask[],
): { reads: ReadonlyMap<string, AgentTaskReadState> | null; ready: boolean; failed: boolean } {
  const queryScope = useQueryScope();
  const workspace = useMobileWorkspaceReader();
  const enabled = useThreadReadsEnabled(serverId);
  const bulk = useThreadUnreadInBulk(serverId);
  const agentIds = useMemo(
    () => [...new Set(tasks.filter((task) => task.state !== "closed").map((task) => task.agentId))].sort(),
    [tasks],
  );
  const unread = useQuery({
    ...threadUnreadQuery(queryScope, workspace, serverId, enabled && bulk),
    select: readsByTask,
  });
  const perAgent = useQueries({
    queries: (bulk ? [] : agentIds).map((agentId) => ({
      queryKey: queryKeys.agentThreadReads(queryScope, serverId, agentId),
      enabled,
      retry: false,
      queryFn: () => workspace().loadAgentThreadReads(agentId, serverId),
    })),
    combine: (results) => ({
      reads: enabled
        ? new Map(results.flatMap((result) => result.data ?? []).map((read) => [read.taskId, read]))
        : null,
      ready: !enabled || results.every((result) => result.data !== undefined || result.isError),
      failed: enabled && results.some((result) => result.isError),
    }),
  });
  if (!bulk) return perAgent;
  return {
    reads: enabled ? (unread.data ?? NO_READS) : null,
    ready: !enabled || unread.data !== undefined || unread.isError,
    failed: enabled && unread.isError,
  };
}

function threadReadsQuery(
  queryScope: ReturnType<typeof useQueryScope>,
  workspace: ReturnType<typeof useMobileWorkspaceReader>,
  serverId: string,
  agentId: string,
  enabled: boolean,
) {
  return {
    queryKey: queryKeys.agentThreadReads(queryScope, serverId, agentId),
    enabled,
    retry: false,
    queryFn: () => workspace().loadAgentThreadReads(agentId, serverId),
  };
}

export function useAgentThreadUnreadCounts(serverId: string, agentIds: readonly string[]): ReadonlyMap<string, number> {
  const queryScope = useQueryScope();
  const workspace = useMobileWorkspaceReader();
  const enabled = useThreadReadsEnabled(serverId);
  const bulk = useThreadUnreadInBulk(serverId);
  const bulkKey = useQuery({
    ...threadUnreadQuery(queryScope, workspace, serverId, enabled && bulk),
    select: (data) =>
      JSON.stringify(
        agentIds.flatMap((agentId) => {
          const count = unreadSum(data[agentId] ?? NO_READ_LIST);
          return count > 0 ? [[agentId, count]] : [];
        }),
      ),
  }).data;
  const agentKey = useQueries({
    queries: (bulk ? [] : agentIds).map((agentId) =>
      threadReadsQuery(queryScope, workspace, serverId, agentId, enabled),
    ),
    combine: (results) =>
      JSON.stringify(
        results.flatMap((result, index) => {
          const count = unreadSum(result.data ?? NO_READ_LIST);
          return enabled && count > 0 ? [[agentIds[index], count]] : [];
        }),
      ),
  });
  const key = bulk ? (enabled ? (bulkKey ?? "[]") : "[]") : agentKey;
  return useMemo(() => new Map<string, number>(JSON.parse(key)), [key]);
}

export function useAgentThreadUnread(serverId: string, agentId: string): number {
  const enabled = useThreadReadsEnabled(serverId);
  const unread = useAgentThreadReadsSelect(serverId, agentId, unreadSum);
  return enabled ? (unread ?? 0) : 0;
}

export function useThreadOpeningUnread(
  serverId: string,
  agentId: string,
  taskId: string | null,
): { firstUnread: string | null | undefined; keptUnread: boolean } {
  const queryScope = useQueryScope();
  const workspace = useMobileWorkspaceReader();
  const enabled = useThreadReadsEnabled(serverId) && taskId !== null;
  const reads = useQuery({ ...threadReadsQuery(queryScope, workspace, serverId, agentId, enabled), staleTime: 0 });
  const read = reads.data?.find((entry) => entry.taskId === taskId);
  const keptUnread = !reads.data || (read?.unreadCount ?? 0) > 0;
  if (!enabled || reads.isError) return { firstUnread: null, keptUnread: false };
  if (reads.fetchStatus === "fetching") return { firstUnread: undefined, keptUnread };
  return { firstUnread: read?.firstUnreadMessageId ?? null, keptUnread };
}

import type { AttentionQueueSnapshot } from "@openbot/contracts/team-protocol/attention-queue-v1";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { selectLiveState, useLiveKeySubscription } from "@/features/workspace/components/use-live-workspace";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { showsOnline } from "@/features/workspace/model/server-status";

function useWaitsSignature(serverId: string): string {
  const liveState = useMobileWorkspaceSelector(selectLiveState);
  const subscribe = useLiveKeySubscription(liveState, "activityByServer", "threadWaitsByServer");
  const select = useCallback(() => {
    const { activityByServer, threadWaitsByServer } = liveState.get();
    const own = Object.entries(activityByServer[serverId] ?? {}).flatMap(([agentId, activity]) =>
      activity?.phase === "waiting" ? [`${agentId}:${activity.turnId ?? ""}:${activity.reason ?? ""}`] : [],
    );
    const threads = (threadWaitsByServer[serverId] ?? []).map((wait) => `${wait.agentId}:${String(wait.requestId)}`);
    return [...own, ...threads].sort().join("|");
  }, [liveState, serverId]);
  return useSyncExternalStore(subscribe, select);
}

export interface AttentionQueueState {
  supported: boolean;
  online: boolean;
  data: AttentionQueueSnapshot | undefined;
  error: Error | null;
  isPending: boolean;
  isFetching: boolean;
  refetch: () => void;
}

export function useAttentionQueue(serverId: string): AttentionQueueState {
  const queryScope = useQueryScope();
  const queryClient = useQueryClient();
  const { loadAttentionQueue } = useMobileWorkspaceActions();
  const supported = useMobileWorkspaceSelector((workspace) => workspace.canUseAttentionQueue(serverId));
  const online = useMobileWorkspaceSelector((workspace) =>
    workspace.servers.some((server) => server.id === serverId && showsOnline(server)),
  );
  const queryKey = useMemo(() => queryKeys.attentionQueue(queryScope, serverId), [queryScope, serverId]);
  const enabled = supported && online;
  const query = useQuery({
    queryKey,
    enabled,
    retry: false,
    queryFn: () => loadAttentionQueue(serverId),
  });
  const waits = useWaitsSignature(serverId);
  const seenWaits = useRef(waits);
  useEffect(() => {
    if (seenWaits.current === waits) return;
    seenWaits.current = waits;
    if (enabled) void queryClient.invalidateQueries({ queryKey, exact: true });
  }, [waits, enabled, queryClient, queryKey]);
  const { refetch } = query;
  return {
    supported,
    online,
    data: query.data,
    error: query.error,
    isPending: enabled && query.isPending,
    isFetching: query.isFetching,
    refetch: useCallback(() => void refetch(), [refetch]),
  };
}

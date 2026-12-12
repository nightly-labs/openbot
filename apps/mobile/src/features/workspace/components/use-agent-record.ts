import { useCallback, useSyncExternalStore } from "react";
import { useMobileWorkspaceActions } from "@/features/workspace/context/mobile-workspace-context";
import type { MobileAgent } from "@/features/workspace/model/workspace-types";

export function useAgentRecord(listed: MobileAgent): MobileAgent {
  const { agentRecords } = useMobileWorkspaceActions();
  const subscribe = useCallback(
    (listener: () => void) => agentRecords.subscribe(listed.serverId, listed.id, listener),
    [agentRecords, listed.serverId, listed.id],
  );
  return useSyncExternalStore(subscribe, () => agentRecords.get(listed.serverId, listed.id) ?? listed);
}

import { useCallback, useSyncExternalStore } from "react";
import { useMobileWorkspaceActions } from "@/features/workspace/context/mobile-workspace-context";
import type { MobileAgent } from "@/features/workspace/model/workspace-types";

export function useAgentRecord(listed: MobileAgent): MobileAgent {
  const { agentRecords } = useMobileWorkspaceActions();
  const subscribe = useCallback(
    (listener: () => void) => agentRecords.subscribe(listed.id, listener),
    [agentRecords, listed.id],
  );
  return useSyncExternalStore(subscribe, () => agentRecords.get(listed.id) ?? listed);
}

import { CHANNEL_ASSIGNMENT_LIMIT_ERROR, type ChannelTask } from "@openbot/contracts/ipc";
import { useCallback } from "react";
import { useText } from "@/shared/lib/text";

export function useStoppedTaskReason() {
  const { t, format, sourceText } = useText();
  return useCallback(
    (task: Pick<ChannelTask, "error">, runAgentNames: readonly string[]) => {
      if (task.error !== CHANNEL_ASSIGNMENT_LIMIT_ERROR) return task.error ? sourceText(task.error) : null;
      return runAgentNames.length > 1
        ? t("mobile.channel.task.assignmentLoop", { names: format.list(runAgentNames) })
        : t("mobile.channel.task.assignmentLoopMembers");
    },
    [t, format, sourceText],
  );
}

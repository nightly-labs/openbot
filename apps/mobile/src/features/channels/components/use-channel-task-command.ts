import type { ChannelTask } from "@openbot/contracts/ipc";
import * as Crypto from "expo-crypto";
import { useCallback, useRef, useState } from "react";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";
import { ChannelHistoryRefreshError, type MobileChannelStore } from "../model/channel-store";
import { channelTaskActive } from "../model/channel-task-actions";

export type ChannelTaskCommandType = "stop" | "resume" | "reassign" | "cancel" | "retry-now" | "pause-retry";

export function useChannelTaskCommand({
  store,
  serverId,
  channelId,
  online,
  archived,
  tasks,
}: {
  store: MobileChannelStore;
  serverId: string;
  channelId: string;
  online: boolean;
  archived: boolean | undefined;
  tasks: readonly ChannelTask[];
}) {
  const { t, errorMessage } = useText();
  const [pending, setPending] = useState(false);
  const [historyPending, setHistoryPending] = useState(false);
  const lock = useRef(false);
  const operations = useRef(new Map<string, string>());
  const refreshHistory = useCallback(async () => {
    if (lock.current || !online) return;
    lock.current = true;
    setPending(true);
    try {
      await store.refreshHistory(serverId, channelId, t("mobile.channel.actions.historyStale"));
      setHistoryPending(false);
      void haptics.notification("success");
    } catch (cause) {
      showFailureAlert(
        cause,
        "team",
        t("mobile.channel.actions.refreshFailedTitle"),
        errorMessage(cause, t("mobile.channel.actions.refreshFailed")),
      );
    } finally {
      lock.current = false;
      setPending(false);
    }
  }, [store, serverId, channelId, online, t, errorMessage]);
  const command = useCallback(
    async (
      target: string | readonly string[],
      type: ChannelTaskCommandType,
      recipientAgentId: string | null = null,
    ) => {
      const ids = typeof target === "string" ? [target] : target;
      if (lock.current || historyPending || !online || archived !== false || !ids.length) return;
      lock.current = true;
      setPending(true);
      let signature = "";
      let sent = 0;
      try {
        for (const taskId of ids) {
          const current = store
            .peek(serverId)
            ?.pages.get(channelId)
            ?.tasks.find((item) => item.id === taskId);
          const task = type === "stop" ? current : tasks.find((item) => item.id === taskId);
          if (!task || task.revision !== current?.revision || task.state !== current.state) continue;
          if (type === "stop" && !channelTaskActive(current)) continue;
          signature = JSON.stringify([serverId, channelId, taskId, task.revision, type, recipientAgentId]);
          const operationId = operations.current.get(signature) ?? Crypto.randomUUID();
          operations.current.set(signature, operationId);
          const common = { operationId, channelId, taskId };
          await store.command(
            serverId,
            type === "retry-now" || type === "pause-retry"
              ? { ...common, type, revision: task.revision }
              : { ...common, type, recipientAgentId },
            { waitForRefresh: true },
          );
          operations.current.delete(signature);
          sent += 1;
        }
        if (sent > 0) void haptics.notification("success");
      } catch (cause) {
        const historyStale = cause instanceof ChannelHistoryRefreshError;
        if (historyStale) {
          operations.current.delete(signature);
          setHistoryPending(true);
        }
        showFailureAlert(
          cause,
          "team",
          t(historyStale ? "mobile.channel.actions.refreshFailedTitle" : "mobile.channel.actions.changeFailedTitle"),
          errorMessage(cause, t("mobile.channel.actions.changeFailed")),
        );
      } finally {
        lock.current = false;
        setPending(false);
      }
    },
    [store, serverId, channelId, online, archived, tasks, historyPending, t, errorMessage],
  );
  return { pending, historyPending, refreshHistory, command };
}

import type { ChannelTask } from "@openbot/contracts/ipc";
import * as Crypto from "expo-crypto";
import { useCallback, useRef, useState } from "react";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";
import { ChannelHistoryRefreshError, type MobileChannelStore } from "../model/channel-store";

export type ChannelTaskCommandType = "resume" | "reassign" | "cancel";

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
    async (taskId: string, type: ChannelTaskCommandType, recipientAgentId: string | null = null) => {
      if (lock.current || historyPending || !online || archived !== false || !tasks.some((task) => task.id === taskId))
        return;
      lock.current = true;
      setPending(true);
      const signature = JSON.stringify([serverId, channelId, taskId, type, recipientAgentId]);
      const operationId = operations.current.get(signature) ?? Crypto.randomUUID();
      operations.current.set(signature, operationId);
      try {
        await store.command(
          serverId,
          { type, operationId, channelId, taskId, recipientAgentId },
          { waitForRefresh: true },
        );
        operations.current.delete(signature);
        void haptics.notification("success");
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

import * as Crypto from "expo-crypto";
import { useLocalSearchParams } from "expo-router";
import { Button, Typography } from "heroui-native";
import { useRef, useState } from "react";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import { useMobileWorkspace } from "@/features/workspace/context/mobile-workspace-context";
import { SheetScrollView } from "@/shared/components/sheet-scroll-view";
import { LoadFailedView } from "@/shared/components/states/state-views";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";
import { ChannelTaskActions, type TaskAction } from "../components/channel-task-actions";
import { useChannels } from "../components/use-channels";
import { ChannelHistoryRefreshError } from "../model/channel-store";
import { channelTasksNeedingAction } from "../model/channel-task-actions";

export function ChannelActionsScreen() {
  const { t, errorMessage } = useText();
  const { channelId, serverId } = useLocalSearchParams<{ channelId: string; serverId: string }>();
  const { agents, servers } = useMobileWorkspace();
  const state = useChannels(serverId, channelId);
  const page = state.pages.get(channelId);
  const channel = state.channels.find((item) => item.id === channelId);
  const online = servers.some((server) => server.id === serverId && server.state === "online");
  const members = agents.filter(
    (agent) => agent.serverId === serverId && channel?.members.some((member) => member.agentId === agent.id),
  );
  const tasks = channelTasksNeedingAction(page?.tasks ?? [], state.canRetryTasks);
  const [pending, setPending] = useState(false);
  const lock = useRef(false);
  const operations = useRef(new Map<string, string>());
  const [historyPending, setHistoryPending] = useState(false);
  async function refreshHistory() {
    if (lock.current || !online) return;
    lock.current = true;
    setPending(true);
    try {
      await state.store.refreshHistory(serverId, channelId, t("mobile.channel.actions.historyStale"));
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
  }
  async function command(ids: string[], type: TaskAction, recipientAgentId: string | null = null) {
    if (lock.current || historyPending || !online || !channel || channel.archived || !ids.length) return;
    lock.current = true;
    setPending(true);
    let signature = "";
    try {
      for (const taskId of ids) {
        const task = tasks.find((item) => item.id === taskId);
        const current = state.store
          .peek(serverId)
          ?.pages.get(channelId)
          ?.tasks.find((item) => item.id === taskId);
        if (!task || task.revision !== current?.revision || task.state !== current.state) continue;
        signature = JSON.stringify([serverId, channelId, taskId, task.revision, type, recipientAgentId]);
        const operationId = operations.current.get(signature) ?? Crypto.randomUUID();
        operations.current.set(signature, operationId);
        const common = { operationId, channelId, taskId };
        await state.store.command(
          serverId,
          type === "retry-now" || type === "pause-retry"
            ? { ...common, type, revision: task.revision }
            : { ...common, type, recipientAgentId },
          { waitForRefresh: true },
        );
        operations.current.delete(signature);
      }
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
  }
  return (
    <SheetScrollView headerOverlaysContent={false} contentContainerClassName="gap-3 px-4 pt-3 pb-safe-offset-5">
      <ChannelTaskActions
        tasks={tasks}
        members={members}
        online={online}
        archived={channel?.archived ?? false}
        canCancel={state.canCancelTasks}
        pending={pending || historyPending}
        onCommand={(...args) => {
          void command(...args);
        }}
      />
      {historyPending ? (
        <Button variant="ghost" isDisabled={pending || !online} onPress={() => void refreshHistory()}>
          <Button.Label>{t("mobile.channel.actions.refreshHistory")}</Button.Label>
        </Button>
      ) : null}
      {tasks.length ? null : !page && state.error ? (
        <LoadFailedView
          title={t("mobile.channel.actions.loadFailed")}
          error={state.error.cause}
          retrying={state.loading}
          onRetry={() => void state.store.refresh(serverId, channelId)}
        />
      ) : (
        <Typography.Paragraph>
          {t(page ? "mobile.channel.actions.none" : "mobile.channel.actions.loading")}
        </Typography.Paragraph>
      )}
    </SheetScrollView>
  );
}

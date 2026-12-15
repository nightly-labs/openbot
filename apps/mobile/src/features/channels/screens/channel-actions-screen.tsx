import { useLocalSearchParams } from "expo-router";
import { Button, Typography } from "heroui-native";
import { useMobileWorkspace } from "@/features/workspace/context/mobile-workspace-context";
import { SheetScrollView } from "@/shared/components/sheet-scroll-view";
import { LoadFailedView } from "@/shared/components/states/state-views";
import { useText } from "@/shared/lib/text";
import { ChannelTaskActions } from "../components/channel-task-actions";
import { useChannelTaskCommand } from "../components/use-channel-task-command";
import { useChannels } from "../components/use-channels";
import { channelRunAgentIds, channelTasksNeedingAction } from "../model/channel-task-actions";

export function ChannelActionsScreen() {
  const { t } = useText();
  const { channelId, serverId } = useLocalSearchParams<{ channelId: string; serverId: string }>();
  const { agents, servers } = useMobileWorkspace();
  const state = useChannels(serverId, channelId);
  const page = state.pages.get(channelId);
  const channel = state.channels.find((item) => item.id === channelId);
  const online = servers.some((server) => server.id === serverId && server.state === "online");
  const members = agents.filter(
    (agent) => agent.serverId === serverId && channel?.members.some((member) => member.agentId === agent.id),
  );
  const tasks = channelTasksNeedingAction(page?.tasks ?? [], state.canRetryTasks).map((task) => ({
    ...task,
    runAgentIds: channelRunAgentIds(page?.tasks ?? [], task.rootTaskId),
  }));
  const { pending, historyPending, refreshHistory, command } = useChannelTaskCommand({
    store: state.store,
    serverId,
    channelId,
    online,
    archived: channel?.archived,
    tasks,
  });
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

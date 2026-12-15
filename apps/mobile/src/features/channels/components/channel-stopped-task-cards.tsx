import type { ChannelTask } from "@openbot/contracts/ipc";
import { markdownPreviewText } from "@openbot/contracts/markdown-preview-text";
import { Button, Typography } from "heroui-native";
import { View } from "react-native";
import { BloubAvatarThumbnail } from "@/features/agents/components/bloub-avatar";
import { useChatCardSurface } from "@/features/chat/components/chat-bubble-fill";
import type { MobileAgent } from "@/features/workspace/model/workspace-types";
import { CoveringMenuView } from "@/shared/components/covering-menu-view";
import { useText } from "@/shared/lib/text";
import type { ChannelTaskCommandType } from "./use-channel-task-command";
import { useStoppedTaskReason } from "./use-stopped-task-reason";

type TaskCommand = (taskId: string, type: ChannelTaskCommandType, recipientAgentId?: string | null) => void;
type StoppedRun = ChannelTask & { runAgentIds: readonly string[] };

export function ChannelStoppedTaskCards({
  tasks,
  agents,
  members,
  memberAgentIds,
  disabled,
  canCancel,
  historyPending,
  onCommand,
  onRefreshHistory,
}: {
  tasks: readonly StoppedRun[];
  agents: readonly MobileAgent[];
  members: readonly MobileAgent[];
  memberAgentIds: readonly string[];
  disabled: boolean;
  canCancel: boolean;
  historyPending: boolean;
  onCommand: TaskCommand;
  onRefreshHistory: () => void;
}) {
  const { t } = useText();
  if (!tasks.length) return null;
  return (
    <View className="gap-3 pb-3">
      {tasks.map((task) => (
        <StoppedTaskCard
          key={task.id}
          task={task}
          agents={agents}
          members={members}
          memberAgentIds={memberAgentIds}
          disabled={disabled || historyPending}
          canCancel={canCancel}
          onCommand={onCommand}
        />
      ))}
      {historyPending ? (
        <View className="flex-row">
          <Button
            size="sm"
            variant="tertiary"
            className="rounded-full"
            isDisabled={disabled}
            onPress={onRefreshHistory}
          >
            <Button.Label className="font-sans font-semibold">
              {t("mobile.channel.actions.refreshHistory")}
            </Button.Label>
          </Button>
        </View>
      ) : null}
    </View>
  );
}

function StoppedTaskCard({
  task,
  agents,
  members,
  memberAgentIds,
  disabled,
  canCancel,
  onCommand,
}: {
  task: StoppedRun;
  agents: readonly MobileAgent[];
  members: readonly MobileAgent[];
  memberAgentIds: readonly string[];
  disabled: boolean;
  canCancel: boolean;
  onCommand: TaskCommand;
}) {
  const { t } = useText();
  const reasonOf = useStoppedTaskReason();
  const card = useChatCardSurface();
  const agent = agents.find((candidate) => candidate.id === task.ownerAgentId);
  const name = agent?.name ?? t("mobile.channel.task.task");
  const subject = task.instruction ? markdownPreviewText(task.instruction) : "";
  const reason = reasonOf(
    task,
    task.runAgentIds.flatMap((agentId) => agents.find((candidate) => candidate.id === agentId)?.name ?? []),
  );
  const others = members.filter((member) => member.id !== task.ownerAgentId);
  const resumable = !task.ownerAgentId || memberAgentIds.includes(task.ownerAgentId);
  return (
    <View className="w-full gap-2.5">
      <View className={`max-w-[92%] self-start gap-1.5 rounded-[20px] ${card.fillClass} px-4 py-3`} style={card.style}>
        <View className="flex-row items-center gap-2">
          {agent ? (
            <BloubAvatarThumbnail
              agentId={agent.id}
              serverId={agent.serverId}
              seed={agent.avatarSeed ?? agent.id}
              hue={agent.avatarHue ?? null}
              color={agent.avatarColor ?? null}
              size={20}
            />
          ) : null}
          <Typography.Paragraph type="body-sm" weight="semibold" className="min-w-0 shrink" numberOfLines={1}>
            {name}
          </Typography.Paragraph>
          <Typography.Paragraph type="body-xs" className="text-text-secondary">
            {t(task.state === "failed" ? "mobile.channel.task.failed" : "mobile.channel.task.paused")}
          </Typography.Paragraph>
        </View>
        {subject ? (
          <Typography.Paragraph type="body-xs" className="text-text-secondary" numberOfLines={1}>
            {subject}
          </Typography.Paragraph>
        ) : null}
        {reason ? <Typography.Paragraph type="body-sm">{reason}</Typography.Paragraph> : null}
      </View>
      <View className="flex-row flex-wrap gap-2">
        {resumable ? (
          <Button
            size="sm"
            variant="tertiary"
            className="rounded-full"
            isDisabled={disabled}
            onPress={() => onCommand(task.id, "resume")}
          >
            <Button.Label className="font-sans font-semibold">{t("mobile.channel.task.resume")}</Button.Label>
          </Button>
        ) : null}
        {others.length ? (
          <View pointerEvents={disabled ? "none" : "auto"}>
            <CoveringMenuView
              accessibilityLabel={t("mobile.channel.task.reassign")}
              actions={others.map((member) => ({ id: member.id, title: member.name, attributes: { disabled } }))}
              onPressAction={({ nativeEvent }) => {
                if (!disabled && others.some((member) => member.id === nativeEvent.event))
                  onCommand(task.id, "reassign", nativeEvent.event);
              }}
            >
              <Button size="sm" variant="tertiary" className="rounded-full" isDisabled={disabled} pointerEvents="none">
                <Button.Label className="font-sans font-semibold">{t("mobile.channel.task.reassign")}</Button.Label>
              </Button>
            </CoveringMenuView>
          </View>
        ) : null}
        {canCancel ? (
          <Button
            size="sm"
            variant="ghost"
            className="rounded-full"
            isDisabled={disabled}
            onPress={() => onCommand(task.id, "cancel")}
          >
            <Button.Label className="font-sans font-semibold">{t("mobile.channel.task.cancel")}</Button.Label>
          </Button>
        ) : null}
      </View>
    </View>
  );
}

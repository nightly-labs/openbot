import type { ChannelTask } from "@openbot/contracts/ipc";
import { Button, Typography } from "heroui-native";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { BloubAvatarThumbnail } from "@/features/agents/components/bloub-avatar";
import { channelTaskCancelCards } from "@/features/channels/model/channel-task-actions";
import { ChatMarkdown } from "@/features/chat/components/chat-markdown";
import { useRemoteChatContent } from "@/features/servers/model/use-remote-chat-content";
import { SettingsSection } from "@/features/settings/components/settings-content";
import type { MobileAgent } from "@/features/workspace/model/workspace-types";
import { CoveringMenuView } from "@/shared/components/covering-menu-view";
import { useText } from "@/shared/lib/text";
import type { ChannelTaskCommandType } from "./use-channel-task-command";
import { useStoppedTaskReason } from "./use-stopped-task-reason";

type TaskCommand = (ids: string[], type: ChannelTaskCommandType, recipientAgentId?: string | null) => void;
type ActionTask = ChannelTask & { runAgentIds: readonly string[] };

export function ChannelTaskActions({
  tasks,
  members,
  online,
  pending,
  archived,
  canCancel,
  onCommand,
}: {
  tasks: ActionTask[];
  members: MobileAgent[];
  online: boolean;
  pending: boolean;
  archived: boolean;
  canCancel: boolean;
  onCommand: TaskCommand;
}) {
  const { t, format } = useText();
  const stopped = tasks.filter((task) => task.state !== "waiting");
  const cancelCards = channelTaskCancelCards(stopped);
  const scheduled = tasks.filter((task) => task.state === "waiting").map((task) => task.id);
  const continuable = [...cancelCards].filter((id) => {
    const owner = tasks.find((task) => task.id === id)?.ownerAgentId;
    return !owner || members.some((member) => member.id === owner);
  });
  const disabled = !online || pending || archived;
  return (
    <>
      {continuable.length > 1 ? (
        <Button isDisabled={disabled} onPress={() => onCommand(continuable, "resume")}>
          <Button.Label>
            {t("mobile.channel.retry.all")} ({format.number(continuable.length)})
          </Button.Label>
        </Button>
      ) : null}
      {scheduled.length > 1 ? (
        <Button variant="secondary" isDisabled={disabled} onPress={() => onCommand(scheduled, "pause-retry")}>
          <Button.Label>{t("mobile.channel.retry.pauseAll")}</Button.Label>
        </Button>
      ) : null}
      {tasks.map((task) => (
        <TaskActionCard
          key={task.id}
          task={task}
          members={members}
          disabled={disabled}
          canCancel={canCancel && cancelCards.has(task.id)}
          onCommand={onCommand}
        />
      ))}
    </>
  );
}

function TaskActionCard({
  task,
  members,
  disabled,
  canCancel,
  onCommand,
}: {
  task: ActionTask;
  members: MobileAgent[];
  disabled: boolean;
  canCancel: boolean;
  onCommand: TaskCommand;
}) {
  const { t, format } = useText();
  const reasonOf = useStoppedTaskReason();
  const reason = reasonOf(
    task,
    task.runAgentIds.flatMap((agentId) => members.find((member) => member.id === agentId)?.name ?? []),
  );
  const at = task.state === "waiting" ? task.retry?.at : null;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (at == null) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [at]);
  const agent = members.find((member) => member.id === task.ownerAgentId);
  const remoteContent = useRemoteChatContent(agent?.serverId ?? members[0]?.serverId);
  const name = agent?.name ?? t("mobile.channel.task.task");
  return (
    <SettingsSection>
      <View className="gap-3 p-4">
        <View className="flex-row items-center gap-2">
          {task.ownerAgentId ? (
            <BloubAvatarThumbnail
              agentId={agent?.id}
              serverId={agent?.serverId}
              seed={agent?.avatarSeed ?? task.ownerAgentId}
              hue={agent?.avatarHue ?? null}
              color={agent?.avatarColor ?? null}
              size={24}
            />
          ) : null}
          <Typography.Paragraph type="body-sm" weight="semibold" className="flex-1" numberOfLines={1}>
            {name}
          </Typography.Paragraph>
          <Typography.Paragraph type="body-xs" className="text-grouped-secondary">
            {at != null && task.retry ? (
              <>
                {format.number(task.retry.attempt)}/{format.number(task.retry.limit)} ·{" "}
                {format.number(Math.max(0, Math.ceil((at - now) / 1000)), {
                  style: "unit",
                  unit: "second",
                  unitDisplay: "narrow",
                })}
              </>
            ) : (
              t(task.state === "failed" ? "mobile.channel.task.failed" : "mobile.channel.task.paused")
            )}
          </Typography.Paragraph>
        </View>
        {task.instruction ? (
          <ChatMarkdown
            body={task.instruction}
            color={undefined}
            compact
            agents={members}
            animationEnabled={false}
            remoteContent={remoteContent}
          />
        ) : null}
        {reason ? (
          <Typography.Paragraph type="body-sm" className="text-grouped-secondary">
            {reason}
          </Typography.Paragraph>
        ) : null}
        {at != null ? (
          <View className="flex-row items-center gap-3">
            <Button
              className="min-h-11 flex-1"
              size="sm"
              isDisabled={disabled}
              onPress={() => onCommand([task.id], "retry-now")}
            >
              <Button.Label>{t("mobile.channel.retry.now")}</Button.Label>
            </Button>
            <Button
              className="min-h-11 flex-1"
              size="sm"
              variant="secondary"
              isDisabled={disabled}
              onPress={() => onCommand([task.id], "pause-retry")}
            >
              <Button.Label>{t("mobile.channel.retry.pause")}</Button.Label>
            </Button>
          </View>
        ) : (
          <View className="flex-row items-center gap-3">
            <Button
              className="min-h-11 flex-1"
              size="sm"
              variant="secondary"
              isDisabled={disabled}
              onPress={() => onCommand([task.id], "resume")}
            >
              <Button.Label>{t("mobile.channel.task.resume")}</Button.Label>
            </Button>
            <View className="flex-1" pointerEvents={disabled || !members.length ? "none" : "auto"}>
              <CoveringMenuView
                accessibilityLabel={t("mobile.channel.task.reassign")}
                actions={members.map((member) => ({ id: member.id, title: member.name, attributes: { disabled } }))}
                onPressAction={({ nativeEvent }) => {
                  if (!disabled && members.some((member) => member.id === nativeEvent.event))
                    onCommand([task.id], "reassign", nativeEvent.event);
                }}
              >
                <Button
                  className="min-h-11 w-full"
                  size="sm"
                  variant="secondary"
                  isDisabled={disabled || !members.length}
                  pointerEvents="none"
                >
                  <Button.Label>{t("mobile.channel.task.reassign")}</Button.Label>
                </Button>
              </CoveringMenuView>
            </View>
          </View>
        )}
        {canCancel ? (
          <Button
            className="min-h-11"
            size="sm"
            variant="ghost"
            isDisabled={disabled}
            onPress={() => onCommand([task.id], "cancel")}
          >
            <Button.Label>{t("mobile.channel.task.cancel")}</Button.Label>
          </Button>
        ) : null}
      </View>
    </SettingsSection>
  );
}

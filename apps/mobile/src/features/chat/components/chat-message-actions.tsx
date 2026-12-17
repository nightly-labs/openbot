import type { ConversationReaction } from "@openbot/contracts/ipc";
import type { MobileTextKey } from "@openbot/i18n/mobile";
import { Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import { useState } from "react";
import { Pressable, View } from "react-native";
import Animated, { Keyframe } from "react-native-reanimated";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import type { MobileAgent } from "@/features/workspace/context/mobile-workspace-context";
import { haptics } from "@/shared/lib/haptics";
import { useReducedMotion } from "@/shared/lib/motion";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { currentText, useText } from "@/shared/lib/text";
import { Ellipsis } from "@/shared/ui/icons";
import { type MessageChannelTargets, type MessageFiles, openMessageActions } from "../model/message-actions-sheet";

export interface MessageActionsInput {
  messageId: string;
  copyText: () => string;
  createdAt?: string;
  reactions?: readonly ConversationReaction[];
  onReact?: (emoji: string | null) => Promise<void>;
  onReply?: () => void;
  onBranch?: () => void;
  onSelectText?: () => void;
  readAloudId?: string;
  sendToChannel?: MessageChannelTargets;
  onDelete?: () => Promise<void>;
  onMarkUnread?: () => void;
  pinned?: boolean;
  onTogglePin?: () => Promise<void>;
  files?: MessageFiles;
}

export function reportTeamResult(work: Promise<void>, failedTitle: MobileTextKey): Promise<void> {
  return work.then(
    () => void haptics.notification("success"),
    (error: unknown) => {
      const title = currentText().t(failedTitle);
      showFailureAlert(error, "team", title, currentText().errorMessage(error, title));
    },
  );
}

export function confirmMessageDelete(onDelete: () => Promise<void>) {
  const text = currentText();
  showConfirmSheet(text.t("mobile.chat.message.deleteTitle"), text.t("mobile.chat.message.deleteBody"), [
    { text: text.t("common.cancel"), style: "cancel" },
    {
      text: text.t("common.delete"),
      style: "destructive",
      onPress: () => reportTeamResult(onDelete(), "mobile.chat.message.deleteFailed"),
    },
  ]);
}

export function useMessageActions(input: MessageActionsInput | null) {
  const { t } = useText();
  const reactions = input?.reactions;
  const [pending, setPending] = useState<{
    messageId: string;
    emoji: string | null;
    over: readonly ConversationReaction[] | undefined;
  } | null>(null);
  const applying = pending && pending.messageId === input?.messageId && pending.over === reactions;
  const shown = applying
    ? [
        ...(pending.emoji ? [{ emoji: pending.emoji, actor: { kind: "user" as const } }] : []),
        ...(reactions ?? []).filter((reaction) => reaction.actor.kind !== "user"),
      ]
    : (reactions ?? []);
  const own = shown.find((reaction) => reaction.actor.kind === "user")?.emoji ?? null;
  const onReact = input?.onReact;
  const react =
    input && onReact
      ? (emoji: string | null) => {
          setPending({ messageId: input.messageId, emoji, over: reactions });
          onReact(emoji).catch((error: unknown) => {
            setPending(null);
            showFailureAlert(
              error,
              "turn",
              t("mobile.chat.message.reactionFailed"),
              currentText().errorMessage(error, t("mobile.chat.message.reactionFailedMessage")),
            );
          });
        }
      : undefined;
  const onDelete = input?.onDelete;
  const confirmDelete = onDelete ? () => confirmMessageDelete(onDelete) : undefined;
  const onTogglePin = input?.onTogglePin;
  const togglePin = onTogglePin ? () => reportTeamResult(onTogglePin(), "mobile.chat.pins.failed") : undefined;
  const open = input
    ? () =>
        openMessageActions({
          messageId: input.messageId,
          copyText: input.copyText(),
          createdAt: input.createdAt,
          ownReaction: own,
          readAloudId: input.readAloudId,
          onReact: react,
          onReply: input.onReply,
          onBranch: input.onBranch,
          onSelectText: input.onSelectText,
          onMarkUnread: input.onMarkUnread,
          pinned: input.pinned ?? false,
          onTogglePin: togglePin,
          sendToChannel: input.sendToChannel,
          onDelete: confirmDelete,
          files: input.files,
        })
    : undefined;
  return { shown, react, open, addingReaction: Boolean(applying && pending.emoji) };
}

const REACTION_ENTER = new Keyframe({
  0: { transform: [{ scale: 0.86 }] },
  60: { transform: [{ scale: 1.06 }] },
  100: { transform: [{ scale: 1 }] },
}).duration(180);

export function ChatMessageReactions({
  align,
  reactions,
  addingReaction,
  agentsById,
  onReact,
}: {
  align: "start" | "end";
  reactions: readonly ConversationReaction[];
  addingReaction: boolean;
  agentsById: ReadonlyMap<string, MobileAgent>;
  onReact?: (emoji: string | null) => void;
}) {
  const { t } = useText();
  const reducedMotion = useReducedMotion();
  return (
    <View
      className={`absolute -bottom-5 flex-row items-center rounded-full border-[3px] border-background bg-surface px-1 ${align === "end" ? "left-3" : "right-3"}`}
    >
      {reactions.map((reaction) =>
        reaction.actor.kind === "user" && onReact ? (
          <Pressable
            key="user"
            accessibilityRole="button"
            accessibilityLabel={t("mobile.chat.message.removeReaction", { emoji: reaction.emoji })}
            hitSlop={8}
            onPress={() => {
              void haptics.selection();
              onReact(null);
            }}
            className="h-7 items-center justify-center px-1"
            style={({ pressed }) => (pressed ? { opacity: 0.6 } : undefined)}
          >
            <Animated.View
              key={reaction.emoji}
              entering={addingReaction && !reducedMotion ? REACTION_ENTER : undefined}
            >
              <Typography>{reaction.emoji}</Typography>
            </Animated.View>
          </Pressable>
        ) : (
          <View
            key={reaction.actor.kind === "agent" ? `agent:${reaction.actor.agentId}` : "user"}
            accessible
            accessibilityRole="image"
            accessibilityLabel={
              reaction.actor.kind === "agent"
                ? t("mobile.chat.message.agentReaction", {
                    name: agentsById.get(reaction.actor.agentId)?.name ?? "",
                    emoji: reaction.emoji,
                  })
                : reaction.emoji
            }
            className="h-7 justify-center px-1"
          >
            <Typography>{reaction.emoji}</Typography>
          </View>
        ),
      )}
    </View>
  );
}

export function ChatMessageActionsButton({ align, onOpen }: { align: "start" | "end"; onOpen: () => void }) {
  const { t } = useText();
  const muted = useThemeColor("muted");
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("mobile.chat.message.actions")}
      onPress={onOpen}
      className={`size-10 items-center justify-center rounded-full ${align === "end" ? "self-end" : "self-start"}`}
    >
      <Ellipsis size={18} color={String(muted)} />
    </Pressable>
  );
}

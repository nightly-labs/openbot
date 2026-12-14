import { isAgentStoredEmptyPreview } from "@openbot/contracts/ipc";
import { Link } from "expo-router";
import { Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import { useState } from "react";
import { View } from "react-native";
import { BloubAvatar } from "@/features/agents/components/bloub-avatar";
import { ChatMarkdown } from "@/features/chat/components/chat-markdown";
import { useRemoteChatContent } from "@/features/servers/model/use-remote-chat-content";
import { type MobileAgent, useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import { sameAgentsApartFromMessage } from "@/features/workspace/model/directory-agents";
import { useColumnWidth } from "@/shared/components/adaptive-split";
import { useFontScale } from "@/shared/lib/font-scale";
import { isIOS } from "@/shared/lib/platform";
import { useText } from "@/shared/lib/text";

const HEADER_HEIGHT = 64;
const SIDE_INSET = 16;
const BUBBLE_MARGIN = 12;
const HOST_PREVIEW_LIMIT = 180;
const FALLBACK_LINE_HEIGHT = 27;
const FALLBACK_CHARACTER_WIDTH = 7;

function previewText(preview: string): string {
  const text = preview.trim();
  if (preview.length < HOST_PREVIEW_LIMIT) return text;
  const lastSpace = text.search(/\s\S*$/);
  return `${(lastSpace > 0 ? text.slice(0, lastSpace) : text).replace(/[\s.,;:!?—–-]+$/, "")}…`;
}

function PreviewBubble({
  text,
  serverId,
  onHeight,
}: {
  text: string;
  serverId: string;
  onHeight?: (height: number) => void;
}) {
  const agents = useMobileWorkspaceSelector((workspace) => workspace.agents, sameAgentsApartFromMessage);
  const foreground = useThemeColor("foreground");
  const remoteContent = useRemoteChatContent(serverId);
  return (
    <View
      className="max-w-full self-start rounded-[30px] bg-control/60 px-4 py-3"
      style={{ borderCurve: "circular" }}
      onLayout={onHeight ? (event) => onHeight(event.nativeEvent.layout.height) : undefined}
    >
      <ChatMarkdown
        agents={agents}
        body={text}
        color={foreground}
        selectable={false}
        animationEnabled={false}
        remoteContent={remoteContent}
      />
    </View>
  );
}

export function useAgentChatPreview(agent: MobileAgent) {
  const fontScale = useFontScale();
  const { t } = useText();
  const screenWidth = useColumnWidth();
  const [measuring, setMeasuring] = useState(false);
  const [bubbleHeight, setBubbleHeight] = useState<number | null>(null);
  const width = screenWidth - 2 * SIDE_INSET;
  const bubbleWidth = width - 2 * SIDE_INSET;
  const text = isAgentStoredEmptyPreview(agent.preview) ? t("mobile.agent.noMessages") : previewText(agent.preview);

  const fallbackLines = Math.ceil((text.length * FALLBACK_CHARACTER_WIDTH * fontScale) / (bubbleWidth - 32));
  const estimatedBubbleHeight = bubbleHeight ?? 24 + Math.max(1, fallbackLines) * FALLBACK_LINE_HEIGHT * fontScale;
  const height = HEADER_HEIGHT + 1 + (text ? estimatedBubbleHeight + 2 * BUBBLE_MARGIN : 0);

  const preview = isIOS ? (
    <Link.Preview style={{ width, height }}>
      <View className="flex-1 bg-background">
        <View className="flex-row items-center gap-3 px-4" style={{ height: HEADER_HEIGHT }}>
          <BloubAvatar
            agentId={agent.id}
            serverId={agent.serverId}
            hue={agent.avatarHue}
            color={agent.avatarColor}
            seed={agent.avatarSeed}
            size={36}
            animateIdle={false}
          />
          <Typography.Paragraph className="min-w-0 flex-1" weight="semibold" numberOfLines={1}>
            {agent.name}
          </Typography.Paragraph>
        </View>
        <View className="h-px bg-separator" />
        {text ? (
          <View
            className="min-h-0 flex-1 overflow-hidden"
            style={{ padding: BUBBLE_MARGIN, paddingHorizontal: SIDE_INSET }}
          >
            <PreviewBubble text={text} serverId={agent.serverId} />
          </View>
        ) : null}
      </View>
    </Link.Preview>
  ) : null;

  const measurer =
    measuring && text ? (
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ position: "absolute", left: 0, top: 0, width: bubbleWidth, opacity: 0 }}
      >
        <PreviewBubble text={text} serverId={agent.serverId} onHeight={setBubbleHeight} />
      </View>
    ) : null;

  return { preview, measurer, onPressIn: isIOS ? () => setMeasuring(true) : undefined };
}

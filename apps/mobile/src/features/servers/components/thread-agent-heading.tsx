import { Typography } from "heroui-native";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import { memo } from "react";
import { Pressable } from "react-native";
import { useCSSVariable } from "uniwind";
import { ThreadAgentAvatar } from "@/features/servers/components/thread-agent-avatar";
import { THREAD_ROW_EDGE } from "@/features/servers/components/thread-list-row";
import type { ThreadAgentGroup } from "@/features/servers/model/thread-list";
import type { MobileAgent } from "@/features/workspace/model/workspace-types";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";
import { MIRROR_IN_RTL } from "@/shared/lib/text-direction";
import { typeScale } from "@/shared/lib/type-scale";

const HEADING_AVATAR = 24;

export const ThreadAgentHeading = memo(function ThreadAgentHeading({
  agent,
  group,
  onOpen,
}: {
  agent: MobileAgent;
  group: ThreadAgentGroup;
  onOpen: (agentId: string) => void;
}) {
  const { t } = useText();
  const muted = String(useCSSVariable("--openbot-text-grouped-secondary"));
  const count = group.tasks.length;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("mobile.server.threads.agentSection", { name: agent.name, count })}
      className="min-h-11 flex-row items-center gap-0.5"
      style={({ pressed }) => ({
        paddingStart: THREAD_ROW_EDGE - 4,
        paddingEnd: THREAD_ROW_EDGE,
        opacity: pressed ? 0.58 : 1,
      })}
      onPress={() => {
        void haptics.selection();
        onOpen(agent.id);
      }}
    >
      <ThreadAgentAvatar
        agent={agent}
        size={HEADING_AVATAR}
        working={group.working}
        unread={group.unread}
        wait={group.wait}
      />
      <Typography.Paragraph
        className="min-w-0 shrink font-semibold text-text-secondary"
        numberOfLines={1}
        style={typeScale.preview}
      >
        {agent.name}
      </Typography.Paragraph>
      <ChevronRight size={16} color={muted} style={MIRROR_IN_RTL} />
    </Pressable>
  );
});

import { View } from "react-native";
import { useCSSVariable } from "uniwind";
import { AgentUnreadBadge } from "@/features/agents/components/agent-unread-badge";
import { AgentWaitBadge } from "@/features/agents/components/agent-wait-badge";
import { AgentWorkingBadge } from "@/features/agents/components/agent-working-badge";
import { BloubAvatar } from "@/features/agents/components/bloub-avatar";
import type { MobileAgentWaitReason } from "@/features/workspace/model/agent-activity";
import type { MobileAgent } from "@/features/workspace/model/workspace-types";

const WAIT_BADGE_SCALE = 0.42;
const WAIT_BADGE_MIN = 14;

export function ThreadAgentAvatar({
  agent,
  size,
  working = false,
  unread = 0,
  wait = null,
}: {
  agent: MobileAgent;
  size: number;
  working?: boolean;
  unread?: number;
  wait?: MobileAgentWaitReason | null;
}) {
  const ring = String(useCSSVariable("--openbot-bg-sheet"));
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size }}
    >
      <BloubAvatar
        agentId={agent.id}
        serverId={agent.serverId}
        hue={agent.avatarHue}
        color={agent.avatarColor}
        seed={agent.avatarSeed}
        size={size}
        animateIdle={false}
      />
      {wait ? (
        <AgentWaitBadge
          reason={wait}
          size={Math.max(WAIT_BADGE_MIN, Math.round(size * WAIT_BADGE_SCALE))}
          ringColor={ring}
        />
      ) : working ? (
        <AgentWorkingBadge avatarSize={size} ringColor={ring} />
      ) : unread > 0 ? (
        <AgentUnreadBadge count={unread} avatarSize={size} ringColor={ring} />
      ) : null}
    </View>
  );
}

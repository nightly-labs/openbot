import { serverPlushHex } from "@openbot/brand/bloub-avatar";
import type { McpManagementState } from "@openbot/contracts/openbot-mcp";
import * as Clipboard from "expo-clipboard";
import { Stack } from "expo-router";
import { Typography } from "heroui-native";
import { useEffect, useId } from "react";
import { View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedProps,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { useCSSVariable } from "uniwind";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import { ServerAvatar } from "@/features/servers/components/server-avatar";
import { ServerUnavailablePage } from "@/features/servers/components/server-unavailable-page";
import { MCP_ACTION_KEYS, MCP_SHORT_ACTION_KEYS, type McpGrant } from "@/features/servers/model/openbot-mcp-connection";
import { SettingsRow } from "@/features/settings/components/settings-content";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import { useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import type { MobileServer } from "@/features/workspace/model/workspace-types";
import { AndroidHeaderButton } from "@/shared/components/android-header-button";
import { haptics } from "@/shared/lib/haptics";
import { useReducedMotion } from "@/shared/lib/motion";
import { isAndroid } from "@/shared/lib/platform";
import { currentText, useText } from "@/shared/lib/text";
import type { OpenBotIcon } from "@/shared/ui/icons";

const SUMMARY_AGENT_NAMES = 3;

export function useMcpAccessGate(serverId: string) {
  return useMobileWorkspaceSelector((workspace) => workspace.canManageOpenBotMcp(serverId));
}

export function McpAccessUnavailable({ serverId }: { serverId: string }) {
  return <ServerUnavailablePage serverId={serverId} permits={(checks) => checks.canManageOpenBotMcp(serverId)} />;
}

export function ActionRow({
  icon,
  label,
  tone = "accent",
  disabled = false,
  onPress,
}: {
  icon: OpenBotIcon;
  label: string;
  tone?: "accent" | "danger";
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <SettingsRow leading={<RowIcon icon={icon} tone={tone} />} disclosure={false} disabled={disabled} onPress={onPress}>
      <Typography.Paragraph className={tone === "danger" ? "text-danger-text" : "text-accent"}>
        {label}
      </Typography.Paragraph>
    </SettingsRow>
  );
}

export function HeaderTextAction({
  label,
  disabled = false,
  onPress,
}: {
  label: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const press = () => {
    if (disabled) return;
    void haptics.impact("light");
    onPress();
  };
  if (isAndroid)
    return (
      <AndroidHeaderButton
        placement="right"
        text={label}
        disabled={disabled}
        accessibilityLabel={label}
        onPress={press}
      />
    );
  return (
    <Stack.Toolbar placement="right">
      <Stack.Toolbar.Button disabled={disabled} accessibilityLabel={label} onPress={press}>
        {label}
      </Stack.Toolbar.Button>
    </Stack.Toolbar>
  );
}

export function copyValue(value: string) {
  void Clipboard.setStringAsync(value)
    .then(() => haptics.notification("success"))
    .catch((error: unknown) => {
      const text = currentText();
      showFailureAlert(
        error,
        "other",
        text.t("mobile.server.members.copyFailed"),
        text.t("mobile.server.members.copyFailedBody"),
      );
    });
}

export function useGrantSummary(state: McpManagementState | undefined) {
  const { t, format } = useText();
  const agents = state?.agents ?? [];
  const actionLabel = (action: string) => {
    const key = MCP_ACTION_KEYS[action];
    return key ? t(key) : action;
  };
  const shortActionLabel = (action: string) => {
    const key = MCP_SHORT_ACTION_KEYS[action];
    return key ? t(key) : actionLabel(action);
  };
  const agentsText = (ids: readonly string[]) => {
    const granted = new Set(ids);
    if (agents.length > 1 && agents.every((agent) => granted.has(agent.id)))
      return t("mobile.server.incomingMcp.allAgents", { count: agents.length });
    const names = ids.map((id) => agents.find((agent) => agent.id === id)?.name ?? id);
    if (names.length <= SUMMARY_AGENT_NAMES) return format.list(names);
    const shown = names.slice(0, SUMMARY_AGENT_NAMES - 1);
    return t("mobile.server.incomingMcp.agentsMore", { names: format.list(shown), count: names.length - shown.length });
  };
  const resourceText = (ids: readonly string[]) =>
    format.list(ids.map((id) => state?.resources?.find((item) => item.id === id)?.name ?? id));
  return {
    actionLabel,
    agentsText,
    resourceText,
    summary: (grant: McpGrant) =>
      [format.list(grant.actions.map(shortActionLabel)), agentsText(grant.agentIds), resourceText(grant.resourceIds)]
        .filter(Boolean)
        .join(" · "),
  };
}

export type LinkPhase = "idle" | "linking" | "linked" | "waiting" | "failed";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const THREAD_WIDTH = 104;
const THREAD_HEIGHT = 32;
const START = { x: 6, y: 20 };
const CONTROL = { x: THREAD_WIDTH / 2, y: 2 };
const END = { x: THREAD_WIDTH - 6, y: 20 };
const THREAD = `M ${START.x} ${START.y} Q ${CONTROL.x} ${CONTROL.y} ${END.x} ${END.y}`;
const MARCH = 14;
const MARCH_MS = 700;
const TRAVEL_MS = 1400;
const GLOW_IN_MS = 220;
const GLOW_OUT_MS = 900;
const AVATAR = 64;

function curvePoint(t: number) {
  "worklet";
  const u = 1 - t;
  return {
    x: u * u * START.x + 2 * u * t * CONTROL.x + t * t * END.x,
    y: u * u * START.y + 2 * u * t * CONTROL.y + t * t * END.y,
  };
}

function threadDash(phase: LinkPhase): string | undefined {
  if (phase === "linking") return `${MARCH / 2} ${MARCH / 2}`;
  if (phase === "waiting") return "2 7";
  if (phase === "failed") return "6 6";
  return undefined;
}

export function ServerLinkHero({ self, peer, phase }: { self: MobileServer; peer: MobileServer; phase: LinkPhase }) {
  const reduced = useReducedMotion();
  const gradientId = `server-link-${useId().replace(/[^a-z0-9]/gi, "")}`;
  const muted = String(useCSSVariable("--openbot-border-grouped"));
  const danger = String(useCSSVariable("--openbot-danger"));
  const from = serverPlushHex(self.id, self.appearance?.color ?? null);
  const to = serverPlushHex(peer.id, peer.appearance?.color ?? null);
  const moving = phase === "linking" && !reduced;
  const march = useSharedValue(0);
  const travel = useSharedValue(0);
  const glow = useSharedValue(0);
  useEffect(() => {
    march.set(0);
    travel.set(0);
    if (moving) {
      march.set(withRepeat(withTiming(-MARCH, { duration: MARCH_MS, easing: Easing.linear }), -1));
      travel.set(withRepeat(withTiming(1, { duration: TRAVEL_MS, easing: Easing.inOut(Easing.quad) }), -1));
    }
    return () => {
      cancelAnimation(march);
      cancelAnimation(travel);
    };
  }, [march, moving, travel]);
  useEffect(() => {
    glow.set(0);
    if (phase === "linked" && !reduced)
      glow.set(withSequence(withTiming(1, { duration: GLOW_IN_MS }), withTiming(0, { duration: GLOW_OUT_MS })));
    return () => cancelAnimation(glow);
  }, [glow, phase, reduced]);
  const dashes = useAnimatedProps(() => ({ strokeDashoffset: march.get() }));
  const outbound = useAnimatedProps(() => {
    const point = curvePoint(travel.get());
    return { cx: point.x, cy: point.y };
  });
  const inbound = useAnimatedProps(() => {
    const point = curvePoint(1 - travel.get());
    return { cx: point.x, cy: point.y };
  });
  const halo = useAnimatedProps(() => ({ strokeOpacity: glow.get() * 0.45 }));
  const stroke = phase === "failed" ? danger : phase === "idle" ? muted : `url(#${gradientId})`;
  return (
    <View
      className="flex-row items-center justify-center py-2"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <ServerAvatar server={self} size={AVATAR} showStatus={false} />
      <Svg width={THREAD_WIDTH} height={THREAD_HEIGHT}>
        <Defs>
          <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={from} />
            <Stop offset="1" stopColor={to} />
          </LinearGradient>
        </Defs>
        <AnimatedPath
          d={THREAD}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth={9}
          strokeLinecap="round"
          strokeOpacity={0}
          animatedProps={halo}
        />
        <AnimatedPath
          d={THREAD}
          fill="none"
          stroke={stroke}
          strokeWidth={3}
          strokeLinecap="round"
          strokeDasharray={threadDash(phase)}
          animatedProps={dashes}
        />
        {moving ? (
          <>
            <AnimatedCircle r={3.5} fill={from} animatedProps={outbound} />
            <AnimatedCircle r={3.5} fill={to} animatedProps={inbound} />
          </>
        ) : null}
      </Svg>
      <ServerAvatar server={peer} size={AVATAR} showStatus={false} />
    </View>
  );
}

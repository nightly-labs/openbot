import { router } from "expo-router";
import { Skeleton, Spinner, Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import ArrowRightLeft from "lucide-react-native/icons/arrow-right-left";
import AudioWaveform from "lucide-react-native/icons/audio-waveform";
import List from "lucide-react-native/icons/list";
import MessageSquareText from "lucide-react-native/icons/message-square-text";
import Send from "lucide-react-native/icons/send";
import Smartphone from "lucide-react-native/icons/smartphone";
import Sparkles from "lucide-react-native/icons/sparkles";
import Zap from "lucide-react-native/icons/zap";
import { useEffect } from "react";
import { Pressable, View } from "react-native";
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { useCSSVariable } from "uniwind";
import { BloubAvatarThumbnail } from "@/features/agents/components/bloub-avatar";
import { useMobileSession } from "@/features/auth/context/mobile-session-context";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import { haptics } from "@/shared/lib/haptics";
import { useReducedMotion } from "@/shared/lib/motion";
import { useText } from "@/shared/lib/text";
import { loadShortcutAgent, useShortcutAgent } from "../model/shortcut-agent";
import { shortcutsSupported } from "../shortcuts-native";

const HERO_PICTURE = 116;
const HERO_INSET = Math.round(HERO_PICTURE * 0.14);
const BADGE_SIZE = 36;
const BADGE_CENTER = HERO_PICTURE / 2 + (HERO_PICTURE / 2 - HERO_INSET) * 0.72;
const BADGE_OFFSET = Math.round(HERO_PICTURE - BADGE_CENTER - BADGE_SIZE / 2);
const ICON_SIZE = 20;
const ICON_STROKE = 1.6;

function useChosenAgent() {
  const target = useShortcutAgent((state) => state.target);
  const agent = useMobileWorkspaceSelector((current) =>
    target ? current.agents.find((agent) => agent.serverId === target.serverId && agent.id === target.agentId) : null,
  );
  const server = useMobileWorkspaceSelector((current) =>
    agent ? current.servers.find((server) => server.id === agent.serverId) : null,
  );
  return { target, agent: agent ?? null, serverName: server?.name ?? null };
}

export function ShortcutsSettingsScreen() {
  const { t } = useText();
  const { session } = useMobileSession();
  const apiUrl = session?.apiUrl;
  const userId = session?.user.id;

  useEffect(() => {
    if (apiUrl && userId) void loadShortcutAgent(apiUrl, userId);
  }, [apiUrl, userId]);

  if (!shortcutsSupported) {
    return (
      <SettingsContent>
        <SettingsNote>{t("mobile.settings.shortcuts.unsupported")}</SettingsNote>
      </SettingsContent>
    );
  }

  return (
    <SettingsContent>
      <AgentHero />
      <ShortcutList />
      <ShortcutPlaces />
    </SettingsContent>
  );
}

function AgentHero() {
  const { t } = useText();
  const reduced = useReducedMotion();
  const muted = String(useCSSVariable("--openbot-text-grouped-secondary"));
  const ready = useShortcutAgent((state) => state.account !== null);
  const saving = useShortcutAgent((state) => state.saving);
  const hasAgents = useMobileWorkspaceSelector((current) => current.agents.length > 0);
  const { target, agent, serverName } = useChosenAgent();
  const pressed = useSharedValue(0);
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 - pressed.get() * 0.05 }] }));

  if (!ready) {
    return (
      <View className="items-center gap-3">
        <Skeleton
          className="rounded-full"
          style={{ width: HERO_PICTURE - HERO_INSET * 2, height: HERO_PICTURE - HERO_INSET * 2 }}
        />
        <Skeleton className="h-6 w-32 rounded-full" />
        <Skeleton className="h-4 w-24 rounded-full" />
      </View>
    );
  }

  const title = agent
    ? agent.name
    : !hasAgents
      ? t("mobile.settings.shortcuts.card.noAgents")
      : target
        ? t("mobile.settings.shortcuts.unavailable")
        : t("mobile.settings.shortcuts.none");
  const detail = agent ? serverName : hasAgents ? t("mobile.settings.shortcuts.chooseAgent") : null;
  const key = agent ? `${agent.serverId}/${agent.id}` : target ? "unavailable" : "none";
  const picture = agent ? (
    <BloubAvatarThumbnail
      agentId={agent.id}
      serverId={agent.serverId}
      hue={agent.avatarHue}
      color={agent.avatarColor}
      seed={agent.avatarSeed}
      size={HERO_PICTURE}
    />
  ) : (
    <View style={{ width: HERO_PICTURE, height: HERO_PICTURE }} className="items-center justify-center">
      <View
        className="items-center justify-center rounded-full bg-grouped"
        style={{ width: HERO_PICTURE - HERO_INSET * 2, height: HERO_PICTURE - HERO_INSET * 2 }}
      >
        <AudioWaveform size={32} color={muted} strokeWidth={ICON_STROKE} />
      </View>
    </View>
  );

  return (
    <View className="items-center gap-1 px-6">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t("mobile.settings.shortcuts.changeAgent")}, ${title}`}
        accessibilityState={{ disabled: !hasAgents || saving, busy: saving }}
        disabled={!hasAgents || saving}
        onPressIn={() => pressed.set(withSpring(1, { damping: 22, stiffness: 420 }))}
        onPressOut={() => pressed.set(withSpring(0, { damping: 18, stiffness: 300 }))}
        onPress={() => {
          void haptics.impact("soft");
          router.push("/settings/shortcut-agent");
        }}
        style={{ marginTop: -HERO_INSET - 8, marginBottom: -HERO_INSET + 4 }}
      >
        <Animated.View style={pressStyle}>
          <Animated.View
            key={key}
            entering={reduced ? undefined : FadeIn.duration(260)}
            exiting={reduced ? undefined : FadeOut.duration(120)}
          >
            {picture}
          </Animated.View>
          {hasAgents ? <SwitchBadge saving={saving} /> : null}
        </Animated.View>
      </Pressable>
      <Animated.View
        key={key}
        entering={reduced ? undefined : FadeIn.duration(260)}
        className="items-center gap-1"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Typography type="h2" numberOfLines={2} className="text-center font-semibold tracking-tight">
          {title}
        </Typography>
        {detail ? (
          <Typography type="body-sm" numberOfLines={2} className="text-center text-grouped-secondary">
            {detail}
          </Typography>
        ) : null}
      </Animated.View>
    </View>
  );
}

function SwitchBadge({ saving }: { saving: boolean }) {
  const ink = String(useThemeColor("foreground"));
  return (
    <View
      pointerEvents="none"
      className="items-center justify-center rounded-full border-[3px] border-sheet bg-grouped"
      style={{ position: "absolute", right: BADGE_OFFSET, bottom: BADGE_OFFSET, width: BADGE_SIZE, height: BADGE_SIZE }}
    >
      {saving ? <Spinner size="sm" color={ink} /> : <ArrowRightLeft size={16} color={ink} strokeWidth={2.2} />}
    </View>
  );
}

function ShortcutList() {
  const { t } = useText();
  const muted = String(useCSSVariable("--openbot-text-grouped-secondary"));
  const failed = useShortcutAgent((state) => state.failed);
  const { agent } = useChosenAgent();
  const name = agent?.name;
  const rows = [
    {
      title: t("mobile.settings.shortcuts.talk.title"),
      detail: name
        ? t("mobile.settings.shortcuts.talk.detail", { name })
        : t("mobile.settings.shortcuts.talk.detailAny"),
      Icon: AudioWaveform,
    },
    {
      title: t("mobile.settings.shortcuts.message.title"),
      detail: name
        ? t("mobile.settings.shortcuts.message.detail", { name })
        : t("mobile.settings.shortcuts.message.detailAny"),
      Icon: Send,
    },
    {
      title: t("mobile.settings.shortcuts.open.title"),
      detail: name
        ? t("mobile.settings.shortcuts.open.detail", { name })
        : t("mobile.settings.shortcuts.open.detailAny"),
      Icon: MessageSquareText,
    },
    {
      title: t("mobile.settings.shortcuts.list.title"),
      detail: t("mobile.settings.shortcuts.list.detail"),
      Icon: List,
    },
  ];
  return (
    <SettingsSection
      title={t("mobile.settings.shortcuts.title")}
      footer={failed ? t("mobile.settings.saveFailed") : undefined}
    >
      {rows.map(({ title, detail, Icon }) => (
        <SettingsRow
          key={title}
          leading={<Icon size={ICON_SIZE} color={muted} strokeWidth={ICON_STROKE} />}
          supportingText={detail}
        >
          <Typography.Paragraph>{title}</Typography.Paragraph>
        </SettingsRow>
      ))}
    </SettingsSection>
  );
}

function ShortcutPlaces() {
  const { t } = useText();
  const muted = String(useCSSVariable("--openbot-text-grouped-secondary"));
  const rows = [
    {
      title: t("mobile.settings.shortcuts.actionButton.title"),
      detail: t("mobile.settings.shortcuts.actionButton.detail"),
      Icon: Smartphone,
    },
    {
      title: t("mobile.settings.shortcuts.siri.title"),
      detail: t("mobile.settings.shortcuts.siri.detail"),
      Icon: Sparkles,
    },
    { title: t("mobile.settings.shortcuts.app.title"), detail: t("mobile.settings.shortcuts.app.detail"), Icon: Zap },
  ];
  return (
    <SettingsSection title={t("mobile.settings.shortcuts.useWith")}>
      {rows.map(({ title, detail, Icon }) => (
        <SettingsRow
          key={title}
          leading={<Icon size={ICON_SIZE} color={muted} strokeWidth={ICON_STROKE} />}
          supportingText={detail}
        >
          <Typography.Paragraph>{title}</Typography.Paragraph>
        </SettingsRow>
      ))}
    </SettingsSection>
  );
}

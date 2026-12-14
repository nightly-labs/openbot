import { isSkillLearningMode, RESPONSE_STYLES, type ResponseStyle } from "@openbot/contracts/ipc";
import { router } from "expo-router";
import { Typography } from "heroui-native";
import BellRing from "lucide-react-native/icons/bell-ring";
import BookOpen from "lucide-react-native/icons/book-open";
import Bot from "lucide-react-native/icons/bot";
import Brain from "lucide-react-native/icons/brain";
import BrainCog from "lucide-react-native/icons/brain-cog";
import Coins from "lucide-react-native/icons/coins";
import Smile from "lucide-react-native/icons/face-slightly-smiling";
import Globe from "lucide-react-native/icons/globe";
import MousePointerClick from "lucide-react-native/icons/mouse-pointer-click";
import { useState } from "react";
import { useUniwind } from "uniwind";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import {
  choicesWithSaved,
  HostChoicePage,
  HostSettingLinkRow,
  HostSwitchPage,
} from "@/features/servers/components/host-setting-pages";
import { HostSettingSection } from "@/features/servers/components/host-setting-section";
import { useHostSetting } from "@/features/servers/model/use-host-setting";
import { RESPONSE_STYLE_LABEL_KEYS, useServerPersonality } from "@/features/servers/model/use-server-personality";
import { SettingsContent, SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { SettingsSwitch } from "@/features/settings/components/settings-controls";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import { useMobileWorkspaceActions } from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { haptics } from "@/shared/lib/haptics";
import type { SaveFailure } from "@/shared/lib/save-failure";
import { type MobileText, useText } from "@/shared/lib/text";

function onOffLabel(t: MobileText["t"], on: boolean | undefined): string | undefined {
  if (on === undefined) return undefined;
  return t(on ? "mobile.settings.agents.on" : "mobile.settings.agents.off");
}

function usePersonality(serverId: string) {
  const { t, errorMessage } = useText();
  const { query, save } = useServerPersonality(serverId);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<SaveFailure | null>(null);
  const current = query.data?.responseStyle;

  function choose(style: ResponseStyle) {
    if (saving || style === current) return;
    void haptics.selection();
    setSaving(true);
    setFailure(null);
    save({ responseStyle: style })
      .then(() => void haptics.notification("success"))
      .catch((cause: unknown) => {
        void haptics.notification("error");
        setFailure({ message: errorMessage(cause, t("mobile.server.settings.personalitySaveFailed")), cause });
      })
      .finally(() => setSaving(false));
  }

  return { query, current, saving, failure, choose };
}

export function ServerPersonalityRow({ serverId }: { serverId: string }) {
  const { t } = useText();
  const { current } = usePersonality(serverId);
  return (
    <HostSettingLinkRow
      icon={Smile}
      title={t("mobile.server.route.personality")}
      value={current ? t(RESPONSE_STYLE_LABEL_KEYS[current]) : undefined}
      serverId={serverId}
      setting="personality"
    />
  );
}

export function ServerPersonalityPage({ serverId }: { serverId: string }) {
  const { t } = useText();
  const personality = usePersonality(serverId);
  return (
    <HostChoicePage<ResponseStyle>
      choices={RESPONSE_STYLES}
      selected={personality.current}
      label={(style) => t(RESPONSE_STYLE_LABEL_KEYS[style])}
      enabled={!personality.saving}
      footer={t("mobile.server.settings.responseStyleDescription")}
      failure={personality.failure}
      query={personality.query}
      loadFailed={t("mobile.server.settings.personalityLoadFailed")}
      onChoose={personality.choose}
    />
  );
}

function useMemoryLimit(serverId: string) {
  const { t } = useText();
  const { loadAgentMemoryLimit } = useMobileWorkspaceActions();
  return useHostSetting(
    queryKeys.agentMemoryLimit(useQueryScope(), serverId),
    () => loadAgentMemoryLimit(serverId),
    t("mobile.server.settings.memoryLimitLoadFailed"),
    t("mobile.server.settings.memoryLimitSaveFailed"),
  );
}

export function ServerMemoryLimitRow({ serverId }: { serverId: string }) {
  const { t, format } = useText();
  const current = useMemoryLimit(serverId).value;
  return (
    <HostSettingLinkRow
      icon={Brain}
      title={t("mobile.server.settings.memoryLimit")}
      value={current ? format.number(current.limit) : undefined}
      serverId={serverId}
      setting="memoryLimit"
    />
  );
}

export function ServerMemoryLimitPage({ serverId }: { serverId: string }) {
  const { t, format } = useText();
  const { setAgentMemoryLimit } = useMobileWorkspaceActions();
  const setting = useMemoryLimit(serverId);
  const current = setting.value;
  return (
    <HostChoicePage<number>
      choices={current ? choicesWithSaved(current.choices, current.limit) : []}
      selected={current?.limit}
      label={(choice) => format.number(choice)}
      enabled={!setting.saving}
      footer={t("mobile.server.settings.memoryLimitDescription")}
      failure={setting.failure}
      query={setting.query}
      loadFailed={setting.loadFailed}
      onChoose={(limit) => setting.save(() => setAgentMemoryLimit(limit, serverId))}
    />
  );
}

function useMemoryReview(serverId: string) {
  const { t } = useText();
  const { loadMemoryReview } = useMobileWorkspaceActions();
  const setting = useHostSetting(
    queryKeys.memoryReview(useQueryScope(), serverId),
    () => loadMemoryReview(serverId),
    t("mobile.server.settings.memoryReviewLoadFailed"),
    t("mobile.server.settings.learningSaveFailed"),
  );
  const label = (interval: number) =>
    interval === 0
      ? t("mobile.server.settings.memoryReviewOff")
      : t("mobile.server.settings.memoryReviewTurns", { count: interval });
  return { setting, label };
}

export function ServerMemoryReviewRow({ serverId }: { serverId: string }) {
  const { t } = useText();
  const { setting, label } = useMemoryReview(serverId);
  return (
    <HostSettingLinkRow
      icon={BrainCog}
      title={t("mobile.server.settings.memoryReview")}
      value={setting.value ? label(setting.value.interval) : undefined}
      serverId={serverId}
      setting="memoryReview"
    />
  );
}

export function ServerMemoryReviewPage({ serverId }: { serverId: string }) {
  const { t } = useText();
  const { setMemoryReview } = useMobileWorkspaceActions();
  const { setting, label } = useMemoryReview(serverId);
  const current = setting.value;
  return (
    <HostChoicePage<number>
      choices={current ? choicesWithSaved(current.choices, current.interval) : []}
      selected={current?.interval}
      label={label}
      enabled={!setting.saving}
      footer={t("mobile.server.settings.memoryReviewDescription")}
      failure={setting.failure}
      query={setting.query}
      loadFailed={setting.loadFailed}
      onChoose={(interval) => setting.save(() => setMemoryReview(interval, serverId))}
    />
  );
}

function skillLearningLabel(mode: string, t: MobileText["t"]): string {
  if (!isSkillLearningMode(mode)) return mode;
  if (mode === "automatic") return t("mobile.server.settings.skillLearningAutomatic");
  if (mode === "ask") return t("mobile.server.settings.skillLearningAsk");
  return t("mobile.server.settings.skillLearningOff");
}

function useSkillLearning(serverId: string) {
  const { t } = useText();
  const { loadSkillLearning } = useMobileWorkspaceActions();
  return useHostSetting(
    queryKeys.skillLearning(useQueryScope(), serverId),
    () => loadSkillLearning(serverId),
    t("mobile.server.settings.skillLearningLoadFailed"),
    t("mobile.server.settings.learningSaveFailed"),
  );
}

export function ServerSkillLearningRow({ serverId }: { serverId: string }) {
  const { t } = useText();
  const current = useSkillLearning(serverId).value;
  return (
    <HostSettingLinkRow
      icon={BookOpen}
      title={t("mobile.server.settings.skillLearning")}
      value={current ? skillLearningLabel(current.mode, t) : undefined}
      serverId={serverId}
      setting="skillLearning"
    />
  );
}

export function ServerSkillLearningPage({ serverId }: { serverId: string }) {
  const { t } = useText();
  const { setSkillLearning } = useMobileWorkspaceActions();
  const setting = useSkillLearning(serverId);
  const current = setting.value;
  return (
    <HostChoicePage<string>
      choices={current ? choicesWithSaved<string>(current.choices, current.mode) : []}
      selected={current?.mode}
      label={(mode) => skillLearningLabel(mode, t)}
      enabled={!setting.saving}
      footer={t("mobile.server.settings.skillLearningDescription")}
      failure={setting.failure}
      query={setting.query}
      loadFailed={setting.loadFailed}
      onChoose={(mode) => setting.save(() => setSkillLearning(mode, serverId))}
    />
  );
}

function useBrowsingMemory(serverId: string) {
  const { t } = useText();
  const { loadBrowsingMemory } = useMobileWorkspaceActions();
  return useHostSetting(
    queryKeys.browsingMemory(useQueryScope(), serverId),
    () => loadBrowsingMemory(serverId),
    t("mobile.server.settings.browsingMemoryLoadFailed"),
    t("mobile.server.settings.learningSaveFailed"),
  );
}

export function ServerBrowsingMemoryRow({ serverId }: { serverId: string }) {
  const { t } = useText();
  const current = useBrowsingMemory(serverId).value;
  return (
    <HostSettingLinkRow
      icon={MousePointerClick}
      title={t("mobile.server.settings.browsingMemory")}
      value={onOffLabel(t, current?.enabled)}
      serverId={serverId}
      setting="browsingMemory"
    />
  );
}

export function ServerBrowsingMemoryPage({ serverId }: { serverId: string }) {
  const { t } = useText();
  const { setBrowsingMemory } = useMobileWorkspaceActions();
  const setting = useBrowsingMemory(serverId);
  return (
    <HostSwitchPage
      icon={MousePointerClick}
      title={t("mobile.server.settings.browsingMemory")}
      value={setting.value?.enabled}
      enabled={!setting.saving}
      footer={t("mobile.server.settings.browsingMemoryDescription")}
      failure={setting.failure}
      query={setting.query}
      loadFailed={setting.loadFailed}
      onChange={(enabled) => setting.save(() => setBrowsingMemory(enabled, serverId))}
    />
  );
}

function useRemoteChatContent(serverId: string) {
  const { t } = useText();
  const { loadRemoteChatContent } = useMobileWorkspaceActions();
  return useHostSetting(
    queryKeys.remoteChatContent(useQueryScope(), serverId),
    () => loadRemoteChatContent(serverId),
    t("mobile.server.settings.remoteChatContentLoadFailed"),
    t("mobile.server.settings.learningSaveFailed"),
  );
}

export function ServerRemoteChatContentRow({ serverId }: { serverId: string }) {
  const { t } = useText();
  const current = useRemoteChatContent(serverId).value;
  return (
    <HostSettingLinkRow
      icon={Globe}
      title={t("mobile.server.settings.remoteChatContent")}
      value={onOffLabel(t, current?.enabled)}
      serverId={serverId}
      setting="remoteChatContent"
    />
  );
}

export function ServerRemoteChatContentPage({ serverId }: { serverId: string }) {
  const { t } = useText();
  const { setRemoteChatContent } = useMobileWorkspaceActions();
  const setting = useRemoteChatContent(serverId);
  return (
    <HostSwitchPage
      icon={Globe}
      title={t("mobile.server.settings.remoteChatContent")}
      value={setting.value?.enabled}
      enabled={!setting.saving}
      footer={t("mobile.server.settings.remoteChatContentDescription")}
      failure={setting.failure}
      query={setting.query}
      loadFailed={setting.loadFailed}
      onChange={(enabled) => setting.save(() => setRemoteChatContent(enabled, serverId))}
    />
  );
}

export function useMediaApprovalCredits(serverId: string) {
  const { t } = useText();
  const { loadMediaApprovalCredits } = useMobileWorkspaceActions();
  return useHostSetting(
    queryKeys.mediaApprovalCredits(useQueryScope(), serverId),
    () => loadMediaApprovalCredits(serverId),
    t("mobile.server.settings.mediaApprovalCreditsLoadFailed"),
    t("mobile.server.settings.mediaApprovalCreditsSaveFailed"),
  );
}

export function ServerMediaApprovalCreditsRow({ serverId }: { serverId: string }) {
  const { t } = useText();
  const current = useMediaApprovalCredits(serverId).value;
  return (
    <HostSettingLinkRow
      icon={Coins}
      title={t("mobile.settings.credits.title")}
      value={onOffLabel(t, current?.agents)}
      serverId={serverId}
      setting="credits"
    />
  );
}

export function ServerMediaApprovalCreditsPage({ serverId }: { serverId: string }) {
  const { t, format } = useText();
  const { theme } = useUniwind();
  const { setMediaApprovalCredits } = useMobileWorkspaceActions();
  const setting = useMediaApprovalCredits(serverId);
  const current = setting.value;
  return (
    <SettingsContent>
      <HostSettingSection failure={setting.failure} query={setting.query} loadFailed={setting.loadFailed}>
        <SettingsRow leading={<RowIcon icon={Bot} />}>
          <SettingsSwitch
            value={current?.agents ?? false}
            disabled={!current || setting.saving}
            label={t("mobile.server.settings.mediaApprovalAgents")}
            dark={theme === "dark"}
            onValueChange={(agents) => {
              if (current && agents !== current.agents)
                setting.save(
                  () => setMediaApprovalCredits({ agents }, serverId),
                  t("mobile.server.settings.mediaApprovalAgentsSaveFailed"),
                );
            }}
          />
        </SettingsRow>
      </HostSettingSection>
      {current ? (
        <SettingsSection>
          {current.agents ? (
            <SettingsRow
              leading={<RowIcon icon={Coins} />}
              value={t("mobile.settings.credits.amount", {
                count: current.credits,
                amount: format.number(current.credits),
              })}
              disabled={setting.saving}
              onPress={() => router.push({ pathname: "/server-settings/agent-credit-limit", params: { serverId } })}
            >
              <Typography.Paragraph>{t("mobile.server.settings.mediaApprovalCredits")}</Typography.Paragraph>
            </SettingsRow>
          ) : null}
          <SettingsRow leading={<RowIcon icon={BellRing} />}>
            <SettingsSwitch
              value={current.askWhenBlocked}
              disabled={setting.saving}
              label={t("mobile.server.settings.mediaApprovalAsk")}
              dark={theme === "dark"}
              onValueChange={(askWhenBlocked) => {
                if (askWhenBlocked !== current.askWhenBlocked)
                  setting.save(
                    () => setMediaApprovalCredits({ askWhenBlocked }, serverId),
                    t("mobile.server.settings.mediaApprovalAskSaveFailed"),
                  );
              }}
            />
          </SettingsRow>
        </SettingsSection>
      ) : null}
    </SettingsContent>
  );
}

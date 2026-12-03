import {
  isMediaApprovalCredits,
  isSkillLearningMode,
  RESPONSE_STYLES,
  type ResponseStyle,
} from "@openbot/contracts/ipc";
import { Input, Typography } from "heroui-native";
import BellRing from "lucide-react-native/icons/bell-ring";
import BookOpen from "lucide-react-native/icons/book-open";
import Bot from "lucide-react-native/icons/bot";
import Brain from "lucide-react-native/icons/brain";
import BrainCog from "lucide-react-native/icons/brain-cog";
import Coins from "lucide-react-native/icons/coins";
import Smile from "lucide-react-native/icons/face-slightly-smiling";
import Globe from "lucide-react-native/icons/globe";
import MessagesSquare from "lucide-react-native/icons/messages-square";
import MousePointerClick from "lucide-react-native/icons/mouse-pointer-click";
import { useState } from "react";
import { View } from "react-native";
import { useUniwind } from "uniwind";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { HostSettingSection } from "@/features/servers/components/host-setting-section";
import { useHostSetting } from "@/features/servers/model/use-host-setting";
import { RESPONSE_STYLE_LABEL_KEYS, useServerPersonality } from "@/features/servers/model/use-server-personality";
import { SettingsRow } from "@/features/settings/components/settings-content";
import { SettingsPicker, SettingsSwitch } from "@/features/settings/components/settings-controls";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import { useMobileWorkspaceActions } from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { haptics } from "@/shared/lib/haptics";
import type { SaveFailure } from "@/shared/lib/save-failure";
import { type MobileText, useText } from "@/shared/lib/text";

export function ServerPersonalityRow({ serverId }: { serverId: string }) {
  const { t, errorMessage } = useText();
  const { theme } = useUniwind();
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

  return (
    <HostSettingSection
      footer={t("mobile.server.settings.responseStyleDescription")}
      failure={failure}
      query={query}
      loadFailed={t("mobile.server.settings.personalityLoadFailed")}
    >
      <SettingsRow
        leading={<RowIcon icon={Smile} />}
        disclosure={false}
        trailing={
          current ? (
            <SettingsPicker
              value={current}
              options={RESPONSE_STYLES.map((style) => ({ value: style, label: t(RESPONSE_STYLE_LABEL_KEYS[style]) }))}
              enabled={!saving}
              dark={theme === "dark"}
              label={t("mobile.server.route.personality")}
              onChange={choose}
            />
          ) : null
        }
      >
        <Typography.Paragraph>{t("mobile.server.route.personality")}</Typography.Paragraph>
      </SettingsRow>
    </HostSettingSection>
  );
}

function withSaved<T>(saved: T, choices: readonly T[]): readonly T[] {
  return choices.includes(saved) ? choices : [saved, ...choices];
}

export function ServerMemoryLimitRow({ serverId }: { serverId: string }) {
  const { t } = useText();
  const { theme } = useUniwind();
  const { loadAgentMemoryLimit, setAgentMemoryLimit } = useMobileWorkspaceActions();
  const setting = useHostSetting(
    queryKeys.agentMemoryLimit(useQueryScope(), serverId),
    () => loadAgentMemoryLimit(serverId),
    t("mobile.server.settings.memoryLimitLoadFailed"),
    t("mobile.server.settings.memoryLimitSaveFailed"),
  );
  const current = setting.value;
  return (
    <HostSettingSection
      footer={t("mobile.server.settings.memoryLimitDescription")}
      failure={setting.failure}
      query={setting.query}
      loadFailed={setting.loadFailed}
    >
      <SettingsRow
        leading={<RowIcon icon={Brain} />}
        disclosure={false}
        trailing={
          current ? (
            <SettingsPicker
              value={current.limit}
              options={withSaved(current.limit, current.choices).map((choice) => ({
                value: choice,
                label: String(choice),
              }))}
              enabled={!setting.saving}
              dark={theme === "dark"}
              label={t("mobile.server.settings.memoryLimit")}
              onChange={(limit) => {
                if (limit !== current.limit) setting.save(() => setAgentMemoryLimit(limit, serverId));
              }}
            />
          ) : null
        }
      >
        <Typography.Paragraph>{t("mobile.server.settings.memoryLimit")}</Typography.Paragraph>
      </SettingsRow>
    </HostSettingSection>
  );
}

export function ServerMemoryReviewRow({ serverId }: { serverId: string }) {
  const { t } = useText();
  const { theme } = useUniwind();
  const { loadMemoryReview, setMemoryReview } = useMobileWorkspaceActions();
  const setting = useHostSetting(
    queryKeys.memoryReview(useQueryScope(), serverId),
    () => loadMemoryReview(serverId),
    t("mobile.server.settings.memoryReviewLoadFailed"),
    t("mobile.server.settings.learningSaveFailed"),
  );
  const current = setting.value;
  const label = (interval: number) =>
    interval === 0
      ? t("mobile.server.settings.memoryReviewOff")
      : t("mobile.server.settings.memoryReviewTurns", { count: interval });
  return (
    <HostSettingSection
      footer={t("mobile.server.settings.memoryReviewDescription")}
      failure={setting.failure}
      query={setting.query}
      loadFailed={setting.loadFailed}
    >
      <SettingsRow
        leading={<RowIcon icon={BrainCog} />}
        disclosure={false}
        trailing={
          current ? (
            <SettingsPicker
              value={current.interval}
              options={withSaved(current.interval, current.choices).map((choice) => ({
                value: choice,
                label: label(choice),
              }))}
              enabled={!setting.saving}
              dark={theme === "dark"}
              label={t("mobile.server.settings.memoryReview")}
              onChange={(interval) => {
                if (interval !== current.interval) setting.save(() => setMemoryReview(interval, serverId));
              }}
            />
          ) : null
        }
      >
        <Typography.Paragraph>{t("mobile.server.settings.memoryReview")}</Typography.Paragraph>
      </SettingsRow>
    </HostSettingSection>
  );
}

function skillLearningLabel(mode: string, t: MobileText["t"]): string {
  if (!isSkillLearningMode(mode)) return mode;
  if (mode === "automatic") return t("mobile.server.settings.skillLearningAutomatic");
  if (mode === "ask") return t("mobile.server.settings.skillLearningAsk");
  return t("mobile.server.settings.skillLearningOff");
}

export function ServerSkillLearningRow({ serverId }: { serverId: string }) {
  const { t } = useText();
  const { theme } = useUniwind();
  const { loadSkillLearning, setSkillLearning } = useMobileWorkspaceActions();
  const setting = useHostSetting(
    queryKeys.skillLearning(useQueryScope(), serverId),
    () => loadSkillLearning(serverId),
    t("mobile.server.settings.skillLearningLoadFailed"),
    t("mobile.server.settings.learningSaveFailed"),
  );
  const current = setting.value;
  return (
    <HostSettingSection
      footer={t("mobile.server.settings.skillLearningDescription")}
      failure={setting.failure}
      query={setting.query}
      loadFailed={setting.loadFailed}
    >
      <SettingsRow
        leading={<RowIcon icon={BookOpen} />}
        disclosure={false}
        trailing={
          current ? (
            <SettingsPicker
              value={current.mode}
              options={withSaved(current.mode, current.choices).map((choice) => ({
                value: choice,
                label: skillLearningLabel(choice, t),
              }))}
              enabled={!setting.saving}
              dark={theme === "dark"}
              label={t("mobile.server.settings.skillLearning")}
              onChange={(mode) => {
                if (mode !== current.mode) setting.save(() => setSkillLearning(mode, serverId));
              }}
            />
          ) : null
        }
      >
        <Typography.Paragraph>{t("mobile.server.settings.skillLearning")}</Typography.Paragraph>
      </SettingsRow>
    </HostSettingSection>
  );
}

export function ServerBrowsingMemoryRow({ serverId }: { serverId: string }) {
  const { t } = useText();
  const { theme } = useUniwind();
  const { loadBrowsingMemory, setBrowsingMemory } = useMobileWorkspaceActions();
  const setting = useHostSetting(
    queryKeys.browsingMemory(useQueryScope(), serverId),
    () => loadBrowsingMemory(serverId),
    t("mobile.server.settings.browsingMemoryLoadFailed"),
    t("mobile.server.settings.learningSaveFailed"),
  );
  const current = setting.value;
  return (
    <HostSettingSection
      footer={t("mobile.server.settings.browsingMemoryDescription")}
      failure={setting.failure}
      query={setting.query}
      loadFailed={setting.loadFailed}
    >
      <SettingsRow leading={<RowIcon icon={MousePointerClick} />}>
        <SettingsSwitch
          value={current?.enabled ?? false}
          disabled={!current || setting.saving}
          label={t("mobile.server.settings.browsingMemory")}
          dark={theme === "dark"}
          onValueChange={(enabled) => {
            if (current && enabled !== current.enabled) setting.save(() => setBrowsingMemory(enabled, serverId));
          }}
        />
      </SettingsRow>
    </HostSettingSection>
  );
}

export function ServerCrossChannelReadRow({ serverId }: { serverId: string }) {
  const { t } = useText();
  const { theme } = useUniwind();
  const { loadCrossChannelRead, setCrossChannelRead } = useMobileWorkspaceActions();
  const setting = useHostSetting(
    queryKeys.crossChannelRead(useQueryScope(), serverId),
    () => loadCrossChannelRead(serverId),
    t("mobile.server.settings.crossChannelReadLoadFailed"),
    t("mobile.server.settings.learningSaveFailed"),
  );
  const current = setting.value;
  return (
    <HostSettingSection
      footer={t("mobile.server.settings.crossChannelReadDescription")}
      failure={setting.failure}
      query={setting.query}
      loadFailed={setting.loadFailed}
    >
      <SettingsRow leading={<RowIcon icon={MessagesSquare} />}>
        <SettingsSwitch
          value={current?.enabled ?? false}
          disabled={!current || setting.saving}
          label={t("mobile.server.settings.crossChannelRead")}
          dark={theme === "dark"}
          onValueChange={(enabled) => {
            if (current && enabled !== current.enabled) setting.save(() => setCrossChannelRead(enabled, serverId));
          }}
        />
      </SettingsRow>
    </HostSettingSection>
  );
}

export function ServerRemoteChatContentRow({ serverId }: { serverId: string }) {
  const { t } = useText();
  const { theme } = useUniwind();
  const { loadRemoteChatContent, setRemoteChatContent } = useMobileWorkspaceActions();
  const setting = useHostSetting(
    queryKeys.remoteChatContent(useQueryScope(), serverId),
    () => loadRemoteChatContent(serverId),
    t("mobile.server.settings.remoteChatContentLoadFailed"),
    t("mobile.server.settings.learningSaveFailed"),
  );
  const current = setting.value;
  return (
    <HostSettingSection
      footer={t("mobile.server.settings.remoteChatContentDescription")}
      failure={setting.failure}
      query={setting.query}
      loadFailed={setting.loadFailed}
    >
      <SettingsRow leading={<RowIcon icon={Globe} />}>
        <SettingsSwitch
          value={current?.enabled ?? false}
          disabled={!current || setting.saving}
          label={t("mobile.server.settings.remoteChatContent")}
          dark={theme === "dark"}
          onValueChange={(enabled) => {
            if (current && enabled !== current.enabled) setting.save(() => setRemoteChatContent(enabled, serverId));
          }}
        />
      </SettingsRow>
    </HostSettingSection>
  );
}

function creditsOf(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const credits = Number(trimmed);
  return isMediaApprovalCredits(credits) ? credits : null;
}

export function ServerMediaApprovalCreditsRow({ serverId }: { serverId: string }) {
  const { t } = useText();
  const { theme } = useUniwind();
  const { loadMediaApprovalCredits, setMediaApprovalCredits } = useMobileWorkspaceActions();
  const setting = useHostSetting(
    queryKeys.mediaApprovalCredits(useQueryScope(), serverId),
    () => loadMediaApprovalCredits(serverId),
    t("mobile.server.settings.mediaApprovalCreditsLoadFailed"),
    t("mobile.server.settings.mediaApprovalCreditsSaveFailed"),
  );
  const [draft, setDraft] = useState<string | null>(null);
  const current = setting.value;
  const text = draft ?? (current ? String(current.credits) : "");
  const invalid = draft !== null && creditsOf(draft) === null;

  function commit() {
    if (!current || draft === null) return;
    const credits = creditsOf(draft);
    if (credits === null) return;
    setDraft(null);
    if (credits !== current.credits) setting.save(() => setMediaApprovalCredits({ credits }, serverId));
  }

  return (
    <HostSettingSection
      footer={invalid ? t("error.team.mediaApprovalCreditsInvalid") : undefined}
      failure={setting.failure}
      query={setting.query}
      loadFailed={setting.loadFailed}
    >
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
      {current?.agents === false ? null : (
        <SettingsRow
          leading={<RowIcon icon={Coins} />}
          disclosure={false}
          trailing={
            current ? (
              <View className="flex-row items-center gap-2">
                <Input
                  accessibilityLabel={t("mobile.server.settings.mediaApprovalCredits")}
                  value={text}
                  editable={!setting.saving}
                  keyboardType="number-pad"
                  returnKeyType="done"
                  maxLength={6}
                  textAlign="right"
                  isInvalid={invalid}
                  className="w-24"
                  onChangeText={setDraft}
                  onSubmitEditing={commit}
                  onBlur={commit}
                />
                <Typography.Paragraph>{t("mobile.server.settings.mediaApprovalCreditsUnit")}</Typography.Paragraph>
              </View>
            ) : null
          }
        >
          <Typography.Paragraph>{t("mobile.server.settings.mediaApprovalCredits")}</Typography.Paragraph>
        </SettingsRow>
      )}
      <SettingsRow leading={<RowIcon icon={BellRing} />}>
        <SettingsSwitch
          value={current?.askWhenBlocked ?? true}
          disabled={!current || setting.saving}
          label={t("mobile.server.settings.mediaApprovalAsk")}
          dark={theme === "dark"}
          onValueChange={(askWhenBlocked) => {
            if (current && askWhenBlocked !== current.askWhenBlocked)
              setting.save(
                () => setMediaApprovalCredits({ askWhenBlocked }, serverId),
                t("mobile.server.settings.mediaApprovalAskSaveFailed"),
              );
          }}
        />
      </SettingsRow>
    </HostSettingSection>
  );
}

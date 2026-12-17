import { CODEX_LIVE_VOICES, type CodexLiveVoice } from "@openbot/contracts/ipc";
import type { MobileTranslate } from "@openbot/i18n/mobile";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { Typography } from "heroui-native";
import { useState } from "react";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { useAgentAccessLevels } from "@/features/servers/model/use-server-roles";
import { SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import { ChoiceRow, gptLiveVoiceLabel } from "@/features/voice/screens/voice-settings-screen";
import {
  type MobileAgent,
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { serverRowShown } from "@/features/workspace/model/server-row-state";
import { SaveError } from "@/shared/components/save-error";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";
import { AudioLines } from "@/shared/ui/icons";

function useAgentLiveVoice(agent: MobileAgent) {
  const { loadAgentVoices } = useMobileWorkspaceActions();
  const queryScope = useQueryScope();
  const supported = useMobileWorkspaceSelector(
    (workspace) => workspace.canUseAgentVoices(agent.serverId) && workspace.canUseLiveVoice(agent.serverId),
  );
  const voices = useQuery({
    queryKey: queryKeys.agentVoices(queryScope, agent.serverId),
    queryFn: () => loadAgentVoices(agent.serverId),
    enabled: supported,
    retry: false,
    staleTime: 0,
  });
  const live = voices.data ? (voices.data.find((entry) => entry.agentId === agent.id)?.live ?? null) : undefined;
  return {
    supported,
    live,
    failed: voices.isError && live === undefined,
    queryKey: queryKeys.agentVoices(queryScope, agent.serverId),
  };
}

function agentVoiceLabel(voice: CodexLiveVoice | null, t: MobileTranslate): string {
  return voice ? gptLiveVoiceLabel(voice, t) : t("mobile.agent.voice.default");
}

export function AgentLiveVoiceRow({ agent, available }: { agent: MobileAgent; available: boolean }) {
  const { t } = useText();
  const { live, failed } = useAgentLiveVoice(agent);
  const shown = useMobileWorkspaceSelector((workspace) =>
    serverRowShown(
      workspace,
      agent.serverId,
      (checks) => checks.canUseAgentVoices(agent.serverId) && checks.canUseLiveVoice(agent.serverId),
    ),
  );
  if (!shown) return null;
  return (
    <SettingsRow
      leading={<RowIcon icon={AudioLines} />}
      supportingText={
        failed
          ? available
            ? t("mobile.agent.voice.loadFailed")
            : undefined
          : live === undefined
            ? undefined
            : agentVoiceLabel(live, t)
      }
      disabled={!available}
      onPress={() =>
        router.push({
          pathname: "/agent-info/[agentId]/voice",
          params: { agentId: agent.id, serverId: agent.serverId },
        })
      }
    >
      <Typography.Paragraph>{t("mobile.agent.voice.title")}</Typography.Paragraph>
    </SettingsRow>
  );
}

export function AgentLiveVoicePage({ agent, available }: { agent: MobileAgent; available: boolean }) {
  const { t, errorMessage } = useText();
  const { setAgentLiveVoice } = useMobileWorkspaceActions();
  const queryClient = useQueryClient();
  const { supported, live, failed, queryKey } = useAgentLiveVoice(agent);
  const access = useAgentAccessLevels(agent.serverId);
  const level = access.level(agent.id);
  const manages = !access.limited || level === "manage";
  const readOnly = access.limited && level !== null && level !== "manage";
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const editable = manages && available && live !== undefined && !saving;

  async function choose(voice: CodexLiveVoice | null): Promise<void> {
    if (!editable || voice === live) return;
    void haptics.selection();
    setSaving(true);
    setError(null);
    try {
      queryClient.setQueryData(queryKey, await setAgentLiveVoice(agent.id, voice, agent.serverId));
    } catch (cause) {
      setError(errorMessage(cause, t("mobile.agent.voice.saveFailed")));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <SettingsSection
        footer={t(readOnly ? "mobile.agent.voice.footerReadOnly" : "mobile.agent.voice.footer", { name: agent.name })}
      >
        {[null, ...CODEX_LIVE_VOICES].map((voice) => (
          <ChoiceRow
            key={voice ?? "default"}
            checked={live !== undefined && voice === live}
            disabled={!editable}
            label={agentVoiceLabel(voice, t)}
            onPress={() => void choose(voice)}
          />
        ))}
      </SettingsSection>
      <SaveError
        error={
          error ??
          (!supported ? t("mobile.agent.voice.unsupported") : failed ? t("mobile.agent.voice.loadFailed") : null)
        }
      />
    </>
  );
}

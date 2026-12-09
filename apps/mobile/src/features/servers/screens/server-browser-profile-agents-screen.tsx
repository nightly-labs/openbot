import type { AgentBrowserProfile } from "@openbot/contracts/ipc";
import { useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import Check from "lucide-react-native/icons/check";
import { useMemo, useState } from "react";
import { useCSSVariable } from "uniwind";
import { BloubAvatar } from "@/features/agents/components/bloub-avatar";
import { ServerLoadFailedView } from "@/features/servers/components/server-load-failed-view";
import { ServerUnavailablePage } from "@/features/servers/components/server-unavailable-page";
import { useServerBrowserProfiles } from "@/features/servers/model/use-server-browser-profiles";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import { SaveError } from "@/shared/components/save-error";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";

export function ServerBrowserProfileAgentsScreen() {
  const { t, errorMessage } = useText();
  const accent = String(useCSSVariable("--openbot-accent"));
  const { serverId, profileId } = useLocalSearchParams<{ serverId: string; profileId: string }>();
  const profiles = useServerBrowserProfiles(serverId);
  const allAgents = useMobileWorkspaceSelector((workspace) => workspace.agents);
  const agents = useMemo(() => allAgents.filter((agent) => agent.serverId === serverId), [allAgents, serverId]);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorCause, setErrorCause] = useState<unknown>();
  const [moved, setMoved] = useState(false);
  const list = profiles.profiles;
  const profile = list?.find((candidate) => candidate.id === profileId);
  if (!profiles.available)
    return (
      <ServerUnavailablePage
        serverId={serverId}
        cause={profiles.unavailable}
        message={profiles.unavailable === "permission" ? t("mobile.server.browserProfiles.unavailable") : undefined}
      />
    );
  if (!list || !profile)
    return (
      <SettingsContent>
        {!list && profiles.query.isError ? (
          <ServerLoadFailedView
            title={t("mobile.server.browserProfiles.loadFailed")}
            error={profiles.query.error}
            retrying={profiles.query.isFetching}
            onRetry={() => void profiles.query.refetch()}
          />
        ) : (
          <SettingsNote>
            {!list ? t("mobile.server.browserProfiles.loading") : t("mobile.server.browserProfiles.gone")}
          </SettingsNote>
        )}
      </SettingsContent>
    );

  const currentName = (agentId: string) => {
    const named = list.find((candidate) => candidate.agentIds.includes(agentId));
    if (named) return named.name;
    return profiles.sharedAgentIds?.includes(agentId)
      ? t("mobile.agent.browserProfile.shared")
      : t("mobile.agent.browserProfile.own");
  };

  function toggle(agentId: string, inProfile: boolean): void {
    if (pendingId || !profile) return;
    const next: AgentBrowserProfile = inProfile ? { kind: "shared" } : { kind: "profile", profileId: profile.id };
    void haptics.selection();
    setPendingId(agentId);
    setError(null);
    profiles
      .assign(agentId, next)
      .then(() => {
        void haptics.notification("success");
        setMoved(true);
      })
      .catch((cause: unknown) => {
        void haptics.notification("error");
        setErrorCause(cause);
        setError(errorMessage(cause, t("mobile.agent.browserProfile.saveFailed")));
      })
      .finally(() => setPendingId(null));
  }

  return (
    <SettingsContent>
      <SaveError error={error} cause={errorCause} className="px-4" />
      <SettingsSection title={profile.name} footer={t("mobile.server.browserProfiles.agentsHint")}>
        {agents.length === 0 ? (
          <SettingsRow disclosure={false}>
            <Typography.Paragraph className="text-grouped-secondary">
              {t("mobile.server.roles.noAgents")}
            </Typography.Paragraph>
          </SettingsRow>
        ) : null}
        {agents.map((agent) => {
          const inProfile = profile.agentIds.includes(agent.id);
          return (
            <SettingsRow
              key={agent.id}
              checked={inProfile}
              disabled={pendingId !== null}
              disclosure={false}
              supportingText={inProfile ? undefined : currentName(agent.id)}
              leading={
                <BloubAvatar
                  agentId={agent.id}
                  serverId={agent.serverId}
                  hue={agent.avatarHue}
                  color={agent.avatarColor}
                  seed={agent.avatarSeed}
                  size={32}
                  animateIdle={false}
                />
              }
              trailing={inProfile ? <Check size={18} color={accent} /> : null}
              onPress={() => toggle(agent.id, inProfile)}
            >
              <Typography.Paragraph numberOfLines={1}>{agent.name}</Typography.Paragraph>
            </SettingsRow>
          );
        })}
      </SettingsSection>
      {moved ? (
        <Typography.Paragraph accessibilityRole="alert" type="body-xs" className="px-4 text-warning-text">
          {t("mobile.server.browserProfiles.movedNote")}
        </Typography.Paragraph>
      ) : null}
    </SettingsContent>
  );
}

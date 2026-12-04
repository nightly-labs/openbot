import {
  type AgentBrowserProfile,
  BROWSER_PROFILE_LIMIT,
  type BrowserProfileSummary,
  canAdministerServer,
  sameAgentBrowserProfile,
} from "@openbot/contracts/ipc";
import { router, useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import Check from "lucide-react-native/icons/check";
import Globe from "lucide-react-native/icons/globe";
import Plus from "lucide-react-native/icons/plus";
import { useState } from "react";
import { View } from "react-native";
import { useCSSVariable } from "uniwind";
import { BrowserProfileDot } from "@/features/servers/components/browser-profile-dot";
import { TrailingValue } from "@/features/servers/components/trailing-value";
import { openBrowserProfilePage, openBrowserProfilesPage } from "@/features/servers/model/browser-profile-pages";
import { useAgentBrowserProfile, useServerBrowserProfiles } from "@/features/servers/model/use-server-browser-profiles";
import {
  SettingsContent,
  SettingsGroupRow,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { type MobileAgent, useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import { showsOnline } from "@/features/workspace/model/server-status";
import { SaveError } from "@/shared/components/save-error";
import { LoadFailedView, UnavailableView } from "@/shared/components/states/state-views";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";

function useChoiceLabel() {
  const { t } = useText();
  return (choice: AgentBrowserProfile, profiles: readonly BrowserProfileSummary[] | undefined) => {
    if (choice.kind === "shared") return t("mobile.agent.browserProfile.shared");
    if (choice.kind === "agent") return t("mobile.agent.browserProfile.own");
    return (
      profiles?.find((profile) => profile.id === choice.profileId)?.name ?? t("mobile.agent.browserProfile.missing")
    );
  };
}

export function AgentBrowserProfileRow({ agent }: { agent: MobileAgent }) {
  const { t } = useText();
  const label = useChoiceLabel();
  const { available, query } = useAgentBrowserProfile(agent.serverId, agent.id);
  const { profiles } = useServerBrowserProfiles(agent.serverId);
  if (!available) return null;
  const choice = query.data;
  return (
    <SettingsGroupRow>
      <SettingsRow
        description={t("mobile.agent.browserProfile.footer")}
        trailing={choice ? <TrailingValue value={label(choice, profiles)} /> : undefined}
        onPress={() =>
          router.push({
            pathname: "/agent-info/[agentId]/browser-profile",
            params: { agentId: agent.id, serverId: agent.serverId },
          })
        }
      >
        <Typography.Paragraph>{t("mobile.agent.browserProfile.label")}</Typography.Paragraph>
      </SettingsRow>
    </SettingsGroupRow>
  );
}

export function AgentBrowserProfileScreen() {
  const { t, errorMessage } = useText();
  const accent = String(useCSSVariable("--openbot-accent"));
  const label = useChoiceLabel();
  const { agentId, serverId } = useLocalSearchParams<{ agentId: string; serverId: string }>();
  const agentProfile = useAgentBrowserProfile(serverId, agentId);
  const list = useServerBrowserProfiles(serverId);
  const server = useMobileWorkspaceSelector((workspace) => workspace.servers.find((item) => item.id === serverId));
  const [pending, setPending] = useState<AgentBrowserProfile | null>(null);
  const [failure, setFailure] = useState<{ message: string; cause: unknown } | null>(null);
  const [moved, setMoved] = useState(false);
  const current = agentProfile.query.data;
  const profiles = list.profiles;
  if (!agentProfile.available)
    return (
      <SettingsContent>
        <UnavailableView
          cause={!showsOnline(server) ? "offline" : canAdministerServer(server?.role) ? "update" : "permission"}
        />
      </SettingsContent>
    );
  if (!current || !profiles)
    return (
      <SettingsContent>
        {agentProfile.query.isError || list.query.isError ? (
          <LoadFailedView
            icon={Globe}
            title={t("mobile.server.browserProfiles.loadFailed")}
            error={agentProfile.query.error ?? list.query.error}
            retrying={agentProfile.query.isFetching || list.query.isFetching}
            onRetry={() => {
              if (agentProfile.query.isError) void agentProfile.query.refetch();
              if (list.query.isError) void list.query.refetch();
            }}
          />
        ) : (
          <SettingsNote>{t("mobile.server.browserProfiles.loading")}</SettingsNote>
        )}
      </SettingsContent>
    );

  function choose(next: AgentBrowserProfile): void {
    if (pending || !current || sameAgentBrowserProfile(next, current)) return;
    void haptics.selection();
    setPending(next);
    setFailure(null);
    agentProfile
      .choose(next)
      .then(() => {
        void haptics.notification("success");
        setMoved(true);
      })
      .catch((cause: unknown) => {
        void haptics.notification("error");
        setFailure({ message: errorMessage(cause, t("mobile.agent.browserProfile.saveFailed")), cause });
      })
      .finally(() => setPending(null));
  }

  const choices: AgentBrowserProfile[] = [
    { kind: "shared" },
    ...(current.kind === "agent" ? [current] : []),
    ...profiles.map((profile): AgentBrowserProfile => ({ kind: "profile", profileId: profile.id })),
    ...(current.kind === "profile" && !profiles.some((profile) => profile.id === current.profileId) ? [current] : []),
  ];
  const hue = (choice: AgentBrowserProfile) =>
    choice.kind === "shared"
      ? "shared"
      : choice.kind === "agent"
        ? null
        : (profiles.find((profile) => profile.id === choice.profileId)?.hue ?? null);

  return (
    <SettingsContent>
      <SaveError error={failure?.message ?? null} cause={failure?.cause} className="px-4" />
      <SettingsSection footer={t("mobile.agent.browserProfile.footer")}>
        {choices.map((choice) => {
          const selected = sameAgentBrowserProfile(choice, current);
          return (
            <SettingsRow
              key={choice.kind === "profile" ? choice.profileId : choice.kind}
              checked={selected}
              disabled={pending !== null}
              disclosure={false}
              leading={<BrowserProfileDot hue={hue(choice)} />}
              trailing={selected ? <Check size={18} color={accent} /> : null}
              onPress={() => choose(choice)}
            >
              <Typography.Paragraph numberOfLines={1}>{label(choice, profiles)}</Typography.Paragraph>
            </SettingsRow>
          );
        })}
      </SettingsSection>
      {moved ? (
        <Typography.Paragraph accessibilityRole="alert" type="body-xs" className="px-4 text-warning-text">
          {t("mobile.agent.browserProfile.movedNote")}
        </Typography.Paragraph>
      ) : null}
      <SettingsSection>
        {profiles.length < BROWSER_PROFILE_LIMIT ? (
          <SettingsRow
            disclosure={false}
            disabled={pending !== null}
            leading={
              <View className="size-3 items-center justify-center">
                <Plus size={16} color={accent} />
              </View>
            }
            onPress={() => openBrowserProfilePage({ kind: "agent", agentId }, serverId, { assignTo: agentId })}
          >
            <Typography.Paragraph className="text-accent">{t("mobile.agent.browserProfile.new")}</Typography.Paragraph>
          </SettingsRow>
        ) : null}
        <SettingsRow onPress={() => openBrowserProfilesPage({ kind: "agent", agentId }, serverId)}>
          <Typography.Paragraph>{t("mobile.agent.browserProfile.manage")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
    </SettingsContent>
  );
}

import { BROWSER_PROFILE_LIMIT } from "@openbot/contracts/ipc";
import { useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { BrowserProfileDot } from "@/features/servers/components/browser-profile-dot";
import { HeaderAddAction } from "@/features/servers/components/header-add-action";
import { ServerLoadFailedView } from "@/features/servers/components/server-load-failed-view";
import { ServerUnavailablePage } from "@/features/servers/components/server-unavailable-page";
import { type BrowserProfileStack, openBrowserProfilePage } from "@/features/servers/model/browser-profile-pages";
import { useServerBrowserProfiles } from "@/features/servers/model/use-server-browser-profiles";
import { useBrowserProxyChoices, useServerBrowserProxies } from "@/features/servers/model/use-server-browser-proxies";
import { BrowserProxiesSection } from "@/features/servers/screens/server-browser-proxy-screen";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { useText } from "@/shared/lib/text";

export function useBrowserProfileUsage() {
  const { t } = useText();
  return (agentCount: number, tabCount?: number) => {
    const agents = t("mobile.server.browserProfiles.agents", { count: agentCount });
    return tabCount
      ? t("mobile.server.browserProfiles.usage", {
          agents,
          tabs: t("mobile.server.browserProfiles.tabs", { count: tabCount }),
        })
      : agents;
  };
}

export function ServerBrowserProfilesScreen() {
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  return <BrowserProfilesList serverId={serverId} stack={{ kind: "server" }} />;
}

export function AgentBrowserProfilesScreen() {
  const { serverId, agentId } = useLocalSearchParams<{ serverId: string; agentId: string }>();
  return <BrowserProfilesList serverId={serverId} stack={{ kind: "agent", agentId }} />;
}

function BrowserProfilesList({ serverId, stack }: { serverId: string; stack: BrowserProfileStack }) {
  const { t } = useText();
  const usage = useBrowserProfileUsage();
  const { available, unavailable, query, profiles, sharedAgentIds } = useServerBrowserProfiles(serverId);
  const proxies = useServerBrowserProxies(serverId);
  const proxyChoices = useBrowserProxyChoices(proxies.list);
  const profileUsage = (profile: { id: string; agentIds: readonly string[]; tabCount: number }) => {
    const text = usage(profile.agentIds.length, profile.tabCount);
    const proxy = proxyChoices.find((choice) => choice.profileIds.includes(profile.id));
    return proxy ? t("mobile.server.browserProxies.profileUsage", { usage: text, proxy: proxy.name }) : text;
  };
  if (!available)
    return (
      <ServerUnavailablePage
        serverId={serverId}
        cause={unavailable}
        message={unavailable === "permission" ? t("mobile.server.browserProfiles.unavailable") : undefined}
      />
    );
  if (!profiles || !sharedAgentIds)
    return (
      <SettingsContent>
        {query.isError ? (
          <ServerLoadFailedView
            title={t("mobile.server.browserProfiles.loadFailed")}
            error={query.error}
            retrying={query.isFetching}
            onRetry={() => void query.refetch()}
          />
        ) : (
          <SettingsNote>{t("mobile.server.browserProfiles.loading")}</SettingsNote>
        )}
      </SettingsContent>
    );
  const full = profiles.length >= BROWSER_PROFILE_LIMIT;
  return (
    <SettingsContent>
      {full ? null : (
        <HeaderAddAction
          label={t("mobile.server.browserProfiles.add")}
          onPress={() => openBrowserProfilePage(stack, serverId)}
        />
      )}
      <SettingsNote>{t("mobile.server.browserProfiles.description")}</SettingsNote>
      <SettingsSection footer={t("mobile.server.browserProfiles.sharedHint")}>
        <SettingsRow
          disclosure={false}
          leading={<BrowserProfileDot hue="shared" />}
          supportingText={usage(sharedAgentIds.length)}
        >
          <Typography.Paragraph>{t("mobile.server.browserProfiles.shared")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
      <SettingsSection
        title={t("mobile.server.browserProfiles.title")}
        footer={full ? t("mobile.server.browserProfiles.limit", { limit: BROWSER_PROFILE_LIMIT }) : undefined}
      >
        {profiles.length === 0 ? (
          <SettingsRow disclosure={false} onPress={() => openBrowserProfilePage(stack, serverId)}>
            <Typography.Paragraph className="text-accent">
              {t("mobile.server.browserProfiles.add")}
            </Typography.Paragraph>
          </SettingsRow>
        ) : null}
        {profiles.map((profile) => (
          <SettingsRow
            key={profile.id}
            leading={<BrowserProfileDot hue={profile.hue} />}
            supportingText={profileUsage(profile)}
            onPress={() => openBrowserProfilePage(stack, serverId, { profileId: profile.id })}
          >
            <Typography.Paragraph numberOfLines={1}>{profile.name}</Typography.Paragraph>
          </SettingsRow>
        ))}
      </SettingsSection>
      <BrowserProxiesSection serverId={serverId} stack={stack} />
    </SettingsContent>
  );
}

import { githubConnectorAccountsState } from "@openbot/contracts/ipc";
import { useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { useState } from "react";
import { View } from "react-native";
import { ServerLoadFailedView } from "@/features/servers/components/server-load-failed-view";
import { ServerUnavailablePage } from "@/features/servers/components/server-unavailable-page";
import { useServerUnavailableCause } from "@/features/servers/model/server-unavailable-cause";
import { useGitHubRepositories, useServerConnectors } from "@/features/servers/model/use-server-connectors";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { RetryLine } from "@/shared/components/states/state-views";
import { useText } from "@/shared/lib/text";

export function ServerGitHubRepositoriesScreen() {
  const { t, errorMessage } = useText();
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  const { connectors, github } = useServerConnectors(serverId, null);
  const reachable = github.data ? githubConnectorAccountsState(github.data) === "connected" : false;
  const repositories = useGitHubRepositories(serverId, connectors && reachable);
  const [search, setSearch] = useState("");
  const cause = useServerUnavailableCause(serverId, (checks) => checks.canManageConnectors(serverId));
  const list = repositories.data;
  if (!connectors)
    return (
      <ServerUnavailablePage
        serverId={serverId}
        cause={cause}
        message={cause === "permission" ? t("mobile.server.connectors.unavailable") : undefined}
      />
    );
  if (!list)
    return (
      <SettingsContent>
        {repositories.isError ? (
          <ServerLoadFailedView
            title={t("mobile.server.connectors.github.repositoriesFailed")}
            error={repositories.error}
            retrying={repositories.isFetching}
            onRetry={() => void repositories.refetch()}
          />
        ) : (
          <SettingsNote>
            {github.data && github.data.state !== "connected"
              ? t("mobile.server.connectors.unavailable")
              : t("mobile.server.connectors.github.repositoriesLoading")}
          </SettingsNote>
        )}
      </SettingsContent>
    );
  const query = search.trim().toLowerCase();
  const matches = query
    ? list.repositories.filter((repository) => repository.fullName.toLowerCase().includes(query))
    : list.repositories;
  const more = list.total - list.repositories.length;
  return (
    <SettingsContent>
      {list.repositories.length > 0 ? (
        <SheetFormField
          label={t("mobile.server.connectors.github.filterLabel")}
          hideLabel
          placeholder={t("mobile.server.connectors.github.filterLabel")}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          value={search}
          onChangeText={setSearch}
        />
      ) : null}
      {list.repositories.length === 0 && repositories.isError ? (
        <View className="px-4">
          <RetryLine
            message={errorMessage(repositories.error, t("mobile.server.connectors.github.repositoriesFailed"))}
            retrying={repositories.isFetching}
            onRetry={() => void repositories.refetch()}
          />
        </View>
      ) : list.repositories.length === 0 ? (
        <SettingsNote>{t("mobile.server.connectors.github.noRepositories")}</SettingsNote>
      ) : matches.length === 0 ? (
        <SettingsNote>{t("mobile.server.connectors.github.noMatch", { query: search.trim() })}</SettingsNote>
      ) : (
        <SettingsSection
          footer={
            !query && more > 0 ? t("mobile.server.connectors.github.moreRepositories", { count: more }) : undefined
          }
        >
          {matches.map((repository) => (
            <SettingsRow
              key={repository.fullName}
              disclosure={false}
              trailing={
                repository.private ? (
                  <Typography.Paragraph type="body-xs" className="text-grouped-secondary">
                    {t("mobile.server.connectors.github.private")}
                  </Typography.Paragraph>
                ) : undefined
              }
            >
              <Typography.Paragraph numberOfLines={1}>{repository.fullName}</Typography.Paragraph>
            </SettingsRow>
          ))}
        </SettingsSection>
      )}
    </SettingsContent>
  );
}

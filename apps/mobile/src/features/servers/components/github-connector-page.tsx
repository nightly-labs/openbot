import {
  type GitHubConnectorAccount,
  githubConnectorAccountsState,
  type HostGitHubConnectorStatus,
  MAX_GITHUB_CONNECTOR_ACCOUNTS,
} from "@openbot/contracts/ipc";
import type { UseQueryResult } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import { router } from "expo-router";
import { openBrowserAsync } from "expo-web-browser";
import { Typography } from "heroui-native";
import { ConnectorError, ConnectorHeader, ConnectorLoading } from "@/features/servers/components/connector-header";
import { TrailingValue } from "@/features/servers/components/trailing-value";
import { platformPage } from "@/features/servers/model/connectors";
import { useConnectorAction, useGitHubRepositories } from "@/features/servers/model/use-server-connectors";
import { SettingsContent, SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { useMobileWorkspaceActions } from "@/features/workspace/context/mobile-workspace-context";
import type { GitHubConnectorRoute, MobileServer } from "@/features/workspace/model/workspace-types";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { currentText, useText } from "@/shared/lib/text";

const STATUS_KEYS = {
  disconnected: "mobile.server.connectors.statusNotSetUp",
  pending: "mobile.server.connectors.statusConnecting",
  connected: "mobile.server.connectors.statusConnected",
  expired: "mobile.server.connectors.statusExpired",
} as const;

async function openGitHub(address: string | null): Promise<void> {
  const page = platformPage("github", address);
  if (!page) throw new Error(currentText().t("mobile.server.connectors.openFailed"));
  await openBrowserAsync(page);
}

export function GitHubConnectorPage({
  server,
  query,
}: {
  server: MobileServer;
  query: UseQueryResult<HostGitHubConnectorStatus>;
}) {
  const { t, format, errorMessage } = useText();
  const { githubConnector, disconnectGitHubAccount } = useMobileWorkspaceActions();
  const action = useConnectorAction(query.refetch);
  const status = query.data;
  const accountsState = status ? githubConnectorAccountsState(status) : null;
  const repositories = useGitHubRepositories(server.id, accountsState === "connected");
  const host = server.name;
  if (!status) return <ConnectorLoading query={query} />;
  const send = (route: GitHubConnectorRoute) => githubConnector(route, server.id);
  const connect = () =>
    void action.perform(async () => {
      await send("githubConnect");
    });
  const copyAndOpen = () =>
    void action.perform(async () => {
      if (status.userCode) await Clipboard.setStringAsync(status.userCode);
      await openGitHub(status.verificationUri);
    });
  const login = status.login ?? "";
  const accounts = status.accounts ?? [];
  const listsAccounts =
    status.accounts !== null && accounts.length > 0 && (accountsState === "connected" || accountsState === "expired");
  const canAddAccount = listsAccounts && accounts.length < MAX_GITHUB_CONNECTOR_ACCOUNTS;
  const removeAccount = (account: GitHubConnectorAccount) =>
    void action.perform(async () => {
      const next = await disconnectGitHubAccount(account.login, server.id);
      if (next.revokeUrl) await openGitHub(next.revokeUrl);
    });
  const chooseAccount = (account: GitHubConnectorAccount) =>
    showConfirmSheet(
      account.state === "expired"
        ? t("mobile.server.connectors.github.expiredAccountTitle", { login: account.login })
        : t("mobile.server.connectors.github.removeAccountTitle", { login: account.login }),
      t("mobile.server.connectors.github.removeAccountBody", { login: account.login, host }),
      [
        { text: t("common.cancel"), style: "cancel" },
        ...(account.state === "expired" ? [{ text: t("mobile.server.connectors.reconnect"), onPress: connect }] : []),
        {
          text: t("mobile.server.connectors.github.removeAccount"),
          style: "destructive",
          onPress: () => removeAccount(account),
        },
      ],
    );
  const disconnect = () =>
    showConfirmSheet(
      t("mobile.server.connectors.github.disconnectTitle"),
      accounts.length > 1
        ? t("mobile.server.connectors.github.disconnectAllBody", { host })
        : t("mobile.server.connectors.github.disconnectBody", { login, host }),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("mobile.server.connectors.disconnect"),
          style: "destructive",
          onPress: () =>
            void action.perform(async () => {
              const signedIn = status.state === "connected" || status.state === "expired";
              const next = await send("githubDisconnect");
              if (signedIn && next.revokeUrl) await openGitHub(next.revokeUrl);
            }),
        },
      ],
    );
  const failure = action.error
    ? errorMessage(
        action.error,
        t("mobile.server.connectors.actionFailed", { name: t("mobile.server.connectors.github.title") }),
      )
    : (status.error ?? (query.isError ? errorMessage(query.error, t("mobile.server.connectors.readFailed")) : null));

  return (
    <SettingsContent>
      <ConnectorHeader
        id="github"
        status={t(STATUS_KEYS[status.state])}
        attention={status.state === "expired"}
        description={t("mobile.server.connectors.github.description", { host })}
      />
      <ConnectorError message={failure} cause={action.error ?? (status.error ? undefined : query.error)} />
      {status.state === "disconnected" ? (
        <SettingsSection footer={status.available ? undefined : t("mobile.server.connectors.github.unavailable")}>
          <SettingsRow disclosure={false} disabled={action.busy || !status.available} onPress={connect}>
            <Typography.Paragraph className="text-accent">
              {t("mobile.server.connectors.github.connect")}
            </Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      ) : null}
      {status.state === "pending" ? (
        <SettingsSection
          title={t("mobile.server.connectors.github.codeTitle")}
          footer={
            accounts.length > 0
              ? t("mobile.server.connectors.github.addAccountFooter")
              : t("mobile.server.connectors.github.codeFooter")
          }
        >
          <SettingsRow disclosure={false}>
            <Typography.Heading type="h3" selectable accessibilityLabel={status.userCode ?? undefined}>
              {status.userCode ?? "…"}
            </Typography.Heading>
          </SettingsRow>
          <SettingsRow disclosure={false} disabled={action.busy || !status.userCode} onPress={copyAndOpen}>
            <Typography.Paragraph className="text-accent">
              {t("mobile.server.connectors.github.copyAndOpen")}
            </Typography.Paragraph>
          </SettingsRow>
          <SettingsRow
            disclosure={false}
            onPress={() =>
              void action.perform(async () => {
                await send("githubCancel");
              })
            }
          >
            <Typography.Paragraph className="text-accent">{t("common.cancel")}</Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      ) : null}
      {listsAccounts ? (
        <SettingsSection
          title={t("mobile.server.connectors.github.accountsTitle")}
          footer={accounts.length > 1 ? t("mobile.server.connectors.github.accountsFooter") : undefined}
        >
          {accounts.map((account) => (
            <SettingsRow
              key={account.login}
              disclosure={false}
              disabled={action.busy}
              supportingText={account.state === "expired" ? t(STATUS_KEYS.expired) : undefined}
              onPress={accounts.length > 1 ? () => chooseAccount(account) : undefined}
            >
              <Typography.Paragraph>{`@${account.login}`}</Typography.Paragraph>
            </SettingsRow>
          ))}
          {canAddAccount ? (
            <SettingsRow disclosure={false} disabled={action.busy || !status.available} onPress={connect}>
              <Typography.Paragraph className="text-accent">
                {t("mobile.server.connectors.github.addAccount")}
              </Typography.Paragraph>
            </SettingsRow>
          ) : null}
        </SettingsSection>
      ) : null}
      {status.state === "connected" ? (
        <>
          {listsAccounts ? null : (
            <SettingsSection title={t("mobile.server.connectors.github.accountTitle")}>
              <SettingsRow disclosure={false}>
                <Typography.Paragraph>
                  {t("mobile.server.connectors.github.connectedAs", { login })}
                </Typography.Paragraph>
              </SettingsRow>
            </SettingsSection>
          )}
          <SettingsSection footer={t("mobile.server.connectors.github.repositoriesFooter")}>
            <SettingsRow
              trailing={
                repositories.data ? <TrailingValue value={format.number(repositories.data.total)} /> : undefined
              }
              supportingText={
                repositories.isError
                  ? errorMessage(repositories.error, t("mobile.server.connectors.github.repositoriesFailed"))
                  : repositories.data
                    ? undefined
                    : t("mobile.server.connectors.github.repositoriesLoading")
              }
              onPress={() =>
                router.push({ pathname: "/server-settings/github-repositories", params: { serverId: server.id } })
              }
            >
              <Typography.Paragraph>{t("mobile.server.connectors.github.repositoriesTitle")}</Typography.Paragraph>
            </SettingsRow>
            {status.installUrl ? (
              <SettingsRow
                disclosure={false}
                disabled={action.busy}
                onPress={() =>
                  void action.perform(async () => {
                    await openGitHub(status.installUrl);
                    await repositories.refetch();
                  })
                }
              >
                <Typography.Paragraph className="text-accent">
                  {t("mobile.server.connectors.github.chooseRepositories")}
                </Typography.Paragraph>
              </SettingsRow>
            ) : null}
          </SettingsSection>
        </>
      ) : null}
      {status.state === "expired" ? (
        <SettingsSection
          title={t("mobile.server.connectors.github.expired")}
          footer={t("mobile.server.connectors.github.expiredBody", { login })}
        >
          <SettingsRow disclosure={false} disabled={action.busy || !status.available} onPress={connect}>
            <Typography.Paragraph className="text-accent">
              {t("mobile.server.connectors.reconnect")}
            </Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      ) : null}
      {status.state === "connected" || status.state === "expired" ? (
        <SettingsSection>
          <SettingsRow disclosure={false} disabled={action.busy} onPress={disconnect}>
            <Typography.Paragraph className="text-danger-text">
              {t("mobile.server.connectors.github.disconnect")}
            </Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      ) : null}
    </SettingsContent>
  );
}

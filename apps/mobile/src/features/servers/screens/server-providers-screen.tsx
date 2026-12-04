import { isInstallerProvider } from "@openbot/contracts/agent-providers";
import { isAgentProvider, type ProviderRuntimeSnapshot, providerDisplayName } from "@openbot/contracts/ipc";
import { router, useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import CircleArrowUp from "lucide-react-native/icons/circle-arrow-up";
import Plus from "lucide-react-native/icons/plus";
import RefreshCw from "lucide-react-native/icons/refresh-cw";
import Server from "lucide-react-native/icons/server";
import { useState } from "react";
import { View } from "react-native";
import { useCSSVariable, useUniwind } from "uniwind";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import { ProviderMark } from "@/features/servers/components/provider-mark";
import { ProviderSettingSection } from "@/features/servers/components/provider-setting-section";
import { ServerLoadFailedView } from "@/features/servers/components/server-load-failed-view";
import { ServerUnavailablePage } from "@/features/servers/components/server-unavailable-page";
import { TrailingValue } from "@/features/servers/components/trailing-value";
import {
  type ProviderAdmin,
  type ProviderRow,
  providerRows,
  providerStatusText,
} from "@/features/servers/model/provider-admin";
import {
  useHostProviderDefault,
  useServerCustomAgents,
  useServerCustomProviders,
  useServerProviders,
} from "@/features/servers/model/use-server-providers";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { SettingsPicker } from "@/features/settings/components/settings-controls";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import { RetryLine } from "@/shared/components/states/state-views";
import { haptics } from "@/shared/lib/haptics";
import { currentText, type MobileText, useText } from "@/shared/lib/text";

export function providerStatusLabel(row: ProviderRow, { t, format }: Pick<MobileText, "t" | "format">): string {
  const text = providerStatusText(row);
  return "percent" in text ? format.percent(Math.round(text.percent * 100) / 100) : t(text.key);
}

export function ServerProvidersScreen() {
  const text = useText();
  const { t, errorMessage } = text;
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  const { available, admin, status, runtimes, rows, applyRuntimes } = useServerProviders(serverId);
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<string | null>(null);
  const [updatingAll, setUpdatingAll] = useState(false);
  if (!available)
    return <ServerUnavailablePage serverId={serverId} permits={(checks) => checks.canManageProviders(serverId)} />;
  if (!status.data)
    return (
      <SettingsContent>
        {status.isError ? (
          <ServerLoadFailedView
            title={t("mobile.server.providers.loadFailed")}
            error={status.error}
            retrying={status.isFetching}
            onRetry={() => void status.refetch()}
          />
        ) : (
          <SettingsNote>{t("mobile.server.providers.loading")}</SettingsNote>
        )}
      </SettingsContent>
    );
  const connected = rows.filter((row) => row.status?.state === "available");
  const updates = rows.flatMap((row) =>
    row.updatable && row.runtime && !row.status?.off && !isInstallerProvider(row.runtime.provider)
      ? [row.runtime.provider]
      : [],
  );
  const updateAll = async (providerAdmin: ProviderAdmin) => {
    setUpdatingAll(true);
    setCheckResult(null);
    let failure: unknown = null;
    let snapshot: ProviderRuntimeSnapshot | null = null;
    try {
      for (const provider of updates) {
        try {
          snapshot = await providerAdmin.download(provider);
        } catch (cause) {
          failure ??= cause;
        }
      }
      if (snapshot) await applyRuntimes(snapshot);
    } catch (cause) {
      failure ??= cause;
    } finally {
      setUpdatingAll(false);
    }
    if (failure === null) {
      void haptics.notification("success");
      return;
    }
    const failed = currentText();
    showFailureAlert(
      failure,
      "provider",
      failed.t("mobile.server.providers.updateAllFailedTitle"),
      failed.errorMessage(failure, failed.t("mobile.server.providers.updateAllFailed")),
    );
  };
  const sections = [
    { title: t("mobile.server.providers.connectedTitle"), rows: connected },
    { title: t("mobile.server.providers.otherTitle"), rows: rows.filter((row) => !connected.includes(row)) },
  ].filter((section) => section.rows.length > 0);
  return (
    <SettingsContent>
      {admin?.defaultProvider ? (
        <DefaultProviderSection serverId={serverId} setting={admin.defaultProvider} rows={rows} />
      ) : null}
      {sections.map((section, index) => (
        <SettingsSection
          key={section.title}
          title={section.title}
          footer={index < sections.length - 1 ? undefined : t("mobile.server.providers.description")}
        >
          {section.rows.map((row) => (
            <SettingsRow
              key={row.id}
              supportingText={row.status?.email ?? undefined}
              leading={
                <View className="py-1.5 pr-1">
                  <ProviderMark provider={row.id} size={22} />
                </View>
              }
              trailing={<TrailingValue value={providerStatusLabel(row, text)} />}
              onPress={() =>
                router.push({ pathname: "/server-settings/provider", params: { serverId, provider: row.id } })
              }
            >
              <Typography.Paragraph numberOfLines={1}>{row.name}</Typography.Paragraph>
            </SettingsRow>
          ))}
          {index === sections.length - 1 && runtimes.isError ? (
            <SettingsRow disclosure={false}>
              <RetryLine
                message={errorMessage(runtimes.error, t("mobile.server.providers.runtimesFailed"))}
                retrying={runtimes.isFetching}
                onRetry={() => void runtimes.refetch()}
              />
            </SettingsRow>
          ) : null}
        </SettingsSection>
      ))}
      {admin ? <CustomProvidersSection serverId={serverId} admin={admin} /> : null}
      {admin && (admin.registry || admin.customAgents) ? <AgentsSection serverId={serverId} admin={admin} /> : null}
      {runtimes.data && admin ? (
        <SettingsSection footer={checkResult ?? undefined}>
          {updates.length > 0 ? (
            <SettingsRow
              disclosure={false}
              disabled={updatingAll || checking}
              leading={<RowIcon icon={CircleArrowUp} tone="accent" />}
              onPress={() => void updateAll(admin)}
            >
              <Typography.Paragraph className="text-accent">
                {t("mobile.server.providers.updateAll")}
              </Typography.Paragraph>
            </SettingsRow>
          ) : null}
          <SettingsRow
            disclosure={false}
            disabled={checking || updatingAll}
            leading={<RowIcon icon={RefreshCw} tone="accent" />}
            onPress={() => {
              setChecking(true);
              setCheckResult(null);
              admin
                .checkUpdates()
                .then(async (snapshot) => {
                  await applyRuntimes(snapshot);
                  const found = providerRows(status.data, snapshot, admin.capabilities).filter((row) => row.updatable);
                  setCheckResult(
                    found.length > 0
                      ? currentText().t("mobile.server.providers.updatesFound", {
                          names: currentText().format.list(found.map((row) => row.name)),
                        })
                      : currentText().t("mobile.server.providers.allUpToDate"),
                  );
                  void haptics.notification("success");
                })
                .catch((cause: unknown) => {
                  const failed = currentText();
                  showFailureAlert(
                    cause,
                    "provider",
                    failed.t("mobile.server.providers.checkFailedTitle"),
                    failed.errorMessage(cause, failed.t("mobile.server.providers.checkFailed")),
                  );
                })
                .finally(() => setChecking(false));
            }}
          >
            <Typography.Paragraph className="text-accent">
              {t(checking ? "mobile.server.providers.checking" : "mobile.server.providers.checkUpdates")}
            </Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      ) : null}
    </SettingsContent>
  );
}

function CustomProvidersSection({ serverId, admin }: { serverId: string; admin: ProviderAdmin }) {
  const { t, errorMessage } = useText();
  const [muted, accent] = useCSSVariable(["--openbot-text-grouped-secondary", "--openbot-accent"]);
  const { list } = useServerCustomProviders(serverId, admin);
  const open = (customProviderId?: string) =>
    router.push({
      pathname: "/server-settings/custom-provider",
      params: customProviderId ? { serverId, customProviderId } : { serverId },
    });
  return (
    <SettingsSection
      title={t("mobile.server.customProviders.title")}
      footer={t("mobile.server.customProviders.description")}
    >
      {list.isPending && !list.isError ? (
        <SettingsRow disclosure={false}>
          <Typography.Paragraph className="text-grouped-secondary">
            {t("mobile.server.customProviders.loading")}
          </Typography.Paragraph>
        </SettingsRow>
      ) : null}
      {list.data?.map((provider) => (
        <SettingsRow
          key={provider.id}
          supportingText={provider.baseUrl}
          leading={
            <View className="py-1.5 pr-1">
              <Server size={22} color={String(muted)} />
            </View>
          }
          trailing={
            <TrailingValue value={t("mobile.server.customProviders.modelCount", { count: provider.models.length })} />
          }
          onPress={() => open(provider.id)}
        >
          <Typography.Paragraph numberOfLines={1}>{provider.name}</Typography.Paragraph>
        </SettingsRow>
      ))}
      {list.isError ? (
        <SettingsRow disclosure={false}>
          <RetryLine
            message={errorMessage(list.error, t("mobile.server.customProviders.loadFailed"))}
            retrying={list.isFetching}
            onRetry={() => void list.refetch()}
          />
        </SettingsRow>
      ) : (
        <SettingsRow
          disclosure={false}
          leading={
            <View className="py-1.5 pr-1">
              <Plus size={22} color={String(accent)} />
            </View>
          }
          onPress={() => open()}
        >
          <Typography.Paragraph className="text-accent">{t("mobile.server.customProviders.add")}</Typography.Paragraph>
        </SettingsRow>
      )}
    </SettingsSection>
  );
}

function AgentsSection({ serverId, admin }: { serverId: string; admin: ProviderAdmin }) {
  const { t, errorMessage } = useText();
  const accent = useCSSVariable("--openbot-accent");
  const { list } = useServerCustomAgents(serverId, admin);
  return (
    <SettingsSection
      title={t("mobile.server.customProviders.agents")}
      footer={t(
        admin.customAgents
          ? "mobile.server.customProviders.agentsCustomHint"
          : "mobile.server.customProviders.agentsRegistryHint",
      )}
    >
      {admin.customAgents && list.isPending && !list.isError ? (
        <SettingsRow disclosure={false}>
          <Typography.Paragraph className="text-grouped-secondary">
            {t("mobile.server.customAgents.loading")}
          </Typography.Paragraph>
        </SettingsRow>
      ) : null}
      {list.isError ? (
        <SettingsRow disclosure={false}>
          <RetryLine
            message={errorMessage(list.error, t("mobile.server.customAgents.loadFailed"))}
            retrying={list.isFetching}
            onRetry={() => void list.refetch()}
          />
        </SettingsRow>
      ) : null}
      {list.data?.map((agent) => (
        <SettingsRow
          key={agent.id}
          supportingText={[agent.command, ...agent.args].join(" ")}
          onPress={() =>
            router.push({ pathname: "/server-settings/custom-agent", params: { serverId, customAgentId: agent.id } })
          }
        >
          <Typography.Paragraph numberOfLines={1}>{agent.name}</Typography.Paragraph>
        </SettingsRow>
      ))}
      {admin.registry ? (
        <SettingsRow
          supportingText={t("mobile.server.acpRegistry.rowDescription")}
          onPress={() => router.push({ pathname: "/server-settings/acp-registry", params: { serverId } })}
        >
          <Typography.Paragraph numberOfLines={1}>{t("mobile.server.route.acpRegistry")}</Typography.Paragraph>
        </SettingsRow>
      ) : null}
      {admin.customAgents ? (
        <SettingsRow
          disclosure={false}
          leading={
            <View className="py-1.5 pr-1">
              <Plus size={22} color={String(accent)} />
            </View>
          }
          onPress={() => router.push({ pathname: "/server-settings/custom-agent", params: { serverId } })}
        >
          <Typography.Paragraph className="text-accent">
            {t("mobile.server.customAgents.addTitle")}
          </Typography.Paragraph>
        </SettingsRow>
      ) : null}
    </SettingsSection>
  );
}

function DefaultProviderSection({
  serverId,
  setting,
  rows,
}: {
  serverId: string;
  setting: NonNullable<ProviderAdmin["defaultProvider"]>;
  rows: readonly ProviderRow[];
}) {
  const { t, errorMessage } = useText();
  const { theme } = useUniwind();
  const { current, saving, error, failure, choose } = useHostProviderDefault(serverId, setting);
  const value = current.data?.provider ?? null;
  const options: { value: string; label: string }[] = rows
    .filter((row) => (row.status?.state === "available" && !row.status.off) || row.id === value)
    .map((row) => ({ value: row.id, label: row.name }));
  if (!options.some((option) => option.value === (value ?? "")))
    options.unshift({
      value: value ?? "",
      label: value ? providerDisplayName(value) : t("mobile.agent.runtime.unavailable"),
    });
  const label = t("mobile.server.providers.defaultProvider");
  return (
    <ProviderSettingSection
      footer={t("mobile.server.providers.defaultProviderHint")}
      loadFailed={current.isError ? errorMessage(current.error, t("mobile.server.providers.loadFailed")) : null}
      retrying={current.isFetching}
      onRetry={() => void current.refetch()}
      saveError={error}
      saveFailure={failure}
    >
      <SettingsRow
        trailing={
          <SettingsPicker<string>
            value={value ?? ""}
            options={options}
            enabled={current.isSuccess && !saving}
            dark={theme === "dark"}
            label={label}
            onChange={(next) => {
              if (isAgentProvider(next)) choose(next);
            }}
          />
        }
      >
        <Typography.Paragraph>{label}</Typography.Paragraph>
      </SettingsRow>
    </ProviderSettingSection>
  );
}

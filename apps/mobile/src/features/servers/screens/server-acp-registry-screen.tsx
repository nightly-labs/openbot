import { type AcpRegistryEntry, CUSTOM_AGENT_LIMITS, isNewCustomAgentId } from "@openbot/contracts/ipc";
import { useLocalSearchParams } from "expo-router";
import { Spinner, Typography } from "heroui-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { useCSSVariable } from "uniwind";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import { ServerUnavailablePage } from "@/features/servers/components/server-unavailable-page";
import { ServerUnavailableView } from "@/features/servers/components/server-unavailable-view";
import type { ProviderAdmin } from "@/features/servers/model/provider-admin";
import { useProviderAdmin, useServerCustomAgents } from "@/features/servers/model/use-server-providers";
import { SettingsContent, SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { RetryLine } from "@/shared/components/states/state-views";
import { haptics } from "@/shared/lib/haptics";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { currentText, useText } from "@/shared/lib/text";

const STATUS_POLL_MS = 1000;
const QUERY_LIMIT = 256;

type Registry = NonNullable<ProviderAdmin["registry"]>;

function suggestedAgentId(entry: AcpRegistryEntry, taken: ReadonlySet<string>): string {
  const base = isNewCustomAgentId(entry.id) ? entry.id : `registry-${entry.id}`.slice(0, 40);
  if (!taken.has(base)) return base;
  for (let number = 2; number <= CUSTOM_AGENT_LIMITS.agents + 1; number += 1) {
    const id = candidateId(base, number);
    if (!taken.has(id)) return id;
  }
  return base;
}

function candidateId(base: string, number: number): string {
  const suffix = `-${number}`;
  return `${base.slice(0, 40 - suffix.length)}${suffix}`;
}

export function ServerAcpRegistryScreen() {
  const { t } = useText();
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  const { available, admin } = useProviderAdmin(serverId);
  if (!available)
    return <ServerUnavailablePage serverId={serverId} permits={(checks) => checks.canManageProviders(serverId)} />;
  if (!admin?.registry)
    return (
      <SettingsContent>
        <ServerUnavailableView
          serverId={serverId}
          cause="update"
          message={t("mobile.server.acpRegistry.unsupported")}
        />
      </SettingsContent>
    );
  return <RegistryPage serverId={serverId} admin={admin} registry={admin.registry} />;
}

function RegistryPage({ serverId, admin, registry }: { serverId: string; admin: ProviderAdmin; registry: Registry }) {
  const { t, errorMessage } = useText();
  const accent = String(useCSSVariable("--openbot-accent"));
  const [query, setQuery] = useState("");
  const [entries, setEntries] = useState<AcpRegistryEntry[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const searched = useRef("");
  const customAgents = useServerCustomAgents(serverId, admin);
  const hasCustomAgents = admin.customAgents !== null;
  const refetchAgents = customAgents.list.refetch;
  const refreshAgents = useCallback(() => {
    if (hasCustomAgents) void refetchAgents();
  }, [hasCustomAgents, refetchAgents]);
  const taken = new Set([
    ...(customAgents.list.data?.map((agent) => agent.id) ?? []),
    ...(entries?.flatMap((entry) => (entry.customAgentId ? [entry.customAgentId] : [])) ?? []),
  ]);

  const search = useCallback(
    async (text: string) => {
      searched.current = text;
      setLoading(true);
      setSearchError(null);
      try {
        const [found, operations] = await Promise.all([registry.search(text), registry.status()]);
        if (searched.current !== text) return;
        setEntries(found);
        setBusy(operations.find((operation) => operation.state === "installing")?.registryId ?? null);
      } catch (cause) {
        setSearchError(errorMessage(cause, t("mobile.server.acpRegistry.searchFailed")));
      } finally {
        setLoading(false);
      }
    },
    [registry, errorMessage, t],
  );

  useEffect(() => {
    void search("");
  }, [search]);

  useEffect(() => {
    if (!busy) return;
    let current = true;
    let reading = false;
    const timer = setInterval(() => {
      if (reading) return;
      reading = true;
      registry
        .status()
        .then((operations) => {
          if (!current) return;
          setStatusError(null);
          const operation = operations.find((item) => item.registryId === busy);
          if (operation?.state === "installing") return;
          setBusy(null);
          if (operation?.state === "failed") {
            const failed = currentText();
            showFailureAlert(
              operation,
              "agent",
              failed.t("mobile.server.acpRegistry.installFailedTitle"),
              operation.message ?? failed.t("mobile.server.acpRegistry.installFailed"),
            );
          }
          refreshAgents();
          void search(searched.current);
        })
        .catch((cause: unknown) => {
          if (current) setStatusError(errorMessage(cause, t("mobile.server.acpRegistry.statusFailed")));
        })
        .finally(() => {
          reading = false;
        });
    }, STATUS_POLL_MS);
    return () => {
      current = false;
      clearInterval(timer);
    };
  }, [busy, registry, search, errorMessage, t, refreshAgents]);

  async function change(
    entry: AcpRegistryEntry,
    failure: { title: string; message: string },
    operation: () => Promise<unknown>,
  ) {
    setBusy(entry.id);
    try {
      await operation();
      void haptics.notification("success");
      refreshAgents();
      await search(searched.current);
    } catch (cause) {
      setBusy(null);
      showFailureAlert(cause, "agent", failure.title, currentText().errorMessage(cause, failure.message));
    }
  }

  const install = (entry: AcpRegistryEntry) =>
    void change(
      entry,
      entry.installedVersion
        ? {
            title: t("mobile.server.acpRegistry.updateFailedTitle"),
            message: t("mobile.server.acpRegistry.updateFailed"),
          }
        : {
            title: t("mobile.server.acpRegistry.installFailedTitle"),
            message: t("mobile.server.acpRegistry.installFailed"),
          },
      () =>
        registry.install({
          registryId: entry.id,
          customAgentId: entry.customAgentId ?? suggestedAgentId(entry, taken),
        }),
    );
  const remove = (entry: AcpRegistryEntry) =>
    void change(
      entry,
      { title: t("mobile.server.acpRegistry.removeFailedTitle"), message: t("mobile.server.acpRegistry.removeFailed") },
      () => registry.remove(entry.id),
    );

  function open(entry: AcpRegistryEntry) {
    void haptics.selection();
    if (busy === entry.id) {
      showConfirmSheet(t("mobile.server.acpRegistry.cancelTitle", { name: entry.name }), undefined, [
        { text: t("mobile.server.acpRegistry.keepInstalling"), style: "cancel" },
        {
          text: t("mobile.server.acpRegistry.cancelInstall"),
          style: "destructive",
          onPress: () =>
            void registry.cancel(entry.id).then(
              () => search(searched.current),
              (cause: unknown) => {
                const failed = currentText();
                showFailureAlert(
                  cause,
                  "agent",
                  failed.t("mobile.server.acpRegistry.cancelFailedTitle"),
                  failed.errorMessage(cause, failed.t("mobile.server.acpRegistry.cancelFailed")),
                );
              },
            ),
        },
      ]);
      return;
    }
    if (!entry.installedVersion) {
      showConfirmSheet(
        t("mobile.server.acpRegistry.installTitle", { name: entry.name }),
        t("mobile.server.acpRegistry.installBody", { id: entry.customAgentId ?? suggestedAgentId(entry, taken) }),
        [
          { text: t("common.cancel"), style: "cancel" },
          { text: t("mobile.server.acpRegistry.install"), onPress: () => install(entry) },
        ],
      );
      return;
    }
    showConfirmSheet(entry.name, t("mobile.server.acpRegistry.removeBody"), [
      { text: t("common.cancel"), style: "cancel" },
      ...(entry.installedVersion !== entry.version
        ? [{ text: t("mobile.server.acpRegistry.update"), onPress: () => install(entry) }]
        : []),
      { text: t("mobile.server.acpRegistry.remove"), style: "destructive" as const, onPress: () => remove(entry) },
    ]);
  }

  function status(entry: AcpRegistryEntry): string {
    if (busy === entry.id) return t("mobile.server.acpRegistry.installing");
    if (entry.distributions.length === 0) return t("mobile.server.acpRegistry.notAvailable");
    if (!entry.installedVersion) return t("mobile.server.acpRegistry.install");
    if (entry.installedVersion !== entry.version) return t("mobile.server.acpRegistry.update");
    return t("mobile.server.acpRegistry.installed");
  }

  const installed = entries?.filter((entry) => entry.installedVersion !== null) ?? [];
  const others = entries?.filter((entry) => entry.installedVersion === null) ?? [];
  const row = (entry: AcpRegistryEntry) => {
    const label = status(entry);
    const actionable =
      busy === entry.id || (busy === null && (entry.distributions.length > 0 || entry.installedVersion !== null));
    return (
      <SettingsRow
        key={entry.id}
        disclosure={false}
        disabled={!actionable}
        accessibilityLabel={t("mobile.server.acpRegistry.rowLabel", { name: entry.name, status: label })}
        trailing={
          busy === entry.id ? (
            <Spinner size="sm" color={accent} />
          ) : (
            <Typography.Paragraph
              className={
                !entry.installedVersion || entry.installedVersion !== entry.version
                  ? "text-accent"
                  : "text-grouped-secondary"
              }
            >
              {label}
            </Typography.Paragraph>
          )
        }
        onPress={actionable ? () => open(entry) : undefined}
      >
        <View className="gap-0.5">
          <Typography.Paragraph numberOfLines={1}>{entry.name}</Typography.Paragraph>
          <Typography.Paragraph type="body-xs" numberOfLines={2} className="text-grouped-secondary">
            {entry.description}
          </Typography.Paragraph>
          <Typography.Paragraph type="body-xs" className="text-grouped-secondary">
            {entry.installedVersion && entry.installedVersion !== entry.version
              ? t("mobile.server.acpRegistry.versions", {
                  installed: entry.installedVersion,
                  latest: entry.version,
                })
              : entry.version}
          </Typography.Paragraph>
        </View>
      </SettingsRow>
    );
  };

  return (
    <SettingsContent>
      <SheetFormField
        label={t("mobile.server.acpRegistry.search")}
        placeholder={t("mobile.server.acpRegistry.searchPlaceholder")}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={QUERY_LIMIT}
        returnKeyType="search"
        value={query}
        onChangeText={setQuery}
        onSubmitEditing={() => void search(query.trim())}
      />
      {statusError ? (
        <View className="px-4">
          <RetryLine message={statusError} />
        </View>
      ) : null}
      {installed.length > 0 ? (
        <SettingsSection title={t("mobile.server.acpRegistry.installedTitle")}>{installed.map(row)}</SettingsSection>
      ) : null}
      <SettingsSection
        title={t("mobile.server.acpRegistry.agents")}
        footer={t("mobile.server.acpRegistry.description")}
      >
        {loading && entries === null ? (
          <SettingsRow disclosure={false} trailing={<Spinner size="sm" color={accent} />}>
            <Typography.Paragraph className="text-grouped-secondary">
              {t("mobile.server.acpRegistry.loading")}
            </Typography.Paragraph>
          </SettingsRow>
        ) : null}
        {searchError ? (
          <SettingsRow disclosure={false}>
            <RetryLine message={searchError} retrying={loading} onRetry={() => void search(searched.current)} />
          </SettingsRow>
        ) : null}
        {entries && others.length === 0 ? (
          <SettingsRow disclosure={false}>
            <Typography.Paragraph className="text-grouped-secondary">
              {t(installed.length > 0 ? "mobile.server.acpRegistry.emptyOthers" : "mobile.server.acpRegistry.empty")}
            </Typography.Paragraph>
          </SettingsRow>
        ) : null}
        {others.map(row)}
      </SettingsSection>
    </SettingsContent>
  );
}

import type { HostedSiteSummary } from "@openbot/contracts/ipc";
import { useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { useRef, useState } from "react";
import { Alert, Linking } from "react-native";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import { ServerLoadFailedView } from "@/features/servers/components/server-load-failed-view";
import { ServerUnavailablePage } from "@/features/servers/components/server-unavailable-page";
import { useServerUnavailableCause } from "@/features/servers/model/server-unavailable-cause";
import { useServerSites } from "@/features/servers/model/use-server-sites";
import { SettingsContent, SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { useMobileWorkspace } from "@/features/workspace/context/mobile-workspace-context";
import { RetryLine } from "@/shared/components/states/state-views";
import { haptics } from "@/shared/lib/haptics";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { currentText, useText } from "@/shared/lib/text";

const DATE_FORMAT = { year: "numeric", month: "short", day: "numeric" } as const;

function httpsLink(href: string): string | null {
  try {
    const url = new URL(href);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

export function ServerSitesScreen() {
  const { t, format, errorMessage } = useText();
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  const { servers } = useMobileWorkspace();
  const { available, canDelete, query, remove } = useServerSites(serverId);
  const locked = useRef(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const unavailable = useServerUnavailableCause(serverId, (checks) => checks.canViewHostedSites(serverId), "member");
  const server = servers.find((item) => item.id === serverId);
  if (!server || !available)
    return (
      <ServerUnavailablePage
        serverId={serverId}
        cause={server ? unavailable : null}
        message={
          unavailable === "update"
            ? t("mobile.server.sites.unsupported")
            : unavailable === "offline"
              ? t("mobile.server.sites.offline")
              : undefined
        }
      />
    );
  const list = query.data;

  function openSite(site: HostedSiteSummary) {
    const failed = (cause?: unknown) => {
      showFailureAlert(cause, "other", currentText().t("mobile.server.sites.openFailed"));
    };
    const url = httpsLink(site.url);
    if (!url) return failed();
    void Linking.openURL(url).catch(failed);
  }

  function deleteSite(site: HostedSiteSummary) {
    if (locked.current) return;
    locked.current = true;
    setDeleting(site.id);
    remove(site.id)
      .then(() => void haptics.notification("success"))
      .catch((cause: unknown) => {
        const text = currentText();
        showFailureAlert(
          cause,
          "other",
          text.t("mobile.server.sites.deleteFailed"),
          text.errorMessage(cause, text.t("mobile.server.drawer.actionFailed")),
        );
      })
      .finally(() => {
        locked.current = false;
        setDeleting(null);
      });
  }

  function confirmDelete(site: HostedSiteSummary) {
    showConfirmSheet(
      t("mobile.server.sites.deleteTitle", { hostname: site.hostname }),
      t("mobile.server.sites.deleteDescription"),
      [
        { text: t("common.cancel"), style: "cancel" },
        { text: t("common.delete"), style: "destructive", onPress: () => deleteSite(site) },
      ],
    );
  }

  function chooseSite(site: HostedSiteSummary) {
    const active = site.status === "active";
    if (!canDelete) {
      if (active) openSite(site);
      return;
    }
    Alert.alert(site.title, site.hostname, [
      ...(active ? [{ text: t("common.open"), onPress: () => openSite(site) }] : []),
      { text: t("common.delete"), style: "destructive" as const, onPress: () => confirmDelete(site) },
      { text: t("common.cancel"), style: "cancel" as const },
    ]);
  }

  if (!list && query.isError)
    return (
      <SettingsContent>
        <ServerLoadFailedView
          title={t("mobile.server.sites.loadFailed")}
          error={query.error}
          retrying={query.isFetching}
          onRetry={() => void query.refetch()}
        />
      </SettingsContent>
    );
  return (
    <SettingsContent>
      <SettingsSection
        title={list ? t("mobile.server.sites.usage", { used: list.used, count: list.limit }) : undefined}
        footer={t("mobile.server.sites.expiryNote")}
      >
        {query.isPending && !query.isError ? (
          <SettingsRow disclosure={false}>
            <Typography.Paragraph className="text-grouped-secondary">
              {t("mobile.server.sites.loading")}
            </Typography.Paragraph>
          </SettingsRow>
        ) : null}
        {list?.sites.map((site) => (
          <SettingsRow
            key={site.id}
            disclosure={false}
            disabled={deleting !== null || (!canDelete && site.status !== "active")}
            supportingText={
              site.serverId === null ? `${site.hostname} · ${t("mobile.server.sites.unlinked")}` : site.hostname
            }
            trailing={
              <Typography.Paragraph
                type="body-xs"
                className={site.status === "blocked" ? "text-danger-text" : "text-grouped-secondary"}
              >
                {site.status === "blocked"
                  ? t("mobile.server.sites.blocked")
                  : site.expiresAt
                    ? t("mobile.server.sites.expires", { date: format.date(new Date(site.expiresAt), DATE_FORMAT) })
                    : null}
              </Typography.Paragraph>
            }
            onPress={() => chooseSite(site)}
          >
            <Typography.Paragraph numberOfLines={1}>{site.title}</Typography.Paragraph>
          </SettingsRow>
        ))}
        {list?.sites.length === 0 ? (
          <SettingsRow disclosure={false}>
            <Typography.Paragraph className="text-grouped-secondary">
              {t("mobile.server.sites.empty")}
            </Typography.Paragraph>
          </SettingsRow>
        ) : null}
        {query.isError ? (
          <SettingsRow disclosure={false}>
            <RetryLine
              message={errorMessage(query.error, t("mobile.server.sites.loadFailed"))}
              retrying={query.isFetching}
              onRetry={() => void query.refetch()}
            />
          </SettingsRow>
        ) : null}
      </SettingsSection>
    </SettingsContent>
  );
}

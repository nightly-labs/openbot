import type { HostSignalHome } from "@openbot/contracts/ipc";
import { useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import Check from "lucide-react-native/icons/check";
import { useState } from "react";
import { useCSSVariable } from "uniwind";
import { ServerLoadFailedView } from "@/features/servers/components/server-load-failed-view";
import { ServerUnavailablePage } from "@/features/servers/components/server-unavailable-page";
import {
  SIGNAL_LATENCY_TEXT_CLASS,
  signalHomePlaceKey,
  signalLatencyTone,
  useServerSignalHome,
} from "@/features/servers/model/use-server-signal-home";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { SaveError } from "@/shared/components/save-error";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";

export function ServerSignalHomeScreen() {
  const { t, errorMessage, format } = useText();
  const accent = String(useCSSVariable("--openbot-accent"));
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  const { available, query, save } = useServerSignalHome(serverId);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<{ message: string; cause: unknown } | null>(null);
  const [changed, setChanged] = useState(false);
  const settings = query.data;
  if (!available)
    return (
      <ServerUnavailablePage serverId={serverId} permits={(checks) => checks.canManageServerSignalHome(serverId)} />
    );
  if (!settings)
    return (
      <SettingsContent>
        {query.isError ? (
          <ServerLoadFailedView
            title={t("mobile.server.settings.signalHomeLoadFailed")}
            error={query.error}
            retrying={query.isFetching}
            onRetry={() => void query.refetch()}
          />
        ) : (
          <SettingsNote>{t("mobile.server.settings.signalHomeLoading")}</SettingsNote>
        )}
      </SettingsContent>
    );

  const placeName = (id: string) => {
    const key = signalHomePlaceKey(id);
    return key ? t(key) : id.toUpperCase();
  };
  const latencyText = (home: HostSignalHome) =>
    home.latencyMs === null
      ? t("mobile.server.settings.signalHomeNoAnswer")
      : t("mobile.server.settings.signalHomeLatency", { latency: format.number(home.latencyMs) });
  const moved = settings.preferred !== null && settings.current !== null && settings.preferred !== settings.current;
  const footer = !moved
    ? t("mobile.server.settings.signalHomeDescription")
    : changed
      ? t("mobile.server.settings.signalHomeMoving", { name: placeName(settings.preferred ?? "") })
      : t("mobile.server.settings.signalHomeFallback", {
          chosen: placeName(settings.preferred ?? ""),
          name: placeName(settings.current ?? ""),
        });

  function choose(home: string | null) {
    if (pending !== null || query.isPlaceholderData || home === settings?.preferred) return;
    void haptics.selection();
    setPending(home ?? "");
    setError(null);
    save(home)
      .then(() => {
        setChanged(true);
        void haptics.notification("success");
      })
      .catch((cause: unknown) => {
        void haptics.notification("error");
        setError({ message: errorMessage(cause, t("mobile.server.settings.signalHomeSaveFailed")), cause });
      })
      .finally(() => setPending(null));
  }

  const row = (home: string | null, label: string, detail: string, detailClass: string) => {
    const selected = home === settings.preferred;
    return (
      <SettingsRow
        key={home ?? ""}
        checked={selected}
        disabled={pending !== null || query.isPlaceholderData}
        disclosure={false}
        trailing={selected ? <Check size={18} color={accent} /> : null}
        onPress={() => choose(home)}
      >
        <Typography.Paragraph numberOfLines={1}>{label}</Typography.Paragraph>
        <Typography.Paragraph type="body-xs" className={detailClass}>
          {detail}
        </Typography.Paragraph>
      </SettingsRow>
    );
  };

  return (
    <SettingsContent>
      <SettingsSection footer={footer}>
        {row(
          null,
          t("mobile.server.settings.signalHomeAutomatic"),
          settings.preferred === null && settings.current !== null
            ? t("mobile.server.settings.signalHomeInUse", { name: placeName(settings.current) })
            : t("mobile.server.settings.signalHomeNearest"),
          "text-grouped-secondary",
        )}
        {settings.homes.map((home) =>
          row(
            home.id,
            placeName(home.id),
            latencyText(home),
            SIGNAL_LATENCY_TEXT_CLASS[signalLatencyTone(home.latencyMs)],
          ),
        )}
      </SettingsSection>
      <SaveError error={error?.message ?? null} cause={error?.cause} className="px-4" />
    </SettingsContent>
  );
}

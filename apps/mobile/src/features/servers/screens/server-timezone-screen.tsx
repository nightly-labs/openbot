import { useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import Check from "lucide-react-native/icons/check";
import { useMemo, useState } from "react";
import { useCSSVariable } from "uniwind";
import { ServerLoadFailedView } from "@/features/servers/components/server-load-failed-view";
import { ServerUnavailablePage } from "@/features/servers/components/server-unavailable-page";
import { knownTimeZones, matchTimeZones, timeZoneLabel } from "@/features/servers/model/time-zones";
import { useServerTimezone } from "@/features/servers/model/use-server-timezone";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { SaveError } from "@/shared/components/save-error";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";

const MATCH_LIMIT = 50;

export function ServerTimezoneScreen() {
  const { t, errorMessage } = useText();
  const accent = String(useCSSVariable("--openbot-accent"));
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  const { available, query, save } = useServerTimezone(serverId);
  const [search, setSearch] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<{ message: string; cause: unknown } | null>(null);
  const zones = useMemo(knownTimeZones, []);
  const settings = query.data;
  if (!available)
    return <ServerUnavailablePage serverId={serverId} permits={(checks) => checks.canManageServerTimezone(serverId)} />;
  if (!settings)
    return (
      <SettingsContent>
        {query.isError ? (
          <ServerLoadFailedView
            title={t("mobile.server.settings.timezoneLoadFailed")}
            error={query.error}
            retrying={query.isFetching}
            onRetry={() => void query.refetch()}
          />
        ) : (
          <SettingsNote>{t("mobile.server.settings.timezoneLoading")}</SettingsNote>
        )}
      </SettingsContent>
    );
  const phoneZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const suggested = [...new Set([settings.timezone, phoneZone, "UTC"].filter((zone): zone is string => Boolean(zone)))];
  const results = search.trim() ? matchTimeZones(zones, search, MATCH_LIMIT) : null;

  function choose(zone: string | null) {
    if (pending !== null || zone === settings?.timezone) return;
    void haptics.selection();
    setPending(zone ?? "");
    setError(null);
    save(zone)
      .then(() => {
        void haptics.notification("success");
      })
      .catch((cause: unknown) => {
        void haptics.notification("error");
        setError({ message: errorMessage(cause, t("mobile.server.settings.timezoneSaveFailed")), cause });
      })
      .finally(() => setPending(null));
  }

  const row = (zone: string | null, label: string, supportingText?: string) => {
    const selected = zone === settings.timezone;
    return (
      <SettingsRow
        key={zone ?? ""}
        checked={selected}
        disabled={pending !== null}
        disclosure={false}
        supportingText={supportingText}
        trailing={selected ? <Check size={18} color={accent} /> : null}
        onPress={() => choose(zone)}
      >
        <Typography.Paragraph numberOfLines={1}>{label}</Typography.Paragraph>
      </SettingsRow>
    );
  };

  return (
    <SettingsContent>
      <SheetFormField
        label={t("mobile.server.settings.timezoneSearch")}
        hideLabel
        placeholder={t("mobile.server.settings.timezoneSearch")}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        value={search}
        onChangeText={setSearch}
      />
      {results ? (
        <SettingsSection
          footer={
            results.length === 0
              ? t("mobile.server.settings.timezoneNoMatch")
              : results.length === MATCH_LIMIT
                ? t("mobile.server.settings.timezoneMore")
                : undefined
          }
        >
          {results.map((zone) => row(zone, timeZoneLabel(zone)))}
        </SettingsSection>
      ) : (
        <SettingsSection footer={t("mobile.server.settings.timezoneDescription")}>
          {row(
            null,
            t("mobile.server.settings.timezoneAutomatic"),
            t("mobile.server.settings.timezoneSystem", { zone: timeZoneLabel(settings.systemTimezone) }),
          )}
          {suggested.map((zone) =>
            row(zone, timeZoneLabel(zone), zone === phoneZone ? t("mobile.server.settings.timezonePhone") : undefined),
          )}
        </SettingsSection>
      )}
      <SaveError error={error?.message ?? null} cause={error?.cause} className="px-4" />
    </SettingsContent>
  );
}

import {
  GOOGLE_APPS,
  GOOGLE_APPS_DEFAULT_LIMIT,
  GOOGLE_APPS_LIMIT_MAX,
  GOOGLE_APPS_SEARCH_CALLS,
  GOOGLE_APPS_TIER_CHANGE_MONTH,
  type GoogleApp,
  type GoogleAppsUsage,
  googleAppsMonthStart,
  googleAppsTierChanged,
  isGoogleAppsLimit,
} from "@openbot/contracts/google-apps-usage";
import type { MobileTextKey } from "@openbot/i18n/mobile";
import { router, useLocalSearchParams } from "expo-router";
import { Input, Typography } from "heroui-native";
import type { LucideIcon } from "lucide-react-native";
import Calendar from "lucide-react-native/icons/calendar";
import Coins from "lucide-react-native/icons/coins";
import Gauge from "lucide-react-native/icons/gauge";
import HardDrive from "lucide-react-native/icons/hard-drive";
import Mail from "lucide-react-native/icons/mail";
import Plus from "lucide-react-native/icons/plus";
import { useState } from "react";
import { View } from "react-native";
import { useUniwind } from "uniwind";
import { HostSettingSection } from "@/features/servers/components/host-setting-section";
import { ServerUnavailablePage } from "@/features/servers/components/server-unavailable-page";
import {
  type GoogleAppsMonth,
  googleAppsMonthView,
  useGoogleAppsUsage,
} from "@/features/servers/model/use-google-apps-usage";
import { SettingsContent, SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { SettingsSwitch } from "@/features/settings/components/settings-controls";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import { useCreditsState } from "@/features/settings/model/credits";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { type MobileText, useText } from "@/shared/lib/text";

const APP_ROWS: Record<GoogleApp, { label: MobileTextKey; icon: LucideIcon }> = {
  gmail: { label: "mobile.server.googleApps.app.gmail", icon: Mail },
  calendar: { label: "mobile.server.googleApps.app.calendar", icon: Calendar },
  drive: { label: "mobile.server.googleApps.app.drive", icon: HardDrive },
};
const DAY_FORMAT: Intl.DateTimeFormatOptions = { month: "long", day: "numeric", timeZone: "UTC" };
const DATE_FORMAT: Intl.DateTimeFormatOptions = { ...DAY_FORMAT, year: "numeric" };

type Text = Pick<MobileText, "t" | "format">;

function callsText({ t, format }: Text, calls: number): string {
  return t("mobile.server.googleApps.calls", { count: calls, amount: format.number(calls) });
}

function creditsText({ t, format }: Text, credits: number): string {
  return t("mobile.server.googleApps.credits", { count: credits, amount: format.number(credits) });
}

function limitOf(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const credits = Number(trimmed);
  return isGoogleAppsLimit(credits) ? credits : null;
}

export function ServerGoogleAppsScreen() {
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  const available = useMobileWorkspaceSelector((workspace) => workspace.canManageGoogleAppsUsage(serverId));
  if (!available)
    return (
      <ServerUnavailablePage serverId={serverId} permits={(checks) => checks.canManageGoogleAppsUsage(serverId)} />
    );
  return <GoogleAppsSettings serverId={serverId} />;
}

function GoogleAppsSettings({ serverId }: { serverId: string }) {
  const text = useText();
  const setting = useGoogleAppsUsage(serverId);
  const usage = setting.value;
  if (!usage)
    return (
      <SettingsContent>
        <HostSettingSection failure={null} query={setting.query} loadFailed={setting.loadFailed}>
          {setting.query.isError ? null : (
            <SettingsRow disclosure={false}>
              <Typography.Paragraph className="text-grouped-secondary">
                {text.t("mobile.server.googleApps.loading")}
              </Typography.Paragraph>
            </SettingsRow>
          )}
        </HostSettingSection>
      </SettingsContent>
    );
  const month = googleAppsMonthView(usage, Date.now());
  return (
    <SettingsContent>
      <UsageSection usage={usage} month={month} />
      <CreditsSection serverId={serverId} />
      <LimitSection serverId={serverId} usage={usage} setting={setting} />
      <AppsSection usage={usage} />
    </SettingsContent>
  );
}

function UsageSection({ usage, month }: { usage: GoogleAppsUsage; month: GoogleAppsMonth }) {
  const text = useText();
  const { t, format } = text;
  const resetDay = format.date(usage.resetsAt, DAY_FORMAT);
  const pace =
    month.pacedCalls === null
      ? null
      : t("mobile.server.googleApps.pace", {
          calls: callsText(text, month.pacedCalls),
          date: format.date(month.lastDay, DAY_FORMAT),
        });
  const stopped =
    usage.stopped === "limit"
      ? t("mobile.server.googleApps.stoppedLimit")
      : usage.stopped === "credits"
        ? t("mobile.server.googleApps.stoppedCredits")
        : null;
  const summary = t("mobile.server.googleApps.usedOf", {
    used: format.number(month.total),
    allowance: format.number(month.allowance),
  });
  return (
    <SettingsSection
      title={t("mobile.server.googleApps.usageSection")}
      footer={t("mobile.server.googleApps.pricing", {
        free: format.number(usage.freeCalls),
        perCredit: format.number(usage.callsPerCredit),
        search: format.number(GOOGLE_APPS_SEARCH_CALLS),
      })}
    >
      <View className="gap-3 px-4 py-3" accessible accessibilityLabel={pace ? `${summary} ${pace}` : summary}>
        <Typography.Paragraph className="font-semibold">{summary}</Typography.Paragraph>
        <MonthBar month={month} freeCalls={usage.freeCalls} />
        {pace ? (
          <Typography.Paragraph type="body-xs" className="text-grouped-secondary">
            {pace}
          </Typography.Paragraph>
        ) : null}
        {stopped ? (
          <Typography.Paragraph type="body-xs" accessibilityRole="alert" className="text-danger-text">
            {stopped}
          </Typography.Paragraph>
        ) : null}
        <Typography.Paragraph type="body-xs" className="text-grouped-secondary">
          {t("mobile.server.googleApps.resets", { date: resetDay })}
        </Typography.Paragraph>
      </View>
      <SettingsRow
        disclosure={false}
        value={t("mobile.server.googleApps.ofFree", {
          used: format.number(month.freeUsed),
          free: format.number(usage.freeCalls),
        })}
      >
        <Typography.Paragraph>{t("mobile.server.googleApps.freeCalls")}</Typography.Paragraph>
      </SettingsRow>
      <SettingsRow disclosure={false} value={creditsText(text, usage.paidCredits)}>
        <Typography.Paragraph>{t("mobile.server.googleApps.paidCredits")}</Typography.Paragraph>
      </SettingsRow>
    </SettingsSection>
  );
}

function MonthBar({ month, freeCalls }: { month: GoogleAppsMonth; freeCalls: number }) {
  const expected = month.pacedCalls === null ? 0 : Math.max(0, month.pacedCalls - month.total);
  const scale = Math.max(month.total + expected, freeCalls, month.limitCalls ?? 0, 1);
  const room = Math.max(0, scale - month.total - expected);
  const marks = [freeCalls, month.limitCalls].filter((mark): mark is number => mark !== null && mark < scale);
  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <View className="h-2 flex-row overflow-hidden rounded-full bg-grouped-border">
        {month.freeUsed > 0 ? <View className="bg-accent" style={{ flexGrow: month.freeUsed }} /> : null}
        {month.paidUsed > 0 ? <View className="bg-warning-text" style={{ flexGrow: month.paidUsed }} /> : null}
        {expected > 0 ? <View className="bg-accent opacity-30" style={{ flexGrow: expected }} /> : null}
        {room > 0 ? <View style={{ flexGrow: room }} /> : null}
      </View>
      {marks.map((mark) => (
        <View
          key={mark}
          className="absolute -top-1 h-4 w-px bg-text-secondary"
          style={{ start: `${(mark / scale) * 100}%` }}
        />
      ))}
    </View>
  );
}

function CreditsSection({ serverId }: { serverId: string }) {
  const text = useText();
  const credits = useCreditsState();
  const wallet = credits.data?.available ? credits.data.servers.find((item) => item.serverId === serverId) : undefined;
  if (!wallet) return null;
  return (
    <SettingsSection title={text.t("mobile.server.googleApps.creditsSection")}>
      <SettingsRow leading={<RowIcon icon={Coins} />} disclosure={false} value={creditsText(text, wallet.balance)}>
        <Typography.Paragraph>{text.t("mobile.server.googleApps.balance")}</Typography.Paragraph>
      </SettingsRow>
      {wallet.role === "owner" ? (
        <SettingsRow
          leading={<RowIcon icon={Plus} />}
          supportingText={text.t("mobile.server.googleApps.addCreditsHint")}
          onPress={() => router.push({ pathname: "/server-settings/credits-move", params: { serverId } })}
        >
          <Typography.Paragraph>{text.t("mobile.server.googleApps.addCredits")}</Typography.Paragraph>
        </SettingsRow>
      ) : null}
    </SettingsSection>
  );
}

function LimitSection({
  serverId,
  usage,
  setting,
}: {
  serverId: string;
  usage: GoogleAppsUsage;
  setting: ReturnType<typeof useGoogleAppsUsage>;
}) {
  const text = useText();
  const { t, format } = text;
  const { theme } = useUniwind();
  const { setGoogleAppsLimit } = useMobileWorkspaceActions();
  const [draft, setDraft] = useState<string | null>(null);
  const limit = usage.limitCredits;
  const shown = draft ?? (limit === null ? "" : String(limit));
  const invalid = draft !== null && limitOf(draft) === null;

  function commit() {
    if (limit === null || draft === null) return;
    const credits = limitOf(draft);
    if (credits === null) return;
    setDraft(null);
    if (credits !== limit) setting.save(() => setGoogleAppsLimit({ limitCredits: credits }, serverId));
  }

  const footer = invalid
    ? t("mobile.server.googleApps.limitInvalid", { max: format.number(GOOGLE_APPS_LIMIT_MAX) })
    : limit === null
      ? t("mobile.server.googleApps.limitOff")
      : t("mobile.server.googleApps.limitOn", {
          limit: creditsText(text, limit),
          date: format.date(usage.resetsAt, DAY_FORMAT),
        });
  return (
    <HostSettingSection
      title={t("mobile.server.googleApps.limitSection")}
      footer={footer}
      failure={setting.failure}
      query={setting.query}
      loadFailed={setting.loadFailed}
    >
      <SettingsRow leading={<RowIcon icon={Gauge} />}>
        <SettingsSwitch
          value={limit !== null}
          disabled={setting.saving}
          label={t("mobile.server.googleApps.limit")}
          dark={theme === "dark"}
          onValueChange={(on) => {
            if (on === (limit !== null)) return;
            setDraft(null);
            setting.save(() => setGoogleAppsLimit({ limitCredits: on ? GOOGLE_APPS_DEFAULT_LIMIT : null }, serverId));
          }}
        />
      </SettingsRow>
      {limit === null ? null : (
        <SettingsRow
          leading={<RowIcon icon={Coins} />}
          disclosure={false}
          trailing={
            <View className="flex-row items-center gap-2">
              <Input
                accessibilityLabel={t("mobile.server.googleApps.limitAmount")}
                value={shown}
                editable={!setting.saving}
                keyboardType="number-pad"
                returnKeyType="done"
                maxLength={6}
                textAlign="right"
                isInvalid={invalid}
                className="w-24"
                onChangeText={setDraft}
                onSubmitEditing={commit}
                onBlur={commit}
              />
              <Typography.Paragraph>{t("mobile.server.googleApps.creditsUnit")}</Typography.Paragraph>
            </View>
          }
        >
          <Typography.Paragraph>{t("mobile.server.googleApps.limitAmount")}</Typography.Paragraph>
        </SettingsRow>
      )}
    </HostSettingSection>
  );
}

function AppsSection({ usage }: { usage: GoogleAppsUsage }) {
  const text = useText();
  const footer = googleAppsTierChanged(usage.month)
    ? undefined
    : text.t("mobile.server.googleApps.tierNotice", {
        date: text.format.date(googleAppsMonthStart(GOOGLE_APPS_TIER_CHANGE_MONTH), DATE_FORMAT),
      });
  return (
    <SettingsSection title={text.t("mobile.server.googleApps.appsSection")} footer={footer}>
      {GOOGLE_APPS.map((app) => (
        <SettingsRow
          key={app}
          leading={<RowIcon icon={APP_ROWS[app].icon} />}
          disclosure={false}
          value={callsText(text, usage.calls[app])}
        >
          <Typography.Paragraph>{text.t(APP_ROWS[app].label)}</Typography.Paragraph>
        </SettingsRow>
      ))}
    </SettingsSection>
  );
}

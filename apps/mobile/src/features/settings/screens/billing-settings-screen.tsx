import type { BillingServerPlan, BillingSubscriptionStatus } from "@openbot/contracts/billing";
import { router, useFocusEffect } from "expo-router";
import { Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import Cloud from "lucide-react-native/icons/cloud";
import { useCallback } from "react";
import { View } from "react-native";
import { useMobileSession } from "@/features/auth/context/mobile-session-context";
import { CurrentPlanCard } from "@/features/settings/components/current-plan-card";
import { OfferCard } from "@/features/settings/components/offer-card";
import { SettingsContent, SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { useBillingState } from "@/features/settings/model/billing";
import { distinctDetail } from "@/features/settings/model/save-failure";
import { LoadFailedView } from "@/shared/components/states/state-views";
import { useRefreshedMobileFeature } from "@/shared/lib/mobile-features";
import { useText } from "@/shared/lib/text";

const DATE_FORMAT = { dateStyle: "medium" } as const satisfies Intl.DateTimeFormatOptions;

export function BillingSettingsScreen() {
  const { t, errorMessage } = useText();
  const { session } = useMobileSession();
  const apiUrl = session?.apiUrl ?? "";
  const cloudServersOn = useRefreshedMobileFeature(apiUrl, "cloudServers");
  const billing = useBillingState(cloudServersOn);
  const { refetch } = billing;
  useFocusEffect(
    useCallback(() => {
      if (cloudServersOn) void refetch({ cancelRefetch: false });
    }, [cloudServersOn, refetch]),
  );

  if (!cloudServersOn || billing.data?.available === false) return <SettingsContent />;
  if (billing.isError && !billing.data) {
    return (
      <SettingsContent>
        <LoadFailedView
          title={t("mobile.settings.billing.loadFailed")}
          message={distinctDetail(
            errorMessage(billing.error, t("mobile.settings.billing.loadFailed")),
            t("mobile.settings.billing.loadFailed"),
          )}
          error={billing.error}
          retrying={billing.isFetching}
          onRetry={() => void refetch()}
        />
      </SettingsContent>
    );
  }
  if (!billing.data) {
    return (
      <SettingsContent>
        <Typography.Paragraph align="center" className="px-4 pt-10 text-text-secondary">
          {t("mobile.settings.billing.loading")}
        </Typography.Paragraph>
      </SettingsContent>
    );
  }

  const plans = billing.data.servers;
  return (
    <SettingsContent>
      {plans.length > 0 ? (
        <View className="gap-2">
          <View className="gap-4">
            {plans.map((plan) => (
              <CurrentPlan key={plan.subscriptionId} plan={plan} />
            ))}
          </View>
          <Typography.Paragraph type="body-xs" className="px-4 text-grouped-secondary">
            {t("mobile.settings.billing.manageNotInApp")}
          </Typography.Paragraph>
        </View>
      ) : (
        <OfferCard>
          <Typography.Paragraph weight="semibold">{t("mobile.settings.billing.noServer")}</Typography.Paragraph>
          <Typography.Paragraph type="body-sm" className="text-grouped-secondary">
            {t("mobile.settings.billing.offers.serverHint")}
          </Typography.Paragraph>
        </OfferCard>
      )}
      <PlansLink />
    </SettingsContent>
  );
}

const RENEWAL_STATUSES: ReadonlySet<BillingSubscriptionStatus> = new Set(["active", "trialing", "canceled"]);

function CurrentPlan({ plan }: { plan: BillingServerPlan }) {
  const { t, format } = useText();
  const date = plan.currentPeriodEnd === null ? null : format.date(plan.currentPeriodEnd, DATE_FORMAT);
  const renewal =
    plan.status === "past_due" || plan.status === "unpaid"
      ? t("mobile.settings.billing.status.pastDue")
      : date === null || !RENEWAL_STATUSES.has(plan.status)
        ? null
        : plan.cancelAtPeriodEnd || plan.status === "canceled"
          ? t("mobile.settings.billing.endsDate", { date })
          : plan.status === "trialing"
            ? t("mobile.settings.billing.trialDate", { date })
            : t("mobile.settings.billing.renewsDate", { date });
  return (
    <CurrentPlanCard
      plan={plan}
      label={t("mobile.settings.billing.currentPlan")}
      footer={
        renewal === null ? null : (
          <Typography.Paragraph type="body-sm" className="text-grouped-secondary">
            {renewal}
          </Typography.Paragraph>
        )
      }
    />
  );
}

function PlansLink() {
  const { t } = useText();
  const [foreground] = useThemeColor(["foreground"]);
  return (
    <SettingsSection>
      <SettingsRow
        leading={
          <View className="mr-1">
            <Cloud color={foreground} size={22} />
          </View>
        }
        onPress={() => router.push("/settings/server-plans")}
      >
        <Typography.Paragraph>{t("mobile.settings.offers.serverTitle")}</Typography.Paragraph>
      </SettingsRow>
    </SettingsSection>
  );
}

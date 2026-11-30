import { BILLING_PLANS, type BillingCurrency, type BillingInterval } from "@openbot/contracts/billing";
import type { HostedServerCatalogPlan, HostedServerEntryPoint } from "@openbot/contracts/hosted-servers";
import { Button, Skeleton, Spinner, Typography } from "heroui-native";
import { useMemo, useState } from "react";
import { View } from "react-native";
import { CloudServerBackdrop } from "@/features/servers/components/cloud-server-hero";
import { HOSTED_PLAN_TEXT } from "@/features/servers/model/hosted-server-plans";
import { usePlanPrice } from "@/features/settings/components/billing-status";
import { HeaderChoiceMenu } from "@/features/settings/components/header-choice-menu";
import {
  NoStoreOffersNote,
  OfferBadge,
  OfferCard,
  OfferDivider,
  OfferTitle,
  PlanFactList,
  useOfferHighlightColor,
} from "@/features/settings/components/offer-card";
import { SettingsContent } from "@/features/settings/components/settings-content";
import { useBillingState } from "@/features/settings/model/billing";
import { useCreditsState } from "@/features/settings/model/credits";
import {
  planPrices,
  RECOMMENDED_HOSTED_PLAN,
  useHostedServerCatalog,
  useServerPlanCheckout,
  yearlySaving,
} from "@/features/settings/model/server-checkout";
import { offerCurrency, useStoreOffers } from "@/features/settings/model/store-offers";
import { useText } from "@/shared/lib/text";

export function ServerPlansScreen({ entryPoint }: { entryPoint: HostedServerEntryPoint }) {
  const { t, errorMessage } = useText();
  const offers = useStoreOffers();
  const catalog = useHostedServerCatalog();
  const credits = useCreditsState();
  const billing = useBillingState(true);
  const [interval, setBillingInterval] = useState<BillingInterval>("month");
  const checkout = useServerPlanCheckout(entryPoint);
  const currency = offerCurrency(
    offers,
    credits.data?.currencies ?? [],
    credits.data?.currency ?? (offers ? "usd" : "eur"),
  );
  const owned = new Set(billing.data?.servers.map((entry) => entry.plan));
  const monthly = t("mobile.server.hosted.monthly");
  const yearly = t("mobile.server.hosted.yearly");
  const periods = useMemo(
    () => [
      { value: "month" as const, label: monthly },
      { value: "year" as const, label: yearly },
    ],
    [monthly, yearly],
  );

  if (catalog.isError && !catalog.data) {
    return (
      <SettingsContent androidHeaderClearAtTop>
        <View className="items-center gap-4 px-4 pt-10">
          <Typography.Paragraph accessibilityRole="alert" align="center" className="text-danger-text">
            {errorMessage(catalog.error, t("mobile.server.hosted.loadFailed"))}
          </Typography.Paragraph>
          <Button size="lg" isDisabled={catalog.isFetching} onPress={() => void catalog.refetch()}>
            <Button.Label className="font-sans font-semibold">{t("common.tryAgain")}</Button.Label>
          </Button>
        </View>
      </SettingsContent>
    );
  }
  const buy = (plan: HostedServerCatalogPlan, planCurrency: BillingCurrency) =>
    checkout.buy(plan, interval, planCurrency);

  return (
    <SettingsContent androidHeaderClearAtTop>
      <CloudServerBackdrop space={0} layer="gradient" />
      <HeaderChoiceMenu
        label={t("mobile.settings.billing.period")}
        choices={periods}
        value={interval}
        onChange={setBillingInterval}
      />
      {checkout.error ? (
        <Typography.Paragraph accessibilityRole="alert" className="px-4 text-danger-text">
          {checkout.error}
        </Typography.Paragraph>
      ) : null}
      <View className="gap-4">
        {catalog.data?.plans.map((plan) => (
          <PlanOffer
            key={plan.id}
            plan={plan}
            interval={interval}
            currency={currency}
            current={owned.has(plan.id)}
            offers={offers}
            pending={checkout.pending === plan.id}
            disabled={checkout.pending !== null}
            onBuy={buy}
          />
        )) ?? <PlanOffersLoading />}
      </View>
      {offers ? (
        <Typography.Paragraph type="body-sm" className="px-1 text-grouped-secondary">
          {t("mobile.settings.offers.serverFooter")}
        </Typography.Paragraph>
      ) : (
        <NoStoreOffersNote />
      )}
      <CloudServerBackdrop space={0} layer="clouds" />
    </SettingsContent>
  );
}

const FACT_WIDTHS = ["w-1/3", "w-2/5", "w-1/2", "w-1/4"] as const;

function PlanOffersLoading() {
  const { t } = useText();
  return (
    <View accessible accessibilityLabel={t("mobile.server.hosted.loading")} className="gap-4">
      {BILLING_PLANS.map((plan) => (
        <OfferCard key={plan.id} highlighted={plan.id === RECOMMENDED_HOSTED_PLAN} glass>
          <Skeleton className="my-1 h-6 w-32 rounded-lg" />
          <Skeleton className="h-4 w-36 rounded-full" />
          <OfferDivider />
          <View className="gap-2.5">
            {FACT_WIDTHS.map((width) => (
              <View key={width} className="h-6 flex-row items-center gap-3">
                <Skeleton className="size-[18px] rounded-full" />
                <Skeleton className={`h-3.5 rounded-full ${width}`} />
              </View>
            ))}
          </View>
          <Skeleton className="h-3 w-3/4 rounded-full" />
        </OfferCard>
      ))}
    </View>
  );
}

function PlanOffer({
  plan,
  interval,
  currency,
  current,
  offers,
  pending,
  disabled,
  onBuy,
}: {
  plan: HostedServerCatalogPlan;
  interval: BillingInterval;
  currency: BillingCurrency;
  current: boolean;
  offers: boolean;
  pending: boolean;
  disabled: boolean;
  onBuy: (plan: HostedServerCatalogPlan, currency: BillingCurrency) => void;
}) {
  const { t, format } = useText();
  const planPrice = usePlanPrice();
  const { prices, currency: priceCurrency } = planPrices(plan, currency);
  const saving = yearlySaving(plan, currency);
  const name = t(HOSTED_PLAN_TEXT[plan.id].name);
  const recommended = plan.id === RECOMMENDED_HOSTED_PLAN;
  const highlight = useOfferHighlightColor();
  return (
    <OfferCard tag={current ? t("mobile.settings.offers.yourPlan") : undefined} highlighted={recommended} glass>
      <OfferTitle
        title={name}
        trailing={recommended ? <OfferBadge label={t("mobile.settings.offers.recommended")} /> : undefined}
      />
      <View className="gap-0.5">
        <Typography.Paragraph weight="semibold">
          {planPrice(prices[interval], priceCurrency, interval)}
        </Typography.Paragraph>
        {interval === "year" && saving > 0 ? (
          <Typography.Paragraph type="body-sm" weight="semibold" style={{ color: highlight }}>
            {t("mobile.settings.offers.save", { percent: format.number(saving / 100, { style: "percent" }) })}
          </Typography.Paragraph>
        ) : null}
      </View>
      <OfferDivider />
      <PlanFactList
        facts={{
          plan: plan.id,
          memberLimit: plan.memberLimit,
          storageGb: plan.diskGb,
          relativeSpeed: plan.relativeSpeed,
        }}
      />
      <Typography.Paragraph type="body-sm" className="text-grouped-secondary">
        {t(HOSTED_PLAN_TEXT[plan.id].summary)}
      </Typography.Paragraph>
      {offers ? (
        <Button
          variant={recommended ? "primary" : "secondary"}
          isDisabled={disabled || plan.soldOut === true}
          accessibilityLabel={pending ? t("mobile.settings.offers.opening") : undefined}
          onPress={() => onBuy(plan, priceCurrency)}
        >
          {pending ? <Spinner size="sm" /> : null}
          <Button.Label className="font-sans font-semibold">
            {plan.soldOut ? t("mobile.server.hosted.soldOut") : t("mobile.settings.offers.get", { plan: name })}
          </Button.Label>
        </Button>
      ) : null}
    </OfferCard>
  );
}

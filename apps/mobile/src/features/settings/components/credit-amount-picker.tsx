import type { BillingCurrency } from "@openbot/contracts/billing";
import {
  CREDIT_POPULAR_INDEX,
  CREDIT_STOP_COUNT,
  type CreditStop,
  creditRegularPrice,
  creditStopAt,
  creditStopPrice,
} from "@openbot/contracts/credits";
import { Button, Spinner, Typography } from "heroui-native";
import { useMemo, useState } from "react";
import { type LayoutChangeEvent, View } from "react-native";
import { CreditAmountSlider } from "@/features/settings/components/credit-amount-slider";
import { CreditStar } from "@/features/settings/components/credit-star";
import { GlowFrame } from "@/features/settings/components/glow-frame";
import { RollingDigits } from "@/features/settings/components/rolling-digits";
import {
  type CreditTierColors,
  creditColorStep,
  creditPackPalette,
  creditsPerUnit,
  formatMinorMoney,
  withAlpha,
} from "@/features/settings/model/credit-pack-look";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";

const AMOUNT_STAR_SIZE = 30;
const AMOUNT_TEXT = { fontSize: 44, lineHeight: 52, fontWeight: "700" } as const;
const PRICE_TEXT = { fontSize: 30, lineHeight: 36, fontWeight: "700" } as const;
const PICKER_RADIUS = 16;

export function CreditAmountPicker({
  currency,
  balance,
  colors,
  offers,
  pending,
  disabled,
  onBuy,
}: {
  currency: BillingCurrency;
  balance: number;
  colors: CreditTierColors;
  offers: boolean;
  pending: boolean;
  disabled: boolean;
  onBuy: (stop: CreditStop) => void;
}) {
  const { t, format } = useText();
  const [index, setIndex] = useState(CREDIT_POPULAR_INDEX);
  const tiers = useMemo(() => [colors.basic, colors.plus, colors.max] as const, [colors]);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const measure = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width !== size.width || height !== size.height) setSize({ width, height });
  };
  const stop = creditStopAt(index, currency);
  const step = creditColorStep(index);
  const palette = creditPackPalette(step, colors);
  const price = formatMinorMoney(format, creditStopPrice(stop, currency), currency);
  const regular = formatMinorMoney(format, creditRegularPrice(stop, currency), currency);
  const amount = format.number(stop.credits);
  const label = t("mobile.settings.credits.amount", { count: stop.credits, amount });
  const lowest = creditStopAt(0, currency);
  const highest = creditStopAt(CREDIT_STOP_COUNT - 1, currency);
  return (
    <View className="gap-4 bg-grouped p-4" style={{ borderRadius: PICKER_RADIUS }} onLayout={measure}>
      <GlowFrame
        step={step}
        tiers={tiers}
        light={colors.light}
        width={size.width}
        height={size.height}
        radius={PICKER_RADIUS}
      />
      <Typography type="body-xs" weight="semibold" className="text-grouped-secondary">
        {t("mobile.settings.offers.chooseAmount")}
      </Typography>
      <View className="gap-2">
        <View className="flex-row items-end gap-2">
          <View className="pb-1.5">
            <CreditStar size={AMOUNT_STAR_SIZE} color={palette.tier} />
          </View>
          <RollingDigits text={amount} style={AMOUNT_TEXT} accessibilityLabel={label} />
          <Typography.Paragraph className="pb-1.5 text-grouped-secondary">
            {t("mobile.settings.offers.creditsUnit")}
          </Typography.Paragraph>
        </View>
        <View className="flex-row flex-wrap items-center gap-2">
          <View
            className="flex-row items-center gap-1 rounded-full px-2.5 py-1"
            style={{ backgroundColor: withAlpha(palette.tier, 0.18) }}
          >
            <Typography type="body-xs" weight="semibold" style={{ color: palette.tier }}>
              {t("mobile.settings.offers.rate", {
                price: formatMinorMoney(format, 100, currency),
                credits: format.number(creditsPerUnit(stop, currency)),
              })}
            </Typography>
            <CreditStar size={11} color={palette.tier} />
          </View>
          {stop.discount > 0 ? (
            <View className="rounded-full bg-success/15 px-2.5 py-1">
              <Typography type="body-xs" weight="bold" className="text-success-text">
                {format.number(-stop.discount / 100, { style: "percent" })}
              </Typography>
            </View>
          ) : null}
        </View>
      </View>
      <View className="gap-1.5">
        <CreditAmountSlider
          value={index}
          maximum={CREDIT_STOP_COUNT - 1}
          color={palette.tier}
          label={t("mobile.settings.offers.chooseAmount")}
          onChange={(value) => {
            if (value === index) return;
            void haptics.selection();
            setIndex(value);
          }}
        />
        <View className="flex-row justify-between">
          <Typography type="body-xs" className="text-grouped-secondary">
            {format.compact(lowest.credits)}
          </Typography>
          <Typography type="body-xs" className="text-grouped-secondary">
            {format.compact(highest.credits)}
          </Typography>
        </View>
      </View>
      <View className="flex-row items-baseline gap-2">
        {stop.discount > 0 ? (
          <Typography.Paragraph
            accessibilityLabel={t("mobile.settings.offers.regularPrice", { price: regular })}
            className="text-grouped-secondary"
            style={{ textDecorationLine: "line-through" }}
          >
            {regular}
          </Typography.Paragraph>
        ) : null}
        <RollingDigits text={price} style={PRICE_TEXT} />
      </View>
      {offers ? (
        <Button
          size="lg"
          isDisabled={disabled}
          accessibilityLabel={t("mobile.settings.offers.buyCredits", { credits: label, price })}
          onPress={() => onBuy(stop)}
        >
          {pending ? <Spinner size="sm" /> : null}
          <Button.Label className="font-sans font-semibold">
            {pending ? t("mobile.settings.offers.opening") : t("mobile.settings.offers.pay", { price })}
          </Button.Label>
        </Button>
      ) : null}
      <Typography.Paragraph type="body-sm" className="text-grouped-secondary">
        {t("mobile.settings.offers.balanceAfter", {
          from: format.number(balance),
          to: format.number(balance + stop.credits),
        })}
      </Typography.Paragraph>
    </View>
  );
}

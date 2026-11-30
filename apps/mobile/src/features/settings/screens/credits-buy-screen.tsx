import type { BillingCurrency } from "@openbot/contracts/billing";
import {
  CREDIT_PACK_INDEXES,
  CREDIT_POPULAR_INDEX,
  type CreditStop,
  creditEstimates,
  creditStopAt,
} from "@openbot/contracts/credits";
import { useFont } from "@shopify/react-native-skia";
import { openBrowserAsync } from "expo-web-browser";
import { Typography } from "heroui-native";
import { useMemo, useState } from "react";
import { View } from "react-native";
import { useCSSVariable } from "uniwind";
import interBold from "@/assets/fonts/inter/Inter-Bold.ttf";
import interExtraBold from "@/assets/fonts/inter/Inter-ExtraBold.ttf";
import { useMobileSession } from "@/features/auth/context/mobile-session-context";
import { createCreditCheckout } from "@/features/settings/api/store-checkout";
import { CreditAmountPicker } from "@/features/settings/components/credit-amount-picker";
import { CreditCurrencyMenu } from "@/features/settings/components/credit-currency-menu";
import { CreditPackCard } from "@/features/settings/components/credit-pack-card";
import { NoStoreOffersNote } from "@/features/settings/components/offer-card";
import { SettingsContent, SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { creditColorStep, creditPackPalette } from "@/features/settings/model/credit-pack-look";
import { useCreditsState } from "@/features/settings/model/credits";
import { offerCurrency, useStoreOffers } from "@/features/settings/model/store-offers";
import { openWebCheckout, useWebCheckout } from "@/features/settings/model/web-checkout";
import { useColumnWidth } from "@/shared/components/adaptive-split";
import { useText } from "@/shared/lib/text";

const STICKER_NUMBER_SIZE = 24;
const STICKER_UNIT_SIZE = 10;
const CONTENT_INSET = 32;
const GRID_GAP = 16;
const MAX_GRID_WIDTH = 520;

export function CreditsBuyScreen() {
  const { t } = useText();
  const offers = useStoreOffers();
  const credits = useCreditsState();
  if (!credits.data) {
    return (
      <SettingsContent>
        <Typography.Paragraph align="center" className="px-4 pt-10 text-text-secondary">
          {credits.isError ? t("mobile.settings.credits.loadFailed") : t("mobile.settings.credits.loading")}
        </Typography.Paragraph>
      </SettingsContent>
    );
  }
  if (!credits.data.available) {
    return (
      <SettingsContent>
        <Typography.Paragraph align="center" className="px-4 pt-10 text-text-secondary">
          {t("mobile.settings.credits.unavailable")}
        </Typography.Paragraph>
      </SettingsContent>
    );
  }
  return (
    <CreditPacks
      offers={offers}
      balance={credits.data.balance}
      currencies={credits.data.currencies}
      defaultCurrency={offerCurrency(offers, credits.data.currencies, credits.data.currency)}
    />
  );
}

function CreditPacks({
  offers,
  balance,
  currencies,
  defaultCurrency,
}: {
  offers: boolean;
  balance: number;
  currencies: readonly BillingCurrency[];
  defaultCurrency: BillingCurrency;
}) {
  const { t } = useText();
  const { session } = useMobileSession();
  const [chosenCurrency, setCurrency] = useState<BillingCurrency | null>(null);
  const currency = chosenCurrency ?? defaultCurrency;
  const checkout = useWebCheckout(t("mobile.settings.offers.checkoutFailed"));
  const columnWidth = useColumnWidth();
  const width = Math.floor((Math.min(MAX_GRID_WIDTH, columnWidth - CONTENT_INSET) - GRID_GAP) / 2);
  const numberFont = useFont(interExtraBold, STICKER_NUMBER_SIZE);
  const unitFont = useFont(interBold, STICKER_UNIT_SIZE);
  const fonts = { number: numberFont, unit: unitFont };
  const [basic, plus, max, light, ink] = useCSSVariable([
    "--openbot-credit-basic",
    "--openbot-credit-plus",
    "--openbot-credit-max",
    "--openbot-credit-card-light",
    "--openbot-credit-card-ink",
  ]);
  const colors = useMemo(
    () => ({ basic: String(basic), plus: String(plus), max: String(max), light: String(light), ink: String(ink) }),
    [basic, plus, max, light, ink],
  );
  const estimates = useMemo(() => creditEstimates(), []);
  const packs = CREDIT_PACK_INDEXES.map((index) => creditStopAt(index, currency));
  const buy = (stop: CreditStop, key = String(stop.index)) => {
    if (!session) return;
    void checkout.run(key, async () =>
      openWebCheckout(await createCreditCheckout(session, { credits: stop.credits, currency })),
    );
  };
  return (
    <SettingsContent>
      <CreditCurrencyMenu currencies={currencies} value={currency} onChange={setCurrency} />
      {checkout.error ? (
        <Typography.Paragraph accessibilityRole="alert" className="px-4 text-danger-text">
          {checkout.error}
        </Typography.Paragraph>
      ) : null}
      <CreditAmountPicker
        currency={currency}
        balance={balance}
        colors={colors}
        offers={offers}
        pending={checkout.pending === "amount"}
        disabled={checkout.pending !== null}
        onBuy={(stop) => buy(stop, "amount")}
      />
      <Typography.Heading type="h4" className="px-1">
        {t("mobile.settings.offers.packsTitle")}
      </Typography.Heading>
      <View className="flex-row flex-wrap justify-between pt-3" style={{ rowGap: 28 }}>
        {packs.map((stop, order) => (
          <CreditPackCard
            key={stop.index}
            stop={stop}
            currency={currency}
            palette={creditPackPalette(creditColorStep(stop.index), colors)}
            width={width}
            order={order}
            popular={stop.index === CREDIT_POPULAR_INDEX}
            offers={offers}
            pending={checkout.pending === String(stop.index)}
            disabled={checkout.pending !== null}
            estimates={estimates}
            fonts={fonts}
            onBuy={buy}
          />
        ))}
      </View>
      {offers && session ? (
        <SettingsSection>
          <SettingsRow
            supportingText={t("mobile.settings.offers.redeemHint")}
            onPress={() => void openBrowserAsync(new URL("/app?billing=credits", session.apiUrl).toString())}
          >
            <Typography.Paragraph>{t("mobile.settings.offers.redeem")}</Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      ) : null}
      {offers ? (
        <Typography.Paragraph type="body-sm" className="px-1 text-grouped-secondary">
          {t("mobile.settings.offers.creditsFooter")}
        </Typography.Paragraph>
      ) : (
        <NoStoreOffersNote />
      )}
    </SettingsContent>
  );
}

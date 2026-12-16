import type { BillingCurrency } from "@openbot/contracts/billing";
import { CREDIT_PACK_INDEXES, CREDIT_POPULAR_INDEX, creditEstimates, creditStopAt } from "@openbot/contracts/credits";
import { useFont } from "@shopify/react-native-skia";
import { Typography } from "heroui-native";
import { useMemo, useState } from "react";
import { View } from "react-native";
import { useCSSVariable } from "uniwind";
import interBold from "@/assets/fonts/inter/Inter-Bold.ttf";
import interExtraBold from "@/assets/fonts/inter/Inter-ExtraBold.ttf";
import { CreditAmountPicker } from "@/features/settings/components/credit-amount-picker";
import { CreditCurrencyMenu } from "@/features/settings/components/credit-currency-menu";
import { CreditPackCard } from "@/features/settings/components/credit-pack-card";
import { NoStoreOffersNote } from "@/features/settings/components/offer-card";
import { SettingsContent } from "@/features/settings/components/settings-content";
import { creditColorStep, creditPackPalette } from "@/features/settings/model/credit-pack-look";
import { useCreditsState } from "@/features/settings/model/credits";
import { localCurrency } from "@/features/settings/model/local-currency";
import { useColumnWidth } from "@/shared/components/adaptive-split";
import { LoadFailedView } from "@/shared/components/states/state-views";
import { useText } from "@/shared/lib/text";

const STICKER_NUMBER_SIZE = 24;
const STICKER_UNIT_SIZE = 10;
const CONTENT_INSET = 32;
const GRID_GAP = 16;
const MAX_GRID_WIDTH = 520;

export function CreditsBuyScreen() {
  const { t } = useText();
  const credits = useCreditsState();
  if (!credits.data) {
    return (
      <SettingsContent>
        {credits.isError ? (
          <LoadFailedView
            title={t("mobile.settings.credits.loadFailed")}
            error={credits.error}
            retrying={credits.isFetching}
            onRetry={() => void credits.refetch()}
          />
        ) : (
          <Typography.Paragraph align="center" className="px-4 pt-10 text-text-secondary">
            {t("mobile.settings.credits.loading")}
          </Typography.Paragraph>
        )}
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
      balance={credits.data.balance}
      currencies={credits.data.currencies}
      defaultCurrency={localCurrency(credits.data.currencies, credits.data.currency)}
    />
  );
}

function CreditPacks({
  balance,
  currencies,
  defaultCurrency,
}: {
  balance: number;
  currencies: readonly BillingCurrency[];
  defaultCurrency: BillingCurrency;
}) {
  const { t } = useText();
  const [chosenCurrency, setCurrency] = useState<BillingCurrency | null>(null);
  const currency = chosenCurrency ?? defaultCurrency;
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
  return (
    <SettingsContent>
      <CreditCurrencyMenu currencies={currencies} value={currency} onChange={setCurrency} />
      <CreditAmountPicker currency={currency} balance={balance} colors={colors} />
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
            estimates={estimates}
            fonts={fonts}
          />
        ))}
      </View>
      <NoStoreOffersNote />
    </SettingsContent>
  );
}

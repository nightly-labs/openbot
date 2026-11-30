import { CREDIT_PACK_INDEXES, type CreditsState, creditStopAt, creditStopPrice } from "@openbot/contracts/credits";
import { router, useFocusEffect } from "expo-router";
import { Button, Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import type { LucideIcon } from "lucide-react-native";
import ArrowLeftRight from "lucide-react-native/icons/arrow-left-right";
import History from "lucide-react-native/icons/history";
import Hourglass from "lucide-react-native/icons/hourglass";
import Sparkles from "lucide-react-native/icons/sparkles";
import { useCallback } from "react";
import { type TextStyle, View } from "react-native";
import { useCSSVariable } from "uniwind";
import { useMobileSession } from "@/features/auth/context/mobile-session-context";
import { CreditCountUp } from "@/features/settings/components/credit-count-up";
import { CreditExpiringText } from "@/features/settings/components/credit-expiring-text";
import { CreditStar } from "@/features/settings/components/credit-star";
import { SettingsContent, SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { type CreditMoveHighlight, useCreditMoveHighlight } from "@/features/settings/model/credit-move-highlight";
import { formatMinorMoney } from "@/features/settings/model/credit-pack-look";
import { useCreditsState } from "@/features/settings/model/credits";
import { offerCurrency, useStoreOffers } from "@/features/settings/model/store-offers";
import { useRefreshedMobileFeature } from "@/shared/lib/mobile-features";
import { useText } from "@/shared/lib/text";

const HIGHLIGHT_MAX_AGE_MS = 5000;
const HERO_STAR_SIZE = 34;
const BALANCE_TEXT: TextStyle = { fontSize: 48, lineHeight: 56, letterSpacing: -1.4, fontVariant: ["tabular-nums"] };

export function CreditsSettingsScreen() {
  const { t, errorMessage } = useText();
  const signedIn = useMobileSession().session !== null;
  const credits = useCreditsState();
  const offers = useStoreOffers();
  const storedHighlight = useCreditMoveHighlight((state) => state.highlight);
  const clearHighlight = useCreditMoveHighlight((state) => state.clear);
  const highlight = storedHighlight && Date.now() - storedHighlight.at < HIGHLIGHT_MAX_AGE_MS ? storedHighlight : null;
  useFocusEffect(
    useCallback(
      () => () => {
        const current = useCreditMoveHighlight.getState().highlight;
        if (current) clearHighlight(current.id);
      },
      [clearHighlight],
    ),
  );
  const { refetch: refetchCredits } = credits;
  useFocusEffect(
    useCallback(() => {
      if (signedIn) void refetchCredits({ cancelRefetch: false });
    }, [refetchCredits, signedIn]),
  );

  if (credits.data?.available === false) {
    return (
      <SettingsContent>
        <Typography.Paragraph align="center" className="px-4 pt-10 text-text-secondary">
          {t("mobile.settings.credits.unavailable")}
        </Typography.Paragraph>
      </SettingsContent>
    );
  }
  if (credits.isError && !credits.data) {
    return (
      <SettingsContent>
        <View className="items-center gap-4 px-4 pt-10">
          <Typography.Paragraph accessibilityRole="alert" align="center" className="text-danger-text">
            {errorMessage(credits.error, t("mobile.settings.credits.loadFailed"))}
          </Typography.Paragraph>
          <Button size="lg" isDisabled={credits.isFetching} onPress={() => void refetchCredits()}>
            <Button.Label className="font-sans font-semibold">{t("common.tryAgain")}</Button.Label>
          </Button>
        </View>
      </SettingsContent>
    );
  }
  if (!credits.data) {
    return (
      <SettingsContent>
        <Typography.Paragraph align="center" className="px-4 pt-10 text-text-secondary">
          {t("mobile.settings.credits.loading")}
        </Typography.Paragraph>
      </SettingsContent>
    );
  }
  const state = credits.data;
  return (
    <SettingsContent>
      <BalanceHero state={state} highlight={highlight} onHighlightDone={clearHighlight} />
      <CreditActions state={state} offers={offers} />
    </SettingsContent>
  );
}

interface HighlightProps {
  highlight: CreditMoveHighlight | null;
  onHighlightDone: (id: number) => void;
}

function BalanceHero({ state, highlight, onHighlightDone }: { state: CreditsState } & HighlightProps) {
  const { t, format } = useText();
  const [warningSoft, warning] = useCSSVariable(["--openbot-warning-soft", "--openbot-warning-text"]);
  const amount = format.number(state.balance);
  return (
    <View className="items-center gap-2 pt-2">
      <View
        accessible
        accessibilityLabel={t("mobile.settings.credits.amount", { count: state.balance, amount })}
        className="flex-row items-center gap-2.5"
      >
        <CreditStar size={HERO_STAR_SIZE} />
        <CreditCountUp
          value={state.balance}
          from={highlight?.personalFrom ?? null}
          highlightId={highlight?.id ?? null}
          className="font-sans font-bold"
          style={BALANCE_TEXT}
          onDone={onHighlightDone}
        />
      </View>
      <Typography.Paragraph className="text-grouped-secondary">
        {state.balance > 0 ? t("mobile.settings.credits.yours") : t("mobile.settings.credits.none")}
      </Typography.Paragraph>
      {state.expiring ? (
        <View
          className="mt-1 flex-row items-center gap-1.5 rounded-full px-3 py-1.5"
          style={{ backgroundColor: String(warningSoft) }}
        >
          <Hourglass color={String(warning)} size={13} strokeWidth={2} />
          <Typography.Paragraph type="body-xs" className="font-medium text-warning-text">
            <CreditExpiringText expiring={state.expiring} />
          </Typography.Paragraph>
        </View>
      ) : null}
    </View>
  );
}

function ActionIcon({ icon: Icon }: { icon: LucideIcon }) {
  const [foreground] = useThemeColor(["foreground"]);
  return (
    <View className="mr-1">
      <Icon color={foreground} size={22} strokeWidth={1.8} />
    </View>
  );
}

function CreditActions({ state, offers }: { state: CreditsState; offers: boolean }) {
  const { t, format } = useText();
  const currency = offerCurrency(offers, state.currencies, state.currency);
  const first = creditStopAt(CREDIT_PACK_INDEXES[0] ?? 0, currency);
  const best = Math.max(...CREDIT_PACK_INDEXES.map((index) => creditStopAt(index, currency).discount));
  const billing = useRefreshedMobileFeature(useMobileSession().session?.apiUrl ?? "", "billing");
  const owned = state.servers.filter((server) => server.role === "owner");
  const onlyServer = owned.length === 1 ? owned[0] : undefined;
  return (
    <SettingsSection footer={t("mobile.settings.credits.footer")}>
      {billing ? (
        <SettingsRow
          leading={<ActionIcon icon={Sparkles} />}
          supportingText={t("mobile.settings.credits.packsHint", {
            price: formatMinorMoney(format, creditStopPrice(first, currency), currency),
            percent: format.number(best / 100, { style: "percent" }),
          })}
          onPress={() => router.push("/settings/credits-buy")}
        >
          <Typography.Paragraph>
            {offers ? t("mobile.settings.billing.offers.credits") : t("mobile.settings.offers.creditPacks")}
          </Typography.Paragraph>
        </SettingsRow>
      ) : null}
      {owned.length > 0 ? (
        <SettingsRow
          leading={<ActionIcon icon={ArrowLeftRight} />}
          supportingText={t("mobile.settings.credits.moveHint")}
          onPress={() =>
            router.push(
              onlyServer
                ? { pathname: "/settings/credits-move", params: { serverId: onlyServer.serverId } }
                : "/settings/credits-move",
            )
          }
        >
          <Typography.Paragraph>{t("mobile.settings.credits.move.title")}</Typography.Paragraph>
        </SettingsRow>
      ) : null}
      <SettingsRow
        leading={<ActionIcon icon={History} />}
        supportingText={t("mobile.settings.credits.historyHint")}
        onPress={() => router.push("/settings/credits-activity")}
      >
        <Typography.Paragraph>{t("mobile.settings.credits.history")}</Typography.Paragraph>
      </SettingsRow>
    </SettingsSection>
  );
}

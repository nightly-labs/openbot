import {
  CREDIT_PACK_INDEXES,
  type CreditsState,
  creditStopAt,
  creditStopPrice,
  creditsMovable,
  primaryCreditServer,
} from "@openbot/contracts/credits";
import { router, useFocusEffect } from "expo-router";
import { Typography } from "heroui-native";
import { useCallback } from "react";
import { type TextStyle, View } from "react-native";
import { useCSSVariable } from "uniwind";
import { useMobileSession } from "@/features/auth/context/mobile-session-context";
import { CreditCountUp } from "@/features/settings/components/credit-count-up";
import { CreditExpiringText } from "@/features/settings/components/credit-expiring-text";
import { CreditRowIcon } from "@/features/settings/components/credit-row-icon";
import { CreditBalancesList, CreditBalancesPreview } from "@/features/settings/components/credit-server-balances";
import { CreditStar } from "@/features/settings/components/credit-star";
import { CreditUseSwitches } from "@/features/settings/components/credit-use-switches";
import { SettingsContent, SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { type CreditMoveHighlight, useCreditMoveHighlight } from "@/features/settings/model/credit-move-highlight";
import { formatMinorMoney } from "@/features/settings/model/credit-pack-look";
import { useCreditsState } from "@/features/settings/model/credits";
import { localCurrency } from "@/features/settings/model/local-currency";
import { LoadFailedView } from "@/shared/components/states/state-views";
import { useRefreshedMobileFeature } from "@/shared/lib/mobile-features";
import { distinctDetail } from "@/shared/lib/save-failure";
import { useText } from "@/shared/lib/text";
import { ArrowLeftRight, History, Hourglass, Sparkles } from "@/shared/ui/icons";

const HIGHLIGHT_MAX_AGE_MS = 5000;
const HERO_STAR_SIZE = 34;
const BALANCE_TEXT: TextStyle = { fontSize: 48, lineHeight: 56, letterSpacing: -1.4, fontVariant: ["tabular-nums"] };

export function CreditsSettingsScreen({ balancesOnly = false }: { balancesOnly?: boolean }) {
  const { t, errorMessage } = useText();
  const signedIn = useMobileSession().session !== null;
  const credits = useCreditsState();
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
        <LoadFailedView
          title={t("mobile.settings.credits.loadFailed")}
          message={distinctDetail(
            errorMessage(credits.error, t("mobile.settings.credits.loadFailed")),
            t("mobile.settings.credits.loadFailed"),
          )}
          error={credits.error}
          retrying={credits.isFetching}
          onRetry={() => void refetchCredits()}
        />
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
  const wallets = [...state.servers].sort((a, b) => b.balance - a.balance);
  if (balancesOnly) return <CreditBalancesList wallets={wallets} />;
  return (
    <SettingsContent>
      <BalanceHero state={state} highlight={highlight} onHighlightDone={clearHighlight} />
      {!primaryCreditServer(state) ? <CreditBalancesPreview wallets={wallets} /> : null}
      <CreditUseSwitches />
      <CreditActions state={state} />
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
  const server = primaryCreditServer(state);
  const balance = server?.balance ?? state.balance;
  const expiring = server ? server.expiring : state.expiring;
  const amount = format.number(balance);
  const label =
    server?.name ??
    (state.servers.some((wallet) => wallet.balance > 0)
      ? t("mobile.settings.credits.yours")
      : balance > 0
        ? null
        : t("mobile.settings.credits.none"));
  return (
    <View className="items-center gap-2 pt-2">
      <View
        accessible
        accessibilityLabel={t("mobile.settings.credits.amount", { count: balance, amount })}
        className="flex-row items-center gap-2.5"
      >
        <CreditStar size={HERO_STAR_SIZE} />
        <CreditCountUp
          value={balance}
          from={(server ? highlight?.serverFrom : highlight?.personalFrom) ?? null}
          highlightId={highlight?.id ?? null}
          className="font-sans font-bold"
          style={BALANCE_TEXT}
          onDone={onHighlightDone}
        />
      </View>
      {label ? <Typography.Paragraph className="text-grouped-secondary">{label}</Typography.Paragraph> : null}
      {expiring ? (
        <View
          className="mt-1 flex-row items-center gap-1.5 rounded-full px-3 py-1.5"
          style={{ backgroundColor: String(warningSoft) }}
        >
          <Hourglass color={String(warning)} size={13} />
          <Typography.Paragraph type="body-xs" className="font-medium text-warning-text">
            <CreditExpiringText expiring={expiring} />
          </Typography.Paragraph>
        </View>
      ) : null}
    </View>
  );
}

function CreditActions({ state }: { state: CreditsState }) {
  const { t, format } = useText();
  const currency = localCurrency(state.currencies, state.currency);
  const first = creditStopAt(CREDIT_PACK_INDEXES[0] ?? 0, currency);
  const best = Math.max(...CREDIT_PACK_INDEXES.map((index) => creditStopAt(index, currency).discount));
  const billing = useRefreshedMobileFeature(useMobileSession().session?.apiUrl ?? "", "billing");
  const movable = creditsMovable(state);
  const owned = state.servers.filter((server) => server.role === "owner" && (server.balance > 0 || movable > 0));
  const onlyServer = owned.length === 1 ? owned[0] : undefined;
  return (
    <SettingsSection footer={t("mobile.settings.credits.footer")}>
      {billing ? (
        <SettingsRow
          leading={<CreditRowIcon icon={Sparkles} />}
          supportingText={t("mobile.settings.credits.packsHint", {
            price: formatMinorMoney(format, creditStopPrice(first, currency), currency),
            percent: format.number(best / 100, { style: "percent" }),
          })}
          onPress={() => router.push("/settings/credits-buy")}
        >
          <Typography.Paragraph>{t("mobile.settings.offers.creditPacks")}</Typography.Paragraph>
        </SettingsRow>
      ) : null}
      {owned.length > 0 ? (
        <SettingsRow
          leading={<CreditRowIcon icon={ArrowLeftRight} />}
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
        leading={<CreditRowIcon icon={History} />}
        supportingText={t("mobile.settings.credits.historyHint")}
        onPress={() => router.push("/settings/credits-activity")}
      >
        <Typography.Paragraph>{t("mobile.settings.credits.history")}</Typography.Paragraph>
      </SettingsRow>
    </SettingsSection>
  );
}

import { hasSingleCreditBalance, primaryCreditServer } from "@openbot/contracts/credits";
import type { Href } from "expo-router";
import { Typography } from "heroui-native";
import { useEffect } from "react";
import { Pressable, View } from "react-native";
import { useCSSVariable } from "uniwind";
import { CreditStar } from "@/features/settings/components/credit-star";
import { serverCreditHint, useCreditsState } from "@/features/settings/model/credits";
import type { MobileServer } from "@/features/workspace/model/workspace-types";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";
import { typeScale } from "@/shared/lib/type-scale";

const CREDITS_FRESH_MS = 30_000;
const SERVER_SHARE_OPACITY = 0.4;
const MIN_SHARE_WIDTH = 6;
const CREDITS_HREF: Href = "/settings/credits";

interface DrawerCreditsProps {
  server: Pick<MobileServer, "id" | "role"> | null;
  open: boolean;
  onNavigate: (href: Href) => void;
}

export function DrawerCredits({ server, open, onNavigate }: DrawerCreditsProps) {
  const text = useText();
  const { t, format } = text;
  const credits = useCreditsState();
  const { refetch, dataUpdatedAt } = credits;
  const fill = String(useCSSVariable("--openbot-credit-star-fill"));
  useEffect(() => {
    if (open && Date.now() - dataUpdatedAt > CREDITS_FRESH_MS) void refetch({ cancelRefetch: false });
  }, [dataUpdatedAt, open, refetch]);
  if (!credits.data?.available) return null;
  const state = credits.data;
  const wallet = server ? state.servers.find((candidate) => candidate.serverId === server.id) : undefined;
  const showsPersonal = !server || server.role === "owner";
  if (!showsPersonal && !wallet) return null;
  const personal = format.number(state.balance);
  const serverAmount = wallet ? format.number(wallet.balance) : "";
  const single = showsPersonal && hasSingleCreditBalance(state) && (!server || Boolean(wallet));
  const balance = primaryCreditServer(state)?.balance ?? state.balance;
  const elsewhere = showsPersonal && !wallet?.balance ? serverCreditHint(state, text) : undefined;
  const accessibilityLabel = single
    ? t("mobile.settings.credits.amount", { count: balance, amount: format.number(balance) })
    : !wallet
      ? t("mobile.server.drawer.credits.labelPersonal", { personal })
      : showsPersonal
        ? t("mobile.server.drawer.credits.label", { personal, server: serverAmount, name: wallet.name })
        : t("mobile.server.drawer.credits.labelServer", { server: serverAmount, name: wallet.name });
  return (
    <View className="ml-3">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={elsewhere ? [accessibilityLabel, elsewhere].join(". ") : accessibilityLabel}
        accessibilityHint={t("mobile.server.drawer.credits.hint")}
        className="pt-3 pb-1"
        hitSlop={4}
        style={({ pressed }) => ({ opacity: pressed ? 0.58 : 1 })}
        onPress={() => {
          void haptics.impact("soft");
          onNavigate(CREDITS_HREF);
        }}
      >
        <View className="h-1.5 flex-row gap-0.5 overflow-hidden rounded-full bg-control-active">
          {showsPersonal && state.balance > 0 ? (
            <View
              className="rounded-full"
              style={{ flex: state.balance, minWidth: MIN_SHARE_WIDTH, backgroundColor: fill }}
            />
          ) : null}
          {wallet && wallet.balance > 0 ? (
            <View
              className="rounded-full"
              style={{
                flex: wallet.balance,
                minWidth: MIN_SHARE_WIDTH,
                backgroundColor: fill,
                opacity: showsPersonal && !single ? SERVER_SHARE_OPACITY : 1,
              }}
            />
          ) : null}
        </View>
        <View className="mt-2 flex-row items-center gap-1.5">
          <CreditStar size={14} />
          {showsPersonal ? (
            <Typography.Paragraph className="font-medium" numberOfLines={1} style={typeScale.small}>
              {single ? accessibilityLabel : t("mobile.server.drawer.credits.yours", { amount: personal })}
            </Typography.Paragraph>
          ) : null}
          {wallet && !single ? (
            <Typography.Paragraph
              className={showsPersonal ? "ml-auto min-w-0 shrink text-text-secondary" : "min-w-0 shrink font-medium"}
              numberOfLines={1}
              style={typeScale.small}
            >
              {t("mobile.server.drawer.credits.server", { amount: serverAmount })}
            </Typography.Paragraph>
          ) : null}
        </View>
        {elsewhere ? (
          <Typography.Paragraph className="mt-1 text-text-secondary" numberOfLines={2} style={typeScale.small}>
            {elsewhere}
          </Typography.Paragraph>
        ) : null}
      </Pressable>
    </View>
  );
}

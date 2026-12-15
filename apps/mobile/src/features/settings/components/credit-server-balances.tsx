import type { CreditServerWallet } from "@openbot/contracts/credits";
import { router } from "expo-router";
import { Stack } from "expo-router/stack";
import { Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import { useState } from "react";
import { CreditServerRow } from "@/features/settings/components/credit-server-picker";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { isAndroid } from "@/shared/lib/platform";
import { useText } from "@/shared/lib/text";

const PREVIEW_LIMIT = 3;

interface CreditBalancesProps {
  wallets: readonly CreditServerWallet[];
}

export function CreditBalancesPreview({ wallets }: CreditBalancesProps) {
  const { t } = useText();
  const funded = wallets.filter((wallet) => wallet.balance > 0);
  if (!funded.length) return null;
  return (
    <SettingsSection title={t("mobile.settings.credits.balances")}>
      {funded.slice(0, PREVIEW_LIMIT).map((wallet) => (
        <CreditServerRow key={wallet.serverId} wallet={wallet} action="switch" />
      ))}
      {wallets.length > PREVIEW_LIMIT ? (
        <SettingsRow onPress={() => router.push("/settings/credits-balances")}>
          <Typography.Paragraph>{t("mobile.settings.credits.viewAll")}</Typography.Paragraph>
        </SettingsRow>
      ) : null}
    </SettingsSection>
  );
}

export function CreditBalancesList({ wallets }: CreditBalancesProps) {
  const { t } = useText();
  const [foreground, muted] = useThemeColor(["foreground", "muted"]);
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const shown = wallets.filter((wallet) => wallet.name.toLowerCase().includes(query));
  return (
    <SettingsContent androidNativeHeader>
      <Stack.SearchBar
        placeholder={t("mobile.settings.credits.search")}
        autoCapitalize="none"
        hideWhenScrolling={false}
        hideNavigationBar={false}
        {...(isAndroid
          ? { headerIconColor: String(foreground), textColor: String(foreground), hintTextColor: String(muted) }
          : {})}
        onChangeText={(event) => setSearch(event.nativeEvent.text)}
        onCancelButtonPress={() => setSearch("")}
        onClose={() => setSearch("")}
      />
      {shown.length > 0 ? (
        <SettingsSection>
          {shown.map((wallet) => (
            <CreditServerRow key={wallet.serverId} wallet={wallet} action="switch" />
          ))}
        </SettingsSection>
      ) : (
        <SettingsNote>{t("mobile.settings.credits.noMatches")}</SettingsNote>
      )}
    </SettingsContent>
  );
}

import { matchingSourceKeys } from "@openbot/i18n/source";
import { router } from "expo-router";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import { currentText } from "@/shared/lib/text";

const PROVIDER_SETUP_KEYS: ReadonlySet<string> = new Set([
  "error.provider.codexMissing",
  "error.provider.claudeMissing",
  "error.provider.grokMissing",
  "error.provider.opencodeMissing",
  "error.provider.antigravityMissing",
  "error.provider.cursorMissing",
  "error.provider.clineMissing",
  "error.provider.kimiMissing",
  "error.provider.hermesMissing",
  "error.provider.nativeMissing",
  "error.provider.off",
  "error.agent.noStartingModelInSettings",
  "error.agent.noStartingModel",
]);

function needsProviderSetup(error: unknown): boolean {
  return error instanceof Error && matchingSourceKeys(error.message).some((key) => PROVIDER_SETUP_KEYS.has(key));
}

export function showProviderSetupFailure(error: unknown, serverId: string, canManageProviders: boolean): boolean {
  if (!needsProviderSetup(error)) return false;
  const { t } = currentText();
  showFailureAlert(
    error,
    "provider",
    t("mobile.agent.add.providerSetupTitle"),
    t(canManageProviders ? "mobile.agent.add.providerSetupManage" : "mobile.agent.add.providerSetupAsk"),
    canManageProviders
      ? [
          {
            text: t("mobile.agent.add.openProviders"),
            onPress: () => router.push({ pathname: "/server-settings/providers", params: { serverId } }),
          },
          { text: t("common.cancel"), style: "cancel" },
        ]
      : undefined,
  );
  return true;
}

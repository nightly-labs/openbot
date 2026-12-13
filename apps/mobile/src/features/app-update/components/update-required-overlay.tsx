import { isBelowMinimumVersion } from "@openbot/contracts/app-minimum-version";
import { Typography } from "heroui-native";
import CircleArrowUp from "lucide-react-native/icons/circle-arrow-up";
import { useState } from "react";
import { openStorePage } from "@/features/app-update/model/app-update";
import { useMobileSession } from "@/features/auth/context/mobile-session-context";
import { BlockingOverlay, BlockingSheet } from "@/shared/components/states/blocking-sheet";
import { currentAppVersion, useMinimumAppVersion, useMobileFeaturesRefresh } from "@/shared/lib/mobile-features";
import { useText } from "@/shared/lib/text";

export function UpdateRequiredOverlay() {
  const { session } = useMobileSession();
  const apiUrl = session?.apiUrl ?? null;
  const minimum = useMinimumAppVersion(apiUrl ?? "");
  const current = currentAppVersion();

  useMobileFeaturesRefresh(apiUrl, { onAppActive: true });

  if (!apiUrl || !current || !minimum || !isBelowMinimumVersion(current, minimum)) return null;
  return (
    <BlockingOverlay>
      <UpdateRequiredSheet version={current} minimum={minimum} />
    </BlockingOverlay>
  );
}

function UpdateRequiredSheet({ version, minimum }: { version: string; minimum: string }) {
  const { t } = useText();
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  async function update() {
    setBusy(true);
    setFailed(false);
    try {
      await openStorePage();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <BlockingSheet
      icon={CircleArrowUp}
      title={t("mobile.app.update.requiredTitle")}
      message={t("mobile.app.update.requiredBody", { version, minimum })}
      detail={
        failed ? (
          <Typography.Paragraph accessibilityLiveRegion="polite" className="mt-2 text-danger-text">
            {t("mobile.app.update.storeFailed")}
          </Typography.Paragraph>
        ) : undefined
      }
      actionLabel={t("mobile.app.update.install")}
      onAction={() => void update()}
      busy={busy}
      backdrop="canvas"
    />
  );
}

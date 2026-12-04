import type { MobileTextKey } from "@openbot/i18n/mobile";
import { useEffect } from "react";
import { useUniwind } from "uniwind";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import { SettingsContent, SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { SettingsSwitch } from "@/features/settings/components/settings-controls";
import { useText } from "@/shared/lib/text";
import {
  loadQuickActionChoice,
  QUICK_ACTION_KINDS,
  QUICK_ACTION_LIMIT,
  type QuickActionKind,
  saveQuickActionKind,
  useQuickActionChoice,
} from "../model/quick-action-choice";

const LABELS = {
  latestChat: "mobile.settings.quickActions.latestChat",
  secondChat: "mobile.settings.quickActions.secondChat",
  schedule: "mobile.app.route.schedule",
  search: "mobile.app.quickAction.search",
  share: "mobile.app.quickAction.share",
  support: "mobile.app.quickAction.support",
} as const satisfies Record<QuickActionKind, MobileTextKey>;

export function QuickActionsSettingsScreen() {
  const { t } = useText();
  const { theme } = useUniwind();
  const kinds = useQuickActionChoice((state) => state.kinds);
  useEffect(() => {
    loadQuickActionChoice();
  }, []);
  const full = (kinds?.length ?? 0) >= QUICK_ACTION_LIMIT;
  function save(kind: QuickActionKind, enabled: boolean) {
    void saveQuickActionKind(kind, enabled).catch((error: unknown) => {
      showFailureAlert(error, "settings", t("mobile.settings.saveFailed"));
    });
  }
  return (
    <SettingsContent>
      <SettingsSection footer={t("mobile.settings.quickActions.footer", { count: QUICK_ACTION_LIMIT })}>
        {QUICK_ACTION_KINDS.map((kind) => {
          const on = kinds?.includes(kind) ?? false;
          return (
            <SettingsRow key={kind}>
              <SettingsSwitch
                value={on}
                disabled={!kinds || (!on && full)}
                label={t(LABELS[kind])}
                dark={theme === "dark"}
                onValueChange={(enabled) => save(kind, enabled)}
              />
            </SettingsRow>
          );
        })}
      </SettingsSection>
    </SettingsContent>
  );
}

import type { BillingServerPlan, BillingSubscriptionStatus } from "@openbot/contracts/billing";
import type { MobileTextKey } from "@openbot/i18n/mobile";
import { Chip } from "heroui-native";
import { useText } from "@/shared/lib/text";

const STATUS_CHIP = {
  active: null,
  trialing: { text: "mobile.settings.billing.status.trialing", color: "accent" },
  past_due: { text: "mobile.settings.billing.status.pastDue", color: "danger" },
  unpaid: { text: "mobile.settings.billing.status.unpaid", color: "danger" },
  canceled: null,
  incomplete: null,
  incomplete_expired: null,
  paused: { text: "mobile.settings.billing.status.paused", color: "warning" },
} as const satisfies Record<
  BillingSubscriptionStatus,
  { text: MobileTextKey; color: "accent" | "danger" | "warning" } | null
>;

export function BillingStatusChip({ plan }: { plan: BillingServerPlan }) {
  const { t } = useText();
  const chip = STATUS_CHIP[plan.status];
  if (!chip) return null;
  return (
    <Chip size="sm" variant="soft" color={chip.color} accessibilityRole="text">
      <Chip.Label>{t(chip.text)}</Chip.Label>
    </Chip>
  );
}

export function usePlanPrice() {
  const { t, format } = useText();
  return (amount: number, currency: string, interval: BillingServerPlan["interval"]) => {
    const price = format.number(amount / 100, { style: "currency", currency: currency.toUpperCase() });
    return interval === "year"
      ? t("mobile.settings.billing.pricePerYear", { price })
      : t("mobile.settings.billing.pricePerMonth", { price });
  };
}

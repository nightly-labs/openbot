import type { CreditExpiring } from "@openbot/contracts/credits";
import { useText } from "@/shared/lib/text";

const LONG_DATE = { dateStyle: "long" } as const satisfies Intl.DateTimeFormatOptions;

export function CreditExpiringText({ expiring }: { expiring: CreditExpiring }) {
  const { t, format } = useText();
  return t("mobile.settings.credits.expiring", {
    count: expiring.credits,
    amount: format.number(expiring.credits),
    date: format.date(new Date(expiring.expiresAt), LONG_DATE),
  });
}

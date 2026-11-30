import type { BillingCurrency } from "@openbot/contracts/billing";
import { useMemo } from "react";
import { HeaderChoiceMenu } from "@/features/settings/components/header-choice-menu";
import { useText } from "@/shared/lib/text";

export function CreditCurrencyMenu({
  currencies,
  value,
  onChange,
}: {
  currencies: readonly BillingCurrency[];
  value: BillingCurrency;
  onChange: (currency: BillingCurrency) => void;
}) {
  const { t } = useText();
  const choices = useMemo(
    () => currencies.map((currency) => ({ value: currency, label: currency.toUpperCase() })),
    [currencies],
  );
  return (
    <HeaderChoiceMenu
      label={t("mobile.settings.offers.currency")}
      choices={choices}
      value={value}
      onChange={onChange}
    />
  );
}

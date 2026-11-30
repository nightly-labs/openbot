import { BILLING_CURRENCIES, type BillingCurrency } from "@openbot/contracts/billing";
import { isOneOf } from "@openbot/contracts/runtime-values";
import { useQuery } from "@tanstack/react-query";
import { type NativeModule, requireOptionalNativeModule } from "expo";
import { getLocales } from "expo-localization";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { devStorefrontCountry } from "@/shared/lib/dev-feature-overrides";

declare class StorefrontModule extends NativeModule {
  getCountryCode(): Promise<string | null>;
}

const native = requireOptionalNativeModule<StorefrontModule>("OpenBotStorefront");

const WEB_OFFER_STOREFRONTS: ReadonlySet<string> = new Set(["USA"]);
const WEB_OFFER_CURRENCY: BillingCurrency = "usd";
const STOREFRONT_FRESH_MS = 5 * 60_000;

async function readStorefrontCountry(): Promise<string | null> {
  const override = devStorefrontCountry();
  if (override !== null) return override;
  if (!native) return null;
  try {
    return await native.getCountryCode();
  } catch {
    return null;
  }
}

export function useStoreOffers(): boolean {
  const storefront = useQuery({
    queryKey: queryKeys.storefront(),
    queryFn: readStorefrontCountry,
    staleTime: STOREFRONT_FRESH_MS,
  });
  return typeof storefront.data === "string" && WEB_OFFER_STOREFRONTS.has(storefront.data);
}

export function offerCurrency(
  offers: boolean,
  allowed: readonly BillingCurrency[],
  fallback: BillingCurrency,
): BillingCurrency {
  if (offers) return allowed.includes(WEB_OFFER_CURRENCY) ? WEB_OFFER_CURRENCY : fallback;
  const local = getLocales()[0]?.currencyCode?.toLowerCase();
  return isOneOf(BILLING_CURRENCIES, local) && allowed.includes(local) ? local : fallback;
}

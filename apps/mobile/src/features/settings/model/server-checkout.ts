import type { BillingCurrency, BillingPlanId } from "@openbot/contracts/billing";
import type { HostedServerCatalogPlan } from "@openbot/contracts/hosted-servers";
import { skipToken, useQuery } from "@tanstack/react-query";
import { MobileSessionExpiredError } from "@/features/auth/api/mobile-auth";
import { useMobileSession, useQueryScope } from "@/features/auth/context/mobile-session-context";
import { hostedServerCalls } from "@/features/servers/api/hosted-servers";
import { queryKeys } from "@/features/workspace/model/query-keys";

export const RECOMMENDED_HOSTED_PLAN: BillingPlanId = "standard";

export function useHostedServerCatalog() {
  const { session, handleSessionError } = useMobileSession();
  const queryScope = useQueryScope();
  return useQuery({
    queryKey: queryKeys.hostedServerCatalog(queryScope),
    queryFn: session
      ? async () => {
          try {
            return await hostedServerCalls(session).plans();
          } catch (error) {
            handleSessionError(error, session);
            throw error;
          }
        }
      : skipToken,
    retry: (count, error) => !(error instanceof MobileSessionExpiredError) && count < 2,
  });
}

export function planPrices(plan: HostedServerCatalogPlan, currency: BillingCurrency) {
  const prices = plan.prices[currency];
  return prices ? { prices, currency } : { prices: plan.prices.usd, currency: "usd" as const };
}

export function yearlySaving(plan: HostedServerCatalogPlan, currency: BillingCurrency): number {
  const { prices } = planPrices(plan, currency);
  return Math.round((1 - prices.year / (prices.month * 12)) * 100);
}

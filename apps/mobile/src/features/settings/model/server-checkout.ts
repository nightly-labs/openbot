import type { BillingCurrency, BillingInterval, BillingPlanId } from "@openbot/contracts/billing";
import type { HostedServerCatalogPlan, HostedServerEntryPoint } from "@openbot/contracts/hosted-servers";
import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Crypto from "expo-crypto";
import { router } from "expo-router";
import { MobileSessionExpiredError } from "@/features/auth/api/mobile-auth";
import { useMobileSession, useQueryScope } from "@/features/auth/context/mobile-session-context";
import { hostedServerCalls } from "@/features/servers/api/hosted-servers";
import { rememberHostedServer } from "@/features/servers/model/hosted-server-availability";
import { createHostedServerCheckout } from "@/features/settings/api/store-checkout";
import { openWebCheckout, useWebCheckout } from "@/features/settings/model/web-checkout";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { useText } from "@/shared/lib/text";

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

export function useServerPlanCheckout(entryPoint: HostedServerEntryPoint) {
  const { t } = useText();
  const { session } = useMobileSession();
  const queryClient = useQueryClient();
  const queryScope = useQueryScope();
  const checkout = useWebCheckout(t("mobile.settings.offers.checkoutFailed"));
  const buy = (plan: HostedServerCatalogPlan, interval: BillingInterval, currency: BillingCurrency) => {
    if (!session) return;
    void checkout.run(plan.id, async () => {
      const result = await createHostedServerCheckout(session, {
        name: t("mobile.server.hosted.defaultName"),
        plan: plan.id,
        interval,
        currency: planPrices(plan, currency).currency,
        requestId: Crypto.randomUUID(),
        entryPoint,
      });
      rememberHostedServer(result.server);
      void queryClient.invalidateQueries({ queryKey: queryKeys.hostedServerPlans(queryScope) });
      if (result.checkoutUrl) await openWebCheckout(result.checkoutUrl);
      router.push({ pathname: "/hosted-server/setup", params: { serverId: result.server.serverId } });
    });
  };
  return { buy, pending: checkout.pending, error: checkout.error };
}

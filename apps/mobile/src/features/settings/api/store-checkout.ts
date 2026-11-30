import {
  type BillingCurrency,
  type BillingInterval,
  type BillingPlanId,
  isStripeCheckoutUrl,
} from "@openbot/contracts/billing";
import {
  type HostedServerCheckout,
  type HostedServerEntryPoint,
  parseHostedServerCheckout,
} from "@openbot/contracts/hosted-servers";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { type MobileSession, requestMobileAccount } from "@/features/auth/api/mobile-auth";
import { currentText } from "@/shared/lib/text";

const CHECKOUT_TIMEOUT_MS = 30_000;

function parseCheckoutUrl(value: unknown): string | null {
  return isDynamicRecord(value) && isStripeCheckoutUrl(value.url) ? value.url : null;
}

export function createCreditCheckout(
  session: MobileSession,
  request: { credits: number; currency: BillingCurrency },
): Promise<string> {
  return requestMobileAccount(
    session,
    "/v1/me/credits/checkout",
    { method: "POST", body: JSON.stringify(request) },
    parseCheckoutUrl,
    currentText().t("mobile.settings.offers.checkoutFailed"),
    CHECKOUT_TIMEOUT_MS,
  );
}

export function createHostedServerCheckout(
  session: MobileSession,
  order: {
    name: string;
    plan: BillingPlanId;
    interval: BillingInterval;
    currency: BillingCurrency;
    requestId: string;
    entryPoint: HostedServerEntryPoint;
  },
): Promise<HostedServerCheckout> {
  const { requestId, ...body } = order;
  return requestMobileAccount(
    session,
    "/v2/hosting/servers/",
    {
      method: "POST",
      headers: { "Idempotency-Key": requestId },
      body: JSON.stringify(body),
    },
    parseHostedServerCheckout,
    currentText().t("mobile.settings.offers.checkoutFailed"),
    CHECKOUT_TIMEOUT_MS,
  );
}

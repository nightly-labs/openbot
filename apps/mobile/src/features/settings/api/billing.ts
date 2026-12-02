import { type BillingState, parseBillingState } from "@openbot/contracts/billing";
import { type MobileSession, requestMobileAccount } from "@/features/auth/api/mobile-auth";
import { mockBillingState } from "@/features/settings/api/server-plan-mock";
import { devMockServerPlan } from "@/shared/lib/dev-feature-overrides";
import { currentText } from "@/shared/lib/text";

export async function readBillingState(session: MobileSession): Promise<BillingState> {
  const state = await requestMobileAccount(
    session,
    "/v1/me/billing/",
    {},
    parseBillingState,
    currentText().t("mobile.settings.billing.loadFailed"),
  );
  const mockPlan = devMockServerPlan();
  return mockPlan ? mockBillingState(mockPlan, state) : state;
}

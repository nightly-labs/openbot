import { agentProviderName, isAgentProvider } from "@openbot/contracts/agent-providers";
import { classifyFailure } from "@openbot/telemetry";
import { toast } from "@openbot/ui";
import { accountCodeSignInOffered, type ProviderAccountActions } from "@openbot/ui/components/provider-accounts";
import { currentText } from "@openbot/ui/text";
import { createEffect, createMemo } from "solid-js";

const ACCOUNT_SIGN_IN_FAILED = "_account_sign_in_failed";

export function createAccountSignInFailureToast(
  scope: () => string | undefined,
  actions: () => ProviderAccountActions | undefined,
) {
  const ids = new Set<string>();
  createEffect(createMemo(scope), () => {
    return () => {
      for (const id of ids) toast.dismiss(id);
      ids.clear();
    };
  });

  return (code: string, message: string): boolean => {
    if (!code.endsWith(ACCOUNT_SIGN_IN_FAILED)) return false;
    const provider = code.slice(0, -ACCOUNT_SIGN_IN_FAILED.length);
    if (!isAgentProvider(provider)) return false;

    const { t, errorMessage } = currentText();
    const name = agentProviderName(provider);
    const fallback = t("error.provider.hostSignInEnded", { provider: name });
    const reason = message === name ? fallback : errorMessage(message, fallback);
    const action = t("provider.account.addWithCode");
    const offerCode = accountCodeSignInOffered(provider, actions()) && !reason.includes(action);
    ids.add(code);
    toast.error(t("app.provider.connectFailed", { name }), {
      id: code,
      description: offerCode ? `${reason} ${t("provider.account.retryWithCode", { action })}` : reason,
      duration: Number.POSITIVE_INFINITY,
      report: { operation: "provider", source: "provider", cause_code: classifyFailure(message) },
    });
    return true;
  };
}

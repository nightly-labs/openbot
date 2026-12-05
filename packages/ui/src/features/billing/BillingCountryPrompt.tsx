import type { BillingDetails } from "@openbot/contracts/billing-details";
import { ConfirmDialog, CreditCard } from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createSignal, onCleanup, Show } from "solid-js";
import { useText } from "../../text";
import {
  type BillingDetailsCalls,
  type BillingDetailsDraft,
  BillingDetailsFields,
  billingDetailsDraft,
  billingDetailsRequest,
  saveBillingDetails,
} from "./BillingDetailsFields";

interface BillingCountryRequest {
  calls: BillingDetailsCalls;
  saved: BillingDetails;
  draft: BillingDetailsDraft;
  continueToPayment: () => Promise<void>;
}

export function createBillingCountryGate() {
  const [request, setRequest] = createSignal<BillingCountryRequest | null>(null);
  let checking = false;
  async function beforePayment(
    calls: BillingDetailsCalls | undefined,
    continueToPayment: () => Promise<void>,
  ): Promise<void> {
    if (checking || request()) return;
    checking = true;
    const saved = calls ? await calls.getDetails().catch(() => null) : null;
    checking = false;
    if (!calls || !saved || saved.country) return continueToPayment();
    setRequest({ calls, saved, draft: billingDetailsDraft(saved), continueToPayment });
  }
  return { request, setRequest, beforePayment };
}

export type BillingCountryGate = ReturnType<typeof createBillingCountryGate>;

export function BillingCountryPrompt(props: { gate: BillingCountryGate }): JSX.Element {
  const { t, errorMessage } = useText();
  const [error, setError] = createSignal<string | null>(null);
  const close = () => {
    setError(null);
    props.gate.setRequest(null);
  };
  onCleanup(close);
  const edit = (draft: BillingDetailsDraft) => {
    const current = props.gate.request();
    if (!current) return;
    setError(null);
    props.gate.setRequest({ ...current, draft });
  };
  async function confirm(): Promise<void> {
    const current = props.gate.request();
    if (!current) return;
    if (!billingDetailsRequest(current.draft)) {
      if (current.draft.country === null) setError(t("billing.details.countryMissing"));
      return;
    }
    try {
      await saveBillingDetails(current.calls, current.saved, current.draft);
    } catch (failure) {
      setError(errorMessage(failure, t("billing.details.saveFailed")));
      return;
    }
    await current.continueToPayment();
    close();
  }
  return (
    <Show when={props.gate.request()}>
      {(current) => (
        <ConfirmDialog
          open
          tone="default"
          icon={<CreditCard />}
          title={t("billing.countryPrompt.title")}
          description={t("billing.countryPrompt.description")}
          confirmLabel={t("common.continue")}
          error={error() ?? undefined}
          onCancel={close}
          onConfirm={confirm}
        >
          <BillingDetailsFields value={current().draft} onChange={edit} />
        </ConfirmDialog>
      )}
    </Show>
  );
}

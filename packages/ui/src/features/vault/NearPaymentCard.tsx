import { NEAR_RULE_DAILY_USD, type NearPendingPayment, type NearWalletStatus } from "@openbot/contracts/ipc";
import { classifyFailure } from "@openbot/telemetry";
import { Button, toast } from "@openbot/ui";
import { createSignal, Show } from "solid-js";
import { useText } from "../../text";
import { createAnswerHold, type HoldAnswer } from "../conversation/answer-hold";
import { ResultWave } from "../conversation/ResultWave";
import { type AnswerStep, answerTransition } from "../conversation/result-waves";
import { UiBlockCard } from "../conversation/ui-blocks/UiBlockCard";
import { NearDomainDialog } from "./near-wallet-dialogs";
import { type NearWalletActions, SiteIcon } from "./near-wallet-parts";

export interface NearPaymentCardProps {
  payment: NearPendingPayment;
  status: NearWalletStatus;
  actions: NearWalletActions;
  onApprove: () => Promise<boolean>;
  onReject: () => Promise<boolean>;
  onHold?: HoldAnswer;
}

export function NearPaymentCard(props: NearPaymentCardProps) {
  const { t, errorMessage } = useText();
  const [submitting, setSubmitting] = createSignal(false);
  const [allowing, setAllowing] = createSignal(false);
  const hold = createAnswerHold(() => props.onHold);
  const waiting = () => {
    const signing = props.status.signing;
    if (!signing) return false;
    return signing.requestId === props.payment.requestId || signing.action === "auto-pay";
  };
  const canAllow = () => {
    const amountUsd = props.payment.amountUsd;
    if (props.payment.overLimit || amountUsd === null) return false;
    return amountUsd <= (NEAR_RULE_DAILY_USD.at(-1) ?? 0);
  };
  const allowed = (status: NearWalletStatus, dailyUsd: number) =>
    status.rules.some(
      (rule) =>
        rule.domain === props.payment.domain &&
        rule.dailyUsd === dailyUsd &&
        rule.recipients.includes(props.payment.recipient),
    );
  const subtitle = () =>
    [props.payment.domain, props.payment.reason, props.payment.overLimit && t("vault.near.overLimit")]
      .filter(Boolean)
      .join(" · ");

  async function answer(vote: () => Promise<boolean>, step: Exclude<AnswerStep, "pending">) {
    if (submitting()) return;
    setSubmitting(true);
    hold.begin();
    try {
      if (await vote()) {
        hold.answered(step);
        return;
      }
      setSubmitting(false);
      hold.release();
    } catch (error) {
      toast.error(errorMessage(error, t("prompt.approval.answerFailed")), {
        report: { operation: "turn", source: "system", cause_code: classifyFailure(error) },
      });
      setSubmitting(false);
      hold.release();
    }
  }

  async function allow(dailyUsd: number): Promise<NearWalletStatus> {
    const status = await props.actions.allowPayment({ requestId: props.payment.requestId, dailyUsd });
    if (status.error === null && allowed(status, dailyUsd)) void answer(props.onApprove, "accepted");
    return status;
  }

  const icon = () => <SiteIcon domain={props.payment.domain} class="ui-block-icon" />;
  const signingButtons = () => (
    <>
      <Button type="button" variant="secondary" size="sm" onClick={() => void props.actions.cancelSigning()}>
        {t("common.cancel")}
      </Button>
      <Button type="button" size="sm" onClick={() => void props.actions.openSigning()}>
        {t("vault.near.openAgain")}
      </Button>
    </>
  );
  const buttons = () => (
    <Show when={!waiting()} fallback={signingButtons()}>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        disabled={submitting()}
        onClick={() => void answer(props.onReject, "declined")}
      >
        {t("vault.near.reject")}
      </Button>
      <Show when={canAllow()}>
        <Button type="button" variant="secondary" size="sm" disabled={submitting()} onClick={() => setAllowing(true)}>
          {t("prompt.approval.alwaysAllow")}
        </Button>
      </Show>
      <Button type="button" size="sm" disabled={submitting()} onClick={() => void answer(props.onApprove, "accepted")}>
        {t("vault.near.approve")}
      </Button>
    </Show>
  );

  const title = () => t("vault.near.payment", { amount: props.payment.amount, symbol: props.payment.symbol });
  const pendingCard = () => (
    <UiBlockCard
      class="near-chat-card"
      status="pending"
      icon={icon()}
      title={title()}
      subtitle={subtitle()}
      busy={submitting() && !waiting()}
      waiting={waiting()}
      waitingLabel={t("vault.near.waitingShort")}
      inlineActions
      actions={buttons()}
    />
  );
  const answeredCard = (accepted: boolean) => (
    <UiBlockCard
      class="near-chat-card"
      status={accepted ? "answered" : "closed"}
      outcome={t(accepted ? "vault.near.approved" : "vault.near.rejected")}
      outcomeBadge
      icon={icon()}
      title={title()}
      subtitle={subtitle()}
    />
  );
  const card = (step: () => AnswerStep) => {
    const answered = () => answeredCard(step() === "accepted");
    return (
      <Show when={step() === "pending"} fallback={answered()}>
        {pendingCard()}
      </Show>
    );
  };

  return (
    <>
      <ResultWave step={hold.step()} transition={answerTransition} render={card} onSettle={hold.settle} />
      <Show when={allowing()}>
        <NearDomainDialog
          status={props.status}
          actions={props.actions}
          mode="always"
          domain={props.payment.domain}
          min={props.payment.amountUsd ?? 0}
          onClose={() => setAllowing(false)}
          onSave={allow}
        />
      </Show>
    </>
  );
}

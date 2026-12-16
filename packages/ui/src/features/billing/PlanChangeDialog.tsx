import {
  BILLING_PLANS,
  type BillingCurrency,
  type BillingPlanChangePreview,
  type BillingPlanId,
  type BillingServerPlan,
  type BillingStorageTier,
  serverStorageGb,
  storageTierGb,
} from "@openbot/contracts/billing";
import {
  Alert,
  AlertContent,
  AlertDescription,
  AlertIcon,
  AlertTitle,
  Button,
  Check,
  Circle,
  Dialog,
  Heading,
  IconButton,
  LoaderCircle,
  OctagonX,
  Text,
  X,
} from "@openbot/ui";
import { createStore, For, Match, Show, Switch } from "solid-js";
import { useText } from "../../text";
import {
  type HostedCurrency,
  type HostedPlanAction,
  type HostedServerPlan,
  HostedServerPlans,
} from "../servers/HostedServerPricing";
import type { BillingStore } from "./billing-store";

const PLAN_NAMES = {
  starter: "billing.plan.starter",
  standard: "billing.plan.standard",
  pro: "billing.plan.pro",
} as const;

const HOSTED_CURRENCY: Record<BillingCurrency, HostedCurrency> = { eur: "EUR", usd: "USD", pln: "PLN", brl: "BRL" };

const PLAN_RANK: Record<BillingPlanId, number> = { starter: 0, standard: 1, pro: 2 };

type Step = "plans" | "confirm" | "done" | "move" | "moving";

export type PlanMoveProgress = "waiting" | "save" | "copy" | "done";

const MOVE_STEPS = [
  { progress: "waiting", text: "billing.planChange.moveWaiting" },
  { progress: "save", text: "server.hosted.detail.start.moveSave" },
  { progress: "copy", text: "server.hosted.detail.start.moveCopy" },
] as const;

const MOVE_ORDER: Record<PlanMoveProgress, number> = { waiting: 0, save: 1, copy: 2, done: 3 };

interface PlanChangeState {
  step: Step;
  pendingPlan: BillingPlanId | null;
  preview: BillingPlanChangePreview | null;
  paying: boolean;
  moving: boolean;
  error: string | null;
}

function storageTierOfPlan(plan: BillingServerPlan): BillingStorageTier {
  const tiers: BillingStorageTier[] = [0, 1, 2];
  return tiers.find((tier) => storageTierGb(plan.plan, tier) === serverStorageGb(plan)) ?? 0;
}

function hostedPlans(plan: BillingServerPlan): HostedServerPlan[] {
  const tier = storageTierOfPlan(plan);
  const currency = HOSTED_CURRENCY[plan.currency];
  return BILLING_PLANS.flatMap((candidate) => {
    const amount = plan.planOptions?.find((option) => option.plan === candidate.id)?.amount;
    if (amount === null || amount === undefined) return [];
    const perPeriod = amount / 100;
    const perMonth = plan.interval === "year" ? perPeriod / 12 : perPeriod;
    const prices = (value: number) => ({ EUR: 0, USD: 0, PLN: 0, [currency]: value });
    return [
      {
        id: candidate.id,
        monthlyPrice: prices(perMonth),
        yearlyPrice: prices(plan.interval === "year" ? perPeriod : perPeriod * 12),
        diskGb: storageTierGb(candidate.id, tier),
        memberLimit: candidate.memberLimit,
        siteLimit: candidate.siteLimit,
        relativeSpeed: candidate.relativeSpeed,
        soldOut: false,
      },
    ];
  });
}

export function canChangePlan(plan: BillingServerPlan): boolean {
  return (plan.planOptions?.filter((option) => option.amount !== null).length ?? 0) > 1;
}

export function PlanChangeDialog(props: {
  plan: BillingServerPlan;
  serverName: string;
  store: BillingStore;
  start?: "move" | "moving";
  moveProgress?: PlanMoveProgress;
  onClose: () => void;
}) {
  const { t, format, errorMessage } = useText();
  const [state, setState] = createStore<PlanChangeState>({
    step: props.start ?? "plans",
    pendingPlan: null,
    preview: null,
    paying: false,
    moving: false,
    error: null,
  });
  const planName = (plan: BillingPlanId) => t(PLAN_NAMES[plan]);
  const money = (amount: number) =>
    format.number(amount / 100, {
      style: "currency",
      currency: props.plan.currency.toUpperCase(),
      minimumFractionDigits: amount % 100 === 0 ? 0 : 2,
    });
  const perPeriod = (amount: number) =>
    t(props.plan.interval === "month" ? "billing.server.price.month" : "billing.server.price.year", {
      amount: money(amount),
    });
  const date = (at: number | null) =>
    at === null ? "" : format.date(new Date(at), { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const periodEnd = () => date(props.plan.currentPeriodEnd);
  const busy = () => state.pendingPlan !== null || state.paying || state.moving;

  const action = (plan: BillingPlanId): HostedPlanAction => {
    const current = props.plan.plan;
    const scheduled = props.plan.scheduledPlan;
    const loadingLabel = t("billing.planChange.loading");
    if (plan === current) {
      return scheduled
        ? {
            label: t("billing.planChange.keep", { plan: planName(plan) }),
            primary: false,
            disabled: false,
            badge: t("billing.planChange.current"),
            loadingLabel,
          }
        : {
            label: t("billing.planChange.current"),
            primary: false,
            disabled: true,
            badge: t("billing.planChange.current"),
          };
    }
    if (plan === scheduled) {
      return {
        label: t("billing.planChange.startsOn", { date: periodEnd() }),
        primary: false,
        disabled: true,
      };
    }
    const upgrade = PLAN_RANK[plan] > PLAN_RANK[current];
    return {
      label: t(upgrade ? "billing.planChange.upgrade" : "billing.planChange.switch", { plan: planName(plan) }),
      primary: upgrade,
      disabled: false,
      loadingLabel,
    };
  };

  async function choose(plan: BillingPlanId): Promise<void> {
    if (busy()) return;
    setState((draft) => {
      draft.pendingPlan = plan;
      draft.error = null;
    });
    try {
      const preview = await props.store.previewPlanChange({ subscriptionId: props.plan.subscriptionId, plan });
      setState((draft) => {
        draft.preview = preview;
        draft.step = "confirm";
      });
    } catch (error) {
      setState((draft) => {
        draft.error = errorMessage(error, t("billing.planChange.previewFailed"));
      });
    } finally {
      setState((draft) => {
        draft.pendingPlan = null;
      });
    }
  }

  async function confirm(preview: BillingPlanChangePreview): Promise<void> {
    if (busy()) return;
    setState((draft) => {
      draft.paying = true;
      draft.error = null;
    });
    try {
      await props.store.changePlan({
        subscriptionId: props.plan.subscriptionId,
        plan: preview.plan,
        ...(preview.kind === "upgrade" ? { prorationDate: preview.prorationDate } : {}),
      });
      setState((draft) => {
        draft.step = preview.kind === "upgrade" && props.plan.move === "pending" ? "move" : "done";
      });
    } catch (error) {
      setState((draft) => {
        draft.error = errorMessage(error, t("billing.planChange.failed"));
      });
    } finally {
      setState((draft) => {
        draft.paying = false;
      });
    }
  }

  async function moveNow(): Promise<void> {
    if (busy()) return;
    setState((draft) => {
      draft.moving = true;
      draft.error = null;
    });
    try {
      await props.store.requestPlanMove({ subscriptionId: props.plan.subscriptionId });
      setState((draft) => {
        draft.step = "moving";
      });
    } catch (error) {
      setState((draft) => {
        draft.error = errorMessage(error, t("billing.planChange.moveFailed"));
      });
    } finally {
      setState((draft) => {
        draft.moving = false;
      });
    }
  }

  const moveValues = () => ({ name: props.serverName, plan: planName(props.plan.plan) });
  const moveProgress = () => props.moveProgress ?? "waiting";
  const moveDone = () => moveProgress() === "done";

  const close = () => {
    if (!busy()) props.onClose();
  };

  const confirmTitle = (preview: BillingPlanChangePreview) => {
    const values = { name: props.serverName, plan: planName(preview.plan) };
    if (preview.kind === "upgrade") return t("billing.planChange.upgradeTitle", values);
    if (preview.kind === "downgrade") return t("billing.planChange.switchTitle", values);
    return t("billing.planChange.keepTitle", values);
  };

  const confirmDescription = (preview: BillingPlanChangePreview) => {
    if (preview.kind === "upgrade") return t("billing.planChange.moveNote");
    if (preview.kind === "downgrade")
      return t("billing.planChange.keepsUntil", {
        name: props.serverName,
        plan: planName(props.plan.plan),
        date: date(preview.periodEnd),
      });
    return t("billing.planChange.keepDescription", {
      plan: props.plan.scheduledPlan ? planName(props.plan.scheduledPlan) : "",
      date: date(preview.periodEnd),
    });
  };

  const confirmLabel = (preview: BillingPlanChangePreview) => {
    if (preview.kind === "upgrade") return t("billing.planChange.pay", { amount: money(preview.amountDue) });
    if (preview.kind === "downgrade") return t("billing.planChange.switchOn", { date: date(preview.periodEnd) });
    return t("billing.planChange.keep", { plan: planName(preview.plan) });
  };

  const doneTitle = (preview: BillingPlanChangePreview) => {
    const values = { name: props.serverName, plan: planName(preview.plan), date: date(preview.periodEnd) };
    if (preview.kind === "upgrade") return t("billing.planChange.upgradedTitle", values);
    if (preview.kind === "downgrade") return t("billing.planChange.switchedTitle", values);
    return t("billing.planChange.keptTitle", values);
  };

  const doneDescription = (preview: BillingPlanChangePreview) => {
    if (preview.kind === "upgrade") return t("billing.planChange.moveNote");
    if (preview.kind === "downgrade") return t("billing.planChange.switchedDescription");
    return "";
  };

  const failure = () => (
    <Show when={state.error}>
      {(message) => (
        <Alert class="join-server-alert" tone="danger" role="alert">
          <AlertIcon>
            <OctagonX />
          </AlertIcon>
          <AlertContent>
            <AlertTitle>{t("billing.planChange.failedTitle")}</AlertTitle>
            <AlertDescription>{message()}</AlertDescription>
          </AlertContent>
        </Alert>
      )}
    </Show>
  );

  return (
    <Dialog.Root open onOpenChange={(open) => !open && close()}>
      <Dialog.Portal>
        <Dialog.Overlay class="join-server-backdrop" data-motion="open">
          <Dialog.Content
            as="section"
            class="join-server-dialog add-server-dialog t-modal is-open"
            data-step={state.step === "plans" ? "pricing" : state.step}
            aria-busy={busy() ? "true" : undefined}
            onOpenAutoFocus={(event) => event.preventDefault()}
          >
            <Dialog.Title class="sr-only">{t("billing.planChange.title", { name: props.serverName })}</Dialog.Title>
            <IconButton
              class="join-server-close"
              label={t("common.close")}
              tooltip={t("common.close")}
              variant="ghost"
              disabled={busy()}
              onClick={close}
            >
              <X />
            </IconButton>
            <div class="join-server-content">
              <Switch>
                <Match when={state.step === "plans"}>
                  <div class="add-server-step add-server-pricing">
                    <header class="join-server-header add-server-intro">
                      <Heading as="h2" size="lg">
                        {t("billing.planChange.title", { name: props.serverName })}
                      </Heading>
                      <Text as="p" tone="muted">
                        {t(
                          props.plan.interval === "year"
                            ? "billing.planChange.descriptionYear"
                            : "billing.planChange.descriptionMonth",
                        )}
                      </Text>
                    </header>
                    <div class="add-server-plans">
                      <HostedServerPlans
                        plans={hostedPlans(props.plan)}
                        billing={props.plan.interval === "year" ? "yearly" : "monthly"}
                        currency={HOSTED_CURRENCY[props.plan.currency]}
                        pendingPlan={state.pendingPlan}
                        action={action}
                        onChoose={(plan) => void choose(plan)}
                      />
                    </div>
                    {failure()}
                  </div>
                </Match>
                <Match when={state.step === "confirm" && state.preview}>
                  {(preview) => (
                    <div class="add-server-step">
                      <header class="join-server-header plan-change-header">
                        <Heading as="h2" size="lg">
                          {confirmTitle(preview())}
                        </Heading>
                        <Text as="p" tone="muted">
                          {confirmDescription(preview())}
                        </Text>
                      </header>
                      <div class="billing-lifecycle-receipt plan-change-receipt">
                        <Show
                          when={(() => {
                            const value = preview();
                            return value.kind === "upgrade" ? value : undefined;
                          })()}
                          fallback={
                            <div>
                              <Text variant="caption" tone="muted">
                                {t("billing.planChange.dueToday")}
                              </Text>
                              <Text variant="label-sm">{t("billing.planChange.noCharge")}</Text>
                            </div>
                          }
                        >
                          {(upgrade) => (
                            <>
                              <div>
                                <Text variant="caption" tone="muted">
                                  {t("billing.planChange.restOfPeriod", { plan: planName(upgrade().plan) })}
                                </Text>
                                <Text variant="label-sm">{money(upgrade().charge)}</Text>
                              </div>
                              <div>
                                <Text variant="caption" tone="muted">
                                  {t("billing.planChange.unused", { plan: planName(props.plan.plan) })}
                                </Text>
                                <Text variant="label-sm">−{money(upgrade().credit)}</Text>
                              </div>
                              <Show when={upgrade().tax > 0}>
                                <div>
                                  <Text variant="caption" tone="muted">
                                    {t("billing.planChange.tax")}
                                  </Text>
                                  <Text variant="label-sm">{money(upgrade().tax)}</Text>
                                </div>
                              </Show>
                              <div class="plan-change-total">
                                <Text variant="label-sm">{t("billing.planChange.dueToday")}</Text>
                                <Text variant="label">{money(upgrade().amountDue)}</Text>
                              </div>
                            </>
                          )}
                        </Show>
                        <Show when={preview().nextAmount}>
                          {(next) => (
                            <div>
                              <Text variant="caption" tone="muted">
                                {t("billing.planChange.from", { date: date(preview().periodEnd) })}
                              </Text>
                              <Text variant="label-sm">{perPeriod(next())}</Text>
                            </div>
                          )}
                        </Show>
                      </div>
                      {failure()}
                      <footer class="join-server-actions">
                        <Button size="lg" fullWidth loading={state.paying} onClick={() => void confirm(preview())}>
                          {confirmLabel(preview())}
                        </Button>
                        <Button
                          size="lg"
                          variant="ghost"
                          fullWidth
                          disabled={state.paying}
                          onClick={() =>
                            setState((draft) => {
                              draft.step = "plans";
                              draft.error = null;
                            })
                          }
                        >
                          {t("common.back")}
                        </Button>
                      </footer>
                    </div>
                  )}
                </Match>
                <Match when={state.step === "move"}>
                  <div class="add-server-step">
                    <header class="join-server-header plan-change-header">
                      <Heading as="h2" size="lg">
                        {state.preview
                          ? t("billing.planChange.upgradedTitle", moveValues())
                          : t("billing.planChange.moveTitle", moveValues())}
                      </Heading>
                      <Text as="p" tone="muted">
                        {t("billing.planChange.moveChoice")}
                      </Text>
                    </header>
                    {failure()}
                    <footer class="join-server-actions">
                      <Button size="lg" fullWidth loading={state.moving} onClick={() => void moveNow()}>
                        {t("billing.planChange.moveNow")}
                      </Button>
                      <Button size="lg" variant="ghost" fullWidth disabled={state.moving} onClick={close}>
                        {t("billing.planChange.moveLater")}
                      </Button>
                    </footer>
                  </div>
                </Match>
                <Match when={state.step === "moving"}>
                  <div class="add-server-step">
                    <header class="join-server-header plan-change-header">
                      <Heading as="h2" size="lg">
                        {moveDone()
                          ? t("billing.planChange.movedTitle", moveValues())
                          : t("server.connection.moving", moveValues())}
                      </Heading>
                      <Text as="p" tone="muted">
                        {t(moveDone() ? "billing.planChange.movedDescription" : "billing.planChange.movingDescription")}
                      </Text>
                    </header>
                    <ol class="plan-change-steps" aria-live="polite">
                      <For each={MOVE_STEPS}>
                        {(step) => {
                          const order = () => MOVE_ORDER[step.progress] - MOVE_ORDER[moveProgress()];
                          return (
                            <li
                              class="plan-change-step"
                              data-state={order() < 0 ? "done" : order() === 0 ? "now" : "next"}
                            >
                              <Switch>
                                <Match when={order() < 0}>
                                  <Check class="plan-change-step-done" aria-hidden="true" />
                                </Match>
                                <Match when={order() === 0}>
                                  <LoaderCircle class="plan-change-step-spin" aria-hidden="true" />
                                </Match>
                                <Match when={order() > 0}>
                                  <Circle class="plan-change-step-next" aria-hidden="true" />
                                </Match>
                              </Switch>
                              <Text variant="label-sm" tone={order() > 0 ? "muted" : "primary"}>
                                {t(step.text)}
                              </Text>
                            </li>
                          );
                        }}
                      </For>
                    </ol>
                    <footer class="join-server-actions">
                      <Button size="lg" fullWidth onClick={() => props.onClose()}>
                        {t("common.done")}
                      </Button>
                    </footer>
                  </div>
                </Match>
                <Match when={state.step === "done" && state.preview}>
                  {(preview) => (
                    <div class="add-server-step">
                      <header class="join-server-header plan-change-header">
                        <Heading as="h2" size="lg">
                          {doneTitle(preview())}
                        </Heading>
                        <Show when={doneDescription(preview())}>
                          {(description) => (
                            <Text as="p" tone="muted">
                              {description()}
                            </Text>
                          )}
                        </Show>
                      </header>
                      <footer class="join-server-actions">
                        <Button size="lg" fullWidth onClick={() => props.onClose()}>
                          {t("common.done")}
                        </Button>
                      </footer>
                    </div>
                  )}
                </Match>
              </Switch>
            </div>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

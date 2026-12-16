import { type BillingServerPlan, serverStorageGb } from "@openbot/contracts/billing";
import type { HostedServerSummary } from "@openbot/contracts/hosted-servers";
import { createEffect, createSignal, createStore, Show } from "solid-js";
import { useText } from "../../text";
import type { SettingsHostedServersStore } from "../settings/stores/hosted-servers-store";
import { BillingServerLifecycle, type BillingServerLifecycleAction } from "./BillingServerLifecycle";
import { BillingStorageDialog } from "./BillingStorageDialog";
import type { BillingStore } from "./billing-store";
import { configuredServerDescription } from "./custom-server";
import { canChangePlan, PlanChangeDialog, type PlanMoveProgress } from "./PlanChangeDialog";

const MOVE_REFRESH_INTERVAL_MS = 5_000;

function dialogStart(open: "plans" | "move" | "moving") {
  return open === "plans" ? {} : { start: open };
}

export function BillingManagedServer(props: {
  server: HostedServerSummary;
  plan: BillingServerPlan;
  paidThrough: number;
  billing: BillingStore;
  hosting: SettingsHostedServersStore;
}) {
  const { t, format, errorMessage } = useText();
  const [dialog, setDialog] = createStore<{
    action: BillingServerLifecycleAction | null;
    name: string;
    pending: boolean;
    error: string | null;
  }>({ action: null, name: "", pending: false, error: null });
  const [addingStorage, setAddingStorage] = createSignal(false);
  const [changingPlan, setChangingPlan] = createSignal<"plans" | "move" | "moving" | null>(null);
  const [moveSeen, setMoveSeen] = createSignal(false);
  createEffect(
    () => Boolean(props.server.movingTo),
    (moving) => {
      if (moving) setMoveSeen(true);
    },
  );
  createEffect(
    () => props.plan.move === "pending",
    (pending) => {
      if (pending) setMoveSeen(false);
    },
  );
  const moveProgress = (): PlanMoveProgress => {
    if (props.server.movingTo) return props.server.restoring ? "copy" : "save";
    return moveSeen() && props.server.state === "running" ? "done" : "waiting";
  };
  createEffect(
    () => changingPlan() !== null && props.plan.move === "requested" && moveProgress() !== "done",
    (watching) => {
      if (!watching) return;
      const timer = window.setInterval(() => void props.hosting.load(), MOVE_REFRESH_INTERVAL_MS);
      return () => window.clearInterval(timer);
    },
  );
  createEffect(
    () => moveProgress() === "done",
    (done) => {
      if (done) void props.billing.load();
    },
  );
  createEffect(
    () => ({
      requested: props.hosting.state.pendingDelete?.serverId === props.server.serverId,
      scheduled: props.server.deletionScheduledAt != null,
    }),
    ({ requested, scheduled }) => {
      if (!requested) return;
      props.hosting.cancelDelete();
      if (scheduled) return;
      setDialog((draft) => {
        draft.action = "delete";
        draft.name = "";
        draft.error = null;
      });
    },
  );
  async function confirm() {
    const action = dialog.action;
    if (!action || dialog.pending) return;
    if (action === "delete" && dialog.name !== props.server.name) {
      setDialog((draft) => {
        draft.error = t("settings.hostedServers.deleteNameMismatch");
      });
      return;
    }
    setDialog((draft) => {
      draft.pending = true;
      draft.error = null;
    });
    try {
      await props.hosting.lifecycle({
        expectedPeriodEnd: props.paidThrough,
        serverId: props.server.serverId,
        action,
        timing: "period-end",
        confirmName: dialog.name,
      });
      await props.billing.load();
      setDialog((draft) => {
        draft.action = null;
      });
    } catch (error) {
      await props.hosting.load();
      await props.billing.load();
      setDialog((draft) => {
        draft.error = errorMessage(error, t("billing.lifecycle.failed"));
      });
    } finally {
      setDialog((draft) => {
        draft.pending = false;
      });
    }
  }
  const planNames = {
    starter: "billing.plan.starter",
    standard: "billing.plan.standard",
    pro: "billing.plan.pro",
  } as const;
  const stateNames = {
    awaiting_payment: "settings.hostedServers.state.awaitingPayment",
    creating: "settings.hostedServers.state.creating",
    starting: "settings.hostedServers.state.starting",
    running: "settings.hostedServers.state.running",
    stopping: "settings.hostedServers.state.stopping",
    stopped: "settings.hostedServers.state.stopped",
    waking: "settings.hostedServers.state.waking",
    error: "settings.hostedServers.state.error",
    deleted: "settings.hostedServers.state.deleted",
  } as const;
  const price = () => {
    if (props.plan.amount === null)
      return t(props.plan.interval === "month" ? "billing.interval.month" : "billing.interval.year");
    return t(props.plan.interval === "month" ? "billing.server.price.month" : "billing.server.price.year", {
      amount: format.number(props.plan.amount / 100, {
        style: "currency",
        currency: props.plan.currency.toUpperCase(),
        minimumFractionDigits: props.plan.amount % 100 === 0 ? 0 : 2,
      }),
    });
  };
  const planDescription = () => {
    const configured = configuredServerDescription(props.server.configuration, t);
    if (configured) return configured;
    return props.plan.scheduledPlan && props.plan.currentPeriodEnd !== null
      ? t("billing.server.summaryScheduled", {
          plan: t(planNames[props.plan.plan]),
          size: format.number(serverStorageGb(props.plan)),
          next: t(planNames[props.plan.scheduledPlan]),
          date: format.date(new Date(props.plan.currentPeriodEnd), {
            day: "numeric",
            month: "short",
            year: "numeric",
            timeZone: "UTC",
          }),
        })
      : t("billing.server.summary", {
          plan: t(planNames[props.plan.plan]),
          size: format.number(serverStorageGb(props.plan)),
        });
  };
  return (
    <>
      <BillingServerLifecycle
        name={props.server.name}
        planDescription={planDescription()}
        price={price()}
        paidThrough={props.server.deletionScheduledAt ?? props.paidThrough}
        running={props.server.state === "running"}
        statusLabel={
          props.server.movingTo
            ? t("settings.hostedServers.state.moving", { plan: t(planNames[props.server.movingTo]) })
            : t(props.server.restoring ? "settings.hostedServers.state.restoring" : stateNames[props.server.state])
        }
        cancelAtPeriodEnd={props.plan.cancelAtPeriodEnd}
        scheduled={props.server.deletionScheduledAt != null}
        action={dialog.action}
        confirmName={dialog.name}
        pending={dialog.pending}
        error={dialog.error}
        onAction={(action) =>
          setDialog((draft) => {
            draft.action = action;
            draft.name = "";
            draft.error = null;
          })
        }
        onNameChange={(name) =>
          setDialog((draft) => {
            draft.name = name;
            draft.error = null;
          })
        }
        onCancel={() => {
          if (!dialog.pending)
            setDialog((draft) => {
              draft.action = null;
            });
        }}
        onConfirm={() => void confirm()}
        onChangePlan={
          props.server.deletionScheduledAt == null && canChangePlan(props.plan)
            ? () => setChangingPlan("plans")
            : undefined
        }
        onMoveNow={
          props.server.deletionScheduledAt == null && props.plan.move === "pending" && !props.server.movingTo
            ? () => setChangingPlan("move")
            : undefined
        }
        onShowMove={
          props.plan.move === "requested" || props.server.movingTo ? () => setChangingPlan("moving") : undefined
        }
        onAddStorage={
          props.server.deletionScheduledAt == null && (props.plan.storageUpgrades?.length ?? 0) > 0
            ? () => setAddingStorage(true)
            : undefined
        }
        onWake={
          (props.server.state === "stopped" || props.server.state === "error") && props.server.error !== "plan_ended"
            ? () => void props.hosting.wake(props.server)
            : undefined
        }
      />
      <Show when={changingPlan()}>
        {(start) => (
          <PlanChangeDialog
            plan={props.plan}
            serverName={props.server.name}
            store={props.billing}
            {...dialogStart(start())}
            moveProgress={moveProgress()}
            onClose={() => setChangingPlan(null)}
          />
        )}
      </Show>
      <Show when={addingStorage()}>
        <BillingStorageDialog
          plan={props.plan}
          serverName={props.server.name}
          store={props.billing}
          onClose={() => setAddingStorage(false)}
        />
      </Show>
    </>
  );
}

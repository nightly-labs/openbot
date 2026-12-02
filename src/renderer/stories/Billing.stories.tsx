import type { BillingServerPlan, BillingState } from "@openbot/contracts/billing";
import { BillingDialog } from "@openbot/ui/features/billing/BillingDialog";
import { BillingPanel } from "@openbot/ui/features/billing/BillingPanel";
import { BillingStorageDialog } from "@openbot/ui/features/billing/BillingStorageDialog";
import { type BillingCalls, createBillingStore } from "@openbot/ui/features/billing/billing-store";
import { PlanChangeDialog, type PlanMoveProgress } from "@openbot/ui/features/billing/PlanChangeDialog";
import { createSignal, Show } from "solid-js";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { createMockBilling, previewBillingServers, previewPlanOptions } from "../src/preview/mock-billing";

function fixedCalls(state: BillingState): BillingCalls {
  return {
    getState: async () => structuredClone(state),
    openPortal: async () => undefined,
    buyStorage: async () => structuredClone(state),
    previewPlanChange: async (request) => ({ kind: "keep", plan: request.plan, nextAmount: null, periodEnd: null }),
    changePlan: async () => structuredClone(state),
    requestPlanMove: async () => structuredClone(state),
  };
}

function BillingStory(props: { calls: BillingCalls }) {
  const store = createBillingStore(
    () => props.calls,
    () => true,
  );
  return (
    <main class="foundation-story" style={{ "max-width": "640px" }}>
      <BillingPanel store={store} available />
    </main>
  );
}

function AddStorageStory() {
  const [open, setOpen] = createSignal(true);
  const servers = previewBillingServers();
  const store = createBillingStore(
    () => createMockBilling(servers),
    () => true,
  );
  const plan = () => store.state.billing?.servers[0];
  return (
    <main class="foundation-story" style={{ "max-width": "640px" }}>
      <BillingPanel store={store} available />
      <Show when={open() ? plan() : undefined}>
        {(server) => (
          <BillingStorageDialog
            plan={server()}
            serverName={server().serverName ?? ""}
            store={store}
            onClose={() => setOpen(false)}
          />
        )}
      </Show>
    </main>
  );
}

function ChangePlanStory(props: {
  server: BillingServerPlan;
  start?: "move" | "moving";
  moveProgress?: PlanMoveProgress;
}) {
  const [open, setOpen] = createSignal(true);
  const store = createBillingStore(
    () => createMockBilling([props.server]),
    () => true,
  );
  const plan = () => store.state.billing?.servers[0];
  return (
    <main class="foundation-story" style={{ "max-width": "640px" }}>
      <BillingPanel store={store} available />
      <Show when={open() ? plan() : undefined}>
        {(server) => (
          <PlanChangeDialog
            plan={server()}
            serverName={server().serverName ?? ""}
            store={store}
            {...(props.start ? { start: props.start } : {})}
            {...(props.moveProgress ? { moveProgress: props.moveProgress } : {})}
            onClose={() => setOpen(false)}
          />
        )}
      </Show>
    </main>
  );
}

function monthlyServer(): BillingServerPlan {
  const yearly = previewBillingServers()[0];
  if (!yearly) throw new Error("The preview has no server.");
  return {
    ...yearly,
    interval: "month",
    amount: 5_000,
    currentPeriodEnd: Date.now() + 12 * 24 * 60 * 60_000,
    planOptions: previewPlanOptions({ plan: "standard", interval: "month", currency: "eur" }),
  };
}

function BillingDialogStory(props: { calls: BillingCalls }) {
  const [open, setOpen] = createSignal(true);
  const store = createBillingStore(() => props.calls, open);
  return <BillingDialog open={open()} onOpenChange={setOpen} store={store} />;
}

const meta = {
  title: "Account/Billing",
  component: BillingStory,
  args: { calls: createMockBilling() },
  parameters: { layout: "fullscreen", a11y: { test: "error" } },
} satisfies Meta<typeof BillingStory>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Servers: Story = { render: () => <BillingStory calls={createMockBilling()} /> };

export const OneServer: Story = {
  render: () => <BillingStory calls={createMockBilling(previewBillingServers().slice(0, 1))} />,
};

export const NoPlans: Story = {
  render: () => <BillingStory calls={fixedCalls({ available: true, hasCustomer: true, servers: [] })} />,
};

export const Loading: Story = {
  render: () => (
    <BillingStory calls={{ ...createMockBilling(), getState: () => new Promise<BillingState>(() => undefined) }} />
  ),
};

export const LoadError: Story = {
  render: () => (
    <BillingStory
      calls={{
        ...createMockBilling(),
        getState: async () => {
          throw new Error("The account server could not be reached.");
        },
      }}
    />
  ),
};

export const Unavailable: Story = {
  render: () => <BillingStory calls={fixedCalls({ available: false, hasCustomer: false, servers: [] })} />,
};

export const AddStorage: Story = { render: () => <AddStorageStory /> };

export const ChangePlanMonthly: Story = { render: () => <ChangePlanStory server={monthlyServer()} /> };

export const ChangePlanYearly: Story = {
  render: () => {
    const server = previewBillingServers()[0];
    return server ? <ChangePlanStory server={server} /> : null;
  },
};

export const ChangePlanScheduledDowngrade: Story = {
  render: () => <ChangePlanStory server={{ ...monthlyServer(), scheduledPlan: "starter" }} />,
};

export const MoveNow: Story = {
  render: () => <ChangePlanStory server={{ ...monthlyServer(), plan: "standard", move: "pending" }} start="move" />,
};

export const MoveSaving: Story = {
  render: () => (
    <ChangePlanStory
      server={{ ...monthlyServer(), plan: "standard", move: "requested" }}
      start="moving"
      moveProgress="save"
    />
  ),
};

export const MoveDone: Story = {
  render: () => (
    <ChangePlanStory server={{ ...monthlyServer(), plan: "standard" }} start="moving" moveProgress="done" />
  ),
};

export const WebDialog: Story = { render: () => <BillingDialogStory calls={createMockBilling()} /> };

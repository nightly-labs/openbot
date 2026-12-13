import type { ServerRecap } from "@openbot/contracts/ipc";
import { WrappedDialog } from "@openbot/ui/features/wrapped/WrappedDialog";
import { createSignal } from "solid-js";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { STORY_AGENTS, STORY_SERVERS } from "../src/preview/fixtures";
import {
  AUTOMATOR_PLAN,
  DYNAMIC_DUO_PLAN,
  EMPTY_PLAN,
  mockServerRecap,
  type ServerRecapPlan,
} from "../src/preview/mock-server-recap";

const meta = {
  title: "Wrapped/Your Year",
  parameters: { layout: "fullscreen", a11y: { test: "error" } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const STORY_USER = { name: "Ada Lovelace", email: "ada@example.com", avatarUrl: null };

function planRecap(plan: ServerRecapPlan): ServerRecap {
  return mockServerRecap(plan, STORY_AGENTS);
}

function YourYear(props: { recap: ServerRecap | null; failed?: boolean }) {
  const [open, setOpen] = createSignal(true);
  return (
    <WrappedDialog
      open={open()}
      recap={props.recap}
      failed={props.failed ?? false}
      server={STORY_SERVERS[0]}
      user={STORY_USER}
      agents={STORY_AGENTS}
      onClose={() => setOpen(false)}
      onRetry={() => undefined}
      onStartChat={() => setOpen(false)}
    />
  );
}

export const DynamicDuo: Story = {
  name: "The Dynamic Duo",
  render: () => <YourYear recap={planRecap(DYNAMIC_DUO_PLAN)} />,
};

export const Automator: Story = {
  name: "The Automator",
  render: () => <YourYear recap={planRecap(AUTOMATOR_PLAN)} />,
};

export const NoActivity: Story = {
  name: "No activity",
  render: () => <YourYear recap={planRecap(EMPTY_PLAN)} />,
};

export const Loading: Story = {
  name: "Loading",
  render: () => <YourYear recap={null} />,
};

export const LoadFailed: Story = {
  name: "Load failed",
  render: () => <YourYear recap={null} failed />,
};

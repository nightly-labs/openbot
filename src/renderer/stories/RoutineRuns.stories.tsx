import { Show } from "solid-js";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { RoutineConversation, type RoutinePhase } from "./routine-run-story-support";

const meta = {
  title: "Conversation/Routine runs",
  parameters: { layout: "fullscreen", a11y: { test: "error" } },
  args: { phase: "running", showLaterMessages: false },
  argTypes: {
    phase: {
      control: "select",
      options: [
        "running",
        "question",
        "succeeded",
        "failed",
        "queued",
        "cancelled",
        "long",
        "group",
        "overlap",
        "many",
        "pinned",
        "thread",
      ],
    },
  },
  render: (args) => (
    <Show keyed when={args.phase}>
      {(phase) => <RoutineConversation phase={phase} showLaterMessages={args.showLaterMessages} />}
    </Show>
  ),
} satisfies Meta<{ phase: RoutinePhase; showLaterMessages: boolean }>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Running: Story = {};
export const PinnedSingle: Story = { args: { showLaterMessages: true } };
export const Group: Story = { args: { phase: "group" } };
export const Pinned: Story = { args: { phase: "pinned" } };
export const Overlapping: Story = { args: { phase: "overlap", showLaterMessages: true } };
export const Many: Story = { args: { phase: "many", showLaterMessages: true } };
export const LongName: Story = { args: { phase: "long", showLaterMessages: true } };
export const Question: Story = { args: { phase: "question" } };
export const PinnedQuestion: Story = { args: { phase: "question", showLaterMessages: true } };
export const Report: Story = { args: { phase: "succeeded" } };
export const InThread: Story = { args: { phase: "thread" } };

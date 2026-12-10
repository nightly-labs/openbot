import { GOOGLE_APPS_FREE_CALLS } from "@openbot/contracts/google-apps-usage";
import { GoogleAppsStopCard } from "@openbot/ui/features/conversation/GoogleAppsStopCard";
import { fn } from "storybook/test";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { STORY_AGENTS } from "./fixtures";

const meta = {
  title: "Conversation/GoogleAppsStopCard",
  component: GoogleAppsStopCard,
  args: {
    stop: "credits",
    app: "gmail",
    agent: STORY_AGENTS[0],
    admin: true,
    phase: "stopped",
    freeCalls: GOOGLE_APPS_FREE_CALLS,
    balance: 0.4,
    limitCredits: 500,
    onClose: fn(),
    onBuy: fn(),
    onRaiseLimit: fn(),
    onTryAgain: fn(),
  },
  decorators: [
    (Story) => (
      <main class="foundation-story">
        <Story />
      </main>
    ),
  ],
  parameters: { layout: "fullscreen", a11y: { test: "error" } },
} satisfies Meta<typeof GoogleAppsStopCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const NoCredits: Story = {};
export const NoCreditsMember: Story = {
  args: { admin: false, balance: undefined },
};
export const LimitReached: Story = {
  args: { stop: "limit", app: "calendar" },
};
export const LimitReachedMember: Story = {
  args: { stop: "limit", app: "calendar", admin: false },
};
export const Thanks: Story = {
  args: { phase: "thanks", app: "drive" },
};

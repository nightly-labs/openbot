import { fn } from "storybook/test";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { ServerSettingsModal } from "../src/features/servers/ServerSettingsModal";
import { previewGoogleAppsUsage } from "./mock-openbot";
import { ServerSettingsStory, serverSettingsArgs } from "./server-settings-story";

const meta = {
  title: "Settings/ServerSettingsModal/Google apps",
  component: ServerSettingsModal,
  render: (args) => <ServerSettingsStory settings={args} />,
  args: {
    ...serverSettingsArgs(),
    initialSection: "google-apps",
    googleApps: { balance: () => 85, onBuy: fn() },
  },
  parameters: {
    layout: "fullscreen",
    a11y: { test: "error" },
  },
} satisfies Meta<typeof ServerSettingsModal>;

export default meta;
type Story = StoryObj<typeof meta>;

export const FreeCallsLeft: Story = {
  args: { googleApps: { balance: () => 40, onBuy: fn() } },
  render: (args) => (
    <ServerSettingsStory
      settings={args}
      googleAppsUsage={previewGoogleAppsUsage({ calls: { gmail: 180, calendar: 90, drive: 40 }, paidCredits: 0 })}
    />
  ),
};

export const Paying: Story = {
  render: (args) => <ServerSettingsStory settings={args} googleAppsUsage={previewGoogleAppsUsage()} />,
};

export const LimitReached: Story = {
  args: { googleApps: { balance: () => 60, onBuy: fn() } },
  render: (args) => (
    <ServerSettingsStory
      settings={args}
      googleAppsUsage={previewGoogleAppsUsage({
        calls: { gmail: 1020, calendar: 310, drive: 170 },
        paidCredits: 20,
        limitCredits: 20,
        stopped: "limit",
      })}
    />
  ),
};

export const NoCredits: Story = {
  args: { googleApps: { balance: () => 0, onBuy: fn() } },
  render: (args) => (
    <ServerSettingsStory
      settings={args}
      googleAppsUsage={previewGoogleAppsUsage({
        calls: { gmail: 640, calendar: 180, drive: 80 },
        paidCredits: 8,
        stopped: "credits",
      })}
    />
  ),
};

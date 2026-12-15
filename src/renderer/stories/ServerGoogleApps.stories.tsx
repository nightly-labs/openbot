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
    googleApps: { balances: () => ({ server: 85, personal: null }), onBuy: fn() },
  },
  parameters: {
    layout: "fullscreen",
    a11y: { test: "error" },
  },
} satisfies Meta<typeof ServerSettingsModal>;

export default meta;
type Story = StoryObj<typeof meta>;

export const FreeCallsLeft: Story = {
  args: { googleApps: { balances: () => ({ server: 40, personal: null }), onBuy: fn() } },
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

export const PersonalCredits: Story = {
  ...Paying,
  args: { googleApps: { balances: () => ({ server: 0, personal: 24 }), onBuy: fn() } },
};

export const BothBalances: Story = {
  ...Paying,
  args: { googleApps: { balances: () => ({ server: 2.8, personal: 2.9 }), onBuy: fn() } },
};

export const LimitReached: Story = {
  args: { googleApps: { balances: () => ({ server: 60, personal: null }), onBuy: fn() } },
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
  args: { googleApps: { balances: () => ({ server: 0, personal: null }), onBuy: fn() } },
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

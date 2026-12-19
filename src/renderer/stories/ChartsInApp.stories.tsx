import { onCleanup } from "solid-js";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { App } from "../src/App";
import { LEFT_PANEL_COLLAPSED_STORAGE_KEY } from "../src/layout-constants";
import { OpenBotPlayground } from "../src/preview/OpenBotPlayground";
import { forecastSnapshots, usageSnapshots } from "./chart-fixtures";

function ChartsInAppPlayground(props: { snapshots: ReturnType<typeof usageSnapshots> }) {
  const previous = window.localStorage.getItem(LEFT_PANEL_COLLAPSED_STORAGE_KEY);
  window.localStorage.setItem(LEFT_PANEL_COLLAPSED_STORAGE_KEY, "false");
  onCleanup(() => {
    if (previous === null) window.localStorage.removeItem(LEFT_PANEL_COLLAPSED_STORAGE_KEY);
    else window.localStorage.setItem(LEFT_PANEL_COLLAPSED_STORAGE_KEY, previous);
  });
  return <OpenBotPlayground options={{ snapshots: props.snapshots }} />;
}

const meta = {
  title: "Charts/In the app",
  component: App,
  parameters: {
    layout: "fullscreen",
  },
} satisfies Meta<typeof App>;

export default meta;
type Story = StoryObj<typeof meta>;

export const AgentReply: Story = {
  render: () => <ChartsInAppPlayground snapshots={usageSnapshots()} />,
};

export const ChangesAndEstimates: Story = {
  render: () => <ChartsInAppPlayground snapshots={forecastSnapshots()} />,
};

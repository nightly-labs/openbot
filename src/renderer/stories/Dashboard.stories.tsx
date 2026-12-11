import { applyDashboardChange, type DashboardAction, type DashboardSnapshot } from "@openbot/contracts/ipc";
import { DashboardView } from "@openbot/ui/features/dashboard/DashboardView";
import { currentText } from "@openbot/ui/text";
import { createSignal, onCleanup } from "solid-js";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { ChatChartProvider } from "../src/features/conversation/chat-chart";
import { LEFT_PANEL_COLLAPSED_STORAGE_KEY } from "../src/layout-constants";
import { MOCK_DASHBOARD, MOCK_DASHBOARD_ALL_CHARTS, MOCK_DASHBOARD_NUMBER_FORMS } from "../src/preview/mock-dashboard";
import { OpenBotPlayground } from "../src/preview/OpenBotPlayground";
import { STORY_AGENTS } from "./fixtures";

const EMPTY: DashboardSnapshot = { revision: 0, cards: [] };

function agentName(agentId: string): string | undefined {
  return STORY_AGENTS.find((agent) => agent.id === agentId)?.name;
}

function DashboardStory(props: { seed: DashboardSnapshot }) {
  const [snapshot, setSnapshot] = createSignal(structuredClone(props.seed));
  const change = (action: DashboardAction) =>
    setSnapshot((current) => applyDashboardChange(current, action, new Date().toISOString()));
  return (
    <ChatChartProvider>
      <div style={{ height: "100vh", display: "flex" }}>
        <DashboardView
          cards={snapshot().cards}
          loaded
          agentName={agentName}
          onMove={(cardId, beforeCardId) => change({ type: "move", cardId, beforeCardId })}
          onResize={(cardId, cols, rows) => change({ type: "resize", cardId, cols, rows })}
          onRemove={(cardId) => change({ type: "remove", cardId })}
          onAskUpdate={() => undefined}
          onOpenLink={() => undefined}
          onOpenWindow={() => undefined}
        />
      </div>
    </ChatChartProvider>
  );
}

function railButton(label: string): HTMLButtonElement | undefined {
  return [...document.querySelectorAll<HTMLButtonElement>(".window-rail-button")].find(
    (button) => button.getAttribute("aria-label") === label || button.textContent?.trim() === label,
  );
}

function useDashboardOpened(): void {
  const label = currentText().t("app.rail.dashboard");
  const observer = new MutationObserver(() => {
    const button = railButton(label);
    if (!button) return;
    observer.disconnect();
    button.click();
  });
  observer.observe(document.body, { childList: true, subtree: true });
  onCleanup(() => observer.disconnect());
}

function DashboardInApp() {
  const previous = window.localStorage.getItem(LEFT_PANEL_COLLAPSED_STORAGE_KEY);
  window.localStorage.setItem(LEFT_PANEL_COLLAPSED_STORAGE_KEY, "false");
  onCleanup(() => {
    if (previous === null) window.localStorage.removeItem(LEFT_PANEL_COLLAPSED_STORAGE_KEY);
    else window.localStorage.setItem(LEFT_PANEL_COLLAPSED_STORAGE_KEY, previous);
  });
  useDashboardOpened();
  return <OpenBotPlayground options={{ dashboard: MOCK_DASHBOARD }} />;
}

const meta = {
  title: "Features/Dashboard",
  parameters: { layout: "fullscreen", a11y: { test: "error" } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Cards: Story = { render: () => <DashboardStory seed={MOCK_DASHBOARD} /> };
export const AllCharts: Story = {
  name: "All charts",
  render: () => <DashboardStory seed={MOCK_DASHBOARD_ALL_CHARTS} />,
};
export const NumberForms: Story = {
  name: "Number forms",
  render: () => <DashboardStory seed={MOCK_DASHBOARD_NUMBER_FORMS} />,
};
export const Empty: Story = { render: () => <DashboardStory seed={EMPTY} /> };
export const InTheApp: Story = { name: "In the app", render: () => <DashboardInApp /> };

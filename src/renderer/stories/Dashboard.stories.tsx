import {
  applyDashboardChange,
  type DashboardChange,
  type DashboardPageIcon,
  type DashboardPageSummary,
  type DashboardPageView,
  type DashboardSnapshot,
} from "@openbot/contracts/ipc";
import { DashboardView } from "@openbot/ui/features/dashboard/DashboardView";
import { activeDashboardPageId } from "@openbot/ui/features/dashboard/dashboard-pages";
import { currentText } from "@openbot/ui/text";
import { createSignal, onCleanup } from "solid-js";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { ChatChartProvider } from "../src/features/conversation/chat-chart";
import { LEFT_PANEL_COLLAPSED_STORAGE_KEY } from "../src/layout-constants";
import {
  MOCK_DASHBOARD,
  MOCK_DASHBOARD_ALL_CHARTS,
  MOCK_DASHBOARD_NUMBER_FORMS,
  MOCK_DASHBOARD_SPARKLINES,
  MOCK_DASHBOARD_USAGE,
  MOCK_REVENUE_UPDATE,
  MOCK_WEEKEND_UPDATE,
  mockCardRefresh,
} from "../src/preview/mock-dashboard";
import { mockDashboardPages, mockDashboardPagesInKorean } from "../src/preview/mock-dashboard-pages";
import { OpenBotPlayground } from "../src/preview/OpenBotPlayground";
import { STORY_AGENTS } from "./fixtures";

const EMPTY: DashboardSnapshot = { revision: 0, cards: [] };

function agentName(agentId: string): string | undefined {
  return STORY_AGENTS.find((agent) => agent.id === agentId)?.name;
}

const ANSWER_MS = 1_500;

function pageSummary(page: DashboardPageView): DashboardPageSummary {
  const { markdown: _markdown, html, ...rest } = page;
  return html === undefined ? rest : { ...rest, html: true };
}

function setPublicUrl(page: DashboardPageView, password: string | null | undefined | false): DashboardPageView {
  const { publicUrl: _publicUrl, protected: wasProtected, publicOutdated: _outdated, ...rest } = page;
  if (password === false) return rest;
  const shown = { ...rest, publicUrl: `https://openbot.run/artifacts/${page.id}-4k2m9x7q1d` };
  const protectedPage = password === undefined ? wasProtected === true : password !== null;
  return protectedPage ? { ...shown, protected: true } : shown;
}

function withIcon(page: DashboardPageView, icon: DashboardPageIcon | null): DashboardPageView {
  const { icon: _previous, ...rest } = page;
  return icon === null ? rest : { ...rest, icon };
}

function DashboardStory(props: { seed: DashboardSnapshot; pages?: DashboardPageView[]; pageId?: string }) {
  const [snapshot, setSnapshot] = createSignal(structuredClone(props.seed));
  const [pages, setPages] = createSignal(props.pages ?? []);
  const [selectedPageId, setSelectedPageId] = createSignal<string | null>(props.pageId ?? null);
  const [mainPageId, setMainPageId] = createSignal<string | null>(props.pages?.[0]?.id ?? null);
  const shownPageId = () =>
    activeDashboardPageId(pages().map(pageSummary), snapshot().cards.length > 0, selectedPageId(), mainPageId());
  const page = () => pages().find((entry) => entry.id === shownPageId()) ?? null;
  const answer = async (pageId: string) => {
    window.setTimeout(() => {
      const updatedAt = new Date().toISOString();
      setPages((current) => current.map((entry) => (entry.id === pageId ? { ...entry, updatedAt } : entry)));
    }, ANSWER_MS);
  };
  const publish = (pageId: string, password?: string | null | false) =>
    setPages((current) => current.map((entry) => (entry.id === pageId ? setPublicUrl(entry, password) : entry)));
  const change = (action: DashboardChange) =>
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
          onRefresh={async (card) => {
            const update = await mockCardRefresh(card);
            if (!snapshot().cards.includes(card)) return false;
            if (!update) return !card.refresh;
            change(update);
            return true;
          }}
          onAskUpdate={(card) => {
            if (card.id === MOCK_WEEKEND_UPDATE.cardId) change(MOCK_WEEKEND_UPDATE);
            if (card.id === MOCK_REVENUE_UPDATE.cardId) change(MOCK_REVENUE_UPDATE);
          }}
          onOpenLink={() => undefined}
          onOpenWindow={() => undefined}
          pages={pages().map(pageSummary)}
          selectedPageId={selectedPageId()}
          mainPageId={mainPageId()}
          page={page()}
          onSelectPage={setSelectedPageId}
          onSendPageRequest={(target) => answer(target.id)}
          onRemovePage={(pageId) => setPages((current) => current.filter((entry) => entry.id !== pageId))}
          onMakeMainPage={setMainPageId}
          onSetPageIcon={(pageId, icon) =>
            setPages((current) => current.map((entry) => (entry.id === pageId ? withIcon(entry, icon) : entry)))
          }
          canPublishPages
          onPublishPage={publish}
          onUnpublishPage={(pageId) => publish(pageId, false)}
          onCopyPageLink={() => undefined}
          onOpenAgentChat={() => undefined}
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
export const SparklineCards: Story = {
  name: "Interactive number cards",
  render: () => <DashboardStory seed={MOCK_DASHBOARD_SPARKLINES} />,
};

export const UsageInKorean: Story = {
  name: "Usage in Korean",
  render: () => <DashboardStory seed={MOCK_DASHBOARD_USAGE} />,
};
export const Pages: Story = {
  render: () => <DashboardStory seed={EMPTY} pages={mockDashboardPages()} />,
};
export const PagesWithCards: Story = {
  name: "Pages with cards",
  render: () => <DashboardStory seed={MOCK_DASHBOARD} pages={mockDashboardPages()} />,
};
export const HtmlPage: Story = {
  name: "HTML page",
  render: () => <DashboardStory seed={EMPTY} pages={mockDashboardPages()} pageId="launch-status" />,
};
export const PageInKorean: Story = {
  name: "Page in Korean",
  render: () => <DashboardStory seed={EMPTY} pages={mockDashboardPagesInKorean()} />,
};
export const Empty: Story = { render: () => <DashboardStory seed={EMPTY} /> };
export const InTheApp: Story = { name: "In the app", render: () => <DashboardInApp /> };

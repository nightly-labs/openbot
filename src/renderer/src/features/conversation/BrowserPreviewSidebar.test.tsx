import type { BrowserTab } from "@openbot/contracts/ipc";
import SharedBrowserPreviewSidebar from "@openbot/ui/features/conversation/BrowserPreviewSidebar";
import { fireEvent, render } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { describe, expect, it, vi } from "vitest";

function makeTab(overrides: Partial<BrowserTab> = {}): BrowserTab {
  return {
    id: "tab-1",
    url: "https://example.com/1",
    title: "First Tab",
    loading: false,
    canGoBack: false,
    canGoForward: false,
    ownerThreadId: "thread-1",
    ownerAgentId: "agent-1",
    ...overrides,
  };
}

describe("BrowserPreviewSidebar", () => {
  it("renders newly opened tabs at the top of the sidebar without mutating props.tabs", () => {
    const initialTabs = [makeTab({ id: "tab-1", title: "First Tab" }), makeTab({ id: "tab-2", title: "Second Tab" })];
    const [tabs, setTabs] = createSignal<BrowserTab[]>(initialTabs);
    const onOpenTab = vi.fn();

    const { container } = render(() => (
      <SharedBrowserPreviewSidebar
        tabs={tabs()}
        hidden={false}
        suspended={true}
        contextKey="local:agent-1"
        readWidth={() => 320}
        saveWidth={vi.fn()}
        resetWidth={vi.fn()}
        maxWidth={() => 640}
        onWidthChange={vi.fn()}
        onOpenTab={onOpenTab}
      />
    ));

    const titles = () =>
      [...container.querySelectorAll<HTMLElement>(".browser-preview-title")].map((node) => node.textContent);

    expect(titles()).toEqual(["Second Tab", "First Tab"]);
    // 確認不會改動原始陣列順序
    expect(initialTabs.map((tab) => tab.id)).toEqual(["tab-1", "tab-2"]);

    // 模擬新開啟一個分頁（附加於原陣列尾端）
    setTabs((current) => [...current, makeTab({ id: "tab-3", title: "Newest Tab" })]);
    flush();

    expect(titles()).toEqual(["Newest Tab", "Second Tab", "First Tab"]);

    // 點擊最頂部卡片應開啟最新分頁
    const topOpenButton = container.querySelector<HTMLButtonElement>(".browser-preview-open");
    expect(topOpenButton).not.toBeNull();
    if (topOpenButton) fireEvent.click(topOpenButton);
    expect(onOpenTab).toHaveBeenCalledWith("tab-3", topOpenButton);
  });
});

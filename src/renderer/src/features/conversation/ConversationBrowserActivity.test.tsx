import type { BrowserControlSession, BrowserTab } from "@openbot/contracts/ipc";
import type { AgentProfile } from "@openbot/ui/data";
import { ComposerBrowserActivity } from "@openbot/ui/features/conversation/ComposerBrowserActivity";
import { fireEvent, render, screen } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import { resolveActiveBrowserOperation } from "./stores/browser-store";

function makeTab(overrides: Partial<BrowserTab> = {}): BrowserTab {
  return {
    id: "tab-1",
    url: "https://example.com/dashboard",
    title: "Example Dashboard",
    loading: false,
    canGoBack: false,
    canGoForward: false,
    ownerThreadId: "thread-1",
    ownerAgentId: "agent-1",
    ...overrides,
  };
}

function makeSession(overrides: Partial<BrowserControlSession> = {}): BrowserControlSession {
  return {
    id: "thread-1:turn-1",
    threadId: "thread-1",
    turnId: "turn-1",
    callId: "call-1",
    tabId: "tab-1",
    action: "click",
    phase: "acting",
    startedAt: "2026-12-18T02:00:00.000Z",
    ...overrides,
  };
}

type TestAgent = Pick<AgentProfile, "id" | "name" | "threadId">;

function makeAgent(overrides: Partial<TestAgent> = {}): TestAgent {
  return {
    id: "agent-1",
    name: "Scout",
    threadId: "thread-1",
    ...overrides,
  };
}

describe("resolveActiveBrowserOperation", () => {
  it("resolves the currently operated tab for an agent conversation", () => {
    const tab1 = makeTab({ id: "tab-1", title: "Home" });
    const tab2 = makeTab({ id: "tab-2", title: "Checkout", url: "https://shop.example.com/cart" });
    const agent = makeAgent();
    const session = makeSession({ tabId: "tab-2", action: "type" });

    const operation = resolveActiveBrowserOperation({
      browserEnabled: true,
      hasTakeover: false,
      sessions: [session],
      agent,
      channelMemberThreadIds: undefined,
      ownedTabs: [tab1, tab2],
      allTabs: [tab1, tab2],
      activeTab: tab1,
      agentsByThreadId: new Map([[agent.threadId, agent]]),
    });

    expect(operation).toEqual({ session, tab: tab2, agent, reviewing: false });
  });

  it("returns undefined when browser is disabled or takeover is active", () => {
    const tab = makeTab();
    const agent = makeAgent();
    const session = makeSession();
    const base = {
      browserEnabled: true,
      hasTakeover: false,
      sessions: [session],
      agent,
      channelMemberThreadIds: undefined,
      ownedTabs: [tab],
      allTabs: [tab],
      activeTab: tab,
      agentsByThreadId: new Map([[agent.threadId, agent]]),
    };

    expect(resolveActiveBrowserOperation({ ...base, browserEnabled: false })).toBeUndefined();
    expect(resolveActiveBrowserOperation({ ...base, hasTakeover: true })).toBeUndefined();
  });

  it("leaves tab undefined while opening a new tab before tabId is assigned", () => {
    const existingTab = makeTab({ id: "tab-1" });
    const agent = makeAgent();
    const session = makeSession({ tabId: null, action: "open" });

    const operation = resolveActiveBrowserOperation({
      browserEnabled: true,
      hasTakeover: false,
      sessions: [session],
      agent,
      channelMemberThreadIds: undefined,
      ownedTabs: [existingTab],
      allTabs: [existingTab],
      activeTab: existingTab,
      agentsByThreadId: new Map([[agent.threadId, agent]]),
    });

    expect(operation).toEqual({ session, tab: undefined, agent, reviewing: false });
  });

  it("resolves a channel member's browser operation", () => {
    const tab = makeTab({ id: "tab-9", ownerThreadId: "thread-2", ownerAgentId: "agent-2" });
    const member = makeAgent({ id: "agent-2", name: "Researcher", threadId: "thread-2" });
    const session = makeSession({ threadId: "thread-2", tabId: "tab-9", action: "snapshot" });

    const operation = resolveActiveBrowserOperation({
      browserEnabled: true,
      hasTakeover: false,
      sessions: [session],
      agent: undefined,
      channelMemberThreadIds: new Set(["thread-2"]),
      ownedTabs: [tab],
      allTabs: [tab],
      activeTab: tab,
      agentsByThreadId: new Map([[member.threadId, member]]),
    });

    expect(operation).toEqual({ session, tab, agent: member, reviewing: false });
  });

  it("matches only the active side thread and retains the operated tab while reviewing within the same turn", () => {
    const tab = makeTab({ id: "tab-side", ownerThreadId: "side-thread-1" });
    const agent = makeAgent({ threadId: "main-thread" });
    const sideSession = makeSession({
      id: "side-thread-1:turn-42",
      threadId: "side-thread-1",
      turnId: "turn-42",
      tabId: "tab-side",
      action: "snapshot",
    });

    const live = resolveActiveBrowserOperation({
      browserEnabled: true,
      hasTakeover: false,
      sessions: [sideSession],
      agent,
      channelMemberThreadIds: undefined,
      ownedTabs: [tab],
      allTabs: [tab],
      activeTab: tab,
      agentsByThreadId: new Map([[agent.threadId, agent]]),
      isSideThread: true,
      viewThreadId: "side-thread-1",
      viewActiveTurnId: "turn-42",
    });
    expect(live).toEqual({ session: sideSession, tab, agent, reviewing: false });

    const reviewing = resolveActiveBrowserOperation({
      browserEnabled: true,
      hasTakeover: false,
      sessions: [],
      agent,
      channelMemberThreadIds: undefined,
      ownedTabs: [tab],
      allTabs: [tab],
      activeTab: tab,
      agentsByThreadId: new Map([[agent.threadId, agent]]),
      isSideThread: true,
      viewThreadId: "side-thread-1",
      viewActiveTurnId: "turn-42",
      rememberedSessions: { "side-thread-1": sideSession },
    });
    expect(reviewing).toEqual({
      session: { ...sideSession, phase: "waiting" },
      tab,
      agent,
      reviewing: true,
    });

    const afterTurn = resolveActiveBrowserOperation({
      browserEnabled: true,
      hasTakeover: false,
      sessions: [],
      agent,
      channelMemberThreadIds: undefined,
      ownedTabs: [tab],
      allTabs: [tab],
      activeTab: tab,
      agentsByThreadId: new Map([[agent.threadId, agent]]),
      isSideThread: true,
      viewThreadId: "side-thread-1",
      viewActiveTurnId: null,
      rememberedSessions: { "side-thread-1": sideSession },
    });
    expect(afterTurn).toBeUndefined();
  });
});

describe("ComposerBrowserActivity", () => {
  it("renders the operated tab title, clean host, action, and opens the tab on click", () => {
    const tab = makeTab({
      title: "Docs",
      url: "https://www.docs.example.com/guide?pagesource=list&triptype=RT",
    });
    const session = makeSession({ tabId: tab.id, action: "click", phase: "acting" });
    const onOpenTab = vi.fn();

    render(() => <ComposerBrowserActivity session={session} tab={tab} onOpenTab={onOpenTab} />);

    expect(screen.getByText("Docs")).toBeTruthy();
    expect(screen.getByText("docs.example.com")).toBeTruthy();
    expect(screen.getByText("Clicking…")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Open page" }));
    expect(onOpenTab).toHaveBeenCalledWith(tab);
  });

  it("shows the agent name alongside the action when showAgentName is enabled", () => {
    const tab = makeTab({ title: "Search", url: "https://example.com" });
    const session = makeSession({ tabId: tab.id, action: "snapshot", phase: "waiting" });

    render(() => <ComposerBrowserActivity session={session} tab={tab} agentName="Scout" showAgentName />);

    expect(screen.getByText("Scout: Reading the page…")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Open page" })).toBeNull();
  });

  it("renders cleanly before a newly opened tab has an assigned tab object", () => {
    const session = makeSession({ tabId: null, action: "open", phase: "acting" });

    render(() => <ComposerBrowserActivity session={session} tab={undefined} onOpenTab={vi.fn()} />);

    expect(screen.getByText("Browser")).toBeTruthy();
    expect(screen.getByText("Opening a page…")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Open page" })).toBeNull();
  });

  it("shows reviewing copy while the agent is thinking between browser steps", () => {
    const tab = makeTab({ title: "Flights", url: "https://flights.example.com" });
    const session = makeSession({ tabId: tab.id, action: "snapshot", phase: "waiting" });

    render(() => <ComposerBrowserActivity session={session} tab={tab} reviewing />);

    expect(screen.getByText("Flights")).toBeTruthy();
    expect(screen.getByText("Reviewing the web page…")).toBeTruthy();
  });

  it("captures and renders a live preview image for the operated tab", async () => {
    const tab = makeTab({ title: "Trip Flights", url: "https://trip.com/flights" });
    const session = makeSession({ tabId: tab.id, action: "click", phase: "acting" });
    const capturePreview = vi.fn().mockResolvedValue({
      dataUrl: "data:image/png;base64,iVBORw0KGgo=",
      width: 640,
      height: 400,
    });
    const onOpenTab = vi.fn();

    render(() => (
      <ComposerBrowserActivity session={session} tab={tab} capturePreview={capturePreview} onOpenTab={onOpenTab} />
    ));

    const image = await screen.findByRole("img", { name: "Preview of Trip Flights" });
    expect(image.getAttribute("src")).toBe("data:image/png;base64,iVBORw0KGgo=");
    expect(capturePreview).toHaveBeenCalledWith(tab.id);

    fireEvent.click(screen.getByRole("button", { name: "Open Trip Flights" }));
    expect(onOpenTab).toHaveBeenCalledWith(tab);
  });
});

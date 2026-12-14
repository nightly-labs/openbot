const PANEL_PAGE = "sidepanel.html";
const PANEL_WINDOW_SIZE = { width: 420, height: 720 };
const ALL_WINDOWS = { windowTypes: ["normal", "popup", "panel", "app"] } satisfies chrome.windows.Filter;

const windowTypes = new Map<number, chrome.windows.WindowType>();
let focusedWindowId: number | null = null;
let openingPanelWindow: Promise<void> | null = null;

function remember(window: chrome.windows.Window): chrome.windows.WindowType {
  if (window.id !== undefined) windowTypes.set(window.id, window.type);
  return window.type;
}

export async function windowType(windowId: number): Promise<chrome.windows.WindowType | null> {
  const known = windowTypes.get(windowId);
  if (known) return known;
  const window = await chrome.windows.get(windowId, ALL_WINDOWS).catch(() => null);
  return window ? remember(window) : null;
}

async function fitPanelToTab(tabId: number, windowId: number): Promise<void> {
  const type = await windowType(windowId);
  if (type === null) return;
  if (type !== "normal") {
    await chrome.sidePanel.setOptions({ tabId, enabled: false });
    return;
  }
  const options = await chrome.sidePanel.getOptions({ tabId });
  if (options.enabled === false) await chrome.sidePanel.setOptions({ tabId, enabled: true, path: PANEL_PAGE });
}

async function fitPanelToOpenWindows(): Promise<void> {
  for (const window of await chrome.windows.getAll({ ...ALL_WINDOWS, populate: true })) {
    const type = remember(window);
    if (window.focused && window.id !== undefined) focusedWindowId ??= window.id;
    if (type === "normal") continue;
    for (const tab of window.tabs ?? []) {
      if (tab.id !== undefined)
        await chrome.sidePanel.setOptions({ tabId: tab.id, enabled: false }).catch(() => undefined);
    }
  }
}

async function focusOpenPanelWindow(url: string): Promise<boolean> {
  for (const tab of await chrome.tabs.query({ url: [url] })) {
    if ((await windowType(tab.windowId)) !== "popup") continue;
    await chrome.windows.update(tab.windowId, { focused: true });
    return true;
  }
  return false;
}

async function showPanelWindow(): Promise<void> {
  const url = chrome.runtime.getURL(PANEL_PAGE);
  if (await focusOpenPanelWindow(url).catch(() => false)) return;
  await chrome.windows.create({ url, type: "popup", focused: true, ...PANEL_WINDOW_SIZE });
}

function openPanelWindow(): Promise<void> {
  openingPanelWindow ??= showPanelWindow().finally(() => {
    openingPanelWindow = null;
  });
  return openingPanelWindow;
}

async function openPanelAfterLookup(): Promise<void> {
  const focused = await chrome.windows.getLastFocused(ALL_WINDOWS).catch(() => null);
  if (focused?.id !== undefined && remember(focused) === "normal") {
    const opened = await chrome.sidePanel.open({ windowId: focused.id }).then(
      () => true,
      () => false,
    );
    if (opened) return;
  }
  await openPanelWindow();
}

export function openPanel(): void {
  const windowId = focusedWindowId;
  if (windowId !== null && windowTypes.get(windowId) === "normal") {
    void chrome.sidePanel.open({ windowId }).catch(() => openPanelWindow().catch(() => undefined));
    return;
  }
  void openPanelAfterLookup().catch(() => undefined);
}

export function installPanelWindows(): void {
  chrome.windows.onCreated.addListener((window) => void remember(window), ALL_WINDOWS);
  chrome.windows.onRemoved.addListener((windowId) => void windowTypes.delete(windowId), ALL_WINDOWS);
  chrome.windows.onFocusChanged.addListener((windowId) => {
    if (windowId !== chrome.windows.WINDOW_ID_NONE) focusedWindowId = windowId;
  }, ALL_WINDOWS);
  chrome.tabs.onCreated.addListener((tab) => {
    if (tab.id !== undefined) void fitPanelToTab(tab.id, tab.windowId).catch(() => undefined);
  });
  chrome.tabs.onAttached.addListener(
    (tabId, info) => void fitPanelToTab(tabId, info.newWindowId).catch(() => undefined),
  );
  chrome.action.onClicked.addListener(() => void openPanelWindow().catch(() => undefined));
  void fitPanelToOpenWindows().catch(() => undefined);
}

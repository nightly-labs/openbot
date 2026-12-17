declare namespace chrome {
  export namespace storage {
    type StoredValue = string | number | boolean | null | StoredValue[] | { [key: string]: StoredValue };
    interface StorageArea {
      get(keys: string | string[] | null): Promise<{ [key: string]: StoredValue }>;
      set(items: { [key: string]: StoredValue }): Promise<void>;
      remove(keys: string | string[]): Promise<void>;
    }
    const local: StorageArea;
    const session: StorageArea;
    interface StorageChange {
      oldValue?: StoredValue;
      newValue?: StoredValue;
    }
    const onChanged: {
      addListener(listener: (changes: { [key: string]: StorageChange }, area: string) => void): void;
      removeListener(listener: (changes: { [key: string]: StorageChange }, area: string) => void): void;
    };
  }
  export namespace sidePanel {
    function setPanelBehavior(behavior: { openPanelOnActionClick: boolean }): Promise<void>;
    function open(options: { tabId: number } | { windowId: number }): Promise<void>;
    function setOptions(options: { tabId?: number; enabled?: boolean; path?: string }): Promise<void>;
    function getOptions(options: { tabId?: number }): Promise<{ enabled?: boolean; path?: string }>;
  }
  export namespace runtime {
    const id: string;
    function getURL(path: string): string;
    function getManifest(): {
      version: string;
      content_scripts?: { matches: string[]; js?: string[]; css?: string[] }[];
    };
    function reload(): void;
    const onUpdateAvailable: { addListener(listener: (details: { version: string }) => void): void };
    interface MessageSender {
      tab?: tabs.Tab;
      url?: string;
      origin?: string;
    }
    function sendMessage(message: object): Promise<unknown>;
    type MessageListener = (
      message: unknown,
      sender: MessageSender,
      sendResponse: (response: object) => void,
    ) => boolean | undefined;
    const onMessage: {
      addListener(listener: MessageListener): void;
      removeListener(listener: MessageListener): void;
    };
    const onMessageExternal: {
      addListener(listener: MessageListener): void;
      removeListener(listener: MessageListener): void;
    };
    interface Port {
      name: string;
      sender?: MessageSender;
      disconnect(): void;
      postMessage(message: string): void;
      onMessage: { addListener(listener: (message: unknown) => void): void };
      onDisconnect: { addListener(listener: (port: Port) => void): void };
    }
    function connect(info: { name: string }): Port;
    const onConnect: { addListener(listener: (port: Port) => void): void };
    const onStartup: { addListener(listener: () => void): void };
    const onInstalled: {
      addListener(listener: (details: { reason: string; previousVersion?: string }) => void): void;
    };
  }
  export namespace alarms {
    interface Alarm {
      name: string;
    }
    function create(name: string, info: { when: number } | { delayInMinutes: number }): Promise<void>;
    function clear(name: string): Promise<boolean>;
    const onAlarm: { addListener(listener: (alarm: Alarm) => void): void };
  }
  export namespace notifications {
    function create(
      id: string,
      options: { type: "basic"; iconUrl: string; title: string; message: string; requireInteraction?: boolean },
    ): Promise<string>;
    function clear(id: string): Promise<boolean>;
    const onClicked: { addListener(listener: (id: string) => void): void };
  }
  export namespace action {
    function setBadgeText(details: { text: string }): Promise<void>;
    const onClicked: { addListener(listener: (tab: tabs.Tab) => void): void };
  }
  export namespace windows {
    const WINDOW_ID_CURRENT: number;
    const WINDOW_ID_NONE: number;
    type WindowType = "normal" | "popup" | "panel" | "app" | "devtools";
    interface Window {
      id?: number;
      focused: boolean;
      type: WindowType;
      tabs?: tabs.Tab[];
    }
    interface Filter {
      windowTypes: WindowType[];
    }
    function get(windowId: number, filter?: Filter): Promise<Window>;
    function getAll(options?: Partial<Filter> & { populate?: boolean }): Promise<Window[]>;
    function getLastFocused(filter?: Filter): Promise<Window>;
    function getCurrent(): Promise<Window>;
    function create(options: {
      url: string;
      type: "normal" | "popup";
      focused?: boolean;
      width?: number;
      height?: number;
    }): Promise<Window | undefined>;
    function update(windowId: number, properties: { focused?: boolean }): Promise<Window>;
    const onCreated: { addListener(listener: (window: Window) => void, filter?: Filter): void };
    const onRemoved: { addListener(listener: (windowId: number) => void, filter?: Filter): void };
    const onFocusChanged: { addListener(listener: (windowId: number) => void, filter?: Filter): void };
  }
  export namespace offscreen {
    function createDocument(details: { url: string; reasons: string[]; justification: string }): Promise<void>;
    function closeDocument(): Promise<void>;
    function hasDocument(): Promise<boolean>;
  }
  export namespace tabs {
    interface Tab {
      id?: number;
      url?: string;
      pendingUrl?: string;
      title?: string;
      active: boolean;
      windowId: number;
      groupId: number;
      status?: string;
      lastAccessed?: number;
      discarded?: boolean;
    }
    function create(properties: {
      url: string;
      windowId?: number;
      active?: boolean;
      openerTabId?: number;
    }): Promise<Tab>;
    function getCurrent(): Promise<Tab | undefined>;
    function get(tabId: number): Promise<Tab>;
    function query(filter: {
      url?: string[];
      groupId?: number;
      active?: boolean;
      lastFocusedWindow?: boolean;
      currentWindow?: boolean;
    }): Promise<Tab[]>;
    function update(tabId: number, properties: { url?: string; active?: boolean }): Promise<Tab | undefined>;
    function remove(tabId: number): Promise<void>;
    function goBack(tabId: number): Promise<void>;
    function goForward(tabId: number): Promise<void>;
    function reload(tabId: number): Promise<void>;
    function group(options: {
      tabIds: number[];
      groupId?: number;
      createProperties?: { windowId: number };
    }): Promise<number>;
    function ungroup(tabIds: number[]): Promise<void>;
    interface TabChange {
      url?: string;
      title?: string;
      groupId?: number;
      status?: string;
    }
    type TabUpdatedListener = (tabId: number, change: TabChange, tab: Tab) => void;
    const onUpdated: {
      addListener(listener: TabUpdatedListener): void;
      removeListener(listener: TabUpdatedListener): void;
    };
    const onRemoved: {
      addListener(listener: (tabId: number) => void): void;
      removeListener(listener: (tabId: number) => void): void;
    };
    const onActivated: { addListener(listener: (info: { tabId: number; windowId: number }) => void): void };
    const onCreated: { addListener(listener: (tab: Tab) => void): void };
    const onAttached: {
      addListener(listener: (tabId: number, info: { newWindowId: number; newPosition: number }) => void): void;
    };
  }
  export namespace scripting {
    function executeScript(injection: { target: { tabId: number }; files: string[] }): Promise<unknown[]>;
    function insertCSS(injection: { target: { tabId: number }; files: string[] }): Promise<void>;
  }
  export namespace tabGroups {
    const TAB_GROUP_ID_NONE: number;
    interface TabGroup {
      id: number;
      title?: string;
      windowId: number;
    }
    type Color = "grey" | "blue" | "red" | "yellow" | "green" | "pink" | "purple" | "cyan" | "orange";
    function get(groupId: number): Promise<TabGroup>;
    function query(filter: { title?: string; windowId?: number }): Promise<TabGroup[]>;
    function update(groupId: number, properties: { title?: string; color?: Color }): Promise<TabGroup | undefined>;
  }
  namespace _debugger {
    interface Debuggee {
      tabId: number;
      sessionId?: string;
    }
    function attach(target: Debuggee, version: string): Promise<void>;
    function detach(target: Debuggee): Promise<void>;
    type ParamValue = string | number | boolean | null | ParamValue[] | { readonly [key: string]: ParamValue };
    type Params = { readonly [key: string]: ParamValue };
    function sendCommand(target: Debuggee, method: string, params?: Params): Promise<unknown>;
    const onDetach: { addListener(listener: (source: { tabId?: number }, reason: string) => void): void };
    type EventListener = (source: Partial<Debuggee>, method: string, params?: unknown) => void;
    const onEvent: {
      addListener(listener: EventListener): void;
      removeListener(listener: EventListener): void;
    };
  }

  export { _debugger as debugger };
  export namespace downloads {
    interface DownloadItem {
      id: number;
      url: string;
      finalUrl: string;
      referrer: string;
      filename: string;
    }
    function cancel(downloadId: number): Promise<void>;
    const onDeterminingFilename: {
      addListener(listener: (item: DownloadItem, suggest: () => void) => boolean | undefined): void;
      removeListener(listener: (item: DownloadItem, suggest: () => void) => boolean | undefined): void;
    };
  }
  export namespace permissions {
    interface Permissions {
      origins?: string[];
      permissions?: string[];
    }
    function contains(permissions: Permissions): Promise<boolean>;
    function request(permissions: Permissions): Promise<boolean>;
  }
  export namespace identity {
    function launchWebAuthFlow(details: {
      url: string;
      interactive: boolean;
      abortOnLoadForNonInteractive?: boolean;
      timeoutMsForNonInteractive?: number;
    }): Promise<string | undefined>;
  }
}

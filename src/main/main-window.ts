import { join } from "node:path";
import {
  type AgentSummary,
  type AppVariant,
  type CentralAuthState,
  type ChatWindowTarget,
  type ComputerUseHighlightPlacement,
  type DashboardWindowTarget,
  type EmailWindowTarget,
  type HostStatus,
  IPC_ENDPOINTS,
  LOCAL_SERVER_ID,
  type MacPermissionId,
  type QuitGuard,
} from "@openbot/contracts/ipc";
import type { AppTextKey, AppTranslate, LayoutDirection } from "@openbot/i18n";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Effect } from "effect";
import {
  app,
  BrowserWindow,
  clipboard,
  type Display,
  dialog,
  type Event as ElectronEvent,
  type Input,
  Menu,
  type MenuItemConstructorOptions,
  type Point,
  type Rectangle,
  type RenderProcessGoneDetails,
  screen,
  session,
  type WebContents,
  webContents,
} from "electron";
import type { AgentService } from "../backend/agent-service";
import type { BrowserHost } from "../backend/browser-host";
import {
  type ChatEditAction,
  chatContextMenuItems,
  isCloseBrowserTabShortcut,
  isSelectAllShortcut,
  isToggleDevToolsShortcut,
} from "../backend/browser-shortcuts";
import { allowPinchZoom } from "../backend/pinch-zoom";
import { copyAttachmentImage } from "./chat-image-clipboard";
import type { HighlightDisplay } from "./computer-use-highlight-window";
import type { PermissionGuide } from "./computer-use-permission-help-window";
import { shouldShowDevelopmentWindow } from "./development-profile";
import { dynamicIslandNotchSizeForDisplay } from "./dynamic-island-window";
import { type InterfaceSizeService, type InterfaceSizeStep, interfaceSizeShortcut } from "./interface-size-service";
import { withLocalHostSummary } from "./ipc/team-handlers";
import { keepOverlayOnAllHyprlandWorkspaces } from "./linux-hyprland-overlay";
import {
  desktopLayoutZoomFactor,
  NARROWEST_LAYOUT_WIDTH,
  onTilingLinuxDesktop,
  windowMinimumSize,
} from "./linux-tiling-desktop";
import { usesX11Windows } from "./linux-wayland-output";
import { isMacDockHidden, keepDockWhileWindowShows, showMacDock } from "./mac-dock";
import {
  hidePanelFromWindowSwitchers,
  keepPanelStationary,
  keepPanelThroughAppHide,
  preventPanelActivation,
  showPanelWithoutAnimation,
} from "./mac-panel-activation";
import { frontSystemSettingsWindow, type SettingsWindow } from "./mac-system-settings-window";
import {
  createMainWindowBoundsRecorder,
  presentMainWindow,
  readMainWindowBounds,
  resolveMainWindowBounds,
  writeMainWindowBounds,
} from "./main-window-state";
import { createQuitShortcut, isQuitGuarded, type QuitShortcut } from "./quit-shortcut";
import type { RemoteServerManager } from "./remote-server-manager";
import type { RemoteWorkflowError } from "./remote-service-effects";
import { sendToRenderer } from "./renderer-ipc";
import { isTrustedRendererUrl } from "./trusted-renderer";
import type { UpdateService } from "./update-service";
import { followWindowGlass, glassWindowOptions } from "./window-appearance";
import { followWindowButtonSide, WINDOW_BUTTON_INSET } from "./window-buttons";

const MAIN_WINDOW_DARK_BACKGROUND = "#0b0d0e";
const logger = createOpenBotLogger("main-window");

const FIRST_LOAD_ATTEMPTS = 3;
const SANDBOXED_RENDERER_BLOCKED_EXIT_CODE = -2147483645;
const RENDERER_RELOAD_MAX = 3;
const RENDERER_RELOAD_WINDOW_MS = 60_000;
const RESTARTED_RENDERER_QUERY = "restarted";
const RELOADABLE_RENDERER_EXITS: ReadonlySet<RenderProcessGoneDetails["reason"]> = new Set([
  "crashed",
  "oom",
  "killed",
  "abnormal-exit",
]);

interface MainWindowApplicationServices {
  browser: BrowserHost;
  centralAuth: { getState(): CentralAuthState };
  host: { getStatus(): HostStatus };
  remoteServers: RemoteServerManager;
  interfaceSize: InterfaceSizeService;
}

const CHAT_EDIT_ACTIONS = {
  undo: { label: "menu.undo", accelerator: "CommandOrControl+Z", run: (contents) => contents.undo() },
  redo: {
    label: "menu.redo",
    accelerator: process.platform === "win32" ? "Control+Y" : "Shift+CommandOrControl+Z",
    run: (contents) => contents.redo(),
  },
  cut: { label: "menu.cut", accelerator: "CommandOrControl+X", run: (contents) => contents.cut() },
  copy: { label: "menu.copy", accelerator: "CommandOrControl+C", run: (contents) => contents.copy() },
  paste: { label: "menu.paste", accelerator: "CommandOrControl+V", run: (contents) => contents.paste() },
  pasteAndMatchStyle: {
    label: "menu.pasteAndMatchStyle",
    accelerator: "Command+Option+Shift+V",
    run: (contents) => contents.pasteAndMatchStyle(),
  },
  delete: { label: "menu.delete", accelerator: undefined, run: (contents) => contents.delete() },
  selectAll: { label: "menu.selectAll", accelerator: "CommandOrControl+A", run: (contents) => contents.selectAll() },
} as const satisfies Record<
  ChatEditAction,
  { label: AppTextKey; accelerator: string | undefined; run: (contents: WebContents) => void }
>;

const MAIN_WINDOW_MINIMUM_SIZE = { minWidth: NARROWEST_LAYOUT_WIDTH, minHeight: 480 } as const;

export interface MainWindowHolder {
  current: BrowserWindow | null;
  load: Promise<BrowserWindow> | null;
}

export function createMainWindowHolder(): MainWindowHolder {
  return { current: null, load: null };
}

export interface MainWindowContext {
  holder: MainWindowHolder;
  statePath: string;
  appIconPath: string;
  developmentProfile: string | null;
  developmentRemoteRole: "host" | "client" | null;
  developmentTestClientEnabled: boolean;
  server: boolean;
  stopsFirstRenderer: boolean;
  isQuitting: () => boolean;
  keepRunningInBackground: () => boolean;
  getServices: () => MainWindowApplicationServices | null;
  getTranslate: () => AppTranslate;
  getLayoutDirection: () => LayoutDirection;
  onRendererLoadStarted: () => void;
  onRendererGone: () => void;
  onMainWindowCreated: (window: BrowserWindow) => void;
  reportError: (message: string, error: unknown) => void;
  quitFromShortcut: () => void;
  workingAgents: () => AgentSummary[];
  quitGuard: () => QuitGuard;
  onHiddenWhileWorking: (hidden: boolean) => void;
}

export class BlockedWindowError extends Error {}

export interface MainWindowController {
  getMainWindow: () => BrowserWindow | null;
  getChatWindows: () => BrowserWindow[];
  getSecondaryWindows: () => BrowserWindow[];
  applyInterfaceSize: (zoomFactor: number) => void;
  chatWindowTarget: (window: BrowserWindow) => ChatWindowTarget | null;
  chatWindowTargets: () => ChatWindowTarget[];
  openChatWindow: (target: ChatWindowTarget) => void;
  openEmailWindow: (target: EmailWindowTarget) => void;
  openDashboardWindow: (target: DashboardWindowTarget) => void;
  openMainWindow: () => BrowserWindow;
  ensureMainWindow: () => Promise<BrowserWindow>;
  loadRenderer: (window: BrowserWindow) => Promise<void>;
  restoreMainWindowBounds: () => Effect.Effect<void>;
  flushMainWindowBounds: () => Effect.Effect<void, RemoteWorkflowError>;
  handleQuitShortcut: (window: BrowserWindow, input: Input) => boolean;
}

export function createMainWindowController({
  holder,
  statePath,
  appIconPath,
  developmentProfile,
  developmentRemoteRole,
  developmentTestClientEnabled,
  server,
  stopsFirstRenderer,
  isQuitting,
  keepRunningInBackground,
  getServices,
  getTranslate,
  getLayoutDirection,
  onRendererLoadStarted,
  onRendererGone,
  onMainWindowCreated,
  reportError,
  quitFromShortcut,
  workingAgents,
  quitGuard,
  onHiddenWhileWorking,
}: MainWindowContext): MainWindowController {
  const quitShortcut =
    process.platform === "darwin"
      ? createQuitShortcut({
          quit: quitFromShortcut,
          isQuitting,
          workingAgents,
          guard: quitGuard,
          showHint: (window, agents) => sendToRenderer(window, IPC_ENDPOINTS.app.quitShortcutHint, agents),
        })
      : null;
  const { restoreMainWindowBounds, currentMainWindowBounds, rememberMainWindowBounds, flushMainWindowBounds } =
    createMainWindowBoundsRecorder({
      getMainWindow: () => holder.current,
      readBounds: () => readMainWindowBounds(statePath),
      writeBounds: (bounds) => writeMainWindowBounds(statePath, bounds),
      reportError,
    });
  let rendererReloadTimes: number[] = [];
  let firstLoadPending = false;
  let firstLoadRendererExits: boolean[] = [];
  let firstRendererStopped = false;
  let rendererStoppedDialogOpen = false;
  let closeConfirmationOpen = false;
  let closeConfirmed = false;

  function reloadStoppedRenderer(window: BrowserWindow): void {
    setImmediate(() => {
      if (window.isDestroyed()) return;
      loadRenderer(window, { restarted: true }).catch((error: unknown) =>
        reportError("Could not reload the main window after its renderer stopped", error),
      );
    });
  }

  function askAfterRendererStopped(window: BrowserWindow): void {
    if (rendererStoppedDialogOpen || window.isDestroyed() || !window.webContents.isCrashed()) return;
    if (!window.isVisible()) {
      window.once("show", () => askAfterRendererStopped(window));
      return;
    }
    const translate = getTranslate();
    rendererStoppedDialogOpen = true;
    void dialog
      .showMessageBox(window, {
        type: "warning",
        message: translate("window.rendererStoppedTitle"),
        detail: translate("window.rendererStoppedBody"),
        buttons: [translate("window.rendererStoppedReload"), translate("menu.quitConfirm")],
        defaultId: 0,
        cancelId: 0,
        noLink: true,
      })
      .then(({ response }) => {
        if (window.isDestroyed() || isQuitting()) return;
        if (response === 1) {
          app.quit();
          return;
        }
        rendererReloadTimes = [];
        reloadStoppedRenderer(window);
      })
      .catch((error: unknown) => reportError("Unable to ask after the main window stopped:", error))
      .finally(() => {
        rendererStoppedDialogOpen = false;
      });
  }

  function confirmCloseWhileWorking(window: BrowserWindow): void {
    const translate = getTranslate();
    closeConfirmationOpen = true;
    void dialog
      .showMessageBox(window, {
        type: "question",
        message: translate("menu.closeWorkingTitle", { count: workingAgents().length }),
        detail: translate("menu.closeWorkingBody"),
        buttons: [translate("menu.closeKeepRunning"), translate("menu.quitConfirm"), translate("common.cancel")],
        defaultId: 0,
        cancelId: 2,
        noLink: true,
      })
      .then(({ response }) => {
        if (window.isDestroyed()) return;
        if (response === 0) {
          rememberMainWindowBounds(window.getNormalBounds());
          getServices()?.browser.releaseUserControlHeldBy({ kind: "local" });
          onHiddenWhileWorking(true);
          hideAfterFullScreen(window);
        } else if (response === 1) {
          closeConfirmed = true;
          window.close();
        }
      })
      .catch((error: unknown) => reportError("Unable to ask before the main window closes:", error))
      .finally(() => {
        closeConfirmationOpen = false;
      });
  }

  function hideAfterFullScreen(window: BrowserWindow): void {
    cancelFullScreenHide(window);
    if (process.platform !== "darwin" || !window.isFullScreen()) {
      window.hide();
      return;
    }
    const hide = () => {
      pendingFullScreenHides.delete(window);
      if (!window.isDestroyed() && !window.isFullScreen()) window.hide();
    };
    pendingFullScreenHides.set(window, hide);
    window.once("leave-full-screen", hide);
    window.setFullScreen(false);
  }

  function applyMainWindowMinimumSize(window: BrowserWindow): void {
    const interfaceSize = getServices()?.interfaceSize;
    if (!interfaceSize || window.isDestroyed()) return;
    const { minWidth, minHeight } = windowMinimumSize(MAIN_WINDOW_MINIMUM_SIZE);
    window.setMinimumSize(
      Math.ceil(minWidth * interfaceSize.zoomFactor),
      Math.ceil(minHeight * interfaceSize.zoomFactor),
    );
  }

  function applyMainWindowZoom(window: BrowserWindow): void {
    const interfaceSize = getServices()?.interfaceSize;
    if (!interfaceSize || window.isDestroyed()) return;
    const zoom = desktopLayoutZoomFactor(window.getContentBounds().width, interfaceSize.zoomFactor);
    if (window.webContents.getZoomFactor() !== zoom) window.webContents.setZoomFactor(zoom);
  }

  function createWindow(): BrowserWindow {
    const cursor = screen.getCursorScreenPoint();
    const minimumSize = windowMinimumSize(MAIN_WINDOW_MINIMUM_SIZE);
    const bounds = resolveMainWindowBounds(
      currentMainWindowBounds(),
      screen.getAllDisplays().map((display) => display.workArea),
      screen.getDisplayNearestPoint(cursor).workArea,
      { width: 1200, height: 820 },
      { width: minimumSize.minWidth, height: minimumSize.minHeight },
    );
    const window = new BrowserWindow({
      ...bounds,
      ...minimumSize,
      show: false,
      ...glassWindowOptions(MAIN_WINDOW_DARK_BACKGROUND),
      title:
        developmentProfile === "test-client"
          ? getTranslate()("window.localClientTitle")
          : getTranslate()("window.localHostTitle"),
      icon: appIconPath,
      ...(process.platform === "darwin"
        ? { titleBarStyle: "hidden" as const, trafficLightPosition: WINDOW_BUTTON_INSET }
        : {}),
      webPreferences: {
        preload: join(__dirname, "../preload/index.cjs"),
        contextIsolation: true,
        devTools: true,
        sandbox: true,
        nodeIntegration: false,
        webSecurity: true,
        backgroundThrottling: !backgroundWindows,
      },
    });
    hideMenuBar(window);
    followWindowGlass(window, MAIN_WINDOW_DARK_BACKGROUND);

    window.once("ready-to-show", () => {
      performance.mark("openbot:window-ready");
      if (startWindowsShow(developmentRemoteRole, developmentTestClientEnabled)) {
        if (backgroundWindows) window.showInactive();
        else window.show();
      }
    });
    window.on("close", (event) => {
      if (
        process.platform !== "darwin" &&
        !keepRunningInBackground() &&
        !isQuitting() &&
        !closeConfirmed &&
        workingAgents().length > 0
      ) {
        event.preventDefault();
        if (!closeConfirmationOpen) confirmCloseWhileWorking(window);
        return;
      }
      rememberMainWindowBounds(window.getNormalBounds());
      getServices()?.browser.releaseUserControlHeldBy({ kind: "local" });
      if ((process.platform === "darwin" || keepRunningInBackground()) && !isQuitting()) {
        event.preventDefault();
        hideAfterFullScreen(window);
      }
    });
    window.on("show", () => onHiddenWhileWorking(false));
    onMainWindowCreated(window);
    keepDockWhileWindowShows(window);
    window.on("closed", () => {
      if (holder.current === window) holder.current = null;
      for (const chat of chatWindows.values()) chat.window.close();
      for (const email of emailWindows.values()) email.close();
      for (const dashboard of dashboardWindows.values()) dashboard.close();
    });
    window.on("move", () => rememberMainWindowBounds(window.getNormalBounds()));
    window.on("resize", () => {
      rememberMainWindowBounds(window.getNormalBounds());
      applyMainWindowZoom(window);
    });

    if (onTilingLinuxDesktop) window.webContents.setZoomMode("isolated");
    window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    window.webContents.on("did-navigate", onRendererLoadStarted);
    window.webContents.on("did-navigate", () => {
      applyMainWindowZoom(window);
      applyMainWindowMinimumSize(window);
    });
    window.webContents.on("render-process-gone", onRendererGone);
    window.webContents.once("destroyed", onRendererGone);
    window.webContents.on("render-process-gone", (_event, details) => {
      logger.warn("The main window renderer stopped.", { reason: details.reason, exitCode: details.exitCode });
      if (firstLoadPending) firstLoadRendererExits.push(isBlockedSandboxedRenderer(details));
      const now = Date.now();
      rendererReloadTimes = rendererReloadTimes.filter((time) => now - time < RENDERER_RELOAD_WINDOW_MS);
      if (isQuitting() || window.isDestroyed() || firstLoadPending || !RELOADABLE_RENDERER_EXITS.has(details.reason))
        return;
      if (rendererReloadTimes.length >= RENDERER_RELOAD_MAX) {
        askAfterRendererStopped(window);
        return;
      }
      rendererReloadTimes.push(now);
      reloadStoppedRenderer(window);
    });
    attachAppInput(window, getServices, getTranslate, { closesBrowserTabs: true, quitShortcut });
    allowPinchZoom(window.webContents);
    followWindowButtonSide(window, getLayoutDirection);
    window.webContents.on("will-navigate", (event, targetUrl) => {
      if (!isTrustedRendererUrl(targetUrl)) event.preventDefault();
    });
    window.webContents.on("did-finish-load", () => {
      const services = getServices();
      if (services) {
        Effect.runFork(services.remoteServers.refreshRuntimeSnapshots());
      }
    });
    window.webContents.on("did-stop-loading", () => {
      const services = getServices();
      if (!services) return;
      sendToRenderer(window, IPC_ENDPOINTS.auth.event, services.centralAuth.getState());
      sendToRenderer(
        window,
        IPC_ENDPOINTS.servers.event,
        withLocalHostSummary(services.remoteServers.list(), services.host.getStatus()),
      );
    });

    return window;
  }

  const chatWindows = new Map<string, { target: ChatWindowTarget; window: BrowserWindow }>();

  function chatWindowTargets(): ChatWindowTarget[] {
    return [...chatWindows.values()].map(({ target }) => target);
  }

  function announceChatWindows(): void {
    const targets = chatWindowTargets();
    sendToRenderer(holder.current, IPC_ENDPOINTS.app.chatWindows, targets);
    getServices()?.remoteServers.setChatWindowServers(new Set(targets.map((target) => target.serverId)));
  }

  const emailWindows = new Map<string, BrowserWindow>();

  function emailWindowList(): BrowserWindow[] {
    return [...emailWindows.values()].filter((window) => !window.isDestroyed());
  }

  const dashboardWindows = new Map<string, BrowserWindow>();

  function dashboardWindowList(): BrowserWindow[] {
    return [...dashboardWindows.values()].filter((window) => !window.isDestroyed());
  }

  function secondaryWindowList(): BrowserWindow[] {
    return [...chatWindowList(), ...emailWindowList(), ...dashboardWindowList()];
  }

  function chatWindowList(): BrowserWindow[] {
    return [...chatWindows.values()].map((chat) => chat.window).filter((window) => !window.isDestroyed());
  }

  function focusExistingWindow(window: BrowserWindow | undefined): boolean {
    if (!window || window.isDestroyed()) return false;
    if (window.isMinimized()) window.restore();
    window.show();
    window.focus();
    return true;
  }

  function createSecondaryWindow(options: {
    width: number;
    height: number;
    minWidth: number;
    minHeight: number;
    onClosed: () => void;
  }): BrowserWindow {
    const window = new BrowserWindow({
      width: options.width,
      height: options.height,
      ...windowMinimumSize({ minWidth: options.minWidth, minHeight: options.minHeight }),
      show: false,
      ...glassWindowOptions(MAIN_WINDOW_DARK_BACKGROUND),
      title: getTranslate()("window.localHostTitle"),
      icon: appIconPath,
      ...(process.platform === "darwin"
        ? { titleBarStyle: "hidden" as const, trafficLightPosition: WINDOW_BUTTON_INSET }
        : {}),
      webPreferences: {
        preload: join(__dirname, "../preload/index.cjs"),
        contextIsolation: true,
        devTools: true,
        sandbox: true,
        nodeIntegration: false,
        webSecurity: true,
      },
    });
    hideMenuBar(window);
    followWindowGlass(window, MAIN_WINDOW_DARK_BACKGROUND);
    window.once("ready-to-show", () => window.show());
    window.on("closed", options.onClosed);
    keepDockWhileWindowShows(window);
    window.webContents.on("render-process-gone", () => {
      if (!window.isDestroyed()) window.destroy();
    });
    window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    window.webContents.on("will-navigate", (event, targetUrl) => {
      if (!isTrustedRendererUrl(targetUrl)) event.preventDefault();
    });
    window.webContents.on("did-navigate", () => {
      const interfaceSize = getServices()?.interfaceSize;
      if (interfaceSize) window.webContents.setZoomFactor(interfaceSize.zoomFactor);
    });
    attachAppInput(window, getServices, getTranslate, { closesBrowserTabs: false, quitShortcut });
    allowPinchZoom(window.webContents);
    followWindowButtonSide(window, getLayoutDirection);
    return window;
  }

  function loadSecondaryWindow(window: BrowserWindow, query: Record<string, string>, failure: string): void {
    const url = appRendererUrl(process.env.ELECTRON_RENDERER_URL);
    for (const [name, value] of Object.entries(query)) url.searchParams.set(name, value);
    window.loadURL(url.toString()).catch((error: unknown) => {
      reportError(failure, error);
      if (!window.isDestroyed()) window.destroy();
    });
  }

  function openChatWindow(target: ChatWindowTarget): void {
    const key = chatWindowKey(target);
    if (focusExistingWindow(chatWindows.get(key)?.window)) return;
    const query = { window: "chat", server: target.serverId, agent: target.agentId };
    const window = createSecondaryWindow({
      width: 560,
      height: 760,
      minWidth: 380,
      minHeight: 480,
      onClosed: () => {
        if (chatWindows.get(key)?.window === window) chatWindows.delete(key);
        announceChatWindows();
      },
    });
    chatWindows.set(key, { target: { serverId: target.serverId, agentId: target.agentId }, window });
    announceChatWindows();
    loadSecondaryWindow(window, query, "Could not load the chat window");
  }

  function openEmailWindow(target: EmailWindowTarget): void {
    const key = target.serverId;
    if (focusExistingWindow(emailWindows.get(key))) return;
    const query = { window: "email", server: target.serverId };
    const window = createSecondaryWindow({
      width: 1180,
      height: 780,
      minWidth: 900,
      minHeight: 480,
      onClosed: () => {
        if (emailWindows.get(key) === window) emailWindows.delete(key);
      },
    });
    emailWindows.set(key, window);
    loadSecondaryWindow(window, query, "Could not load the email window");
  }

  function openDashboardWindow(target: DashboardWindowTarget): void {
    const key = target.serverId;
    if (focusExistingWindow(dashboardWindows.get(key))) return;
    const query = { window: "dashboard", server: target.serverId };
    const window = createSecondaryWindow({
      width: 1180,
      height: 780,
      minWidth: 900,
      minHeight: 480,
      onClosed: () => {
        if (dashboardWindows.get(key) === window) dashboardWindows.delete(key);
      },
    });
    dashboardWindows.set(key, window);
    loadSecondaryWindow(window, query, "Could not load the dashboard window");
  }

  function openMainWindow(): BrowserWindow {
    const window = createWindow();
    holder.current = window;
    return window;
  }

  async function loadRenderer(window: BrowserWindow, options: { restarted?: boolean } = {}): Promise<void> {
    if (server) return;
    if (options.restarted) return loadRendererOnce(window, options);
    firstLoadPending = true;
    firstLoadRendererExits = [];
    try {
      for (let attempt = 1; ; attempt += 1) {
        try {
          return await loadRendererOnce(window);
        } catch (error) {
          if (attempt >= FIRST_LOAD_ATTEMPTS || window.isDestroyed() || !isFailedLoad(error)) {
            if (!isFailedLoad(error) || !firstLoadRendererExits.length || !firstLoadRendererExits.every(Boolean))
              throw error;
            logger.warn(
              "The main window did not load, because its renderer was blocked at each start.",
              toLogValue(error),
            );
            throw new BlockedWindowError(sourceText("error.app.windowBlockedBySecuritySoftware"), { cause: error });
          }
          logger.warn(
            `The main window did not load (attempt ${attempt} of ${FIRST_LOAD_ATTEMPTS}). Loading it again.`,
            toLogValue(error),
          );
        }
      }
    } finally {
      firstLoadPending = false;
    }
  }

  function loadRendererOnce(window: BrowserWindow, options: { restarted?: boolean } = {}): Promise<void> {
    stopFirstRendererForTest(window);
    onRendererLoadStarted();
    const url = appRendererUrl(process.env.ELECTRON_RENDERER_URL);
    if (options.restarted) url.searchParams.set(RESTARTED_RENDERER_QUERY, "1");
    return window.loadURL(url.toString()).catch((error: unknown) => {
      if (!isReplacedLoad(error) || window.isDestroyed() || !window.webContents.isLoading()) throw error;
      return replacementLoad(window.webContents, error);
    });
  }

  function stopFirstRendererForTest(window: BrowserWindow): void {
    if (!stopsFirstRenderer || firstRendererStopped) return;
    firstRendererStopped = true;
    window.webContents.once("did-navigate", () => window.webContents.forcefullyCrashRenderer());
  }

  async function ensureMainWindow(): Promise<BrowserWindow> {
    const existing = holder.current;
    if (existing && !existing.isDestroyed()) return existing;
    if (holder.load) return holder.load;
    const window = openMainWindow();
    holder.load = loadRenderer(window)
      .then(() => window)
      .catch((error) => {
        if (!window.isDestroyed()) window.destroy();
        if (holder.current === window) holder.current = null;
        throw error;
      })
      .finally(() => {
        holder.load = null;
      });
    return holder.load;
  }

  return {
    getMainWindow: () => holder.current,
    getChatWindows: chatWindowList,
    getSecondaryWindows: secondaryWindowList,
    applyInterfaceSize: (zoomFactor: number) => {
      if (holder.current) {
        applyMainWindowZoom(holder.current);
        applyMainWindowMinimumSize(holder.current);
      }
      for (const window of secondaryWindowList()) window.webContents.setZoomFactor(zoomFactor);
    },
    chatWindowTarget: (window: BrowserWindow) =>
      [...chatWindows.values()].find((chat) => chat.window === window)?.target ?? null,
    chatWindowTargets,
    openChatWindow,
    openEmailWindow,
    openDashboardWindow,
    openMainWindow,
    ensureMainWindow,
    loadRenderer,
    restoreMainWindowBounds,
    flushMainWindowBounds,
    handleQuitShortcut: (window, input) => quitShortcut?.handleInput(window, input) ?? false,
  };
}

function attachAppInput(
  window: BrowserWindow,
  getServices: () => MainWindowApplicationServices | null,
  getTranslate: () => AppTranslate,
  { closesBrowserTabs, quitShortcut }: { closesBrowserTabs: boolean; quitShortcut: QuitShortcut | null },
): void {
  if (quitShortcut) window.on("blur", () => quitShortcut.handleBlur(window));
  window.webContents.on("before-input-event", (event, input) => {
    if (quitShortcut?.handleInput(window, input)) {
      event.preventDefault();
      return;
    }
    if (isToggleDevToolsShortcut(input)) {
      event.preventDefault();
      window.webContents.toggleDevTools();
      return;
    }
    const frameFocused = Boolean(window.webContents.focusedFrame?.parent);
    const sizeStep = interfaceSizeShortcut(input, process.platform === "darwin");
    const interfaceSize = getServices()?.interfaceSize;
    const sizeKeyInMenu = !input.shift && input.key !== "+";
    if (!(frameFocused && sizeKeyInMenu) && sizeStep && interfaceSize) {
      event.preventDefault();
      Effect.runFork(interfaceSize.step(sizeStep));
      return;
    }
    if (!frameFocused && isSelectAllShortcut(input)) {
      event.preventDefault();
      void window.webContents.executeJavaScript(
        `(() => {
          const active = document.activeElement;
          if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) {
            active.select();
            return;
          }
          if (active instanceof HTMLCanvasElement) {
            const key = { key: "a", code: "KeyA", ctrlKey: ${input.control}, metaKey: ${input.meta}, bubbles: true };
            active.dispatchEvent(new KeyboardEvent("keydown", key));
            return;
          }
          if (!(active instanceof HTMLElement) || !active.isContentEditable) return;
          const range = document.createRange();
          range.selectNodeContents(active);
          const selection = window.getSelection();
          selection?.removeAllRanges();
          selection?.addRange(range);
        })()`,
        true,
      );
      return;
    }
    const services = getServices();
    const tabId = services?.browser.activeTabId;
    if (
      !closesBrowserTabs ||
      !services ||
      !tabId ||
      services.remoteServers.activeServerId !== LOCAL_SERVER_ID ||
      !services.browser.visible ||
      !isCloseBrowserTabShortcut(input)
    ) {
      return;
    }
    event.preventDefault();
    setImmediate(() => void Effect.runPromise(services.browser.close(tabId)).catch(() => undefined));
  });
  window.webContents.on("context-menu", (event, params) => {
    const items = chatContextMenuItems({
      selectionText: params.selectionText,
      isEditable: params.isEditable,
      linkURL: params.linkURL,
      mediaType: params.mediaType,
      hasImageContents: params.hasImageContents,
      misspelledWord: params.misspelledWord,
      dictionarySuggestions: params.dictionarySuggestions,
      editFlags: params.editFlags,
      pasteAndMatchStyle: process.platform === "darwin",
    });
    if (items.length === 0) return;
    event.preventDefault();
    const t = getTranslate();
    Menu.buildFromTemplate(
      items.map((item) => {
        if (item.kind === "separator") return { type: "separator" } as const;
        if (item.kind === "copy-email")
          return {
            label: t("menu.copyEmailAddress"),
            click: () => clipboard.writeText(item.address),
          };
        if (item.kind === "copy-link")
          return {
            label: t("menu.copyLink"),
            click: () => clipboard.writeText(params.linkURL),
          };
        if (item.kind === "copy-image")
          return {
            label: t("menu.copyImage"),
            click: () => {
              if (window.isDestroyed()) return;
              void Effect.runPromise(copyAttachmentImage(window.webContents.session, params.srcURL)).then((copied) => {
                if (!copied && !window.isDestroyed()) window.webContents.copyImageAt(params.x, params.y);
              });
            },
          };
        if (item.kind === "spelling")
          return {
            label: item.suggestion,
            click: () => {
              if (!window.isDestroyed()) window.webContents.replaceMisspelling(item.suggestion);
            },
          };
        const action = CHAT_EDIT_ACTIONS[item.action];
        return {
          label: t(action.label),
          ...(action.accelerator ? { accelerator: action.accelerator, registerAccelerator: false } : {}),
          enabled: item.enabled,
          click: () => {
            if (!window.isDestroyed()) action.run(window.webContents);
          },
        };
      }),
    ).popup({ window });
  });
}

function x11AboveAppsWindowType(): "splash" | "dock" {
  return process.env.HYPRLAND_INSTANCE_SIGNATURE ? "splash" : "dock";
}

export function createDynamicIslandWindow(bounds: Rectangle, _display: Display): BrowserWindow {
  const x11 = process.platform === "linux";
  const window = new BrowserWindow({
    ...bounds,
    show: false,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    focusable: x11,
    hiddenInMissionControl: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    enableLargerThanScreen: true,
    hasShadow: false,
    skipTaskbar: true,
    type: process.platform === "darwin" ? "panel" : x11 ? x11AboveAppsWindowType() : "toolbar",
    backgroundColor: "#00000000",
    webPreferences: {
      preload: join(__dirname, "../preload/index.cjs"),
      contextIsolation: true,
      devTools: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  });
  preventPanelActivation(window);
  hidePanelFromWindowSwitchers(window);
  keepOverlayOnAllHyprlandWorkspaces(window, process.env);
  window.webContents.setZoomMode("isolated");
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event, targetUrl) => {
    if (!isTrustedRendererUrl(targetUrl)) event.preventDefault();
  });
  return window;
}

function createAgentPanel(bounds: Rectangle, kind: "dock" | "screen" | "speech"): BrowserWindow {
  const selection = kind === "screen";
  const x11 = process.platform === "linux";
  const window = new BrowserWindow({
    ...bounds,
    show: false,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    focusable: selection || (x11 && kind === "dock"),
    acceptFirstMouse: kind === "speech",
    enableLargerThanScreen: selection,
    hiddenInMissionControl: true,
    resizable: false,
    movable: kind === "speech",
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    hasShadow: false,
    skipTaskbar: true,
    type: process.platform === "darwin" ? "panel" : x11 ? x11AboveAppsWindowType() : "toolbar",
    backgroundColor: "#00000000",
    webPreferences: {
      preload: join(__dirname, "../preload/index.cjs"),
      contextIsolation: true,
      devTools: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  });
  preventPanelActivation(window);
  hidePanelFromWindowSwitchers(window);
  keepPanelThroughAppHide(window);
  keepOverlayOnAllHyprlandWorkspaces(window, process.env);
  window.webContents.setZoomMode("isolated");
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event, targetUrl) => {
    if (kind !== "dock" || !isTrustedRendererUrl(targetUrl)) event.preventDefault();
  });
  return window;
}

export function createAgentDockWindow(bounds: Rectangle): BrowserWindow {
  return createAgentPanel(bounds, "dock");
}

export function createSelectionSpeechWindow(bounds: Rectangle): BrowserWindow {
  const window = createAgentPanel(bounds, "speech");
  window.setAlwaysOnTop(true, process.platform === "darwin" ? "floating" : "normal");
  window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  keepPanelStationary(window);
  showPanelWithoutAnimation(window);
  window.webContents.setZoomFactor(1);
  return window;
}

export function createScreenAskWindow(bounds: Rectangle): BrowserWindow {
  const window = createAgentPanel(bounds, "screen");
  window.setAlwaysOnTop(true, process.platform === "darwin" ? "screen-saver" : "normal");
  window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  keepPanelStationary(window);
  showPanelWithoutAnimation(window);
  window.setBounds(bounds, false);
  window.webContents.setZoomFactor(1);
  return window;
}

export function createComputerUseHighlightWindow(bounds: Rectangle): BrowserWindow {
  const window = new BrowserWindow({
    ...bounds,
    show: false,
    transparent: true,
    frame: false,
    focusable: false,
    hiddenInMissionControl: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    enableLargerThanScreen: true,
    hasShadow: false,
    skipTaskbar: true,
    acceptFirstMouse: false,
    type: "panel",
    backgroundColor: "#00000000",
    webPreferences: {
      preload: join(__dirname, "../preload/index.cjs"),
      contextIsolation: true,
      devTools: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  });
  window.setAlwaysOnTop(true, process.platform === "darwin" ? "floating" : "normal");
  window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  window.setIgnoreMouseEvents(true);
  window.webContents.setZoomMode("isolated");
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event, targetUrl) => {
    if (!isTrustedRendererUrl(targetUrl)) event.preventDefault();
  });
  return window;
}

const HELP_WIDTH = 356;
const HELP_HEIGHT = 164;
const SETTINGS_LIST_LEFT = 243;
const SETTINGS_LIST_RIGHT = 20;
const SETTINGS_LIST_TOP = { "screen-recording": 112, accessibility: 88 };

function permissionPanelBounds(settings: Rectangle | null): Rectangle {
  const work = settings
    ? screen.getDisplayMatching(settings).workArea
    : screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  const right = work.x + work.width - HELP_WIDTH - 12;
  const bottom = work.y + work.height - HELP_HEIGHT - 12;
  if (!settings) return { x: right, y: bottom, width: HELP_WIDTH, height: HELP_HEIGHT };
  const center = settings.x + (settings.width + SETTINGS_LIST_LEFT - SETTINGS_LIST_RIGHT) / 2;
  return {
    x: Math.max(work.x, Math.min(right, Math.round(center - HELP_WIDTH / 2))),
    y: Math.min(bottom, Math.round(settings.y + settings.height - 44)),
    width: HELP_WIDTH,
    height: HELP_HEIGHT,
  };
}

export function startPermissionGuide(panel: BrowserWindow, permission: MacPermissionId): PermissionGuide {
  let overlay: BrowserWindow | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const startupDeadline = Date.now() + 2500;
  let loaded = false;
  let pane: SettingsWindow | undefined;
  let last: Rectangle | undefined;
  function close() {
    clearTimeout(timer);
    if (overlay && !overlay.isDestroyed()) overlay.destroy();
    overlay = undefined;
  }
  function update(settings: SettingsWindow) {
    const position = permissionPanelBounds(settings);
    const top = Math.round(settings.y + SETTINGS_LIST_TOP[permission]);
    const bounds = {
      x: Math.round(settings.x + SETTINGS_LIST_LEFT),
      y: top,
      width: Math.round(settings.width - SETTINGS_LIST_LEFT - SETTINGS_LIST_RIGHT),
      height: position.y - top + 32,
    };
    if (
      last &&
      last.x === bounds.x &&
      last.y === bounds.y &&
      last.height === bounds.height &&
      last.width === bounds.width
    )
      return true;
    panel.setBounds(position, false);
    const listCenter = bounds.x + bounds.width / 2;
    const panelCenter = position.x + HELP_WIDTH / 2;
    if (bounds.height < 210 || Math.abs(listCenter - panelCenter) > 1) {
      last = undefined;
      return false;
    }
    last = bounds;
    if (overlay) {
      overlay.setBounds(bounds, false);
      return true;
    }
    const guide = createComputerUseHighlightWindow(bounds);
    overlay = guide;
    guide.setVisibleOnAllWorkspaces(false);
    const url = helperRendererUrl(process.env.ELECTRON_RENDERER_URL);
    url.searchParams.set("surface", "computer-use-permission-guide");
    void guide
      .loadURL(url.toString())
      .then(() => {
        if (guide.isDestroyed()) return;
        loaded = true;
      })
      .catch(close);
    return true;
  }
  function refresh() {
    try {
      if (panel.isDestroyed()) return close();
      const settings = frontSystemSettingsWindow();
      if (!settings && !overlay && Date.now() > startupDeadline) return close();
      timer = setTimeout(refresh, loaded && !settings ? 750 : 180);
      timer.unref();
      if (settings && pane && settings.windowId !== pane.windowId) return close();
      if (settings && loaded) pane ??= settings;
      if (!settings || (pane?.titleHash != null && settings.titleHash !== pane.titleHash) || !update(settings)) {
        if (overlay?.isVisible()) overlay.hide();
        return;
      }
      if (loaded && overlay && !overlay.isVisible()) overlay.showInactive();
    } catch (error) {
      close();
      logger.warn("Could not place the permission guide.", { error: toLogValue(error) });
    }
  }
  refresh();
  return { close };
}

export function createComputerUsePermissionHelpWindow(translate: AppTranslate): BrowserWindow {
  const window = new BrowserWindow({
    ...permissionPanelBounds(frontSystemSettingsWindow()),
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    acceptFirstMouse: true,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    backgroundColor: "#00000000",
    title: translate("window.computerUsePermissionTitle"),
    webPreferences: {
      preload: join(__dirname, "../preload/index.cjs"),
      contextIsolation: true,
      devTools: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  });
  window.setAlwaysOnTop(true, "floating");
  window.webContents.setZoomMode("isolated");
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event, targetUrl) => {
    if (!isTrustedRendererUrl(targetUrl)) event.preventDefault();
  });
  return window;
}

function appRendererUrl(developmentUrl: string | undefined): URL {
  return developmentUrl ? new URL(developmentUrl) : new URL("openbot-app://app/index.html");
}

function chatWindowKey(target: ChatWindowTarget): string {
  return JSON.stringify([target.serverId, target.agentId]);
}

const FAILED_LOAD_ERROR = -2;
const REPLACED_LOAD_ERROR = -3;

function isReplacedLoad(error: unknown): error is Error {
  return error instanceof Error && "errno" in error && error.errno === REPLACED_LOAD_ERROR;
}

function isBlockedSandboxedRenderer(details: RenderProcessGoneDetails): boolean {
  return (
    process.platform === "win32" &&
    details.reason === "crashed" &&
    details.exitCode === SANDBOXED_RENDERER_BLOCKED_EXIT_CODE
  );
}

function isFailedLoad(error: unknown): boolean {
  return error instanceof Error && "errno" in error && error.errno === FAILED_LOAD_ERROR;
}

function replacementLoad(contents: WebContents, replaced: Error): Promise<void> {
  return new Promise((resolve, reject) => {
    const settle = (error: Error | null) => {
      contents.off("did-finish-load", onFinish);
      contents.off("did-fail-load", onFail);
      contents.off("did-stop-loading", onStop);
      contents.off("destroyed", onStop);
      if (error) reject(error);
      else resolve();
    };
    const onFinish = () => settle(null);
    const onFail = (_event: ElectronEvent, code: number, description: string, url: string, isMainFrame: boolean) => {
      if (!isMainFrame || code === REPLACED_LOAD_ERROR) return;
      settle(
        Object.assign(new Error(`${description} (${code}) loading '${url}'`), { errno: code, code: description, url }),
      );
    };
    const onStop = () => settle(replaced);
    contents.on("did-finish-load", onFinish);
    contents.on("did-fail-load", onFail);
    contents.on("did-stop-loading", onStop);
    contents.on("destroyed", onStop);
  });
}

function helperRendererUrl(developmentUrl: string | undefined): URL {
  return developmentUrl ? new URL("helper.html", `${developmentUrl}/`) : new URL("openbot-app://app/helper.html");
}

export async function loadComputerUsePermissionHelpRenderer(
  window: BrowserWindow,
  permission: MacPermissionId,
  application?: "sunshine" | "screen-ask",
): Promise<void> {
  const developmentUrl = process.env.ELECTRON_RENDERER_URL;
  const url = helperRendererUrl(developmentUrl);
  url.searchParams.set("surface", "computer-use-permission-help");
  url.searchParams.set("permission", permission);
  if (application) url.searchParams.set("application", application);
  await window.loadURL(url.toString());
  const settings = frontSystemSettingsWindow();
  if (settings && !window.isDestroyed()) window.setBounds(permissionPanelBounds(settings), false);
}

export function loadBrowserDockRenderer(contents: WebContents): Promise<void> {
  const url = helperRendererUrl(process.env.ELECTRON_RENDERER_URL);
  url.searchParams.set("surface", "browser-dock");
  return contents.loadURL(url.toString());
}

export function loadComputerUseHighlightRenderer(window: BrowserWindow): Promise<void> {
  const developmentUrl = process.env.ELECTRON_RENDERER_URL;
  const url = helperRendererUrl(developmentUrl);
  url.searchParams.set("surface", "computer-use-highlight");
  return window.loadURL(url.toString());
}

export function computerUseDisplays(): HighlightDisplay[] {
  return screen.getAllDisplays().map((display) => ({ id: display.id, bounds: display.bounds }));
}

export function computerUseDesktopRect(rect: Rectangle): Rectangle {
  return process.platform === "win32" ? screen.screenToDipRect(null, rect) : rect;
}

export function computerUseCoveringWindowIds(): Set<number> {
  const ids = new Set<number>();
  for (const window of BrowserWindow.getAllWindows()) {
    if (window.isDestroyed() || !window.isVisible() || window.isMinimized() || !window.isFocusable()) continue;
    const id = Number(window.getMediaSourceId().split(":")[1]);
    if (Number.isSafeInteger(id)) ids.add(id);
  }
  return ids;
}

export function computerUseDesktopPoint<P extends Point>(point: P): P {
  return process.platform === "win32" ? { ...point, ...screen.screenToDipPoint(point) } : point;
}

export function sendComputerUseHighlightPlacement(
  window: BrowserWindow,
  placements: readonly ComputerUseHighlightPlacement[],
): void {
  sendToRenderer(window, IPC_ENDPOINTS.computerUse.highlightPlacement, placements);
}

let windowsKeptHidden = false;
let backgroundWindows = false;
const pendingFullScreenHides = new WeakMap<BrowserWindow, () => void>();

function cancelFullScreenHide(window: BrowserWindow): void {
  const hide = pendingFullScreenHides.get(window);
  if (!hide) return;
  pendingFullScreenHides.delete(window);
  window.off("leave-full-screen", hide);
}

export function openWindowsInBackground(): void {
  backgroundWindows = true;
}

export function windowsOpenInBackground(): boolean {
  return backgroundWindows;
}

export function startWindowsShow(
  remoteRole: Parameters<typeof shouldShowDevelopmentWindow>[0]["remoteRole"],
  testClientEnabled: boolean,
): boolean {
  return !windowsKeptHidden && shouldShowDevelopmentWindow({ remoteRole, testClientEnabled });
}

export function keepWindowsHidden(): void {
  windowsKeptHidden = true;
}

export function hideWindowsForQuit(): void {
  windowsKeptHidden = true;
  for (const window of BrowserWindow.getAllWindows()) if (!window.isDestroyed()) window.hide();
}

export function showMainWindow(window: BrowserWindow): void {
  cancelFullScreenHide(window);
  if (windowsKeptHidden) return;
  const waylandWindows = process.platform === "linux" && !usesX11Windows();
  if (!isMacDockHidden()) {
    presentMainWindow(window, process.platform, () => app.show(), waylandWindows);
    return;
  }
  void showMacDock().then(() => {
    if (windowsKeptHidden || window.isDestroyed()) return;
    presentMainWindow(window, process.platform, () => app.show(), waylandWindows);
    app.focus({ steal: true });
  });
}

export function loadSelectionSpeechRenderer(window: BrowserWindow): Promise<void> {
  const url = helperRendererUrl(process.env.ELECTRON_RENDERER_URL);
  url.searchParams.set("surface", "selection-speech");
  return window.loadURL(url.toString());
}

export function loadScreenAskRenderer(window: BrowserWindow): Promise<void> {
  const url = helperRendererUrl(process.env.ELECTRON_RENDERER_URL);
  url.searchParams.set("surface", "screen-ask");
  return window.loadURL(url.toString());
}

export function loadAgentDockRenderer(window: BrowserWindow): Promise<void> {
  const url = helperRendererUrl(process.env.ELECTRON_RENDERER_URL);
  url.searchParams.set("surface", "agent-dock");
  return window.loadURL(url.toString());
}

export function loadDynamicIslandRenderer(window: BrowserWindow, display: Display, variant: AppVariant): Promise<void> {
  const displayMode = process.platform === "darwin" && display.internal ? "notch" : "island";
  const developmentUrl = process.env.ELECTRON_RENDERER_URL;
  const url = helperRendererUrl(developmentUrl);
  url.searchParams.set("surface", "dynamic-island");
  url.searchParams.set("display", displayMode);
  if (display.internal) url.searchParams.set("built-in", "true");
  url.searchParams.set("variant", variant);
  const notch = dynamicIslandNotchSizeForDisplay(display, process.platform);
  if (notch) {
    url.searchParams.set("notch-width", String(notch.width));
    url.searchParams.set("notch-height", String(notch.height));
  }
  return window.loadURL(url.toString());
}

function closeFocusedDevTools(): void {
  webContents
    .getAllWebContents()
    .find((contents) => !contents.isDestroyed() && contents.isDevToolsFocused())
    ?.closeDevTools();
}

function zoomFocusedContents(interfaceSize: InterfaceSizeService, step: InterfaceSizeStep): void {
  const focused = webContents.getFocusedWebContents();
  if (!focused || focused.session === session.defaultSession) {
    Effect.runFork(interfaceSize.step(step));
    return;
  }
  focused.setZoomLevel(step === "default" ? 0 : focused.getZoomLevel() + (step === "larger" ? 0.5 : -0.5));
}

function hideMenuBar(window: BrowserWindow): void {
  if (process.platform !== "darwin") window.setMenuBarVisibility(false);
}

function fullScreenMenuItems(): MenuItemConstructorOptions[] {
  return process.platform === "darwin" ? [{ type: "separator" }, { role: "togglefullscreen" }] : [];
}

export type MenuQuitSource = "menu" | "shortcut";

let quitConfirmationOpen = false;

function macQuitItem(
  translate: AppTranslate,
  guarded: () => boolean,
  quit: (source: MenuQuitSource) => void,
): MenuItemConstructorOptions {
  return {
    label: translate("menu.quit"),
    accelerator: "Command+Q",
    click: (_item, _window, event) => {
      if (!event.triggeredByAccelerator) return quit("menu");
      if (!guarded()) return quit("shortcut");
      if (quitConfirmationOpen || windowsKeptHidden) return;
      quitConfirmationOpen = true;
      void dialog
        .showMessageBox({
          type: "question",
          message: translate("menu.quitConfirmTitle"),
          detail: translate("menu.quitConfirmBody"),
          buttons: [translate("menu.quitConfirm"), translate("common.cancel")],
          defaultId: 0,
          cancelId: 1,
        })
        .then(({ response }) => {
          if (response === 0) quit("shortcut");
        })
        .finally(() => {
          quitConfirmationOpen = false;
        });
    },
  };
}

export function configureApplicationMenu(
  service: AgentService,
  updater: UpdateService,
  interfaceSize: InterfaceSizeService,
  translate: AppTranslate,
  getMainWindow: () => BrowserWindow | null,
  workingAgents: () => AgentSummary[],
  quitGuard: () => QuitGuard,
  quit: (source: MenuQuitSource) => void,
  askScreen: (() => void) | null,
): void {
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        role: "appMenu",
        submenu: [
          {
            label: translate("menu.stopAllAgents"),
            accelerator: "CommandOrControl+.",
            click: () => {
              Effect.runFork(service.interruptAll());
            },
          },
          { type: "separator" },
          {
            label: translate("menu.checkForUpdates"),
            click: (_item, focusedWindow) => {
              const focused = focusedWindow ?? BrowserWindow.getFocusedWindow();
              const target = focused instanceof BrowserWindow ? focused : getMainWindow();
              if (target && !target.isDestroyed()) {
                if (target !== focused) showMainWindow(target);
                sendToRenderer(target, IPC_ENDPOINTS.app.openUpdateSettings);
              }
              Effect.runFork(updater.checkForUpdates());
            },
          },
          { type: "separator" },
          {
            label: translate("menu.preferences"),
            accelerator: "CommandOrControl+,",
            click: (_item, focusedWindow) => {
              const candidate = focusedWindow ?? BrowserWindow.getFocusedWindow();
              if (!(candidate instanceof BrowserWindow)) return;
              sendToRenderer(candidate, IPC_ENDPOINTS.app.openSettings);
            },
          },
          { type: "separator" },
          { role: "hide" },
          { role: "hideOthers" },
          { role: "unhide" },
          { type: "separator" },
          process.platform === "darwin"
            ? macQuitItem(
                translate,
                () => {
                  const choice = quitGuard();
                  return isQuitGuarded(choice, choice === "working" ? workingAgents() : []);
                },
                quit,
              )
            : { role: "quit" },
        ],
      },
      { role: "editMenu" },
      {
        role: "viewMenu",
        submenu: [
          ...(askScreen
            ? [{ label: translate("agent.screenAsk.title"), click: askScreen }, { type: "separator" as const }]
            : []),
          { role: "reload" },
          { role: "forceReload" },
          { role: "toggleDevTools" },
          {
            label: translate("menu.closeDeveloperTools"),
            accelerator: "F12",
            visible: false,
            click: closeFocusedDevTools,
          },
          { type: "separator" },
          {
            label: translate("menu.actualSize"),
            accelerator: "CommandOrControl+0",
            click: () => zoomFocusedContents(interfaceSize, "default"),
          },
          {
            label: translate("menu.zoomIn"),
            accelerator: "CommandOrControl+=",
            click: () => zoomFocusedContents(interfaceSize, "larger"),
          },
          {
            label: translate("menu.zoomOut"),
            accelerator: "CommandOrControl+-",
            click: () => zoomFocusedContents(interfaceSize, "smaller"),
          },
          ...fullScreenMenuItems(),
        ],
      },
      process.platform === "darwin"
        ? { role: "windowMenu" }
        : { role: "windowMenu", submenu: [{ role: "minimize" }, { role: "close", accelerator: "Alt+F4" }] },
    ]),
  );
}

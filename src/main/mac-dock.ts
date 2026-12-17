import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { app, type BrowserWindow, type NativeImage } from "electron";
import { ensureMacApplicationPresence } from "./main-window-state";

const logger = createOpenBotLogger("mac-dock");

const dockWindows = new Set<BrowserWindow>();
let hiddenWithoutWindow: boolean | null = null;
let dockIcon: NativeImage | string | null = null;
let pendingShow: Promise<void> | null = null;
let windowShown = false;

export function setDockIcon(icon: NativeImage | string): void {
  dockIcon = icon;
  app.dock?.setIcon(icon);
}

export function isMacDockHidden(): boolean {
  return process.platform === "darwin" && app.dock?.isVisible() === false;
}

export function keepDockWhileWindowShows(window: BrowserWindow): void {
  if (process.platform !== "darwin") return;
  dockWindows.add(window);
  window.on("show", () => {
    windowShown = true;
    if (hiddenWithoutWindow !== null) void showMacDock();
  });
  window.on("hide", syncMacDock);
  window.once("closed", () => {
    dockWindows.delete(window);
    syncMacDock();
  });
}

export function hideMacDockWithoutWindow(hidden: boolean): void {
  hiddenWithoutWindow = hidden;
  if (windowShown) syncMacDock();
}

export function showMacDock(): Promise<void> {
  const dock = app.dock;
  if (process.platform !== "darwin" || !dock) return Promise.resolve();
  if (pendingShow) return pendingShow;
  if (dock.isVisible()) return Promise.resolve();
  const shown = ensureMacApplicationPresence(
    process.platform,
    (policy) => app.setActivationPolicy(policy),
    () => dock.show(),
  )
    .then(() => {
      if (dockIcon) dock.setIcon(dockIcon);
    })
    .catch((error: unknown) => logger.warn("Unable to show the Dock icon:", toLogValue(error)))
    .finally(() => {
      pendingShow = null;
    });
  pendingShow = shown;
  return shown;
}

function syncMacDock(): void {
  const dock = app.dock;
  if (process.platform !== "darwin" || !dock || hiddenWithoutWindow === null) return;
  if (pendingShow) {
    void pendingShow.then(syncMacDock);
    return;
  }
  if (!hiddenWithoutWindow) {
    void showMacDock();
    return;
  }
  const windowShows = [...dockWindows].some(
    (window) => !window.isDestroyed() && (window.isVisible() || window.isMinimized()),
  );
  if (!windowShows) app.setActivationPolicy("accessory");
}

import type { AppTranslate } from "@openbot/i18n";
import { Menu, type MenuItemConstructorOptions, type NativeImage, nativeImage, Tray } from "electron";
import { type ComputerUseTraySession, computerUseTrayItems, computerUseTrayLabels } from "./computer-use-tray-menu";

export interface BackgroundTray {
  sync: (keepRunningInBackground: boolean) => void;
  relabel: () => void;
  setIcon: (icon: NativeImage) => void;
  setRemoteControl: (memberNames: readonly string[]) => void;
  setComputerUse: (sessions: readonly ComputerUseTraySession[]) => void;
  setHiddenWhileWorking: (hidden: boolean) => void;
  destroy: () => void;
}

interface MacMenuBar {
  icon: NativeImage | null;
  version: string;
  canAskScreen: () => boolean;
  screenShortcut: () => string | null;
  toggle: () => void;
  settings: () => void;
  checkForUpdates: () => void;
}

function macMenuItems(
  bar: MacMenuBar,
  translate: AppTranslate,
  askScreen: (() => void) | null,
  quit: () => void,
): MenuItemConstructorOptions[] {
  const items: MenuItemConstructorOptions[] = [];
  if (askScreen) {
    const accelerator = bar.screenShortcut();
    items.push({
      id: "ask-screen",
      label: translate("agent.screenAsk.title"),
      icon: nativeImage.createMenuSymbol("viewfinder"),
      ...(accelerator ? { accelerator } : {}),
      click: askScreen,
    });
  }
  items.push(
    { label: translate("menu.trayToggle"), icon: nativeImage.createMenuSymbol("macwindow"), click: bar.toggle },
    { label: `${translate("menu.trayTooltip")} ${bar.version}`, enabled: false },
    { type: "separator" },
    {
      label: translate("menu.preferences"),
      accelerator: "Command+,",
      icon: nativeImage.createMenuSymbol("gearshape"),
      click: bar.settings,
    },
    { type: "separator" },
    {
      label: translate("menu.checkForUpdates"),
      icon: nativeImage.createMenuSymbol("arrow.triangle.2.circlepath"),
      click: bar.checkForUpdates,
    },
    { type: "separator" },
    { label: translate("menu.trayQuit"), icon: nativeImage.createMenuSymbol("xmark.rectangle"), click: quit },
  );
  return items;
}

export function createBackgroundTray(options: {
  icon: NativeImage;
  menuBar: MacMenuBar | null;
  translate: AppTranslate;
  open: () => void;
  askScreen: (() => void) | null;
  quit: () => void;
  stopRemoteControl: () => void;
  stopComputerUse: (agentId: string) => void;
}): BackgroundTray {
  let tray: Tray | null = null;
  let icon = options.icon;
  let keepRunningInBackground = false;
  let remoteControl: readonly string[] = [];
  let computerUse: readonly ComputerUseTraySession[] = [];
  let hiddenWhileWorking = false;

  function relabel(): void {
    if (!tray) return;
    const controlled = remoteControl.length > 0;
    tray.setToolTip(options.translate(controlled ? "remoteDesktop.host.trayTooltip" : "menu.trayTooltip"));
    const remoteItems: MenuItemConstructorOptions[] = controlled
      ? [
          ...remoteControl.map(
            (name): MenuItemConstructorOptions => ({
              label: options.translate("remoteDesktop.host.trayControlledBy", { name }),
              enabled: false,
            }),
          ),
          { label: options.translate("remoteDesktop.host.stopAll"), click: options.stopRemoteControl },
          { type: "separator" },
        ]
      : [];
    const { menuBar, askScreen, translate, open, quit } = options;
    const items: MenuItemConstructorOptions[] = [
      ...remoteItems,
      ...computerUseTrayItems(computerUse, computerUseTrayLabels(translate), options.stopComputerUse),
    ];
    if (menuBar) {
      items.push(...macMenuItems(menuBar, translate, askScreen, quit));
    } else {
      items.push({ label: translate("menu.trayOpen"), click: open });
      if (askScreen) items.push({ label: translate("agent.screenAsk.title"), click: askScreen });
      items.push({ type: "separator" }, { label: translate("menu.trayQuit"), click: quit });
    }
    const menu = Menu.buildFromTemplate(items);
    const ask = menu.getMenuItemById("ask-screen");
    if (menuBar && ask) {
      menu.on("menu-will-show", () => {
        ask.enabled = menuBar.canAskScreen();
      });
    }
    tray.setContextMenu(menu);
  }

  function destroy(): void {
    tray?.destroy();
    tray = null;
  }

  function update(): void {
    if (!keepRunningInBackground && !hiddenWhileWorking && remoteControl.length === 0 && computerUse.length === 0) {
      destroy();
      return;
    }
    if (!tray) {
      tray = new Tray(options.menuBar?.icon ?? trayIcon(icon));
      if (!options.menuBar) tray.on("click", options.open);
    }
    relabel();
  }

  return {
    sync: (next) => {
      keepRunningInBackground = next;
      update();
    },
    relabel,
    setIcon: (next) => {
      icon = next;
      if (!options.menuBar?.icon) tray?.setImage(trayIcon(icon));
    },
    setRemoteControl: (memberNames) => {
      remoteControl = [...memberNames];
      update();
    },
    setComputerUse: (sessions) => {
      computerUse = [...sessions];
      update();
    },
    setHiddenWhileWorking: (hidden) => {
      if (hidden === hiddenWhileWorking) return;
      hiddenWhileWorking = hidden;
      update();
    },
    destroy,
  };
}

function trayIcon(source: NativeImage): NativeImage {
  const size = process.platform === "win32" ? 16 : 32;
  const icon = source.resize({ width: size, height: size, quality: "best" });
  icon.addRepresentation({
    scaleFactor: 2,
    buffer: source.resize({ width: size * 2, height: size * 2, quality: "best" }).toPNG(),
  });
  return icon;
}

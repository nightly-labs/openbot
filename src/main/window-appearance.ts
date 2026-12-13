import {
  type AppAppearance,
  type AppAppearancePreference,
  DEFAULT_APP_APPEARANCE,
  DEFAULT_TRANSPARENT_WINDOW,
  selectedThemePalette,
} from "@openbot/contracts/app-appearance";
import { type BrowserWindow, nativeTheme } from "electron";
import { usesX11Windows } from "./linux-wayland-output";
import { setX11ThemeVariant } from "./linux-x11-theme-variant";

const LIGHT_WINDOW_BACKGROUND = "#f5f5f6";

const GLASS_VIBRANCY = "under-window";

const NATIVE_FRAME_FOLLOWS_THEME = process.platform === "win32";

let current: AppAppearancePreference = {
  appearance: DEFAULT_APP_APPEARANCE,
  transparentWindow: DEFAULT_TRANSPARENT_WINDOW,
  palette: null,
  palettes: [],
  chatBackgroundLight: null,
  chatBackgroundDark: null,
  interfaceFont: null,
  codeFont: null,
};
let savedFrameScheme: AppAppearance | null = null;
const listeners = new Set<() => void>();

export function setWindowAppearance(preference: AppAppearancePreference): void {
  current = { ...preference };
  savedFrameScheme = null;
  const appearance = selectedThemePalette(preference)?.scheme ?? preference.appearance;
  nativeTheme.themeSource = preference.transparentWindow || NATIVE_FRAME_FOLLOWS_THEME ? appearance : "system";
  for (const listener of listeners) listener();
}

export function windowBackgroundColor(darkColor: string): string {
  const palette = selectedThemePalette(current);
  if (palette !== null) return palette.colors.canvas.slice(0, 7);
  const dark = current.appearance === "system" ? nativeTheme.shouldUseDarkColors : current.appearance === "dark";
  return dark ? darkColor : LIGHT_WINDOW_BACKGROUND;
}

export function followAppearance(window: BrowserWindow, darkColor: string): void {
  const update = () => {
    if (!window.isDestroyed()) window.setBackgroundColor(windowBackgroundColor(darkColor));
  };
  follow(window, update);
}

export function setInitialNativeFrameTheme(appearance: AppAppearance): void {
  if (NATIVE_FRAME_FOLLOWS_THEME) nativeTheme.themeSource = appearance;
}

export function setInitialFrameScheme(scheme: AppAppearance): void {
  savedFrameScheme = scheme;
}

function frameIsDark(): boolean {
  const scheme = savedFrameScheme ?? selectedThemePalette(current)?.scheme ?? current.appearance;
  return scheme === "system" ? nativeTheme.shouldUseDarkColors : scheme === "dark";
}

export function followNativeFrameTheme(window: BrowserWindow): void {
  if (!usesX11Windows()) return;
  const update = () => setX11ThemeVariant(window, frameIsDark());
  update();
  follow(window, update);
}

export function setInitialWindowGlass(transparentWindow: boolean): void {
  current = { ...current, transparentWindow };
}

export function glassWindowOptions(
  darkColor: string,
): { vibrancy: typeof GLASS_VIBRANCY } | { backgroundColor: string } {
  return current.transparentWindow
    ? { vibrancy: GLASS_VIBRANCY }
    : { backgroundColor: windowBackgroundColor(darkColor) };
}

export function followWindowGlass(window: BrowserWindow, darkColor: string): void {
  let glass = current.transparentWindow;
  const update = () => {
    if (window.isDestroyed()) return;
    if (current.transparentWindow !== glass) {
      glass = current.transparentWindow;
      window.setVibrancy(glass ? GLASS_VIBRANCY : null);
    }
    window.setBackgroundColor(glass ? "#00000000" : windowBackgroundColor(darkColor));
  };
  update();
  follow(window, update);
}

function follow(window: BrowserWindow, update: () => void): void {
  nativeTheme.on("updated", update);
  listeners.add(update);
  window.once("closed", () => {
    nativeTheme.off("updated", update);
    listeners.delete(update);
  });
}

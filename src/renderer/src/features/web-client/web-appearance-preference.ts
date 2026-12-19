import {
  type AppAppearance,
  type AppThemePalette,
  DEFAULT_APP_APPEARANCE,
  isAppAppearance,
} from "@openbot/contracts/app-appearance";
import { isMarketplaceTheme } from "@openbot/contracts/community-marketplace";
import { createEffect, createSignal, onCleanup, untrack } from "solid-js";
import { syncColorScheme } from "../../color-scheme";
import { applyThemePalette } from "../../theme-palette";
import type { MarketplaceThemeCalls, MarketplaceThemeSelection } from "../settings/community-theme";
import { WEB_APPEARANCE_STORAGE_KEY as STORAGE_KEY } from "./web-appearance-boot";

type AppearanceStorage = Pick<Storage, "getItem" | "setItem">;
const THEME_KEY = "openbot.web.marketplace-theme";

function read(storage: AppearanceStorage | undefined): AppAppearance {
  try {
    const value = (storage ?? window.localStorage).getItem(STORAGE_KEY);
    return isAppAppearance(value) ? value : DEFAULT_APP_APPEARANCE;
  } catch {
    return DEFAULT_APP_APPEARANCE;
  }
}

export function showSavedAppearance(): () => void {
  return syncColorScheme(() => read(undefined)).stop;
}

function readTheme(storage: AppearanceStorage | undefined): AppThemePalette | null {
  try {
    const saved = (storage ?? window.localStorage).getItem(THEME_KEY);
    const value = saved && JSON.parse(saved);
    return isMarketplaceTheme(value) ? value : null;
  } catch {
    return null;
  }
}

function selection(theme: AppThemePalette | null): MarketplaceThemeSelection {
  return { palette: theme?.id ?? null, palettes: theme ? [theme] : [] };
}

export function createWebAppearancePreference(storage?: AppearanceStorage) {
  const [appearance, setStoredAppearance] = createSignal<AppAppearance>(read(storage));
  const [palette, setPalette] = createSignal(readTheme(storage));
  const listeners = new Set<(value: MarketplaceThemeSelection) => void>();
  const scheme = syncColorScheme(() => untrack(() => palette()?.scheme ?? appearance()));
  createEffect(
    () => ({ palette: palette(), appearance: appearance() }),
    (value) => {
      scheme.refresh();
      applyThemePalette(value.palette);
    },
  );
  function showTheme(next: AppThemePalette | null) {
    setPalette(next);
    const state = selection(next);
    for (const listener of listeners) listener(state);
    return state;
  }
  const theme: MarketplaceThemeCalls = {
    read: async () => selection(readTheme(storage)),
    listen(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async set({ marketplaceTheme, expectedPalette }) {
      const current = selection(readTheme(storage));
      if (expectedPalette !== undefined && current.palette !== expectedPalette) return current;
      const next = marketplaceTheme ?? null;
      (storage ?? window.localStorage).setItem(THEME_KEY, JSON.stringify(next));
      return showTheme(next);
    },
  };
  function listen(event: StorageEvent): void {
    if (event.key === STORAGE_KEY || event.key === null) setStoredAppearance(read(storage));
    if (event.key === THEME_KEY || event.key === null) showTheme(readTheme(storage));
  }
  window.addEventListener("storage", listen);
  onCleanup(() => {
    window.removeEventListener("storage", listen);
    scheme.stop();
    applyThemePalette(null);
  });

  return {
    appearance,
    palette,
    theme,
    setAppearance(value: AppAppearance): void {
      setStoredAppearance(value);
      showTheme(null);
      try {
        const target = storage ?? window.localStorage;
        target.setItem(THEME_KEY, "null");
        target.setItem(STORAGE_KEY, value);
      } catch {}
    },
  };
}

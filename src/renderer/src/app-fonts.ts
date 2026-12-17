import type { AppAppearancePreference, AppFontFamily } from "@openbot/contracts/app-appearance";
import { type Accessor, createSignal, onSettled } from "solid-js";
import { appPort } from "./app-port";

function quotedFontFamily(font: AppFontFamily): string {
  return `"${font}"`;
}

const FONT_PROPERTIES = [
  { property: "--openbot-font-sans", fallback: "var(--openbot-font-sans-default)", field: "interfaceFont" },
  { property: "--openbot-font-mono", fallback: "var(--openbot-font-mono-default)", field: "codeFont" },
] as const;

export function applyAppFonts(preference: Pick<AppAppearancePreference, "interfaceFont" | "codeFont">): void {
  const root = document.documentElement;
  for (const { property, fallback, field } of FONT_PROPERTIES) {
    const font = preference[field];
    if (font === null) root.style.removeProperty(property);
    else root.style.setProperty(property, `${quotedFontFamily(font)}, ${fallback}`);
  }
  root.toggleAttribute("data-openbot-custom-font", preference.interfaceFont !== null);
  root.toggleAttribute("data-openbot-custom-code-font", preference.codeFont !== null);
}

const [installedFonts, setInstalledFonts] = createSignal<readonly AppFontFamily[]>([]);

export function useInstalledFonts(): Accessor<readonly AppFontFamily[]> {
  onSettled(() => {
    void appPort()
      .listInstalledFonts()
      .then((next) => setInstalledFonts(() => next))
      .catch(() => undefined);
  });
  return installedFonts;
}

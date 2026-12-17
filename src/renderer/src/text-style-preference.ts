import {
  DEFAULT_TEXT_STYLE,
  isTextStyleOption,
  TEXT_STYLE_SETTINGS,
  type TextStyle,
  type TextStyleOption,
  type TextStyleSetting,
} from "@openbot/ui/features/settings/text-style";
import { createSignal } from "solid-js";
import { z } from "zod";

const TEXT_STYLE_STORAGE_KEY = "openbot:text-style";

const storedTextStyleSchema = z.record(z.string(), z.unknown());

const ROOT_ATTRIBUTE = {
  textWeight: "data-openbot-text-weight",
  letterSpacing: "data-openbot-letter-spacing",
  chatTextSize: "data-openbot-chat-text-size",
  chatLineSpacing: "data-openbot-chat-line-spacing",
} as const satisfies Record<TextStyleSetting, string>;

let unsavedPreference: TextStyle | undefined;

function storedOption<Setting extends TextStyleSetting>(
  stored: ReadonlyMap<string, unknown>,
  setting: Setting,
): TextStyleOption<Setting> {
  const value = stored.get(setting);
  return isTextStyleOption(setting, value) ? value : DEFAULT_TEXT_STYLE[setting];
}

function readTextStyle(): TextStyle {
  if (unsavedPreference !== undefined) return unsavedPreference;
  try {
    const text = window.localStorage.getItem(TEXT_STYLE_STORAGE_KEY);
    if (text === null) return DEFAULT_TEXT_STYLE;
    const stored = new Map(Object.entries(storedTextStyleSchema.parse(JSON.parse(text))));
    return {
      textWeight: storedOption(stored, "textWeight"),
      letterSpacing: storedOption(stored, "letterSpacing"),
      chatTextSize: storedOption(stored, "chatTextSize"),
      chatLineSpacing: storedOption(stored, "chatLineSpacing"),
    };
  } catch {
    return DEFAULT_TEXT_STYLE;
  }
}

function writeTextStyle(style: TextStyle): void {
  try {
    window.localStorage.setItem(TEXT_STYLE_STORAGE_KEY, JSON.stringify(style));
    unsavedPreference = undefined;
  } catch {
    unsavedPreference = style;
  }
}

function applyTextStyle(style: TextStyle): void {
  const root = document.documentElement;
  for (const setting of TEXT_STYLE_SETTINGS) {
    const value = style[setting];
    if (value === DEFAULT_TEXT_STYLE[setting]) root.removeAttribute(ROOT_ATTRIBUTE[setting]);
    else root.setAttribute(ROOT_ATTRIBUTE[setting], value);
  }
}

const [textStyle, setTextStyleSignal] = createSignal(readTextStyle());

function showTextStyle(style: TextStyle): void {
  setTextStyleSignal(style);
  applyTextStyle(style);
}

function readStorageIntoTextStyle(event: StorageEvent): void {
  if (event.key !== null && event.key !== TEXT_STYLE_STORAGE_KEY) return;
  showTextStyle(readTextStyle());
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", readStorageIntoTextStyle);
  import.meta.hot?.dispose(() => {
    window.removeEventListener("storage", readStorageIntoTextStyle);
  });
}

export function syncTextStyle(): void {
  applyTextStyle(textStyle());
}

export function useTextStyle(): () => TextStyle {
  return textStyle;
}

export function setTextStyle(change: Partial<TextStyle>): void {
  const next = { ...textStyle(), ...change };
  writeTextStyle(next);
  showTextStyle(next);
}

import { type AppLanguage, formatLocale, resolveLocale, type TranslatedLocale } from "@openbot/i18n/mobile";
import { useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { useAppLanguage } from "@/features/settings/model/app-language";
import { phoneCalendar, phoneLanguages } from "./phone-languages";
import { type MobileText, textFor } from "./text-value";

export type { MobileText } from "./text-value";

interface PhoneSettings {
  locale: string;
  calendar: string | null;
}

function readPhoneSettings(): PhoneSettings {
  return { locale: phoneLanguages()[0] ?? "en", calendar: phoneCalendar() };
}

let phoneSettings: PhoneSettings | null = null;
const phoneSettingsListeners = new Set<() => void>();

function phoneSettingsNow(): PhoneSettings {
  if (phoneSettings === null) {
    phoneSettings = readPhoneSettings();
    AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      const next = readPhoneSettings();
      if (next.locale === phoneSettings?.locale && next.calendar === phoneSettings?.calendar) return;
      phoneSettings = next;
      for (const notify of phoneSettingsListeners) notify();
    });
  }
  return phoneSettings;
}

function subscribePhoneSettings(listener: () => void) {
  phoneSettingsListeners.add(listener);
  return () => {
    phoneSettingsListeners.delete(listener);
  };
}

function withPhoneCalendar(tag: string, calendar: string | null): string {
  if (!calendar || calendar === "iso8601" || tag.includes("-ca-")) return tag;
  const extended = tag.includes("-u-") ? tag.replace("-u-", `-u-ca-${calendar}-`) : `${tag}-u-ca-${calendar}`;
  try {
    return Intl.getCanonicalLocales(extended)[0] ?? tag;
  } catch {
    return tag;
  }
}

let lastDateFormatLocale: { language: AppLanguage; settings: PhoneSettings; tag: string } | null = null;

function dateFormatLocale(language: AppLanguage, settings: PhoneSettings): string {
  const last = lastDateFormatLocale;
  if (last && last.language === language && last.settings === settings) return last.tag;
  const tag = withPhoneCalendar(formatLocale(language, settings.locale), settings.calendar);
  lastDateFormatLocale = { language, settings, tag };
  return tag;
}

const texts = new Map<string, MobileText>();

function sharedText(locale: TranslatedLocale, numbers: string): MobileText {
  const key = `${locale}\u0000${numbers}`;
  const cached = texts.get(key);
  if (cached) return cached;
  const text = textFor(locale, numbers);
  texts.set(key, text);
  return text;
}

export function currentText(): MobileText {
  const language = useAppLanguage.getState().value;
  const settings = phoneSettingsNow();
  return sharedText(resolveLocale(language, settings.locale), dateFormatLocale(language, settings));
}

export function currentLocale(): TranslatedLocale {
  return resolveLocale(useAppLanguage.getState().value, phoneSettingsNow().locale);
}

export function useText(): MobileText {
  const language = useAppLanguage((state) => state.value);
  const settings = useSyncExternalStore(subscribePhoneSettings, phoneSettingsNow);
  return sharedText(resolveLocale(language, settings.locale), dateFormatLocale(language, settings));
}

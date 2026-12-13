import { requireOptionalNativeModule } from "expo";
import type { Calendar, Locale } from "expo-localization";
import { Platform } from "react-native";

const localization = requireOptionalNativeModule<{ getLocales(): Locale[]; getCalendars(): Calendar[] }>(
  "ExpoLocalization",
);

export function phoneLanguages(): string[] {
  try {
    return localization?.getLocales().map((locale) => locale.languageTag) ?? [];
  } catch {
    return [];
  }
}

export function phoneCalendar(): string | null {
  if (Platform.OS !== "ios") return null;
  try {
    return localization?.getCalendars()[0]?.calendar ?? null;
  } catch {
    return null;
  }
}

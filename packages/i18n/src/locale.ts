import type { AppLanguage } from "@openbot/contracts/app-language";
import type { HourCycle } from "@openbot/contracts/ipc";

export const TRANSLATED_LOCALES = [
  "en",
  "ar",
  "de",
  "es",
  "fr",
  "he",
  "id",
  "it",
  "ja",
  "ko",
  "nl",
  "pl",
  "pt",
  "ru",
  "th",
  "tr",
  "zh",
  "zh-Hant",
] as const;

export type TranslatedLocale = (typeof TRANSLATED_LOCALES)[number];

function isTranslatedLocale(value: string): value is TranslatedLocale {
  return TRANSLATED_LOCALES.some((locale) => locale === value);
}

const TRADITIONAL_CHINESE_REGIONS: ReadonlySet<string> = new Set(["tw", "hk", "mo"]);

function chineseScript(subtags: readonly string[]): TranslatedLocale {
  if (subtags.includes("hans")) return "zh";
  if (subtags.includes("hant") || subtags.some((subtag) => TRADITIONAL_CHINESE_REGIONS.has(subtag))) return "zh-Hant";
  return "zh";
}

function systemTranslatedLocale(systemLocale: string): TranslatedLocale {
  const subtags = systemLocale.toLowerCase().split(/[-_]/u);
  const language = subtags[0] ?? "";
  if (language === "zh") return chineseScript(subtags);
  if (language === "yue") return subtags.includes("hans") ? "zh" : "zh-Hant";
  // Java and older Android report Indonesian with the legacy tag "in".
  if (language === "in") return "id";
  return isTranslatedLocale(language) ? language : "en";
}

export function resolveLocale(language: AppLanguage, systemLocale: string): TranslatedLocale {
  if (language !== "system") {
    return isTranslatedLocale(language) ? language : "en";
  }
  return systemTranslatedLocale(systemLocale);
}

export function formatLocale(language: AppLanguage, systemLocale: string, hourCycle?: HourCycle): string {
  return withHourCycle(dateLocale(language, systemLocale), hourCycle);
}

export function withHourCycle(tag: string, hourCycle: HourCycle | undefined): string {
  if (!hourCycle) return tag;
  try {
    return new Intl.Locale(tag, { hourCycle }).toString();
  } catch {
    return tag;
  }
}

function languageFamily(tag: string): string {
  const language = tag.toLowerCase().split(/[-_]/u)[0] ?? "";
  return language === "yue" ? "zh" : language;
}

function withScriptOf(systemTag: string, locale: TranslatedLocale): string {
  const { hourCycle } = new Intl.DateTimeFormat(systemTag, { hour: "numeric" }).resolvedOptions();
  const { script } = new Intl.Locale(locale).maximize();
  return new Intl.Locale(systemTag, { ...(script ? { script } : {}), ...(hourCycle ? { hourCycle } : {}) }).toString();
}

function dateLocale(language: AppLanguage, systemLocale: string): string {
  const locale = resolveLocale(language, systemLocale);
  if (language !== "system" && languageFamily(systemLocale) !== languageFamily(locale)) return locale;
  const systemTranslated = systemTranslatedLocale(systemLocale);
  try {
    const systemTag = Intl.getCanonicalLocales(systemLocale)[0];
    if (!systemTag) return locale;
    return systemTranslated === locale ? systemTag : withScriptOf(systemTag, locale);
  } catch {
    return locale;
  }
}

const RIGHT_TO_LEFT_LOCALES: ReadonlySet<TranslatedLocale> = new Set(["ar", "he"]);

export type LayoutDirection = "ltr" | "rtl";

export function localeDirection(locale: TranslatedLocale): LayoutDirection {
  return RIGHT_TO_LEFT_LOCALES.has(locale) ? "rtl" : "ltr";
}

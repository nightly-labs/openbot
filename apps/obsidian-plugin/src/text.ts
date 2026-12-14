import type { AppTranslate, MessageCatalog, TranslatedLocale } from "@openbot/i18n";
import { localeDirection, resolveLocale } from "@openbot/i18n/locale";
import { createTranslate } from "@openbot/i18n/message";
import { getLanguage } from "obsidian";

declare const OPENBOT_CATALOGS: Record<TranslatedLocale, MessageCatalog>;

const locale = resolveLocale("system", getLanguage());
export const direction = localeDirection(locale);
export const t: AppTranslate = createTranslate({
  locale,
  sourceLocale: "en",
  source: OPENBOT_CATALOGS.en,
  translation: OPENBOT_CATALOGS[locale],
});

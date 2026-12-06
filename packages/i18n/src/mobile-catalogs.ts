import type { TranslatedLocale } from "./locale";
import type { PartialTranslation } from "./message";
import { arMobile } from "./messages/ar/mobile";
import { deMobile } from "./messages/de/mobile";
import { type AppMobileMessages, enMobile } from "./messages/en/mobile";
import { esMobile } from "./messages/es/mobile";
import { frMobile } from "./messages/fr/mobile";
import { heMobile } from "./messages/he/mobile";
import { itMobile } from "./messages/it/mobile";
import { jaMobile } from "./messages/ja/mobile";
import { koMobile } from "./messages/ko/mobile";
import { nlMobile } from "./messages/nl/mobile";
import { plMobile } from "./messages/pl/mobile";
import { ptMobile } from "./messages/pt/mobile";
import { ruMobile } from "./messages/ru/mobile";
import { thMobile } from "./messages/th/mobile";
import { trMobile } from "./messages/tr/mobile";
import { viMobile } from "./messages/vi/mobile";
import { zhMobile } from "./messages/zh/mobile";
import { zhHantMobile } from "./messages/zh-Hant/mobile";

const catalogs = {
  ar: arMobile,
  de: deMobile,
  es: esMobile,
  en: enMobile,
  fr: frMobile,
  he: heMobile,
  it: itMobile,
  ja: jaMobile,
  ko: koMobile,
  nl: nlMobile,
  pl: plMobile,
  pt: ptMobile,
  ru: ruMobile,
  th: thMobile,
  tr: trMobile,
  vi: viMobile,
  zh: zhMobile,
  "zh-Hant": zhHantMobile,
} as const;

export function mobileCatalog(locale: TranslatedLocale): PartialTranslation<AppMobileMessages> {
  return catalogs[locale];
}

import type { TranslatedLocale } from "./locale";
import type { PartialTranslation } from "./message";
import { source as ar } from "./messages/ar/source";
import { source as de } from "./messages/de/source";
import { source as en } from "./messages/en/source";
import { source as es } from "./messages/es/source";
import { source as fr } from "./messages/fr/source";
import { source as he } from "./messages/he/source";
import { source as it } from "./messages/it/source";
import { source as ja } from "./messages/ja/source";
import { source as ko } from "./messages/ko/source";
import { source as nl } from "./messages/nl/source";
import { source as pl } from "./messages/pl/source";
import { source as pt } from "./messages/pt/source";
import { source as ru } from "./messages/ru/source";
import { source as th } from "./messages/th/source";
import { source as tr } from "./messages/tr/source";
import { source as vi } from "./messages/vi/source";
import { source as zh } from "./messages/zh/source";
import { source as zhHant } from "./messages/zh-Hant/source";

const catalogs = { en, ar, de, es, fr, he, it, ja, ko, nl, pl, pt, ru, th, tr, vi, zh, "zh-Hant": zhHant } as const;

export function sourceTranslation(locale: TranslatedLocale): PartialTranslation<typeof en> | undefined {
  return catalogs[locale];
}

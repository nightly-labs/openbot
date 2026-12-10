import type { TranslatedLocale } from "./locale";
import type { PartialTranslation } from "./message";
import { source as en } from "./messages/en/source";

export function sourceTranslation(locale: TranslatedLocale): PartialTranslation<typeof en> {
  switch (locale) {
    case "en":
      return en;
    case "ar": {
      const catalog: typeof import("./messages/ar/source") = require("./messages/ar/source");
      return catalog.source;
    }
    case "de": {
      const catalog: typeof import("./messages/de/source") = require("./messages/de/source");
      return catalog.source;
    }
    case "es": {
      const catalog: typeof import("./messages/es/source") = require("./messages/es/source");
      return catalog.source;
    }
    case "fr": {
      const catalog: typeof import("./messages/fr/source") = require("./messages/fr/source");
      return catalog.source;
    }
    case "he": {
      const catalog: typeof import("./messages/he/source") = require("./messages/he/source");
      return catalog.source;
    }
    case "it": {
      const catalog: typeof import("./messages/it/source") = require("./messages/it/source");
      return catalog.source;
    }
    case "ja": {
      const catalog: typeof import("./messages/ja/source") = require("./messages/ja/source");
      return catalog.source;
    }
    case "ko": {
      const catalog: typeof import("./messages/ko/source") = require("./messages/ko/source");
      return catalog.source;
    }
    case "ms": {
      const catalog: typeof import("./messages/ms/source") = require("./messages/ms/source");
      return catalog.source;
    }
    case "nl": {
      const catalog: typeof import("./messages/nl/source") = require("./messages/nl/source");
      return catalog.source;
    }
    case "pl": {
      const catalog: typeof import("./messages/pl/source") = require("./messages/pl/source");
      return catalog.source;
    }
    case "pt": {
      const catalog: typeof import("./messages/pt/source") = require("./messages/pt/source");
      return catalog.source;
    }
    case "ru": {
      const catalog: typeof import("./messages/ru/source") = require("./messages/ru/source");
      return catalog.source;
    }
    case "th": {
      const catalog: typeof import("./messages/th/source") = require("./messages/th/source");
      return catalog.source;
    }
    case "tr": {
      const catalog: typeof import("./messages/tr/source") = require("./messages/tr/source");
      return catalog.source;
    }
    case "zh": {
      const catalog: typeof import("./messages/zh/source") = require("./messages/zh/source");
      return catalog.source;
    }
    case "zh-Hant": {
      const catalog: typeof import("./messages/zh-Hant/source") = require("./messages/zh-Hant/source");
      return catalog.source;
    }
  }
}

import { TRANSLATED_LOCALES } from "@openbot/i18n";
import { detectAll } from "tinyld";

const languageNames = new Intl.DisplayNames("en", { type: "language", fallback: "none" });

export function languageOf(text: string, minimum = 0, expected?: string) {
  const letters = text.replace(/\P{L}/gu, "");
  if (letters.length < 6 && !/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Hangul}]/u.test(letters)) return null;
  const guesses = detectAll(text);
  const [best, next] = guesses;
  if (!best || best.accuracy < minimum) return null;
  if ((letters.length < 10 && best.accuracy < 0.5) || (next && best.accuracy < 1.2 * next.accuracy)) {
    if (!expected) return null;
    const script = new Intl.Locale(expected).maximize().script;
    if (guesses.slice(0, 3).some(({ lang }) => new Intl.Locale(lang).maximize().script === script)) return null;
  }
  if (best.lang !== "zh") return best.lang;
  const traditional = /[車點達見會約時臺灣後們鐵遲間議飛機趕場開電請嗎這個過與鐘]/u.test(text);
  const simplified = /[车点达见会约时台湾后们铁迟间议飞机赶场开电请吗这个过与钟]/u.test(text);
  if (traditional === simplified) return "zh";
  return traditional ? "zh-Hant" : "zh-Hans";
}

export function scheduleLanguage(previous: string, current: string) {
  const latest = languageOf(current);
  if (latest && latest !== "zh") return latest;
  const both = languageOf(`${previous} ${current}`);
  return latest === "zh" && !both?.startsWith("zh") ? latest : both;
}

export function conflictInstruction(language: string | null) {
  const name = language && languageNames.of(language);
  return name ? `Write both fields in ${name}.` : "Match the language and script of the latest plan in both fields.";
}

export function conflictLocale(language: string) {
  return TRANSLATED_LOCALES.find((locale) => locale === (language === "zh-Hans" ? "zh" : language));
}

export function otherLanguage(text: string) {
  const language = languageOf(text, 0.5);
  return language && !conflictLocale(language) ? language : undefined;
}

export function wrongLanguage(text: string, expected: string) {
  const actual = languageOf(text, 0, expected);
  if (!actual || actual === expected) return false;
  if (actual === "zh" || expected === "zh") return !actual.startsWith("zh") || !expected.startsWith("zh");
  return true;
}

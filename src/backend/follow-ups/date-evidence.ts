import { APP_LANGUAGE_OPTIONS } from "@openbot/i18n/languages";
import { DAY } from "./policy";

function digits(quote: string) {
  return quote.normalize("NFKC").replace(/\p{Decimal_Number}/gu, (digit) => {
    const code = digit.codePointAt(0);
    if (!code || code <= 57) return digit;
    let start = code;
    while (/\p{Decimal_Number}/u.test(String.fromCodePoint(start - 1))) start--;
    return String((code - start) % 10);
  });
}

const clockPattern =
  /(?<!\d)(?:(上午|早上|午前|오전|下午|晚上|午後|오후)\s*)?([01]?\d|2[0-3])(?:[:h]([0-5]\d)|([時时点點시])(?!間|间|간)(?:\s*([0-5]?\d)[分분]?|半| 반)?)?(?:\s*([ap]\.?m\.?|[صم](?!\p{L})))?(?!\d)/gu;

export function withoutClockTime(quote: string) {
  return digits(quote)
    .toLowerCase()
    .replace(clockPattern, (value) => (/^\d+$/u.test(value) ? value : ""))
    .trim();
}

export function clockTime(quote: string): string | null {
  const time = digits(quote);
  if (/\b(?:UTC|GMT|[PMCE][DS]T|CEST|CET|BST|IST|JST|PT|ET)\b|\dZ\b|[A-Za-z]+\/[A-Za-z_]+/.test(time)) return null;
  let found: string | null = null;
  for (const match of time.toLowerCase().matchAll(clockPattern)) {
    const [, before, hours, minutes, marker, localMinutes, after] = match;
    if (before && after) return null;
    const hour = Number(hours);
    const period = before ?? after;
    if (!minutes && !marker && !period) continue;
    if (period && (hour < 1 || hour > 12)) return null;
    const afternoon = period && /^(?:p|م|下午|晚上|午後|오후)/u.test(period);
    const value = period ? (hour % 12) + (afternoon ? 12 : 0) : hour;
    const minute = minutes ?? localMinutes ?? (/[半반]/u.test(match[0]) ? "30" : "00");
    const candidate = `${String(value).padStart(2, "0")}:${minute.padStart(2, "0")}`;
    if (found && found !== candidate) return null;
    found = candidate;
  }
  return found;
}

export function clockMatches(quote: string, clock: string): boolean {
  return clockTime(quote) === clock;
}

export function statedTimeWithinSevenDays(quote: string, sourceDay: string, language?: string): string | null {
  const time = clockTime(quote);
  const day = time && statedDayWithinSevenDays(quote, sourceDay, language);
  return day ? `${day}T${time}` : null;
}

export function statedDayWithinSevenDays(quote: string, sourceDay: string, language?: string): string | null {
  for (let offset = 0; offset < 7; offset++) {
    const day = new Date(Date.parse(sourceDay) + offset * DAY).toISOString().slice(0, 10);
    if (dateMatches(quote, sourceDay, day, language)) return day;
  }
  return null;
}

function words(text: string) {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u064B-\u0652]/gu, "")
    .replace(/[^\p{L}\p{M}\d]+/gu, " ")
    .trim();
}

function calendarTerms(language?: string) {
  const relative = new Map<string, number>([
    ["day after tomorrow", 2],
    ["tonight", 0],
    ["dziś", 0],
    ["esta mañana", 0],
  ]);
  const weekdays = new Map<string, number>();
  const months = new Map<string, number>();
  const past = new Set<string>();
  if (language === "sv") relative.set("i morgon", 1);
  if (language === "hi") relative.set("कल", 1);
  for (const { lang } of language ? [{ lang: language }] : APP_LANGUAGE_OPTIONS) {
    if (!lang) continue;
    const days = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
    for (const shift of [-2, -1]) past.add(words(days.format(shift, "day")));
    for (const shift of [0, 1, 2]) relative.set(words(days.format(shift, "day")), shift);
    for (const style of ["long", "short"] as const) {
      const weekday = new Intl.DateTimeFormat(lang, { timeZone: "UTC", weekday: style });
      for (let i = 0; i < 7; i++) {
        const name = words(weekday.format(Date.UTC(2023, 0, 1 + i)));
        if (style === "long" || name.length >= 3) weekdays.set(name, i);
      }
      const month = new Intl.DateTimeFormat(lang, { timeZone: "UTC", month: style, day: "numeric" });
      for (let i = 0; i < 12; i++) {
        const name = month.formatToParts(Date.UTC(2023, i, 1)).find((part) => part.type === "month")?.value;
        if (name && /\p{L}/u.test(name)) months.set(words(name), i + 1);
      }
    }
  }
  return { relative: [...relative].sort(([a], [b]) => b.length - a.length), weekdays, months, past };
}

const calendars = new Map<string | undefined, ReturnType<typeof calendarTerms>>();

function calendarFor(language?: string) {
  const saved = calendars.get(language);
  if (saved) return saved;
  const calendar = calendarTerms(language);
  calendars.set(language, calendar);
  return calendar;
}

function containsTerm(phrase: string, name: string) {
  return /[\p{Script=Han}\p{Script=Hangul}\p{Script=Thai}]/u.test(name)
    ? phrase.includes(name)
    : phrase.includes(` ${name} `);
}

export function calendarDayWord(value: string) {
  const terms = calendarFor();
  const word = words(value);
  const phrase = ` ${word} `;
  return terms.weekdays.has(word) || terms.relative.some(([name]) => containsTerm(phrase, name));
}

export function outerDay(text: string) {
  const phrase = ` ${words(text)} `;
  const calendar = calendarFor();
  for (const name of calendar.past) if (containsTerm(phrase, name)) return null;
  for (const [name] of calendar.relative) {
    if (!containsTerm(phrase, name)) continue;
    if (phrase.startsWith(` ${name}`) || phrase.endsWith(`${name} `)) return name;
  }
  return null;
}

export function dateMatches(quote: string, sourceDay: string, day: string, language?: string) {
  const text = digits(quote);
  const target = new Date(day);
  const year = target.getUTCFullYear();
  const month = target.getUTCMonth() + 1;
  const date = target.getUTCDate();
  const absolute = text.match(/(?:^|\D)(\d{4})[-./年](\d{1,2})[-./月](\d{1,2})(?!\d)/u);
  if (absolute) return Number(absolute[1]) === year && Number(absolute[2]) === month && Number(absolute[3]) === date;
  const statedYear = text.match(/\b\d{4}\b/u)?.[0];
  if (statedYear && Number(statedYear) !== year) return false;
  const numeric = text.match(/(?:^|\D)(\d{1,2})[./-](\d{1,2})(?!\d)/u);
  if (numeric) {
    const a = Number(numeric[1]);
    const b = Number(numeric[2]);
    if (a <= 12 && b <= 12 && a !== b) return false;
    return (month === a && date === b) || (month === b && date === a);
  }
  const eastAsian = text.match(/(\d{1,2})[月월]\s*(\d{1,2})[日일]/u);
  if (eastAsian) return Number(eastAsian[1]) === month && Number(eastAsian[2]) === date;
  const phrase = ` ${words(text.replace(/\b\d{1,2}:\d{2}\b/g, ""))} `
    .replace(/ (?:por|de) la mañana(?= )/gu, "")
    .replace(/ mon (?=train |vol |bus |avion |arrivée |rendez vous )/gu, " ");
  const has = (name: string) => containsTerm(phrase, name);
  const offset = (target.getTime() - Date.parse(sourceDay)) / DAY;
  const calendar = calendarFor(language);
  const relative = calendar.relative.find(([name]) => has(name));
  const weekdays = new Set<number>();
  for (const [name, weekday] of calendar.weekdays) if (has(name)) weekdays.add(weekday);
  if (weekdays.size > 1 || (weekdays.size && !weekdays.has(target.getUTCDay()))) return false;
  if (relative) return offset === relative[1];
  const beside = (name: string) => {
    if (/[\p{Script=Han}\p{Script=Hangul}\p{Script=Thai}]/u.test(name))
      return (phrase.includes(` ${date} `) || phrase.includes(` 0${date} `)) && has(name);
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(` 0?${date} (?:\\p{L}{1,3} )?${escaped} | ${escaped} (?:\\p{L}{1,3} )?0?${date} `, "u").test(
      phrase,
    );
  };
  for (const [name, value] of calendar.months) if (value === month && beside(name)) return true;
  return offset <= 13 && weekdays.has(target.getUTCDay());
}

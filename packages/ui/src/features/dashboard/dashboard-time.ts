import { createSignal, onCleanup } from "solid-js";

const CLOCK_MS = 60_000;
const DAY_MS = 86_400_000;
const relativeFormats = new Map<string, Intl.RelativeTimeFormat>();
const RELATIVE_STEPS: readonly (readonly [Intl.RelativeTimeFormatUnit, number])[] = [
  ["second", 60],
  ["minute", 60],
  ["hour", 24],
  ["day", 30],
  ["month", 12],
];

export function relativeTime(iso: string, now: number, locale: string): string | undefined {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return undefined;
  let formatter = relativeFormats.get(locale);
  if (!formatter) {
    formatter = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
    relativeFormats.set(locale, formatter);
  }
  let amount = Math.min(0, Math.round((time - now) / 1000));
  for (const [unit, size] of RELATIVE_STEPS) {
    if (Math.abs(amount) < size) return formatter.format(unit === "second" ? 0 : amount, unit);
    amount = Math.round(amount / size);
  }
  return formatter.format(amount, "year");
}

export function upcomingTime(iso: string, now: number, locale: string): string | undefined {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return undefined;
  const sameDay = new Date(time).toDateString() === new Date(now).toDateString();
  const withinWeek = time - now < 6 * DAY_MS;
  const options: Intl.DateTimeFormatOptions = sameDay
    ? { hour: "numeric", minute: "2-digit" }
    : withinWeek
      ? { weekday: "short", hour: "numeric", minute: "2-digit" }
      : { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" };
  return new Intl.DateTimeFormat(locale, options).format(time);
}

export function createClock(): () => number {
  const [now, setNow] = createSignal(Date.now());
  const timer = window.setInterval(() => setNow(Date.now()), CLOCK_MS);
  onCleanup(() => window.clearInterval(timer));
  return now;
}

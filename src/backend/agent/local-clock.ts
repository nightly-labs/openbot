import { localTimezone } from "./routine-tools";

let effectiveTimezone: () => string = localTimezone;

export function setLocalClockTimezone(timezone: () => string): void {
  effectiveTimezone = timezone;
}

export function localClock(date: Date, timeZone: string): string | null {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "long",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZoneName: "longOffset",
    }).formatToParts(date);
  } catch {
    return null;
  }
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((one) => one.type === type)?.value ?? "";
  return `${part("weekday")}, ${part("year")}-${part("month")}-${part("day")} ${part("hour")}:${part("minute")} in ${timeZone} (${part("timeZoneName")})`;
}

export function localClockNow(): string | null {
  return localClock(new Date(), effectiveTimezone());
}

import type { AppFormat, MobileTranslate } from "@openbot/i18n/mobile";
import { type MessageDayTimeZone, messageDay, messageDayTimeZone, startOfDay } from "./message-time";

const DAY_MS = 86_400_000;
const TIME = { hour: "numeric", minute: "2-digit" } as const;
const DATE = { weekday: "short", month: "short", day: "numeric" } as const;

export function chatDayLabels(
  rows: readonly { id: string; createdAt?: string }[],
  text: { t: MobileTranslate; format: AppFormat },
  {
    hasOlder = false,
    now = new Date(),
    timeZone = messageDayTimeZone(now),
  }: { hasOlder?: boolean; now?: Date; timeZone?: MessageDayTimeZone } = {},
): ReadonlyMap<string, string> {
  const labels = new Map<string, string>();
  const today = startOfDay(now);
  const timeFormat = { ...TIME, timeZone: timeZone.id };
  const dateFormat = { ...DATE, timeZone: timeZone.id };
  let previousDay: number | undefined;
  let skipFirst = hasOlder;
  for (const row of rows) {
    if (!row.createdAt) continue;
    const day = messageDay(row.createdAt, timeZone.key);
    if (Number.isNaN(day) || day === previousDay) continue;
    previousDay = day;
    if (skipFirst) {
      skipFirst = false;
      continue;
    }
    const created = new Date(row.createdAt);
    const time = text.format.date(created, timeFormat);
    const age = Math.round((today - day) / DAY_MS);
    labels.set(
      row.id,
      age === 0
        ? text.t("mobile.chat.day.today", { time })
        : age === 1
          ? text.t("mobile.chat.day.yesterday", { time })
          : text.t("mobile.chat.day.date", { date: text.format.date(created, dateFormat), time }),
    );
  }
  return labels;
}

const MAX_KEPT_TIMES = 4000;

interface KeptTime {
  at: number;
  day: number | undefined;
}

const keptTimes = new Map<string, KeptTime>();
let keptTimeZoneKey: string | null = null;

function keptTime(createdAt: string): KeptTime {
  let kept = keptTimes.get(createdAt);
  if (!kept) {
    if (keptTimes.size >= MAX_KEPT_TIMES) keptTimes.clear();
    kept = { at: Date.parse(createdAt), day: undefined };
    keptTimes.set(createdAt, kept);
  }
  return kept;
}

export function startOfDay(value: Date): number {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
}

export function messageTime(createdAt: string): number {
  return keptTime(createdAt).at;
}

export interface MessageDayTimeZone {
  id: string;
  key: string;
}

export function messageDayTimeZone(now: Date): MessageDayTimeZone {
  const id = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return { id, key: `${id}:${now.getTimezoneOffset()}` };
}

export function messageDay(createdAt: string, timeZoneKey: string): number {
  if (keptTimeZoneKey !== timeZoneKey) {
    for (const kept of keptTimes.values()) kept.day = undefined;
    keptTimeZoneKey = timeZoneKey;
  }
  const kept = keptTime(createdAt);
  if (kept.day === undefined) kept.day = Number.isNaN(kept.at) ? Number.NaN : startOfDay(new Date(kept.at));
  return kept.day;
}

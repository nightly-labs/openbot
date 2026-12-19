import { followUpInstant, followUpLocalDate } from "@openbot/team-client/follow-ups";
import type { Fact } from "./assistance-store";
import { calendarDayWord, clockTime, statedDayWithinSevenDays } from "./date-evidence";
import { HOUR, MINUTE } from "./policy";

export type EventEvidence = { fact: Fact; text: string };
export type ScheduleConflict = {
  previous: EventEvidence;
  messageId: string;
  expiresAt: string;
  localTime: string;
  arrivalMinutesAfterMeeting: number;
};

export function conflictSource(conflict: ScheduleConflict, messageId: string) {
  return messageId === conflict.messageId || messageId === conflict.previous.fact.id;
}

const arrival =
  /(?:(?<![\p{L}\p{N}])(?:arriv\w*|land(?:s|ing)?|gets? (?:in|there|to)|reach|przyje\p{L}+|przyby\p{L}+|ląduj\p{L}+|ankunft|kommt|lleg\p{L}*|atterri\p{L}*)(?![\p{L}\p{N}])|到着|到达|到達|도착)/iu;
const meeting =
  /(?:(?<![\p{L}\p{N}])(?:meet\w*(?!\s+(?:notes|minutes|agenda|summary|report|recording|transcript)\b)|appointment|dinner|lunch|interview|pick up|reservation|spotka\p{L}*|widzę|treffen|termin|reuni\p{L}*|rencontre\p{L}*|rendez-vous)(?![\p{L}\p{N}])|会う|会議|见面|見面|회의)/iu;
const deniedEvent =
  /\b(?:not|never|cannot|unable to|(?:wo|is|are|ca|do|does)n['’]t)\s+(?:(?:be able to|be|going to|attend|make|have|having|have to attend)\s+)?(?:(?:our|the|my|an?)\s+)?(?:meet(?:ing)?|appointment|dinner|lunch|interview|arriv(?:e|es|ing)|land(?:s|ing)?|get(?:s|ting)? (?:in|there|to)|reach(?:ing)?)\b/iu;
const tentative =
  /\b(?:what if|maybe|might|hypothetical\w*|suppose|for example|for instance|imagine|(?:i|we|my \p{L}+|our \p{L}+)\s+(?:may|could|would)|(?:i|we)\s+(?:heard|read|was told|were told)(?:\s+that)?|być może|może jednak|na przykład|vielleicht|zum beispiel|quizás|tal vez|peut-être)\b/iu;
const unchanged =
  /\b(?:(?:not|(?:did|has|have|was|were|is|are)n['’]t)\s+(?:been\s+)?(?:cancel\w*|mov\w*|chang\w*|reschedul\w*|delay\w*)|(?:no|without) (?:changes?|delay))\b/iu;

export function uncertainSchedule(text: string) {
  return (
    tentative.test(text) ||
    /^(?:my|our) (?:friend|colleague|coworker|brother|sister|partner|client|manager|guest)\b/iu.test(text) ||
    /^(?:my|our) (?:[\p{L}’'-]+ ){1,3}(?:is meeting|will meet|(?:has|scheduled) an? (?:meeting|appointment|interview))\b/iu.test(
      text,
    ) ||
    unchanged.test(text) ||
    /\bif\b/iu.test(text) ||
    (/^[^.!?]*\?/u.test(text) && !/\bremind (?:me|us)\b/iu.test(text))
  );
}

function travelChange(text: string) {
  return (
    /\b(?:train|flight|bus|ferry|trip|journey)\b/iu.test(text) &&
    /\b(?:cancel\w*|delay\w*|running late|reschedul\w*)\b/iu.test(text)
  );
}

export function eventMention(text: string) {
  return arrival.test(text) || meeting.test(text) || travelChange(text);
}

export function eventDenial(text: string) {
  return deniedEvent.test(text);
}

function places(text: string) {
  const matches = text
    .normalize("NFKC")
    .toLowerCase()
    .matchAll(
      /(?:^|\s)(in|at|to|into|near|w|do|na|en|à)\s+(centrum\s+)?([\p{L}\p{M}]{3,})(?=\s+([\p{L}\p{M}]+)|\b|[^\p{L}\p{M}]|$)/gu,
    );
  const names: string[] = [];
  for (const [, preposition, center, word, next] of matches) {
    if (!word || calendarDayWord(word) || meeting.test(word) || arrival.test(word)) continue;
    if (
      /^(?:the|our|your|their|time|town|home|work|airport|station|office|hotel|city|there|this|that|next|about)$/u.test(
        word,
      )
    )
      continue;
    if (/^(?:new|san|santa|são|sao|los|las|buenos|north|south|east|west|port|fort|saint)$/u.test(word)) {
      if (next && !calendarDayWord(next)) names.push(`${word} ${next}`);
      continue;
    }
    names.push(word);
    if (preposition === "do" || preposition === "w") {
      const ending = preposition === "do" || center ? /[ay]$/u : /(?:ie|u)$/u;
      const stem = word.replace(ending, "");
      if (stem.length >= 4 && stem !== word) names.push(stem);
    }
  }
  return names;
}

function location(left: string, right: string) {
  const a = places(left);
  const b = places(right);
  if (a.length && b.length) return a.some((name) => b.includes(name));
  const names = (text: string): string[] => text.match(/\p{Lu}[\p{L}\p{M}]{2,}/gu) ?? [];
  const common = names(left).filter((name) => names(right).includes(name));
  return common.some(
    (name) =>
      !calendarDayWord(name) &&
      !/^(?:The|Our|This|Train|Flight|Meeting|Station|Airport|Friday|Monday|Today|Tomorrow|Mein|Moja|Mój|Next)$/u.test(
        name,
      ),
  );
}

function meetingWith(text: string) {
  const subject = text.match(
    /^(\p{Lu}[\p{L}\p{M}’'-]+) (?:cancelled|canceled|moved|rescheduled) (?:our|the) (?:meeting|appointment|dinner|lunch)\b/u,
  )?.[1];
  if (subject && !/^(?:We|They|She|He|You)$/u.test(subject)) return subject.toLowerCase();
  const name = text
    .normalize("NFKC")
    .toLowerCase()
    .match(/\b(?:meet(?:ing)?(?: with)?|(?:appointment|dinner|lunch|interview) with)\s+([\p{L}\p{M}’'-]+)/u)?.[1];
  if (
    !name ||
    calendarDayWord(name) ||
    /^(?:at|in|by|on|to|with|for|the|my|our|next|this|has|was|is|got|moved|changed|cancelled|canceled)$/u.test(name)
  )
    return null;
  return name;
}

function sameEvent(left: string, right: string, person: string | null) {
  if ((arrival.test(left) || travelChange(left)) && arrival.test(right)) {
    const mode = (text: string) => text.match(/\b(?:train|flight|bus|ferry)\b/iu)?.[0].toLowerCase();
    const a = mode(left);
    const b = mode(right);
    return !a || !b || a === b;
  }
  return meeting.test(left) && meeting.test(right) && (!person || person === meetingWith(right));
}

export function matchEvent(
  facts: readonly EventEvidence[],
  text: string,
  at: string,
  zone: string,
  update: { event: EventEvidence | null; change: boolean; withdrawn: boolean },
) {
  const { event, change, withdrawn } = update;
  if (!facts.length || !(event || change || withdrawn)) return;
  const person = meetingWith(text);
  const related = facts.filter((item) => sameEvent(text, item.text, person));
  if (!related.length) return;
  const day =
    event?.fact.localTime.slice(0, 10) ?? statedDayWithinSevenDays(text, followUpLocalDate(at, zone).slice(0, 10));
  const time = withdrawn ? clockTime(text) : null;
  const exact = related.filter((item) => location(item.text, text));
  const omitPlace = (withdrawn || change) && !places(text).length;
  if (!exact.length && !omitPlace && !(person && change)) return;
  const identified = exact.length ? exact : related;
  const matches = identified.filter(
    ({ fact }) => (!day || fact.localTime.startsWith(day)) && (!time || fact.localTime.endsWith(time)),
  );
  const candidates = !matches.length && change && !withdrawn && exact.length ? exact : matches;
  const previous = candidates.length === 1 ? candidates[0] : undefined;
  if (!previous) return;
  const duplicate = !withdrawn && previous.fact.localTime === event?.fact.localTime && exact.includes(previous);
  return { previous, duplicate };
}

export function scheduleConflicts(facts: readonly EventEvidence[], event: EventEvidence, zone: string) {
  const matches = facts.flatMap((item) => conflict(item, event, zone) ?? []);
  return matches.length > 1 && !arrival.test(event.text) ? [] : matches;
}

function conflict(a: EventEvidence, b: EventEvidence, zone: string): ScheduleConflict | null {
  const first = a.fact.localTime;
  const second = b.fact.localTime;
  if (first.slice(0, 10) !== second.slice(0, 10) || !location(a.text, b.text)) return null;
  const order =
    arrival.test(a.text) && meeting.test(b.text) ? 1 : arrival.test(b.text) && meeting.test(a.text) ? -1 : 0;
  if (!order || first.localeCompare(second) * order <= 0) return null;
  const t1 = followUpInstant(first, zone);
  const t2 = followUpInstant(second, zone);
  if (!t1 || !t2) return null;
  const gap = (Date.parse(t1) - Date.parse(t2)) * order;
  if (gap <= 0 || gap > 6 * HOUR) return null;
  return {
    previous: a,
    messageId: b.fact.id,
    localTime: b.fact.localTime,
    expiresAt: t1 < t2 ? t1 : t2,
    arrivalMinutesAfterMeeting: gap / MINUTE,
  };
}

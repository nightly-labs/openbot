import { followUpInstant, followUpLocalDate } from "@openbot/team-client/follow-ups";
import { otherLanguage, scheduleLanguage } from "./assistance-language";
import type { Fact } from "./assistance-store";
import {
  calendarDayWord,
  clockMatches,
  clockTime,
  outerDay,
  statedDayWithinSevenDays,
  withoutClockTime,
} from "./date-evidence";
import { HOUR, MINUTE } from "./policy";

export type EventEvidence = { fact: Fact; text: string };
export type ScheduleConflict = {
  previous: EventEvidence;
  current: EventEvidence;
  expiresAt: string;
  language: string | null;
  arrivalMinutesAfterMeeting: number;
};

export function conflictSource(conflict: ScheduleConflict, messageId: string) {
  return messageId === conflict.current.fact.id || messageId === conflict.previous.fact.id;
}

export function conflictPlans({ previous, current }: ScheduleConflict) {
  return previous.fact.localTime < current.fact.localTime
    ? { meeting: previous, arrival: current }
    : { meeting: current, arrival: previous };
}

export function confirmedPlans(facts: readonly Fact[], conflict: ScheduleConflict) {
  const { meeting, arrival } = conflictPlans(conflict);
  return facts.map((fact): Fact => {
    if (fact === meeting.fact) return { ...fact, role: "meeting" };
    if (fact === arrival.fact) return { ...fact, role: "arrival" };
    return fact;
  });
}

const arrival =
  /(?<![\p{L}\p{N}])(?:arriv\p{L}*|land(?:s|ing)?|gets? (?:in|there|to)|reach|przyje\p{L}+|przyby\p{L}+|ląduj\p{L}+|ankunft|kom(?:me?|mt|t)?|aankom\p{L}*|lleg\p{L}*|atterri\p{L}*|cheg\p{L}*|прибы\p{L}*|приед\p{L}*|приезжа\p{L}*|varıyor\p{L}*|varacağ\p{L}*|يصل|تصل|سأصل|وصول|מגיע[הים]*|יגיע|תגיע)(?![\p{L}\p{N}])|到着|着きま|[到抵][达達]|到站|도착|จะถึง|มาถึง/iu;
const meeting =
  /(?<![\p{L}\p{N}])(?:meet\w*(?!\s+(?:notes|minutes|agenda|summary|report|recording|transcript)\b)|appointment|dinner|lunch|interview|pick up|reservation|spotka\p{L}*|widzę|treffen?|termin|riunione|reuni\p{L}*|reún\p{L}*|cita|quedé|rencontre\p{L}*|rendez-vous|appuntamento|incontr\p{L}*|afspraak|ontmoet\p{L}*|encontro|encontre|встреч\p{L}*|buluş\p{L}*|toplantı\p{L}*|randevu\p{L}*|موعد|اجتماع|ألتقي|سألتقي|פגישה|אפגש|נפגש\p{L}*)(?![\p{L}\p{N}])|会う|会いま|会議|待ち合わせ|见面|見面|开会|開會|会议|會議|회의|만나|만날|약속|มีนัด|เจอ/iu;
const deniedEvent =
  /\b(?:not|never|cannot|unable to|(?:wo|is|are|ca|do|does)n['’]t)\s+(?:(?:be able to|be|going to|attend|make|have|having|have to attend)\s+)?(?:(?:our|the|my|an?)\s+)?(?:meet(?:ing)?|appointment|dinner|lunch|interview|arriv(?:e|es|ing)|land(?:s|ing)?|get(?:s|ting)? (?:in|there|to)|reach(?:ing)?)\b/iu;
const tentative =
  /(?<!\p{L})(?:what if|maybe|might|hypothetical\w*|suppose|for example|for instance|imagine|(?:think|thinking) (?:about|of)|consider(?:ing)?|hop(?:e|ing) to|tentative(?:ly)?|(?:i|we|my \p{L}+|our \p{L}+)\s+(?:may|could|would)|(?:i|we)\s+(?:heard|read|was told|were told)(?:\s+that)?|może|na przykład|vielleicht|zum beispiel|quizás?|tal vez|peut-être|forse|misschien|talvez|возможно|может быть|belki|אולי|ربما)(?!\p{L})|かもしれ|지도 몰라|可能|也许|也許|อาจจะ/iu;
const negativePlan =
  /(?<!\p{L})(?:nie|nicht|kein\p{L}*|no (?:tengo|llego|llega|voy|hay|podré)|non|pas|niet|geen|não|не|нет|لا|لن|ليس|לא|אין|iptal)(?!\p{L})|ません|しない|不[会會]|取消|취소|않아|안 만나|ยกเลิก|ไม่ได้|buluşmayacağ/iu;
const unchanged =
  /\b(?:(?:not|(?:did|has|have|was|were|is|are)n['’]t)\s+(?:been\s+)?(?:cancel\w*|mov\w*|chang\w*|reschedul\w*|delay\w*)|(?:no|without) (?:changes?|delay))\b/iu;

export function uncertainSchedule(text: string) {
  return (
    tentative.test(text) ||
    /(?<!\p{L})(?<!\b(?:con|avec|mit|met|com)\s)(?:mi (?:herman[ao]|amig[ao]|compañer[ao]|jef[ae])|m(?:on|a) (?:sœur|soeur|frère|amie?|collègue|chef)|mein[e]? (?:bruder|schwester|freund(?:in)?|kolleg\p{L}+)|m(?:io|ia) (?:fratello|sorella|amico|amica)|mijn (?:zus|broer|vriend|collega)|m(?:eu|inha) (?:irmão|irmã|amigo|amiga|colega))(?!\p{L})/iu.test(
      text,
    ) ||
    /^(?:my|our) (?:friend|colleague|coworker|brother|sister|partner|client|manager|guest)\b/iu.test(text) ||
    /^(?:my|our) (?:[\p{L}’'-]+ ){1,3}(?:is meeting|will meet|(?:has|scheduled) an? (?:meeting|appointment|interview))\b/iu.test(
      text,
    ) ||
    unchanged.test(text) ||
    /\bif\b/iu.test(text) ||
    (/^[^.!?。！？؟]*[?？؟]/u.test(text) && !/\bremind (?:me|us)\b/iu.test(text))
  );
}

function travelChange(text: string) {
  return (
    /\b(?:train|flight|bus|ferry|trip|journey)\b/iu.test(text) &&
    /\b(?:cancel\w*|delay\w*|running late|reschedul\w*)\b/iu.test(text)
  );
}

function namedMove(text: string) {
  const person = text
    .trim()
    .match(
      /^([\p{L}\p{M}’'-]+) and I (?:have(?: not|n['’]t)? )?(?:moved|rescheduled|changed) (?:it|that) (?:to|for) \d{1,2}(?::\d\d)?(?:\s*[ap]\.?m\.?)?[.!]?$/iu,
    )?.[1];
  const time = person && clockTime(text);
  return person && time ? { person: person.toLowerCase(), time } : null;
}

export function eventMention(text: string) {
  return arrival.test(text) || meeting.test(text) || travelChange(text) || !!namedMove(text);
}

export function timedLanguage(text: string) {
  if (text.length > 240 || !/\p{Nd}/u.test(text) || !clockTime(text)) return undefined;
  return otherLanguage(text);
}

export function eventDenial(text: string) {
  if (deniedEvent.test(text)) return true;
  if (!negativePlan.test(text)) return false;
  return !eventMention(text) || text.split(/[,，،;；؛]/u).some((part) => eventMention(part) && negativePlan.test(part));
}

const joinedPlans =
  /,?\s+(?:and|but|while|a(?= (?:mam|mój|ja|moj[ae]) )|ale|und|aber|y|pero|et|mais|e|mas|en(?= (?:ik|wij|mijn) )|maar|и|а|но|ve|ama|אבל|لكن|그리고|하지만)\s+|،?\s+و(?=لدي|عندي|أنا|يصل)|\s+ו(?=יש לי|אני|הרכבת)|[、，](?:但[是]?|而|不过|不過)?\s*|(?<=하고|지만)\s+|\s*(?:และ|แต่)\s*/iu;
const sentenceBreak = /(?<=[.!;؛।])\s+(?!(?:and|but|while)\b|และ|แต่)(?=\S)|(?<=[。！？])\s*(?=\S)|\n+/iu;

export function scheduleStatements(text: string) {
  if (text.length > 240 || !/\p{Nd}/u.test(text)) return [text];
  const parts = text.split(sentenceBreak.test(text) ? sentenceBreak : joinedPlans);
  const [first, second] = parts;
  if (!first || !second || parts.length !== 2 || uncertainSchedule(first)) return [text];
  const a = clockTime(first);
  const b = clockTime(second);
  if (!a || !b || a === b) return [text];
  if (parts.every((part) => arrival.test(part) !== meeting.test(part)) && arrival.test(first) !== arrival.test(second))
    return parts;
  return parts.every((part) => !eventMention(part) && otherLanguage(part)) ? parts : [text];
}

export function sharedDay(message: string, statement: string) {
  if (message === statement || sentenceBreak.test(message) || !joinedPlans.test(message)) return null;
  if (/\b(?:yesterday|next|week|month|instead|wczoraj|tydzień)\b/iu.test(message)) return null;
  return outerDay(message);
}

export function eventStatement(fact: Fact, text: string) {
  const [first, second] = scheduleStatements(text);
  if (!first || !second) return text;
  return clockMatches(first, fact.localTime.slice(11)) ? first : second;
}

const placePatterns = [
  /(?:^|\s)[בל](תל\s+[\p{Script=Hebrew}]{2,}|[\p{Script=Hebrew}]{3,})(?!\p{L})/gu,
  /([\p{Script=Katakana}ー]{2,}|[\p{Script=Han}]{2,}?)(?=駅?[にでへ])/gu,
  /(?:[到抵][达達]|在)([\p{Script=Han}]{2,}?)(?=[和与與跟会會开開站见見，。]|$)/gu,
  /([\p{Script=Hangul}]{2,}?)(?:에서|에)(?=\s|$)/gu,
  /(?:ถึง|ที่)([\p{Script=Thai}]{2,}?)(?=พรุ่งนี้|วันนี้|เวลา|\s|$)/gu,
  /([\p{Script=Latin}]{3,})['’](?:de|da|te|ta|ye?|ya|e|a)(?!\p{L})/gu,
];

function places(text: string) {
  const phrase = text.normalize("NFKC").toLowerCase();
  const matches = phrase.matchAll(
    /(?:^|\s)(in|at|to|into|near|w|do|na|en|à|a|em|no|naar|в|во|до|у|إلى|في)\s+(centrum\s+)?([\p{L}\p{M}]{3,})(?=\s+([\p{L}\p{M}]+)|[^\p{L}\p{M}]|$)/gu,
  );
  const names: string[] = [];
  for (const pattern of placePatterns) {
    for (const [, place] of phrase.matchAll(pattern)) {
      if (place && place !== "שעה" && !calendarDayWord(place)) names.push(place);
    }
  }
  for (const [, preposition, center, word, next] of matches) {
    if (!word || calendarDayWord(word) || meeting.test(word) || arrival.test(word)) continue;
    if (
      /^(?:the|our|your|their|time|town|home|work|airport|station|office|hotel|city|there|this|that|next|about|les|alle|estación|stazione)$/u.test(
        word,
      )
    )
      continue;
    if (/^(?:new|san|santa|são|sao|los|las|buenos|north|south|east|west|port|fort|saint)$/u.test(word)) {
      if (next && !calendarDayWord(next)) names.push(`${word} ${next}`);
      continue;
    }
    names.push(word);
    if (/^(?:в|во|до|у)$/u.test(preposition ?? "")) {
      const stem = word.replace(/[еуыаі]$/u, "");
      if (stem.length >= 4 && stem !== word) names.push(stem);
    }
    if (preposition === "do" || preposition === "w") {
      const ending = preposition === "do" || center ? /[ay]$/u : /(?:ie|u)$/u;
      const stem = word.replace(ending, "");
      if (stem.length >= 4 && stem !== word) names.push(stem);
    }
  }
  return names;
}

const placeNames = new Intl.Collator("en", { sensitivity: "base" });

function location(left: string, right: string) {
  const a = places(left);
  const b = places(right);
  if (a.length && b.length) return a.some((name) => b.some((other) => placeNames.compare(name, other) === 0));
  const names = (text: string): string[] =>
    text.match(/(?<=\s)(?:\p{Lu}[\p{L}\p{M}]{2,}|[\p{Script=Devanagari}]{5,})/gu) ?? [];
  const candidates = names(right);
  const common = names(left).filter((name) => candidates.some((other) => placeNames.compare(name, other) === 0));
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

function sameEvent(left: string, right: string, person: string | null, explicit: boolean) {
  if (!eventMention(left) && !eventMention(right)) return withoutClockTime(left) === withoutClockTime(right);
  if ((arrival.test(left) || travelChange(left)) && arrival.test(right)) {
    const mode = (text: string) => text.match(/\b(?:train|flight|bus|ferry)\b/iu)?.[0].toLowerCase();
    const a = mode(left);
    const b = mode(right);
    return !a || !b || a === b;
  }
  if (!meeting.test(left) || !meeting.test(right)) return false;
  if (person) return person === meetingWith(right);
  return explicit || withoutClockTime(left) === withoutClockTime(right);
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
  const move = change && namedMove(text);
  if (move) {
    const matches = facts.filter((item) => meetingWith(item.text) === move.person);
    const previous = matches.length === 1 ? matches[0] : undefined;
    return previous && { previous, duplicate: previous.fact.localTime.endsWith(move.time) };
  }
  const person = meetingWith(text);
  const related = facts.filter((item) => sameEvent(text, item.text, person, change || withdrawn));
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
  const [early, late] = first < second ? [a, b] : [b, a];
  if (early.fact.role === "arrival" || late.fact.role === "meeting") return null;
  if ((!meeting.test(early.text) || !arrival.test(late.text)) && (eventMention(early.text) || eventMention(late.text)))
    return null;
  const t1 = followUpInstant(first, zone);
  const t2 = followUpInstant(second, zone);
  if (!t1 || !t2) return null;
  const gap = Math.abs(Date.parse(t1) - Date.parse(t2));
  if (gap <= 0 || gap > 6 * HOUR) return null;
  return {
    previous: a,
    current: b,
    language: scheduleLanguage(a.text, b.text),
    expiresAt: t1 < t2 ? t1 : t2,
    arrivalMinutesAfterMeeting: gap / MINUTE,
  };
}

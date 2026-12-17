const opening = /^(?:(?:actually|wait|no|okay|ok|sorry|oh|oops|um|uh|please)[,!\s.-]+)+/iu;
const polite = /(?:[,\s]+(?:please|thanks|thank you))?[.?!…,\s]*$/iu;
const cue = /^(?:(?:oh|um|uh)[,\s]+)*(?:actually|wait|no|sorry|oops)[,!.\s-]/iu;
const ask = /^(?:(?:can|could|would) (?:you|we) (?:please )?|let['’]?s |you can )/iu;
const cancel =
  /^(?:never\s*mind|forget (?:it|that|my (?:question|request))|scratch that|(?:cancel|stop|drop)(?: (?:now|it|that|this|working on (?:that|it)|(?:my|the|that|this|your) (?:last |weather )?(?:one|question|request|search|task|answer)))?|don['’]?t (?:bother|worry about (?:that|it)))$/iu;
const revision =
  /^(?:i (?:meant|mean)(?: to (?:say|ask (?:for|about)))?|make (?:it|that)|(?:change|switch)(?: (?:it|that|the (?:location|city|date|time)))? to|correction|instead|scratch that|on second thought|rather|go with)[\s,.:!-]+/iu;
const instead = /[,\s]+instead(?: of .+)?$/iu;
const addition = /^(?:and[,\s]+)?also[,\s]+|[,\s]+(?:too|as well)$/iu;
const command = /^(?:(?:look up|check|use|do|try|in|for|to|search for|how about|what about|please)\s+)+/iu;
const fileType = /\b(?:spreadsheet|workbook|excel file|document|text file)\b/iu;
const fileOnly = /^(?:(?:a|an) )?(?:spreadsheet|workbook|excel file|document|text file)$/iu;
const localQuestion =
  /^(.*?\b(?:weather|forecast|temperature|time|rain|raining|snow|snowing)\b(?:.*?\b(?:in|for|at|near))?\s+)(.+?)([?!.]*)$/iu;
const date =
  /(?:^|\s+)(?:(?:for|on)\s+)?(?:today|tomorrow(?: morning| evening| night)?|tonight|this (?:morning|evening|week|weekend)|right now|next week|(?:next )?(?:mon|tues|wednes|thurs|fri|satur|sun)day)$/iu;
const placeName = /^\p{L}[\p{L}\p{M}'’-]*(?: \p{L}[\p{L}\p{M}'’-]*){0,3}$/u;
const conversation =
  /^(?:thank|thanks|good|sure|great|nice|sounds|yeah|yes|no|right|fine|sorry|okay|ok|problem|worries|worry|about|nothing|one second|all good|never|just|go ahead|hang on|fair|exactly|absolutely|correct|maybe|really|agreed|why|wrong)\b/iu;
const sentence =
  /\b(?:I|we|you|he|she|they|it|that|this|is|was|are|have|has|the|not|can|could|will|should|might|think|want|know|tomorrow|today|tonight|too|also|our|your|my|his|her|their|with|does|do|did|of|other|about|but|from|into|and|or|on|to|in|for|at|a|an|let|then|now|very|instead|versus|that['’]s|here|there|traffic|weather|temperature|forecast|time|please)\b/iu;

function phrase(value: string) {
  return value.trim().replace(/\s+/gu, " ").replace(polite, "").replace(opening, "").replace(ask, "");
}

export function cancelMeetRequest(text: string) {
  return text.length <= 160 && cancel.test(phrase(text));
}

export interface MeetChange {
  kind: "correct" | "add";
  request: string;
  target?: string;
}

function contrast(text: string, original: string) {
  const change = /^(?:change|switch|replace) (?:from )?(.+?) (?:to|with) (.+)$/iu.exec(text);
  const oldFirst = /^not (.+?)(?:[,.]\s*|\s+(?:but )?)(.+)$/iu.exec(text);
  const newFirst = /^(.+?)[,\s]+(?:not|rather than) (.+)$/iu.exec(text);
  const old = change?.[1] ?? oldFirst?.[1] ?? newFirst?.[2];
  const target = change?.[2] ?? oldFirst?.[2] ?? newFirst?.[1];
  if (!old || !target) return;
  const start = original.toLowerCase().indexOf(old.toLowerCase());
  if (start < 0 || /\p{L}/u.test(original[start - 1] ?? "") || /\p{L}/u.test(original[start + old.length] ?? ""))
    return;
  return { start, length: old.length, target };
}

function locationChange(previous: string, target: string, explicit: boolean): Omit<MeetChange, "kind"> | undefined {
  const original = localQuestion.exec(previous);
  if (!original?.[2]) return;
  const next = localQuestion.exec(target);
  const place = next?.[2] ?? target;
  const when = date.exec(place)?.[0];
  const city = place.replace(date, "").trim();
  const oldCity = original[2].replace(date, "").trim();
  const oldDate = date.exec(original[2])?.[0];
  if (!city && !when) return;
  if (city && (!placeName.test(city) || sentence.test(city) || conversation.test(city))) return;
  if (!explicit && !next && city && !/^\p{Lu}/u.test(city) && city.includes(" ")) return;
  const time = (when ?? oldDate)?.trim();
  const location = city || oldCity;
  const request = (next?.[1] ?? original[1]) + location + (time ? ` ${time}` : "") + (original[3] ?? "");
  return { request, target: city || time };
}

export function changeMeetRequest(previous: string, text: string, addressed: boolean): MeetChange | undefined {
  if (!text || text.length > 500 || previous.length > 2000) return;
  const spoken = phrase(text);
  const edit = revision.test(spoken) || instead.test(spoken);
  const also = addition.test(spoken) || (!edit && /^(?:and )?(?:what|how) about /iu.test(spoken));
  const corrected = cue.test(text.trim());
  const body = spoken
    .replace(addition, "")
    .replace(/^and /iu, "")
    .replace(revision, "")
    .replace(instead, "")
    .replace(command, "");
  const pair = contrast(body, previous);
  if (!corrected && !edit && !pair && !also) return;
  const target = pair ? pair.target.replace(command, "") : body;
  if (!target || conversation.test(target) || /^(?:also|and|another)\b/iu.test(target)) return;
  const explicit = edit || !!pair || addressed || command.test(spoken);
  if (
    !explicit &&
    !also &&
    !/^\p{Lu}/u.test(target) &&
    !/^(?:actually|no,|wait,? no,)[,\s]/iu.test(text) &&
    !date.test(target)
  )
    return;
  if (!also && fileOnly.test(target) && fileType.test(previous)) {
    const format = target.replace(/^(?:a|an) /iu, "");
    const article = /^excel/iu.test(format) ? "an" : "a";
    const file = previous
      .replace(fileType, format)
      .replace(/\b(?:an|a) (?=spreadsheet|workbook|document|text file|excel file)/iu, `${article} `);
    return { kind: "correct", request: file, target: `${article} ${format}` };
  }
  const location = locationChange(previous, target, explicit);
  if (location) {
    if (location.request.toLowerCase() === previous.toLowerCase()) return;
    return { kind: also ? "add" : "correct", ...location };
  }
  if (also) return;
  if (pair) {
    const request = previous.slice(0, pair.start) + target + previous.slice(pair.start + pair.length);
    return { kind: "correct", request };
  }
  if (!edit && !(addressed && corrected)) return;
  if (!addressed && /^(?:we|they|he|she|you|i|it|this|that)\b/iu.test(target)) return;
  return { kind: "correct", request: text };
}

export function reviseInOneBreath(text: string) {
  if (text.length > 1000) return text;
  const [first, ...changes] = text.split(
    /(?:[,?.!—-]\s*|\s+)(?=(?:actually|wait|no(?=,)|sorry|i meant|make that|scratch that|never\s*mind|correction)\b)/iu,
  );
  if (!first || !changes.length) return text;
  let request = first;
  let applied = false;
  for (const update of changes) {
    if (cancelMeetRequest(update)) return;
    const change = changeMeetRequest(request, update, true);
    if (change?.kind === "correct" && change.target) {
      request = change.request;
      applied = true;
    }
  }
  return applied ? request : text;
}

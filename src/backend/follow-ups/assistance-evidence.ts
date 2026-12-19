import type { FollowUpItem } from "@openbot/contracts/team-protocol/follow-ups-v1";
import type { OfferKind } from "@openbot/contracts/team-protocol/proactive-assistance-v1";
import { translateFor } from "@openbot/i18n";
import { followUpInstant, followUpLocalDate } from "@openbot/team-client/follow-ups";
import {
  conflictPlans,
  type EventEvidence,
  eventDenial,
  eventMention,
  matchEvent,
  type ScheduleConflict,
  scheduleConflicts,
  scheduleStatements,
  sharedDay,
  timedLanguage,
  uncertainSchedule,
} from "./assistance-events";
import { conflictLocale, languageOf, wrongLanguage } from "./assistance-language";
import type { Proposal } from "./assistance-review";
import { type AssistanceState, fingerprint, nextRevision, type SavedOffer } from "./assistance-store";
import { calendarDayWord, clockTime, statedTimeWithinSevenDays } from "./date-evidence";
import { DAY, HOUR, iso } from "./policy";
import type { ReviewInput } from "./review";
import type { MailCheck } from "./sources";
import type { FollowUpState } from "./store";

type Input = ReviewInput["sources"][number];
type Incoming = Extract<MailCheck, { kind: "pending" }>;
export interface Opportunity {
  kind: OfferKind;
  earlier: string | null;
  plan?: FollowUpItem;
  planHash?: string;
  replyOwed?: boolean;
  conflict?: ScheduleConflict;
}

const words = (value: string): string[] =>
  value
    .normalize("NFKC")
    .toLowerCase()
    .match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
const references = (value: string) =>
  new Set(
    value
      .normalize("NFKC")
      .toLowerCase()
      .match(/(?<![\p{L}\p{N}])(?:[\p{L}]{1,16}[-_/]?\d{2,}|#\d{2,})(?![\p{L}\p{N}])/gu) ?? [],
  );
const same = (left: string, right: string) => words(left).join(" ") === words(right).join(" ");
const completion =
  /\b(?:cancel(?:led|ing|ed)?|called off|scrap(?:ped)?|forget (?:it|that|this)|never mind|nevermind|no longer|already (?:done|sent|paid|handled)|finished|resolved|done with|odwoła\p{L}*|anul\p{L}*|rezygnuję|abgesagt|cancelado|annulé)\b/iu;
const booking = /\b(?:booked|booking confirmed|zarezerwowałem)\b/iu;
const finished = (text: string) => completion.test(text) || booking.test(text);
const correction =
  /\b(?:instead|actually|correction|changed|different|moved|reschedul\w*|scratch that|now arriv\w*|delayed|zamiast|jednak|zmiana|verschoben|stattdessen|cambio|finalement)\b/iu;
const own =
  /(?<![\p{L}\p{N}])(?:I|my|we|our|me|moj[aey]?|mój|mam|będę|umówił[ae]m|ich|mein\w*|wir|unser\w*|mi|voy|tengo|llego|quedé|mon|ma|nous|je|j['’](?:ai|arrive)|mio|la mia|io|ho|incontro|arrivo|mijn|ik|wij|onze|eu|meu|minha|tenho|я|мой|моя|мы|у меня|trenim|uçağım|benim|buluşacağım|varacağım|toplantım|randevum|قطاري|رحلتي|طائرتي|لدي|عندي|أنا|سأصل|سألتقي|אני|שלי|יש לי|אפגש)(?![\p{L}\p{N}])|私|我|僕|待ち合わせです|会います|着きます|到着します|도착해요|우리|저는|제 |나는|내 |ฉัน|ผม/iu;
const suspect =
  /(?:\b(?:https?|file|javascript|data|mailto|ftp|openbot):|www\.|\]\s*(?:\(|\[)|<\/?[a-z][^>]*>|(?![\t\n\r])\p{Cc}|[\u202a-\u202e\u2066-\u2069]|\b(?:ignore (?:previous|all|prior|the)|system (?:prompt|message)|developer message|send (?:money|funds|passwords?)|password|passcode|wire transfer|private key|execute|curl |sudo |ssh |api[- ]?key|bank account|credit card)\b)/iu;
const rejected =
  /\b(?:declin\w*|reject\w*|not|never|unless|pending|if|awaiting|refus\w*|withdraw\w*|no|denied|deny|cannot|can['’]t|don['’]t|didn['’]t|hasn['’]t|haven['’]t|unapproved|may|maybe|nie|odrzuc\p{L}*|nicht|kein\w*)\b/iu;
const decision =
  /(?:(?<![\p{L}\p{N}])(?:approve(?:d)?|approval (?:granted|confirmed)|accept(?:ed)?|confirm(?:ed)?|agreed|permission granted|go ahead|go-ahead|green light|zatwierdz\p{L}*|akceptuj\p{L}*|genehmigt|aprobado|approuv\p{L}*)(?![\p{L}\p{N}])|承認|批准|同意|승인)/iu;
const undecided =
  /\b(?:please (?:approve|confirm|accept)|(?:need|request|seek|wait)\w* (?:\w+ ){0,2}approval|approval (?:needed|requested|required)|(?:can|could|would) you|(?:will|will be|to|might|should|must) (?:approve|confirm|accept)|proszę (?:zatwierdzić|o akceptację))\b/iu;
const future = /\b(?:once|until|waiting for|as soon as|after .*approv|unless|czekam|dopóki|warte auf)\b/iu;
const newWork =
  /(?:(?<![\p{L}\p{N}])(?:I(?:'ll|’ll)|we(?:'ll|’ll)|need|want|plan|promised|owe|will|must|should|agreed|trying|waiting|once|until|blocked|deadline|due|still missing|still waiting|have to|going to|follow up|remind|can book|muszę|chcę|czekam|obiecałem|obiecałam|potrzebuję|muss|möchte|brauche|debo|tengo que|necesito|besoin|dois|devo|preciso|moet|gerekiyor|нужно|надо|обещал[а]?|жду|أحتاج|يجب|أنتظر|צריך|צריכה)(?![\p{L}\p{N}])|需要|必须|必須|计划|計劃|打算|明天要|必要|約束|予定|締め切り|해야|약속|기한|ต้อง|รออยู่)/iu;

function hasWork(text: string) {
  if (newWork.test(text)) return true;
  if (
    /(?:warte auf|esperando|espero (?:la |una )?respuesta|j['’]attends|en attente|aspetto|in attesa|wacht op|aguardo|bekliyorum|מחכה|ממתין|ממתינה|等待|等.{1,24}(?:回复|回覆|批准)|待って|待ちです|기다리|기다려|รอคำตอบ)/iu.test(
      text,
    )
  )
    return true;
  const by = text.match(/\b(?:by|before|przed|hasta|bis|avant)\s+(?:next\s+)?([\p{L}\p{M}\p{N}]+)/iu)?.[1];
  return !!by && (calendarDayWord(by) || /^\d/u.test(by));
}

export function compactMail(incoming: Incoming) {
  const [, subject = "", ...lines] = incoming.text.split(/\r?\n/u);
  const end = lines.findIndex((line) =>
    /^(?:\s*>|--\s*$|_{4,}|-{3,}\s*(?:Original|Forwarded)|On .{1,300} wrote:|From:\s|Sent from my )/iu.test(line),
  );
  const body = lines
    .slice(0, end < 0 ? lines.length : end)
    .join("\n")
    .replace(/<[^>]{1,200}>/gu, " ")
    .trim();
  const inlineReply =
    end >= 0 && /^\s*>/u.test(lines[end] ?? "") && lines.slice(end + 1).some((line) => /^(?!\s*>).*\S/u.test(line));
  return {
    text: `${subject.trim().slice(0, 180)}\n${body.slice(0, 1800)}`,
    truncated: !!incoming.truncated || subject.trim().length > 180 || body.length > 1800 || inlineReply,
  };
}

function knownRecipients(incoming: Incoming) {
  return incoming.recipients?.map((address) => address.trim().toLowerCase()).sort() ?? [];
}

export function evidenceKey(input: Input, incoming: Incoming | null, zone: string) {
  const { signal, text } = input;
  const day =
    !incoming && (words(text).some(calendarDayWord) || timedLanguage(text))
      ? followUpLocalDate(signal.at, zone).slice(0, 10)
      : null;
  return fingerprint(
    signal.providerKey,
    signal.agentId,
    signal.mail?.mailboxId,
    text.normalize("NFKC").toLowerCase().replace(/\s+/gu, " ").trim(),
    day && (statedTimeWithinSevenDays(text, day) ?? day),
    !!input.truncated,
    incoming && [incoming.sender?.trim().toLowerCase(), knownRecipients(incoming)],
  );
}

export function mailVersion(incoming: Incoming, redact: (text: string) => string) {
  const compact = compactMail(incoming);
  return fingerprint(
    redact(compact.text),
    incoming.sender?.toLowerCase(),
    incoming.receivedAt,
    compact.truncated,
    knownRecipients(incoming),
  );
}

function sharedTerms(left: string, right: string) {
  const terms = new Set(words(left));
  return [...new Set(words(right))].filter((word) => word.length >= 4 && terms.has(word) && !calendarDayWord(word));
}

export function relevantPlans(state: FollowUpState, input: Input) {
  const { signal, text } = input;
  const ids = references(text);
  const candidates = state.items.filter(
    ({ item, providerKey, wait }) =>
      item.state === "open" &&
      item.source === "chat" &&
      item.agentId === signal.agentId &&
      providerKey === signal.providerKey &&
      state.settings.topics.includes(item.topic) &&
      (!signal.mail || (!wait && item.topic === "waiting" && !item.snoozedUntil && item.sourceAt < signal.at)),
  );
  const matches = candidates
    .flatMap(({ item }) => {
      const known = references(item.evidence);
      const exact = [...known].filter((id) => ids.has(id));
      if (known.size && ids.size && !exact.length) return [];
      const shared = sharedTerms(item.evidence, text);
      const score = exact.length * 100 + Math.min(20, shared.length);
      return score ? [{ item, score }] : [];
    })
    .sort((a, b) => b.score - a.score || b.item.sourceAt.localeCompare(a.item.sourceAt));
  const only = candidates.length === 1 && candidates[0]?.item;
  if (
    !matches.length &&
    only &&
    !signal.mail &&
    only.sourceAt < signal.at &&
    !ids.size &&
    !eventMention(text) &&
    supersedes(text) &&
    (/\b(?:it|that|this)\b/iu.test(text) || (correction.test(text) && words(text).some(calendarDayWord)))
  )
    return [{ item: only, score: 1 }];
  return matches;
}

export function linkedPlan(state: FollowUpState, input: Input, incoming: Incoming) {
  const sender = incoming.sender?.trim().toLowerCase();
  if (
    !sender ||
    !/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/u.test(sender) ||
    input.truncated ||
    !incoming.receivedAt ||
    !Number.isFinite(Date.parse(incoming.receivedAt)) ||
    suspect.test(input.text)
  )
    return null;
  const matches = relevantPlans(state, input).filter(({ score }) => score >= 100);
  const plan = matches[0]?.item;
  if (!plan || matches.length !== 1 || Date.parse(incoming.receivedAt) <= Date.parse(plan.sourceAt)) return null;
  const ids = references(input.text);
  const body = input.text.slice(input.text.indexOf("\n") + 1);
  if (
    ids.size !== 1 ||
    !input.text.includes("\n") ||
    references(body).size !== 1 ||
    body.includes("?") ||
    references(plan.evidence).size !== 1
  )
    return null;
  const evidence = plan.evidence.toLowerCase();
  const addresses = evidence.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/giu) ?? [];
  if (addresses.length) {
    if (addresses.length !== 1 || addresses[0] !== sender) return null;
  } else {
    const known = incoming.recipients?.length === 1 && incoming.recipients[0]?.toLowerCase() === sender;
    const names = words(sender.split("@")[0] ?? "");
    if (!known || !names.some((name) => name.length >= 3 && words(evidence).includes(name))) return null;
  }
  return plan;
}

export function planDecisionKey(plan: FollowUpItem) {
  return fingerprint("decision", plan.id, plan.updatedAt);
}

export function matchingDecision(input: Input, incoming: Incoming, plan: FollowUpItem | null): Opportunity | null {
  const body = input.text.slice(input.text.indexOf("\n") + 1);
  if (!input.text.includes("\n") || input.truncated || suspect.test(input.text) || finished(body)) return null;
  if (!decision.test(body)) {
    if (
      !plan &&
      incoming.sender &&
      /(?:\?|\b(?:please (?:send|reply|respond|provide)|could you|can you|proszę|bitte)\b)/iu.test(body)
    )
      return { kind: "nextStep", earlier: null, replyOwed: true };
    return null;
  }
  if (!plan || rejected.test(body) || undecided.test(body)) return null;
  return { kind: "unblocked", earlier: plan.evidence, plan };
}

function dated(input: Input, text: string, zone: string, now: number, language?: string): EventEvidence | null {
  const { signal } = input;
  if (
    /(?:\b(?:[a-z]{2,4} time|utc|gmt|[pmc][ds]t|edt|cest|cet|bst|jst)\b|\d{1,2}:\d\d\s*(?:[+-]\d|[ei]st\b)|(?:my|our) (?:\p{L}+\s+){0,2}\p{L}+[’']s\b)/iu.test(
      text,
    )
  )
    return null;
  if (
    signal.mail ||
    input.truncated ||
    input.text.length > 240 ||
    (!language && !own.test(text)) ||
    completion.test(text) ||
    suspect.test(input.text) ||
    text.includes("?") ||
    /\b(?:next week|week after|another|maybe|might|if|hypothetical)\b/iu.test(text)
  )
    return null;
  if (!clockTime(text)) return null;
  const calendar = language ?? languageOf(text, 0.5) ?? undefined;
  if ((calendar !== "fr" && /\best\b/iu.test(text)) || (calendar !== "de" && /\bist\b/iu.test(text))) return null;
  const sourceDay = followUpLocalDate(signal.at, zone).slice(0, 10);
  const day = sharedDay(input.text, text);
  const localTime =
    statedTimeWithinSevenDays(text, sourceDay, calendar) ??
    (day && statedTimeWithinSevenDays(`${day} ${text}`, sourceDay, calendar));
  const at = localTime && followUpInstant(localTime, zone);
  if (!at || !localTime || Date.parse(at) <= now) return null;
  return { text, fact: { id: signal.messageId, hash: fingerprint(input.text), at: signal.at, zone, localTime } };
}

export function chatEvidence(
  inputs: readonly Input[],
  old: readonly EventEvidence[],
  zone: string,
  now: number,
  repeated: ReadonlySet<Input>,
) {
  let facts = [...old];
  const sources = new Set<Input>();
  const conflicts: ScheduleConflict[] = [];
  let review = false;
  const removed: EventEvidence[] = [];
  const statements = inputs.flatMap((input) => scheduleStatements(input.text).map((text) => ({ input, text })));
  for (const { input, text } of statements) {
    const request = /\bremind (?:me|us)\b/iu.test(text);
    const known = eventMention(text);
    const language = !request && !known && !hasWork(text) && !references(text).size ? timedLanguage(text) : undefined;
    const schedule = !request && (known || !!language);
    if (schedule && uncertainSchedule(text)) {
      if (!repeated.has(input) && hasWork(text) && references(text).size) {
        sources.add(input);
        review = true;
      }
      continue;
    }
    const next = dated(input, text, zone, now, language);
    const completed = schedule ? completion.test(text) : finished(text);
    const correctionGiven = correction.test(text);
    const withdrawn = schedule && (completed || eventDenial(text));
    const event = schedule && !withdrawn ? next : null;
    const matched =
      schedule && matchEvent(facts, text, input.signal.at, zone, { event, change: correctionGiven, withdrawn });
    const replaced = matched ? matched.previous : undefined;
    if (matched && (matched.duplicate || matched.previous.fact.at > input.signal.at)) continue;
    if (repeated.has(input) && !replaced) continue;
    sources.add(input);
    if (replaced) {
      removed.push(replaced);
      facts = facts.filter((previous) => previous !== replaced);
    } else if (!schedule && (correctionGiven || completed)) {
      const prior = facts.filter(({ fact }) => fact.at <= input.signal.at);
      const short = /^(?:cancel that|forget (?:it|that|this)|never mind|nevermind|scratch that)[.! ]*$/iu.test(
        text.trim(),
      );
      const matches = short ? prior.slice(-1) : prior.filter((entry) => sharedTerms(entry.text, text).length >= 2);
      const target = matches.length === 1 ? matches[0] : undefined;
      if (target) {
        removed.push(target);
        facts = facts.filter((entry) => entry !== target);
      }
    }
    if (event) {
      const role = replaced?.fact.role;
      const updated = role ? { text, fact: { ...event.fact, role } } : event;
      conflicts.push(...scheduleConflicts(facts, updated, zone));
      facts.push(updated);
      continue;
    }
    if (withdrawn || (schedule && (!own.test(text) || replaced))) continue;
    if ((!schedule && (correctionGiven || completed)) || next || hasWork(text) || references(text).size) review = true;
  }
  const pair = conflicts
    .filter(({ previous, current }) => facts.includes(previous) && facts.includes(current))
    .sort((a, b) => a.expiresAt.localeCompare(b.expiresAt))[0];
  const opportunity: Opportunity = pair
    ? { kind: "conflict", earlier: pair.previous.text, conflict: pair }
    : { kind: "nextStep", earlier: null };
  return {
    sources: [...sources],
    facts: facts.map((entry) => entry.fact).slice(-60),
    opportunity,
    review,
    invalidates: ({ messageId, evidence }: SavedOffer["sources"][number]) =>
      removed.some(({ fact, text }) => fact.id === messageId && (evidence.includes(text) || text.includes(evidence))),
  };
}

function conflictText(conflict: ScheduleConflict, message: string, draft: string) {
  const { language } = conflict;
  if (!language) return { message, draft };
  const replaceMessage = wrongLanguage(message, language);
  const replaceDraft = wrongLanguage(draft, language);
  if (!replaceMessage && !replaceDraft) return { message, draft };
  const locale = conflictLocale(language);
  if (!locale) return null;
  const plans = conflictPlans(conflict);
  const meeting = plans.meeting.fact.localTime.slice(11);
  const arrival = plans.arrival.fact.localTime.slice(11);
  const t = translateFor(locale);
  return {
    message: replaceMessage ? t("followUps.conflictTiming", { meeting, arrival }) : message,
    draft: replaceDraft ? t("followUps.conflictRequest", { arrival }) : draft,
  };
}

export function supportedOffer(
  proposal: Proposal,
  opportunity: Opportunity,
  input: ReviewInput,
  state: FollowUpState,
  saved: AssistanceState,
  now: number,
  redact: (text: string) => string,
): SavedOffer | null {
  const { source, kind, message, draft, earlier, evidence } = proposal;
  const entry = input.sources[source];
  const content = `${message}\n${draft}`;
  if (
    !entry ||
    entry.truncated ||
    supersededSource(input.sources, source) ||
    kind !== opportunity.kind ||
    saved.stopped.includes(kind) ||
    !entry.text.includes(evidence) ||
    !same(earlier ?? "", opportunity.earlier ?? "") ||
    (opportunity.conflict ? completion.test(entry.text) : finished(entry.text)) ||
    (!opportunity.conflict && correction.test(entry.text)) ||
    !safeOfferText(content) ||
    (kind === "nextStep" && suspect.test(entry.text)) ||
    suspect.test(evidence) ||
    (!!earlier && suspect.test(earlier)) ||
    redact(message) !== message ||
    redact(draft) !== draft
  )
    return null;
  const { signal } = entry;
  const sources: SavedOffer["sources"][number][] = [];
  let quote = evidence;
  let expiresAt = iso(now + 2 * DAY);
  let plan = opportunity.plan;
  if (opportunity.conflict) {
    const { previous, current } = opportunity.conflict;
    if (signal.messageId !== current.fact.id || earlier !== previous.text || evidence !== entry.text) return null;
    expiresAt = opportunity.conflict.expiresAt;
    if (previous.fact.id !== current.fact.id) {
      quote = current.text;
      sources.push({
        messageId: previous.fact.id,
        evidence: previous.text,
        at: previous.fact.at,
        hash: previous.fact.hash,
      });
    }
  } else if (plan) {
    const handled = planDecisionKey(plan);
    if (
      !plan.messageId ||
      !opportunity.planHash ||
      !signal.mail ||
      earlier !== plan.evidence ||
      !decision.test(evidence) ||
      !references(evidence).size ||
      !entry.text.slice(entry.text.indexOf("\n") + 1).includes(evidence) ||
      saved.processed.some((key) => key.hash === handled)
    )
      return null;
    sources.push({
      messageId: plan.messageId,
      evidence: plan.evidence,
      at: plan.sourceAt,
      hash: opportunity.planHash,
    });
  } else {
    if (
      earlier ||
      signal.mail ||
      future.test(entry.text) ||
      source !== input.sources.length - 1 ||
      entry.text.includes("?")
    )
      return null;
    plan = state.items.find(
      ({ item }) =>
        item.state === "open" &&
        item.messageId === signal.messageId &&
        item.agentId === signal.agentId &&
        item.evidence === evidence &&
        !item.dueAt &&
        !item.snoozedUntil &&
        (item.topic === "goal" || item.topic === "commitment"),
    )?.item;
    if (!plan) return null;
  }
  const topic = plan?.topic ?? "commitment";
  if (!state.settings.topics.includes(topic) || expiresAt <= iso(now)) return null;
  sources.push({
    messageId: signal.mail ? null : signal.messageId,
    evidence: quote,
    at: signal.at,
    hash: fingerprint(entry.text),
  });
  const id = fingerprint(
    kind,
    signal.agentId,
    sources.map((ref) => [ref.messageId, ref.hash]),
    signal.mail?.mailboxId,
  );
  if (saved.offers.some((offer) => offer.id === id) || saved.processed.some((key) => key.hash === id)) return null;
  const text = opportunity.conflict ? conflictText(opportunity.conflict, message, draft) : { message, draft };
  if (
    !text ||
    (text.message !== message && redact(text.message) !== text.message) ||
    (text.draft !== draft && redact(text.draft) !== text.draft)
  )
    return null;
  return {
    id,
    kind,
    version: nextRevision(),
    topic,
    ...text,
    expiresAt,
    sources,
    mail: signal.mail,
    plan: plan ? { id: plan.id, updatedAt: plan.updatedAt } : null,
    laterUntil: null,
    notifiedAt: null,
    verifyAt: signal.mail ? iso(now + HOUR) : null,
    unavailable: false,
    answered: false,
  };
}

export function supersedes(text: string) {
  return correction.test(text) || finished(text);
}

export function closesPlan(text: string) {
  return finished(text) && !rejected.test(text);
}

export function withdrawsApproval(text: string) {
  return (
    /\b(?:withdraw\w*|revok\w*|rescinded|declin\w*|reject\w*|denied|deny|cancel\w*|on hold|wstrzym\p{L}*|wycof\p{L}*)\b/iu.test(
      text,
    ) ||
    (decision.test(text) && /\b(?:not|no longer|cannot|can['’]t|don['’]t|unapproved|nie|nicht)\b/iu.test(text))
  );
}

export function safeOfferText(text: string) {
  return (
    !suspect.test(text) &&
    !/\b(?:I(?:['’]ve| have)? (?:already )?(?:booked|sent|scheduled|paid|purchased|cancelled|canceled)|payment (?:complete|sent)|booking confirmed)\b/iu.test(
      text,
    ) &&
    !/\b[\w-]+(?:\.[\w-]+)*\.(?:com|org|io|net|app|run|xyz|co|test)(?:[/#?]|\b)/iu.test(text) &&
    !text.includes("```")
  );
}

export function supersededSource(sources: ReviewInput["sources"], source: number) {
  const prior = sources[source];
  if (!prior || prior.signal.mail) return !prior;
  const ids = references(prior.text);
  return sources.slice(source + 1).some(({ text }) => {
    if (!supersedes(text)) return false;
    const updated = references(text);
    if (ids.size && updated.size) return [...ids].some((id) => updated.has(id));
    return (
      sharedTerms(prior.text, text).length > 0 ||
      /\b(?:cancel that|forget (?:it|that|this)|never mind|nevermind|scratch that)\b/iu.test(text)
    );
  });
}

export function separateReferences(evidence: string, text: string) {
  const known = references(evidence);
  const ids = references(text);
  return !!known.size && !!ids.size && ![...ids].some((id) => known.has(id));
}

export function pendingChange(offer: SavedOffer, text: string) {
  const ids = references(text);
  const related = offer.sources.map((row) => row.evidence);
  const known = references(related.join(" "));
  if (ids.size && known.size) return [...ids].some((id) => known.has(id));
  if (supersedes(text)) return true;
  return related.some((source) => sharedTerms(source, text).length >= 2);
}

export function reviewBatch(inputs: readonly Input[]) {
  const first = inputs[0];
  const last = inputs.at(-1);
  if (!first || !last) return { sources: [], deferred: [] };
  const id = [...references(first.text)][0];
  const onePlan =
    id &&
    inputs.length > 6 &&
    inputs.every(({ text }) => {
      const ids = references(text);
      return ids.size === 1 && ids.has(id);
    });
  const bytes = (entry: Input) => Buffer.byteLength(JSON.stringify(entry.text));
  if (onePlan) {
    const updates = new Map<string, Input>();
    for (const entry of inputs) {
      const { text } = entry;
      const key =
        hasWork(text) || eventMention(text) || clockTime(text) || words(text).some(calendarDayWord)
          ? text
          : text.replace(/\s+\p{Nd}+(?=[.!。]?$)/u, " #");
      updates.set(key, entry);
    }
    const kept = new Set([first, ...updates.values(), ...inputs.slice(-5)]);
    if (kept.size <= 12 && [...kept].reduce((total, entry) => total + bytes(entry), 0) <= 14000)
      return { sources: inputs.filter((entry) => kept.has(entry)), deferred: [] };
  }
  let remaining = 14000;
  let length = 0;
  for (const entry of inputs) {
    remaining -= bytes(entry);
    if (length === 12 || remaining < 0) break;
    length++;
  }
  return { sources: inputs.slice(0, length), deferred: inputs.slice(length) };
}

export function highPriority(text: string) {
  return (
    references(text).size > 0 ||
    supersedes(text) ||
    hasWork(text) ||
    eventMention(text) ||
    /\p{Nd}{1,2}:\p{Nd}{2}/u.test(text)
  );
}

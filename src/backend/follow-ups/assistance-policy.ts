import { OFFER_KINDS, type OfferKind } from "@openbot/contracts/team-protocol/proactive-assistance-v1";
import { type AssistanceState, fingerprint, type SavedOffer } from "./assistance-store";
import { DAY, dayAt, HOUR, iso, localTime, MINUTE } from "./policy";
import type { FollowUpState } from "./store";

const PACE = { quiet: HOUR, normal: 30 * MINUTE, active: 15 * MINUTE } as const;

export function latestRatings(saved: AssistanceState) {
  return OFFER_KINDS.flatMap((kind) => {
    const rating = saved.feedback.findLast((entry) => entry.kind === kind);
    return rating && !saved.stopped.includes(kind) ? [{ kind, accepted: rating.accepted }] : [];
  });
}

function weight(at: string, anchor: number, halfLife: number) {
  return 2 ** (-Math.max(0, anchor - Date.parse(at)) / halfLife);
}

function timingForKind(saved: AssistanceState, kind: OfferKind, lastContact = 0, unanswered = 0) {
  const ratings = saved.feedback.filter((entry) => entry.kind === kind);
  const last = ratings.at(-1);
  const dismissed = !!last && !last.accepted;
  const anchor = dismissed ? Math.max(lastContact, Date.parse(last.at)) : lastContact;
  let strength = 0;
  for (const entry of ratings.reverse()) {
    if (entry.accepted !== last?.accepted) break;
    strength += weight(entry.at, anchor, DAY);
  }
  const pressure = unanswered + (dismissed ? 2 * strength : 0);
  const interest = last?.accepted ? Math.sqrt(strength) : 0;
  const pace = PACE[saved.settings.frequency] / (kind === "nextStep" ? 1 : 2);
  const interval = (pace * (1 + pressure)) / (1 + interest);
  return { anchor, after: anchor + Math.ceil(interval), dismissed };
}

export function quietKinds(saved: AssistanceState, now: number) {
  return OFFER_KINDS.flatMap((kind) => {
    if (saved.stopped.includes(kind)) return [];
    const { after, dismissed } = timingForKind(saved, kind);
    return dismissed && after > now ? [{ kind, until: iso(after) }] : [];
  });
}

export function pruneAssistance(
  saved: AssistanceState,
  state: FollowUpState,
  now: number,
  messages: (ids: string[]) => Map<string, string>,
  allowed: boolean,
) {
  const agentId = saved.settings.agentId;
  const refs = new Set(saved.facts.map(({ id }) => id));
  for (const offer of saved.offers)
    for (const source of offer.sources) if (source.messageId) refs.add(source.messageId);
  const texts = allowed && refs.size ? messages([...refs]) : new Map<string, string>();
  const facts = saved.facts.filter(
    (fact) =>
      state.settings.topics.includes("commitment") &&
      fact.zone === state.settings.timezone &&
      Date.parse(fact.at) + 7 * DAY > now &&
      fact.localTime > localTime(now, state.settings.timezone) &&
      fingerprint(texts.get(fact.id)) === fact.hash,
  );
  let resumed = false;
  const offers = saved.offers
    .filter((offer) => {
      if (!allowed || offer.expiresAt <= iso(now) || !state.settings.topics.includes(offer.topic)) return false;
      if (offer.mail && (offer.mail.mailboxId !== state.settings.mailboxId || state.settings.mailAgentId !== agentId))
        return false;
      if (offer.kind === "conflict" && !offer.sources.every((row) => facts.some((fact) => fact.id === row.messageId)))
        return false;
      const plan = offer.plan;
      if (
        plan &&
        !state.items.some(
          ({ item }) =>
            item.id === plan.id &&
            item.agentId === agentId &&
            item.state === "open" &&
            item.updatedAt === plan.updatedAt &&
            !item.snoozedUntil,
        )
      )
        return false;
      return offer.sources.every((source) => {
        if (!source.messageId) return !!offer.mail;
        const text = texts.get(source.messageId);
        return !!text && text.includes(source.evidence) && fingerprint(text) === source.hash;
      });
    })
    .map((offer) => {
      if (!offer.laterUntil || offer.laterUntil > iso(now)) return offer;
      resumed = true;
      return { ...offer, laterUntil: null };
    });
  const feedback = saved.feedback.filter((entry) => Date.parse(entry.at) + 14 * DAY > now);
  const contacts = saved.contacts.filter((at) => Date.parse(at) + 2 * DAY > now);
  const processed = saved.processed.filter((entry) => Date.parse(entry.at) + 30 * DAY > now);
  if (
    !resumed &&
    facts.length === saved.facts.length &&
    offers.length === saved.offers.length &&
    feedback.length === saved.feedback.length &&
    contacts.length === saved.contacts.length &&
    processed.length === saved.processed.length
  )
    return saved;
  return { ...saved, facts, offers, feedback, contacts, processed };
}

function withinAlertHours(at: number, state: FollowUpState) {
  const { timezone, startHour, endHour } = state.settings;
  const local = localTime(at, timezone);
  const hour = Number(local.slice(11, 13));
  if (hour >= startHour && hour < endHour) return at;
  return dayAt(local.slice(0, 10), startHour, timezone, hour >= endHour ? 1 : 0);
}

function lastChance(expiresAt: string, state: FollowUpState) {
  const { timezone, startHour, endHour } = state.settings;
  const expires = Date.parse(expiresAt);
  const local = localTime(expires - 1, timezone);
  const hour = Number(local.slice(11, 13));
  if (hour >= startHour && hour < endHour) return expires;
  const day = local.slice(0, 10);
  return endHour === 24 ? dayAt(day, 0, timezone) : dayAt(day, endHour, timezone, hour < startHour ? -1 : 0);
}

function contactTiming(saved: AssistanceState, state: FollowUpState) {
  const previous = saved.contacts.at(-1);
  const last = Math.max(
    previous ? Date.parse(previous) : 0,
    saved.lastReminderAt ? Date.parse(saved.lastReminderAt) : 0,
  );
  let unanswered = 0;
  for (const offer of saved.offers) {
    if (offer.notifiedAt && !offer.answered) unanswered += weight(offer.notifiedAt, last, 4 * HOUR);
  }
  const timing = (kind: OfferKind) => timingForKind(saved, kind, last, unanswered);
  const schedules = {
    conflict: timing("conflict"),
    unblocked: timing("unblocked"),
    nextStep: timing("nextStep"),
  };
  return (offer: SavedOffer) => {
    const time = schedules[offer.kind];
    if (offer.kind !== "conflict") return time.after;
    const available = lastChance(offer.expiresAt, state) - time.anchor;
    return Math.min(time.after, time.anchor + Math.ceil(available / 4));
  };
}

function offerOrder(offer: SavedOffer, accepted: ReadonlySet<OfferKind>, now: number) {
  const urgent = offer.kind === "conflict" && Date.parse(offer.expiresAt) <= now + 24 * HOUR;
  const tier = urgent ? 0 : offer.kind === "nextStep" ? 2 : 1;
  return 2 * tier - Number(accepted.has(offer.kind));
}

export function assistanceSchedule(
  saved: AssistanceState,
  state: FollowUpState,
  now: number,
  busy: boolean,
  blocked: ReadonlySet<string>,
) {
  let next = Number.POSITIVE_INFINITY;
  const enabled = state.settings.enabled && !!saved.settings.agentId;
  const contact = enabled && state.settings.alerts && saved.settings.contact;
  const contactAt = contact ? contactTiming(saved, state) : null;
  const accepted = new Set(
    latestRatings(saved)
      .filter((entry) => entry.accepted)
      .map((entry) => entry.kind),
  );
  const ready: SavedOffer[] = [];
  if (enabled && (saved.facts.length || saved.offers.length || state.pending.length)) {
    next = Math.min(next, saved.lastCheckedAt ? Date.parse(saved.lastCheckedAt) + 4 * HOUR : now + 4 * HOUR);
  }
  for (const fact of saved.facts) next = Math.min(next, Date.parse(fact.at) + 7 * DAY);
  for (const offer of saved.offers) {
    next = Math.min(next, Date.parse(offer.expiresAt));
    if (!enabled) continue;
    if (offer.verifyAt) next = Math.min(next, Date.parse(offer.verifyAt));
    if (offer.laterUntil && offer.laterUntil > iso(now)) next = Math.min(next, Date.parse(offer.laterUntil));
    if (offer.notifiedAt || offer.unavailable || !contactAt || blocked.has(offer.id)) continue;
    const earliest = Math.max(
      busy ? now + MINUTE : now,
      contactAt(offer),
      offer.laterUntil ? Date.parse(offer.laterUntil) : 0,
    );
    const at = withinAlertHours(earliest, state);
    if (at <= now) ready.push(offer);
    next = Math.min(next, at);
  }
  ready.sort(
    (a, b) => offerOrder(a, accepted, now) - offerOrder(b, accepted, now) || a.expiresAt.localeCompare(b.expiresAt),
  );
  return { next: Number.isFinite(next) ? iso(next) : null, ready: ready[0] };
}

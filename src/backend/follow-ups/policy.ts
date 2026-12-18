import {
  FOLLOW_UP_LIMITS,
  type FollowUpChange,
  type FollowUpItem,
  type FollowUpSettings,
} from "@openbot/contracts/team-protocol/follow-ups-v1";
import { sourceText } from "@openbot/i18n/source";
import { followUpCheckBackAt, followUpLocalDate, followUpOrderAt, followUpRank } from "@openbot/team-client/follow-ups";
import { routineOnceInstant } from "@openbot/team-client/routine-schedule";
import { Schema } from "effect";
import type { FollowUpEntry, FollowUpParked, FollowUpSignal, FollowUpState } from "./store";

export class FollowUpChangeError extends Schema.TaggedError<FollowUpChangeError>()("FollowUpChangeError", {
  code: Schema.Literals(["invalid", "stale"]),
  message: Schema.String,
}) {
  static invalid() {
    return new FollowUpChangeError({ code: "invalid", message: sourceText("error.agent.followUpsChange") });
  }
  static stale() {
    return new FollowUpChangeError({ code: "stale", message: sourceText("error.agent.followUpsStale") });
  }
}

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
export const iso = (time: number) => new Date(time).toISOString();

export function localTime(now: number, timezone: string): string {
  return followUpLocalDate(iso(now), timezone);
}

export function dayAt(day: string, hour: number, timezone: string, plusDays = 0): number {
  const date = iso(Date.parse(day) + plusDays * DAY).slice(0, 10);
  return routineOnceInstant({ kind: "once", date, time: `${String(hour).padStart(2, "0")}:00` }, timezone).getTime();
}

export function budget(state: FollowUpState, now: number) {
  const day = localTime(now, state.settings.timezone).slice(0, 10);
  const reviews = day === state.day ? state.reviews : 0;
  const reset = reviews >= FOLLOW_UP_LIMITS.dailyReviews ? iso(dayAt(day, 0, state.settings.timezone, 1)) : null;
  return { day, reviews, reset };
}

export function keepDailyLimits(state: FollowUpState, timezone: string, now: number): FollowUpState {
  if (state.settings.timezone === timezone) return state;
  const previous = budget(state, now);
  const day = localTime(now, timezone).slice(0, 10);
  return {
    ...state,
    reviews: previous.reviews,
    day,
    alertDay: previous.day === state.alertDay ? day : "",
    reviewAt: previous.reset && state.pending.length ? iso(dayAt(day, 0, timezone, 1)) : state.reviewAt,
  };
}

export function expires(item: FollowUpItem): number {
  if (item.state !== "open") return Date.parse(item.updatedAt) + 30 * DAY;
  if (item.pinned) return Number.POSITIVE_INFINITY;
  return (
    Math.max(
      Date.parse(item.updatedAt),
      Date.parse(item.dueAt ?? item.updatedAt),
      Date.parse(item.snoozedUntil ?? item.updatedAt),
    ) +
    30 * DAY
  );
}

const sourceExpiry = ({ at, mailReview }: Pick<FollowUpSignal, "at" | "mailReview">) =>
  Date.parse(at) + (mailReview ? 2 : 7) * DAY;

function prune<T extends Pick<FollowUpParked, "pending" | "items" | "watches">>(rows: T, now: number): T {
  const items = rows.items.filter(({ item }) => expires(item) > now);
  const watches = rows.watches.filter((watch) => sourceExpiry(watch) > now);
  const pending = rows.pending.filter((signal) => sourceExpiry(signal) > now);
  if (
    items.length === rows.items.length &&
    watches.length === rows.watches.length &&
    pending.length === rows.pending.length
  )
    return rows;
  return { ...rows, items, watches, pending };
}

export function expireFollowUps(state: FollowUpState, now: number): FollowUpState {
  const active = prune(state, now);
  const parked = state.parked && prune(state.parked, now);
  const unwatched = state.unwatched?.filter((entry) => sourceExpiry(entry) > now);
  if (active === state && parked === state.parked && unwatched?.length === state.unwatched?.length) return state;
  return {
    ...active,
    parked,
    unwatched,
    reviewAt: active.pending.length ? active.reviewAt : null,
    issue: active.pending.length ? active.issue : null,
  };
}

export function nextExpiry(state: FollowUpState): number {
  let next = Number.POSITIVE_INFINITY;
  for (const rows of [state, state.parked]) {
    if (!rows) continue;
    for (const { item } of rows.items) next = Math.min(next, expires(item));
    for (const input of rows.pending) next = Math.min(next, sourceExpiry(input));
    for (const watch of rows.watches) next = Math.min(next, sourceExpiry(watch));
  }
  for (const entry of state.unwatched ?? []) next = Math.min(next, sourceExpiry(entry));
  return next;
}

export function today(state: FollowUpState, now: number): string[] {
  const day = localTime(now, state.settings.timezone).slice(0, 10);
  return state.items
    .filter(({ item }) => state.settings.topics.includes(item.topic))
    .map(({ item }) => ({ item, score: followUpRank(item, now, day) }))
    .filter(({ score }) => score > 0)
    .map(({ item, score }) => ({ item, score, order: followUpOrderAt(item, state.settings.timezone) }))
    .sort((a, b) => b.score - a.score || a.order - b.order || b.item.updatedAt.localeCompare(a.item.updatedAt))
    .slice(0, 3)
    .map(({ item }) => item.id);
}

function alertAt(entry: FollowUpEntry, settings: FollowUpSettings): number | null {
  const { item, notified } = entry;
  if (
    !settings.alerts ||
    notified ||
    item.state !== "open" ||
    item.topic === "idea" ||
    !settings.topics.includes(item.topic)
  )
    return null;
  if (!item.dueAt) return item.source === "github" ? Date.parse(item.updatedAt) : null;
  if (item.dueAt.length === 10) return null;
  const deadline = Date.parse(item.dueAt);
  const local = localTime(deadline, settings.timezone);
  const day = local.slice(0, 10);
  const hour = Number(local.slice(11, 13));
  const source = Date.parse(item.sourceAt);
  const settled =
    item.source === "chat" ? Math.min(Math.floor(source / MINUTE) * MINUTE + 2 * HOUR, deadline - HOUR) : 0;
  let at = Math.max(deadline - 4 * HOUR, settled);
  if (at < dayAt(day, settings.startHour, settings.timezone))
    at = Math.min(at, dayAt(day, settings.endHour - 1, settings.timezone, -1));
  else if (hour >= settings.endHour) at = Math.min(at, dayAt(day, settings.endHour - 1, settings.timezone));
  if (item.source !== "chat") return at;
  const pause = Math.min(10 * MINUTE, Math.floor((deadline - source) / 2));
  return Math.max(at, source + pause);
}

interface DeliveryChecks {
  chatting(agentId: string): boolean;
  canChange(item: FollowUpItem, signal: FollowUpSignal): boolean;
}

export function delivery(state: FollowUpState, now: number, checks: DeliveryChecks) {
  const { settings } = state;
  const local = localTime(now, settings.timezone);
  const day = local.slice(0, 10);
  const hour = Number(local.slice(11, 13));
  const open = hour >= settings.startHour && hour < settings.endHour && state.alertDay !== day;
  const ready = new Set(today(state, now));
  const notify = new Set<string>();
  let next = Number.POSITIVE_INFINITY;
  for (const entry of state.items) {
    const { item } = entry;
    const at = alertAt(entry, settings);
    if (at === null) continue;
    const end = item.dueAt ? Date.parse(item.dueAt) : Date.parse(item.updatedAt) + 4 * HOUR;
    if (at > now) {
      next = Math.min(next, at);
      continue;
    }
    if (now >= end || !ready.has(item.id)) continue;
    if (
      item.source === "chat" &&
      state.pending.some(
        (input) =>
          !input.mail && input.agentId === item.agentId && input.at >= item.sourceAt && checks.canChange(item, input),
      )
    )
      continue;
    if (entry.verifyAt && Date.parse(entry.verifyAt) <= now) continue;
    if (item.source === "email" && entry.verificationFailed) continue;
    if (
      item.source === "github" &&
      !state.watches.some(
        (watch) =>
          watch.lastFailure &&
          watch.nextCheck > iso(now) &&
          item.evidence === `https://github.com/${watch.repo}/pull/${watch.number}`,
      )
    )
      continue;
    if (open && item.source === "chat" && checks.chatting(item.agentId)) {
      if (now + MINUTE < end) next = Math.min(next, now + MINUTE);
      continue;
    }
    if (open) notify.add(item.id);
    else {
      const morning = dayAt(
        day,
        settings.startHour,
        settings.timezone,
        hour < settings.startHour && state.alertDay !== day ? 0 : 1,
      );
      if (morning < end) next = Math.min(next, morning);
    }
  }
  return { day, notify, next };
}

export function nextCheck(state: FollowUpState, now: number, checks: DeliveryChecks): string | null {
  let next = nextExpiry(state);
  for (const { item, verifyAt } of state.items) {
    if (item.state !== "open" || !state.settings.enabled || !state.settings.topics.includes(item.topic)) continue;
    if (verifyAt) next = Math.min(next, Date.parse(verifyAt));
    if (item.snoozedUntil) next = Math.min(next, Date.parse(item.snoozedUntil));
    if (item.resumedAt && Date.parse(item.resumedAt) + DAY > now)
      next = Math.min(next, Date.parse(item.resumedAt) + DAY);
    const revisit = followUpCheckBackAt(item);
    if (revisit !== null && revisit + DAY > now) next = Math.min(next, revisit > now ? revisit : revisit + DAY);
    if (item.dueAt) {
      const allDay = item.dueAt.length === 10;
      const day = followUpLocalDate(item.dueAt, state.settings.timezone).slice(0, 10);
      for (const offset of allDay ? [-1, 0, 1, 8] : [-1, 0]) {
        const at = dayAt(day, 0, state.settings.timezone, offset);
        if (at > now) {
          next = Math.min(next, at);
          break;
        }
      }
      if (allDay) continue;
    }
    for (const time of item.dueAt
      ? [
          Date.parse(item.dueAt) - DAY,
          Date.parse(item.dueAt) - 4 * HOUR,
          Date.parse(item.dueAt),
          Date.parse(item.dueAt) + DAY,
          Date.parse(item.dueAt) + 7 * DAY,
        ]
      : [Date.parse(item.updatedAt) + 2 * DAY]) {
      if (time > now) next = Math.min(next, time);
    }
  }
  if (state.settings.enabled) {
    if (state.reviewAt && state.pending.length) next = Math.min(next, Date.parse(state.reviewAt));
    if (state.settings.github && state.settings.topics.includes("waiting"))
      for (const watch of state.watches) next = Math.min(next, Date.parse(watch.nextCheck));
    const { notify, next: alert } = delivery(state, now, checks);
    next = Math.min(next, notify.size ? now : alert);
  }
  return Number.isFinite(next) ? iso(next) : null;
}

export function editEntry(
  entry: FollowUpEntry,
  change: Exclude<FollowUpChange, { kind: "settings" | "forget" | "review" | "unwatch" | "watch" }>,
  now: number,
  redact: (text: string) => string,
): FollowUpEntry {
  const { item } = entry;
  const updatedAt = iso(Math.max(now, Date.parse(item.updatedAt) + 1));
  if (change.kind === "item" && change.action === "reopen" && item.state === "open") throw FollowUpChangeError.stale();
  if (change.kind === "undo" || (entry.previous && change.kind === "item" && change.action === "reopen")) {
    const { previous, ...rest } = entry;
    if (!previous || (change.kind === "undo" && (item.state !== "open" || item.updatedAt !== change.updatedAt)))
      throw FollowUpChangeError.stale();
    const reopen = change.kind === "item";
    return {
      ...rest,
      notified: !reopen && previous.notified,
      reviewedThrough: item.sourceAt,
      item: { ...previous.item, ...(reopen ? { resumedAt: updatedAt } : {}), updatedAt },
    };
  }
  if (entry.previous) entry = { ...entry, previous: undefined };
  switch (change.kind) {
    case "edit": {
      const { resumedAt, ...previous } = item;
      const sameDeadline = item.dueAt === change.dueAt;
      return {
        ...entry,
        edited: true,
        notified: entry.notified && sameDeadline,
        item: {
          ...previous,
          ...(sameDeadline && resumedAt ? { resumedAt } : {}),
          updatedAt,
          title: redact(change.title.trim()).slice(0, FOLLOW_UP_LIMITS.title),
          dueAt: change.dueAt,
        },
      };
    }
    case "snooze":
      if (Date.parse(change.until) <= now || item.state !== "open") throw FollowUpChangeError.invalid();
      return { ...entry, notified: false, item: { ...item, updatedAt, snoozedUntil: change.until } };
    case "item":
      switch (change.action) {
        case "done":
        case "dismiss":
          return {
            ...entry,
            verifyAt: null,
            item: {
              ...item,
              updatedAt,
              state: change.action === "done" ? "done" : "dismissed",
              snoozedUntil: null,
              pinned: false,
            },
          };
        case "reopen":
          return {
            ...entry,
            notified: false,
            verifyAt: entry.mail ? updatedAt : null,
            item: { ...item, updatedAt, state: "open", snoozedUntil: null, resumedAt: updatedAt },
          };
        case "unsnooze":
          if (!item.snoozedUntil) return entry;
          return { ...entry, item: { ...item, updatedAt, snoozedUntil: null, resumedAt: updatedAt } };
        case "pin":
          return { ...entry, item: { ...item, updatedAt, pinned: true, snoozedUntil: null } };
        case "unpin":
          return { ...entry, item: { ...item, updatedAt, pinned: false } };
      }
  }
}

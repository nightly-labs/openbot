import { createHash, randomUUID } from "node:crypto";
import { type AgentSummary, type ConversationMessage, SIGNED_OUT_CHANNEL_MEMBER_ID } from "@openbot/contracts/ipc";
import {
  FOLLOW_UP_LIMITS,
  type FollowUpMailbox,
  type FollowUpSettings,
} from "@openbot/contracts/team-protocol/follow-ups-v1";
import { sourceText } from "@openbot/i18n/source";
import type { Effect } from "effect";
import type { OpenBotDatabase } from "../openbot-database";
import { DAY, HOUR, iso, MINUTE } from "./policy";
import { insertEntry, itemCapacity, safeItem } from "./review";
import type { FollowUpMail, FollowUpPull, FollowUpSignal, FollowUpState } from "./store";

export interface MailArrival {
  accountId: string;
  folderPath: string;
  uid: number | null;
  messageId: string | null;
  at: string;
  automatic: string | null;
}

export type MailCheck =
  | {
      kind: "pending";
      text: string;
      sender?: string;
      recipients?: readonly string[];
      receivedAt?: string;
      truncated?: boolean;
    }
  | { kind: "answered" | "missing" };
export type PullCheck = { kind: "closed" | "clear" | "pending" } | { kind: "failed"; sha: string };

export interface FollowUpSources {
  active(memberId: string): boolean;
  canStart?(memberId: string): boolean;
  memberAccountId?(memberId: string): string | null;
  canChat(memberId: string, agentId: string): boolean;
  soleViewer?(memberId: string, agentId: string): boolean;
  canUseConnectors(memberId: string): boolean;
  owner?(memberId: string): boolean;
  canManage?(memberId: string, agentId: string): boolean;
  mailboxes(): FollowUpMailbox[] | null;
  readMail(ref: FollowUpMail, verifySender?: boolean): Effect.Effect<MailCheck, unknown>;
  githubAvailable(): boolean;
  readPull(repo: string, number: number): Effect.Effect<PullCheck, unknown>;
}

export function reviewProviderKey(agent: AgentSummary): string {
  return createHash("sha256")
    .update(JSON.stringify([agent.provider, agent.providerAccountId ?? null]))
    .digest("base64url");
}

const acknowledgements = new Set([
  "ok",
  "okay",
  "yes",
  "yep",
  "no",
  "nope",
  "sure",
  "thanks",
  "thank you",
  "thank you very much",
  "got it",
  "sounds good",
  "looks good",
  "makes sense",
  "perfect",
  "cool",
  "awesome",
  "continue",
  "keep going",
  "go ahead",
  "great",
  "hi",
  "hello",
  "hey",
  "tak",
  "nie",
  "dzięki",
  "dziękuję",
  "cześć",
  "dobrze",
  "danke",
  "ja",
  "nein",
  "hallo",
  "merci",
  "oui",
  "non",
  "bonjour",
  "gracias",
  "sí",
  "hola",
  "grazie",
  "sì",
  "ciao",
  "obrigado",
  "obrigada",
  "sim",
  "não",
  "olá",
  "bedankt",
  "nee",
  "привет",
  "да",
  "нет",
  "спасибо",
  "شكرا",
  "نعم",
  "لا",
  "תודה",
  "כן",
  "לא",
  "teşekkürler",
  "evet",
  "hayır",
  "ありがとう",
  "ありがとうございます",
  "はい",
  "いいえ",
  "谢谢",
  "謝謝",
  "好的",
  "你好",
  "감사합니다",
  "네",
  "아니요",
  "ขอบคุณ",
  "ขอบคุณครับ",
  "ขอบคุณค่ะ",
]);

export function canReviewText(text: string): boolean {
  if (!/[\p{L}\p{N}]/u.test(text)) return false;
  if (text.length > 80) return true;
  const words = text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, " ")
    .trim();
  return !acknowledgements.has(words) && !words.split(" ").every((word) => acknowledgements.has(word));
}

export function messageOwner(message: ConversationMessage): string | null {
  if (
    message.author !== "user" ||
    message.source !== "user" ||
    message.status !== "completed" ||
    message.itemType ||
    message.exchange ||
    message.routine ||
    message.senderAgentId ||
    !message.text.trim()
  )
    return null;
  return message.senderMember?.id ?? SIGNED_OUT_CHANNEL_MEMBER_ID;
}

export function chatSignal(agent: AgentSummary, message: ConversationMessage): FollowUpSignal {
  return {
    agentId: agent.id,
    providerKey: reviewProviderKey(agent),
    messageId: message.id,
    at: message.createdAt,
    mail: null,
  };
}

export function mailSignal(agent: AgentSummary, arrival: MailArrival): FollowUpSignal | null {
  if (
    arrival.automatic ||
    !arrival.messageId ||
    arrival.messageId.length > 512 ||
    !arrival.uid ||
    !Number.isFinite(Date.parse(arrival.at))
  )
    return null;
  const mail = {
    mailboxId: arrival.accountId,
    folderPath: arrival.folderPath,
    uid: arrival.uid,
    messageId: arrival.messageId,
  };
  return {
    agentId: agent.id,
    providerKey: reviewProviderKey(agent),
    messageId: arrival.messageId,
    at: iso(Date.parse(arrival.at)),
    mail,
  };
}

export function signalKey(signal: FollowUpSignal): string {
  return createHash("sha256")
    .update(JSON.stringify([signal.agentId, signal.mail?.mailboxId, signal.messageId]))
    .digest("base64url");
}

export function recentSignals(
  database: Pick<OpenBotDatabase, "readLatestConversation">,
  senders: readonly string[],
  agents: readonly AgentSummary[],
  now: number,
) {
  return agents
    .flatMap((agent) => {
      if (!agent.threadId) return [];
      return database
        .readLatestConversation(agent.id, agent.threadId, 30)
        .messages.filter(
          (message) =>
            senders.includes(messageOwner(message) ?? "") &&
            canReviewText(message.text) &&
            Date.parse(message.createdAt) >= now - 7 * DAY,
        )
        .map((message) => chatSignal(agent, message));
    })
    .sort((a, b) => a.at.localeCompare(b.at))
    .slice(-12);
}

export function selected(state: FollowUpState, settings: FollowUpSettings): FollowUpState {
  const has = (id: string) => settings.agentIds === null || settings.agentIds.includes(id);
  const allowMail = (mail: FollowUpMail | null, agentId: string) =>
    !mail || (mail.mailboxId === settings.mailboxId && agentId === settings.mailAgentId);
  const waiting = settings.topics.includes("waiting");
  const pending = state.pending.filter(
    ({ agentId, mail }) => has(agentId) && (!mail || (waiting && allowMail(mail, agentId))),
  );
  const parked = state.parked;
  const keepHidden = (id: string) => has(id) || !!parked?.agentIds.includes(id);
  const parkedMail = !settings.mailboxId && parked?.mail && keepHidden(parked.mail.agentId) ? parked.mail : null;
  const keepMail = (mail: FollowUpMail | null, agentId: string) =>
    !mail || (mail.mailboxId === parkedMail?.mailboxId && agentId === parkedMail.agentId);
  return {
    ...state,
    settings,
    pending,
    reviewAt: pending.length ? state.reviewAt : null,
    watches: settings.github ? state.watches.filter((pull) => has(pull.agentId)) : [],
    unwatched: settings.github ? state.unwatched?.filter((entry) => keepHidden(entry.pull.agentId)) : undefined,
    items: state.items.filter(
      ({ item, mail }) =>
        has(item.agentId) && allowMail(mail, item.agentId) && (item.source !== "github" || settings.github),
    ),
    parked: parked && {
      ...parked,
      mail: parkedMail,
      agentIds: settings.agentIds === null ? [] : parked.agentIds,
      pending: parked.pending.filter(
        ({ mail, agentId }) => keepHidden(agentId) && (!mail || (waiting && keepMail(mail, agentId))),
      ),
      items: parked.items.filter(
        ({ item, mail }) =>
          keepHidden(item.agentId) && keepMail(mail, item.agentId) && (item.source !== "github" || settings.github),
      ),
      watches: settings.github ? parked.watches.filter((pull) => keepHidden(pull.agentId)) : [],
    },
  };
}

export function reviewSchedule(pending: readonly FollowUpSignal[], at: string) {
  const blocked = new Set<string>();
  let next: string | null = null;
  for (const signal of pending) {
    if (!signal.retryAt || signal.retryAt <= at) continue;
    if (!signal.mail) blocked.add(signal.agentId);
    if (!next || signal.retryAt < next) next = signal.retryAt;
  }
  const available = pending.filter((signal) =>
    signal.mail ? !signal.retryAt || signal.retryAt <= at : !blocked.has(signal.agentId),
  );
  return { available, next: available.length ? at : next };
}

export function deferSignals(
  state: FollowUpState,
  keys: ReadonlySet<string>,
  now: number,
  issue: "mail" | "provider" | "capacity",
): FollowUpState {
  const pending = state.pending.map((signal) => {
    if (!keys.has(signalKey(signal))) return signal;
    const attempts = (signal.attempts ?? 0) + (issue === "capacity" ? 0 : 1);
    const delay = issue === "capacity" ? MINUTE : HOUR * Math.min(24, 4 ** (attempts - 1));
    return { ...signal, attempts, retryAt: iso(now + delay) };
  });
  return { ...state, pending, issue, reviewAt: reviewSchedule(pending, iso(now)).next };
}

export function enqueue(state: FollowUpState, signals: readonly FollowUpSignal[], at: string): FollowUpState {
  const seen = new Set([...state.reviewed, ...state.pending.map(signalKey)]);
  const add = signals.filter((signal) => {
    const key = signalKey(signal);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (!add.length) return state;
  const pending = [...state.pending, ...add];
  const capacity = Math.max(0, FOLLOW_UP_LIMITS.pending - (state.parked?.pending.length ?? 0));
  while (pending.length > capacity) {
    const mail = pending.findIndex((input) => input.mail !== null);
    pending.splice(Math.max(0, mail), 1);
  }
  const reviewAt = reviewSchedule(pending, state.reviewAt && state.reviewAt < at ? state.reviewAt : at).next;
  return { ...state, pending, reviewAt };
}

const pullLinks =
  /https:\/\/github\.com\/([a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_.-]{1,100})\/pull\/([1-9]\d{0,8})(?![\w-])/gi;

export function hasPullLink(text: string, link: string) {
  const expected = link.toLowerCase();
  for (const [url] of text.matchAll(pullLinks)) if (url.toLowerCase() === expected) return true;
  return false;
}

export function watchLinks(
  state: FollowUpState,
  signal: FollowUpSignal,
  text: string,
  now: number,
  redact: (text: string) => string,
): FollowUpState {
  if (!state.settings.github || !state.settings.topics.includes("waiting") || signal.mail) return state;
  const watches = [...state.watches];
  for (const match of text.matchAll(pullLinks)) {
    const repo = match[1]?.toLowerCase();
    const number = Number(match[2]);
    const same = (watch: FollowUpPull) => watch.repo === repo && watch.number === number;
    if (
      !repo ||
      !validRepo(repo) ||
      redact(repo) !== repo ||
      watches.some(same) ||
      state.parked?.watches.some(same) ||
      state.unwatched?.some(({ pull }) => same(pull))
    )
      continue;
    if (watches.length + (state.parked?.watches.length ?? 0) >= FOLLOW_UP_LIMITS.watches) break;
    watches.push({
      agentId: signal.agentId,
      messageId: signal.messageId,
      at: signal.at,
      repo,
      number,
      nextCheck: iso(now),
      lastFailure: null,
    });
  }
  return { ...state, watches };
}

export function validRepo(repo: string): boolean {
  return /^[a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_.-]{1,100}$/i.test(repo) && !repo.endsWith("/..") && !repo.endsWith("/.");
}

export function applyPull(
  state: FollowUpState,
  pull: FollowUpPull,
  result: PullCheck,
  now: number,
  redact: (text: string) => string,
): FollowUpState {
  const link = `https://github.com/${pull.repo}/pull/${pull.number}`;
  if (result.kind === "pending") {
    return {
      ...state,
      lastCheckedAt: iso(now),
      watches: state.watches.map((watch) =>
        watch.repo === pull.repo && watch.number === pull.number
          ? { ...watch, nextCheck: iso(now + HOUR), lastFailure: null }
          : watch,
      ),
    };
  }
  const failed = result.kind === "failed";
  const changed = failed && result.sha !== pull.lastFailure;
  const watches = state.watches.flatMap((other) => {
    if (other.repo !== pull.repo || other.number !== pull.number) return [other];
    if (result.kind === "closed") return [];
    return [{ ...other, lastFailure: failed ? result.sha : null, nextCheck: iso(now + HOUR) }];
  });
  let items: FollowUpState["items"] = state.items.map((entry) =>
    entry.item.source === "github" && entry.item.evidence === link && entry.item.state === "open" && !failed
      ? { ...entry, item: { ...entry.item, state: "done", updatedAt: iso(now), snoozedUntil: null, pinned: false } }
      : entry,
  );
  if (changed) {
    const existing = items.find((entry) => entry.item.source === "github" && entry.item.evidence === link);
    if (!existing || existing.item.state === "done") {
      const item = safeItem(
        {
          id: existing?.item.id ?? randomUUID(),
          agentId: pull.agentId,
          topic: "waiting",
          source: "github",
          messageId: pull.messageId,
          title: sourceText("status.agent.followUpsFailedTitle", { pull: `${pull.repo}#${pull.number}` }),
          reason: sourceText("status.agent.followUpsFailedReason"),
          evidence: link,
          draft: null,
          dueAt: null,
          snoozedUntil: null,
          state: "open",
          pinned: false,
          updatedAt: iso(now),
          sourceAt: pull.at,
        },
        redact,
      );
      items = insertEntry(
        items.filter((entry) => entry !== existing),
        { item, mail: null, notified: false, edited: false, verifyAt: null },
        itemCapacity(state),
      );
    }
  }
  return { ...state, watches, items, issue: state.issue === "github" ? null : state.issue, lastCheckedAt: iso(now) };
}

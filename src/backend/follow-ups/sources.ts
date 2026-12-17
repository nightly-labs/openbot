import { createHash, randomUUID } from "node:crypto";
import { type AgentSummary, type ConversationMessage, SIGNED_OUT_CHANNEL_MEMBER_ID } from "@openbot/contracts/ipc";
import type { FollowUpMailbox, FollowUpSettings } from "@openbot/contracts/team-protocol/follow-ups-v1";
import { sourceText } from "@openbot/i18n/source";
import type { Effect } from "effect";
import type { OpenBotDatabase } from "../openbot-database";
import { DAY, HOUR, iso, MINUTE } from "./policy";
import { insertEntry, safeItem } from "./review";
import type { FollowUpMail, FollowUpPull, FollowUpSignal, FollowUpState } from "./store";

export interface MailArrival {
  accountId: string;
  folderPath: string;
  uid: number | null;
  messageId: string | null;
  at: string;
  automatic: string | null;
}

export type MailCheck = { kind: "pending"; text: string } | { kind: "answered" | "missing" };
export type PullCheck = { kind: "closed" | "clear" | "pending" } | { kind: "failed"; sha: string };

export interface FollowUpSources {
  active(memberId: string): boolean;
  canStart?(memberId: string): boolean;
  memberAccountId?(memberId: string): string | null;
  canChat(memberId: string, agentId: string): boolean;
  soleViewer?(memberId: string, agentId: string): boolean;
  canUseConnectors(memberId: string): boolean;
  mailboxes(): FollowUpMailbox[] | null;
  readMail(ref: FollowUpMail): Effect.Effect<MailCheck, unknown>;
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
  return !acknowledgements.has(words);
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
  const parkedMail = settings.mailboxId ? null : (parked?.mail ?? null);
  const keepMail = (mail: FollowUpMail | null, agentId: string) =>
    !mail || (mail.mailboxId === parkedMail?.mailboxId && agentId === parkedMail.agentId);
  return {
    ...state,
    settings,
    pending,
    reviewAt: pending.length ? state.reviewAt : null,
    watches: settings.github ? state.watches.filter((pull) => has(pull.agentId)) : [],
    unwatched: settings.github ? state.unwatched?.filter((entry) => has(entry.pull.agentId)) : undefined,
    items: state.items.filter(
      ({ item, mail }) =>
        has(item.agentId) && allowMail(mail, item.agentId) && (item.source !== "github" || settings.github),
    ),
    parked: parked && {
      ...parked,
      mail: parkedMail,
      pending: parked.pending.filter(({ mail, agentId }) => !mail || (waiting && keepMail(mail, agentId))),
      items: parked.items.filter(
        ({ item, mail }) => keepMail(mail, item.agentId) && (item.source !== "github" || settings.github),
      ),
      watches: settings.github ? parked.watches : [],
    },
  };
}

export function nextReviewAt(pending: readonly FollowUpSignal[], at: string): string | null {
  if (!pending.length) return null;
  let next: string | null = null;
  for (const signal of pending) {
    if (!signal.retryAt || signal.retryAt <= at) return at;
    if (!next || signal.retryAt < next) next = signal.retryAt;
  }
  return next;
}

export function deferSignals(
  state: FollowUpState,
  keys: ReadonlySet<string>,
  now: number,
  issue: "mail" | "provider" | "capacity",
): FollowUpState {
  const blocked: FollowUpSignal[] = [];
  const pending = state.pending.filter((signal) => {
    if (!keys.has(signalKey(signal))) return true;
    const attempts = (signal.attempts ?? 0) + (issue === "capacity" ? 0 : 1);
    const delay = issue === "capacity" ? MINUTE : HOUR * Math.min(24, 4 ** (attempts - 1));
    blocked.push({ ...signal, attempts, retryAt: iso(now + delay) });
    return false;
  });
  pending.push(...blocked);
  return { ...state, pending, issue, reviewAt: nextReviewAt(pending, iso(now)) };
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
  while (pending.length > 60) {
    const mail = pending.findIndex((input) => input.mail !== null);
    pending.splice(Math.max(0, mail), 1);
  }
  return { ...state, pending, reviewAt: state.reviewAt && state.reviewAt < at ? state.reviewAt : at };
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
  const links = /https:\/\/github\.com\/([a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_.-]{1,100})\/pull\/([1-9]\d{0,8})(?![\w-])/gi;
  for (const match of text.matchAll(links)) {
    const repo = match[1]?.toLowerCase();
    const number = Number(match[2]);
    if (
      !repo ||
      !validRepo(repo) ||
      redact(repo) !== repo ||
      watches.some((watch) => watch.repo === repo && watch.number === number)
    )
      continue;
    if (watches.length >= 5) break;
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
      );
    }
  }
  return { ...state, watches, items, issue: state.issue === "github" ? null : state.issue, lastCheckedAt: iso(now) };
}

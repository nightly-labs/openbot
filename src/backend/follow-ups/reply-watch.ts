import {
  FOLLOW_UP_LIMITS,
  type FollowUpItem,
  type FollowUpSettings,
} from "@openbot/contracts/team-protocol/follow-ups-v1";
import { translateFor } from "@openbot/i18n";
import { compactMail, safeOfferText, withdrawsApproval } from "./assistance-evidence";
import { conflictLocale, languageOf, wrongLanguage } from "./assistance-language";
import { calendarDayWord } from "./date-evidence";
import { DAY, iso, replyCutoff } from "./policy";
import type { ReviewResult } from "./review";
import type { MailCheck } from "./sources";
import type { FollowUpEntry, FollowUpSignal, FollowUpState, ReplyWatch } from "./store";

type Incoming = Extract<MailCheck, { kind: "pending" }>;
type Finding = ReviewResult["items"][number];

const normalize = (text: string) =>
  text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();

function includesTerm(text: string, value: string) {
  const term = normalize(value);
  if (!term) return false;
  return /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Hangul}]/u.test(term)
    ? normalize(text).includes(term)
    : ` ${normalize(text)} `.includes(` ${term} `);
}

export function replyWatch(
  item: FollowUpItem,
  finding: Finding,
  settings: FollowUpSettings,
  previous: FollowUpEntry | undefined,
  redact: (text: string) => string,
): ReplyWatch | undefined {
  const { mailboxId, mailAgentId } = settings;
  if (!mailboxId || item.agentId !== mailAgentId || item.topic !== "waiting" || !item.dueAt || item.state !== "open")
    return;
  if (finding.change === "reschedule" && previous?.wait && !previous.wait.settledAt) {
    return { ...previous.wait, draft: null, beforeDay: finding.wait?.beforeDay };
  }
  const wait = finding.wait;
  if (!wait || !finding.due || (finding.due.length > 10 && item.dueAt.length === 10)) return;
  const { person, subject } = wait;
  if (
    !/^[\p{L}\p{M}][\p{L}\p{M} .’'-]+$/u.test(person) ||
    !/^[\p{L}\p{M}\p{N}#][\p{L}\p{M}\p{N} #’'._/-]+$/u.test(subject) ||
    normalize(person) === normalize(subject) ||
    calendarDayWord(subject) ||
    !includesTerm(item.evidence, person) ||
    !includesTerm(item.evidence, subject) ||
    !safeOfferText(item.evidence) ||
    redact(person) !== person ||
    redact(subject) !== subject
  )
    return;
  const language = languageOf(item.evidence);
  const draft =
    finding.draft && safeOfferText(finding.draft) && !(language && wrongLanguage(finding.draft, language))
      ? item.draft
      : null;
  return { ...wait, mailboxId, draft };
}

function approval(body: string, subject: string) {
  if (/[?？؟“”«»"]/u.test(body) || withdrawsApproval(body)) return false;
  const text = normalize(body);
  const statement = includesTerm(text, subject)
    ? text.replace(normalize(subject), " ").replace(/\s+/gu, " ").trim()
    : text;
  return /^(?:(?:i|we) approve(?:d)?(?: the| it)?|(?:yes )?approved(?: thanks)?|approval granted|zatwierdzam|zatwierdzone|akceptuję|genehmigt|freigegeben|aprobado|aprobada|apruebo|approuvé|approuvée|j approuve|approvato|approvata|goedgekeurd|aprovado|aprovada|одобрено|согласовано|onaylandı|onaylıyorum|تمت الموافقة|מאושר|承認します|承認しました|承認済み|已批准|批准|同意|승인합니다|승인했습니다|อนุมัติแล้ว|อนุมัติ)$/u.test(
    statement,
  );
}

export function matchingReply(state: FollowUpState, signal: FollowUpSignal, incoming: Incoming, now: number) {
  const sender = incoming.sender?.trim().toLowerCase();
  const received = Date.parse(incoming.receivedAt ?? "");
  if (
    !sender ||
    !/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/u.test(sender) ||
    !Number.isFinite(received) ||
    received > now ||
    incoming.recipients?.length !== 1 ||
    incoming.recipients[0]?.toLowerCase() !== sender ||
    !incoming.sentSubject
  )
    return;
  const mail = compactMail(incoming);
  const [subject, ...lines] = mail.text.split("\n");
  const body = lines.join("\n").trim();
  if (mail.truncated || !subject || !body || !safeOfferText(mail.text) || /^(?:fw|fwd):/iu.test(subject)) return;
  const name = incoming.sentName || sender.split("@")[0] || "";
  const matches = state.items.filter((entry) => {
    const { item, wait } = entry;
    return (
      wait &&
      !wait.settledAt &&
      wait.mailboxId === signal.mail?.mailboxId &&
      item.agentId === signal.agentId &&
      entry.providerKey === signal.providerKey &&
      item.state === "open" &&
      received > Date.parse(item.sourceAt) &&
      now < replyCutoff(entry, state.settings.timezone) &&
      includesTerm(name, wait.person) &&
      includesTerm(incoming.sentSubject ?? "", wait.subject) &&
      includesTerm(subject, wait.subject)
    );
  });
  const match = matches[0];
  if (!match?.wait || matches.length !== 1) return;
  if (match.wait.kind === "approval" && !approval(body, match.wait.subject)) return;
  return match.item.id;
}

export function finishWatches(state: FollowUpState, now: number, replyId?: string): FollowUpState {
  if (!state.settings.topics.includes("waiting") || !state.settings.mailboxId) return state;
  let changed = false;
  const items = state.items.map((entry) => {
    const { item, wait } = entry;
    if (
      !wait ||
      wait.settledAt ||
      item.state !== "open" ||
      wait.mailboxId !== state.settings.mailboxId ||
      item.agentId !== state.settings.mailAgentId
    )
      return entry;
    const end = replyCutoff(entry, state.settings.timezone);
    const arrived = item.id === replyId && now < end;
    if (!arrived && now < end) return entry;
    const language = languageOf(item.evidence);
    const t = translateFor((language && conflictLocale(language)) || "en");
    const params = { person: wait.person, subject: wait.subject };
    const reason = !arrived
      ? t(wait.kind === "approval" ? "followUps.approvalUnconfirmed" : "followUps.replyUnconfirmed", params)
      : wait.kind === "approval"
        ? t("followUps.replyApproved", params)
        : t("followUps.replyReceived", params);
    const draft = arrived ? null : (wait.draft ?? t("followUps.replyRequest", params)).slice(0, FOLLOW_UP_LIMITS.draft);
    const settledAt = iso(arrived ? now : end);
    changed = true;
    return {
      ...entry,
      wait: { ...wait, draft: null, settledAt },
      item: { ...item, dueAt: null, reason, draft, updatedAt: iso(Math.max(now, Date.parse(item.updatedAt) + 1)) },
      notified: !state.settings.alerts || (!arrived && end + DAY <= now),
    };
  });
  return changed ? { ...state, items, lastCheckedAt: iso(now) } : state;
}

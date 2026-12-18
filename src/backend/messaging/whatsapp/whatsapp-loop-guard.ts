import { TRANSLATED_LOCALES } from "@openbot/i18n/locale";
import { fixedErrorTexts, sourceTranslateFor } from "@openbot/i18n/source";
import { CANCEL_TEXT, chatFailureReason } from "../messaging-types";
import { whatsAppText } from "./whatsapp-render";

const OLD_SPACER = /\n⠀{8,}\s*$/u;
const OLD_QUEUED = "Waiting: OpenBot is working on another request. The answer comes here.";
export const GROUP_FAILURE_PREFIX = "OpenBot · ";
export const FAILURE_NOTICE_SUFFIX = Buffer.from("OB-Notice").toString("hex").toUpperCase();
const NAMED_POSTS = ["status.messaging.delegatedTo", "status.messaging.delegatedToBusy"] as const;
const SELF_CHAT_SPAN_MS = 10_000;
const SELF_CHAT_LIMITS = [
  { windowMs: 10 * 60_000, maxSpans: 30 },
  { windowMs: 60 * 60_000, maxSpans: 120 },
  { windowMs: 6 * 60 * 60_000, maxSpans: 360 },
] as const;
const SELF_CHAT_KEPT_MS = 6 * 60 * 60_000;
const SELF_CHAT_PAUSE_MS = 10 * 60_000;

let groupFailures: ReadonlySet<string> | undefined;

export function isWhatsAppGroupFailure(text: string): boolean {
  groupFailures ??= new Set(
    TRANSLATED_LOCALES.map((locale) => sourceTranslateFor(locale)("status.messaging.whatsappGroupFailed")),
  );
  return groupFailures.has(text.trim());
}

export function isFailureNoticeId(id: string): boolean {
  return id.length === 40 && id.startsWith("3EB0") && id.endsWith(FAILURE_NOTICE_SUFFIX);
}

function openBotPosts() {
  const posts = new Set([OLD_QUEUED]);
  const menus = new Set<string>();
  const named: { start: string; end: string }[] = [];
  for (const locale of TRANSLATED_LOCALES) {
    const t = sourceTranslateFor(locale);
    for (const key of [
      "status.messaging.stopped",
      "status.messaging.queued",
      "status.messaging.busy",
      "status.messaging.failed",
      "status.messaging.stalled",
      "status.messaging.noAnswer",
      "status.messaging.delegated",
      "status.messaging.delegatedBehindOtherWork",
      "status.messaging.whatsappNoAgent",
      "status.messaging.whatsappOtherOpenBot",
      "status.messaging.whatsappPaused",
    ] as const)
      posts.add(whatsAppText(t(key)));
    posts.add(t("status.messaging.whatsappWelcomeOwn"));
    posts.add(t("status.messaging.whatsappWelcomeDedicated"));
    for (const text of fixedErrorTexts(locale)) posts.add(whatsAppText(text));
    for (const template of [
      ...NAMED_POSTS.map((key) => t(key, { agent: "{name}" })),
      t("error.provider.signInExpired", { provider: "{name}" }),
      t("error.agent.turnStalled", { provider: "{name}" }),
    ]) {
      const [start, end] = whatsAppText(template).split("{name}");
      if (start !== undefined && end !== undefined && (start || end)) named.push({ start, end });
    }
    menus.add(`\n\n${t("status.messaging.whatsappStopMenu")}`);
    menus.add(`\n\n${t("status.messaging.whatsappApprovalMenu")}`);
  }
  return { posts, menus: [...menus], named };
}

let known: ReturnType<typeof openBotPosts> | undefined;

export function isOtherOpenBotPost(text: string): boolean {
  known ??= openBotPosts();
  const { posts, menus, named } = known;
  const trimmed = text.trim();
  return (
    OLD_SPACER.test(text) ||
    (trimmed.startsWith(GROUP_FAILURE_PREFIX) && trimmed.includes("\n")) ||
    posts.has(trimmed) ||
    named.some(
      ({ start, end }) =>
        trimmed.length > start.length + end.length && trimmed.startsWith(start) && trimmed.endsWith(end),
    ) ||
    chatFailureReason(trimmed) !== null ||
    menus.some((menu) => trimmed.endsWith(menu))
  );
}

export class WhatsAppSelfChatLimit {
  #spans = new Set<number>();
  #pausedUntil = 0;

  check(at: number, text: string): "allow" | "pause" | "paused" {
    if (CANCEL_TEXT.test(text.trim())) return "allow";
    if (at < this.#pausedUntil) return "paused";
    const span = Math.floor(at / SELF_CHAT_SPAN_MS);
    const spanOf = (msAgo: number) => Math.floor((at - msAgo) / SELF_CHAT_SPAN_MS);
    for (const kept of this.#spans) if (kept <= spanOf(SELF_CHAT_KEPT_MS)) this.#spans.delete(kept);
    this.#spans.add(span);
    const over = SELF_CHAT_LIMITS.some(({ windowMs, maxSpans }) => {
      const oldest = spanOf(windowMs);
      let count = 0;
      for (const kept of this.#spans) if (kept > oldest) count += 1;
      return count > maxSpans;
    });
    if (!over) return "allow";
    this.#spans.clear();
    this.#pausedUntil = at + SELF_CHAT_PAUSE_MS;
    return "pause";
  }
}

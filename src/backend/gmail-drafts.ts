import { normalizeUiBlockSpec, UI_BLOCK_LIMITS, type UiBlockSpec } from "@openbot/contracts/ui-blocks";
import { sourceText } from "@openbot/i18n/source";
import { Effect, Schema } from "effect";
import { z } from "zod";
import { readLimitedBody } from "./limited-body";

export const GMAIL_MCP_URL = "https://gmailmcp.googleapis.com/mcp/v1";

const GMAIL_API_URL = "https://gmail.googleapis.com/gmail/v1/users/me";
const GMAIL_BODY_LIMIT = 4 * 1024 * 1024;
const GMAIL_REQUEST_TIMEOUT_MS = 20_000;
const PREVIEW_BODY_LIMIT = 6_000;
const PREVIEW_PART_LIMIT = 3_500;
const REDIRECT_LIST_LIMIT = 5;
const REDIRECT_LINK_SHOWN = 160;
const REDIRECT_PREVIEW_RESERVE = 1_300;
const GMAIL_REDIRECT_LINK = /https?:\/\/(?:www\.)?google\.com\/url\?[^\s"'<>]+/giu;

export interface GmailAccountToken {
  name: string;
  token: string;
}

export interface GmailDraft {
  draftId: string;
  messageId: string;
  account: GmailAccountToken;
  from: string;
  to: string;
  cc: string;
  bcc: string;
  subject: string;
  body: string;
  textBody: string;
  bodyCut: boolean;
  attachments: string[];
  redirectedLinks: string[];
}

interface GmailSent {
  messageId: string;
  threadId: string;
}

export class GmailDraftFailed extends Schema.TaggedError<GmailDraftFailed>()("GmailDraftFailed", {
  message: Schema.String,
}) {}

export interface GmailApi {
  apiUrl?: string;
  fetch?: typeof fetch;
}

export const findGmailDraft = Effect.fn("Gmail.findDraft")(function* (
  accounts: readonly GmailAccountToken[],
  draftId: string,
  api: GmailApi = {},
) {
  for (const account of accounts) {
    const answer = yield* gmailRequest(api, account.token, `/drafts/${encodeURIComponent(draftId)}?format=full`);
    if (answer.status === 404 || answer.status === 400 || answer.status === 401 || answer.status === 403) continue;
    if (answer.status !== 200) return yield* sendFailed(`HTTP ${answer.status}`);
    const draft = readDraft(answer.body, draftId, account);
    if (!draft) return yield* sendFailed("unreadable draft");
    return draft;
  }
  return null;
});

export const sendGmailDraft = Effect.fn("Gmail.sendDraft")(function* (
  draft: GmailDraft,
  accounts: Effect.Effect<readonly GmailAccountToken[], unknown>,
  api: GmailApi = {},
) {
  const signedIn = yield* accounts.pipe(Effect.catch(() => Effect.succeed<readonly GmailAccountToken[]>([])));
  const token = signedIn.find((account) => account.name === draft.account.name)?.token;
  if (!token) return yield* sendFailed("the Gmail account is not signed in");
  const now = yield* gmailRequest(api, token, `/drafts/${encodeURIComponent(draft.draftId)}?format=minimal`);
  if (now.status !== 200 && now.status !== 404) return yield* sendFailed(gmailError(now.body) ?? `HTTP ${now.status}`);
  const current = now.status === 200 ? draftSchema.safeParse(now.body) : null;
  const messageId = current?.success ? current.data.message.id : undefined;
  if (messageId !== draft.messageId)
    return yield* new GmailDraftFailed({ message: sourceText("error.backend.gmailDraftChanged") });
  const sent = yield* gmailRequest(api, token, "/drafts/send", { id: draft.draftId });
  if (sent.status !== 200) return yield* sendFailed(gmailError(sent.body) ?? `HTTP ${sent.status}`);
  const message = sentSchema.safeParse(sent.body);
  if (!message.success) return yield* sendFailed("unreadable answer");
  return { messageId: message.data.id, threadId: message.data.threadId ?? "" } satisfies GmailSent;
});

export const GMAIL_SEND_ACTION_ID = "send";

export function gmailRedirectNote(draft: GmailDraft): string | null {
  if (draft.redirectedLinks.length === 0) return null;
  const more = draft.redirectedLinks.length - REDIRECT_LIST_LIMIT;
  return `Gmail stored these links as google.com/url redirect links, so the email has the redirect links, not these addresses: ${shownRedirects(draft).join(", ")}${more > 0 ? ` and ${more} more` : ""}. Do not say that the email has the original links.`;
}

function shownRedirects(draft: GmailDraft): string[] {
  return draft.redirectedLinks
    .slice(0, REDIRECT_LIST_LIMIT)
    .map((link) => (link.length > REDIRECT_LINK_SHOWN ? `${link.slice(0, REDIRECT_LINK_SHOWN - 1)}…` : link));
}

export function gmailSentOutput(draft: GmailDraft, sent: GmailSent): Record<string, string> {
  const note = gmailRedirectNote(draft);
  return { status: "sent", messageId: sent.messageId, threadId: sent.threadId, ...(note ? { note } : {}) };
}

export function gmailSendCardSpec(draft: GmailDraft): UiBlockSpec | null {
  const fields = [
    ["status.agent.gmailSend.from", draft.from],
    ["status.agent.gmailSend.to", draft.to],
    ["status.agent.gmailSend.cc", draft.cc],
    ["status.agent.gmailSend.bcc", draft.bcc],
    ["status.agent.gmailSend.subject", draft.subject || sourceText("status.agent.gmailSend.noSubject")],
    ["status.agent.gmailSend.attachments", draft.attachments.join(", ")],
  ] as const;
  const redirected = shownRedirects(draft).join("\n");
  const fence = "`".repeat(
    Math.max(3, ...[...`${draft.body}${draft.textBody}${redirected}`.matchAll(/`+/gu)].map((run) => run[0].length + 1)),
  );
  const block = (text: string) => `${fence}text\n${text}\n${fence}`;
  const warning = redirected
    ? `${sourceText("status.agent.gmailSend.redirectedLinks")}\n\n${block(redirected)}\n\n`
    : "";
  const textVersion = draft.textBody
    ? `\n\n${sourceText("status.agent.gmailSend.textVersion")}\n\n${block(draft.textBody)}`
    : "";
  const cut = draft.bodyCut ? `\n\n${sourceText("status.agent.gmailSend.bodyCut")}` : "";
  return normalizeUiBlockSpec({
    type: "confirm",
    title: sourceText("status.agent.gmailSend.title"),
    fields: fields
      .filter(([, value]) => value.trim() !== "")
      .map(([label, value]) => ({ label: sourceText(label), value: value.slice(0, UI_BLOCK_LIMITS.text) })),
    preview: `${warning}${block(draft.body)}${textVersion}${cut}`.slice(0, UI_BLOCK_LIMITS.preview),
    actions: [
      { id: GMAIL_SEND_ACTION_ID, label: sourceText("status.agent.gmailSend.send"), style: "primary", confirm: true },
      { id: "cancel", label: sourceText("status.agent.gmailSend.cancel") },
    ],
  });
}

function sendFailed(reason: string) {
  return new GmailDraftFailed({ message: sourceText("error.backend.gmailSendFailed", { reason }) });
}

function gmailRequest(api: GmailApi, token: string, path: string, json?: unknown) {
  const run = api.fetch ?? fetch;
  return Effect.acquireUseRelease(
    Effect.sync(() => new AbortController()),
    (controller) =>
      Effect.gen(function* () {
        const response = yield* Effect.tryPromise({
          try: () =>
            run(`${api.apiUrl ?? GMAIL_API_URL}${path}`, {
              method: json === undefined ? "GET" : "POST",
              headers: {
                Authorization: `Bearer ${token}`,
                Accept: "application/json",
                ...(json === undefined ? {} : { "Content-Type": "application/json" }),
              },
              ...(json === undefined ? {} : { body: JSON.stringify(json) }),
              redirect: "error",
              signal: AbortSignal.any([controller.signal, AbortSignal.timeout(GMAIL_REQUEST_TIMEOUT_MS)]),
            }),
          catch: () => sendFailed("no connection to Gmail"),
        });
        const bytes = yield* readLimitedBody(response, GMAIL_BODY_LIMIT, (reason) =>
          sendFailed(reason === "too-large" ? "the draft is too large" : "no connection to Gmail"),
        );
        let body: unknown = null;
        try {
          body = bytes.byteLength > 0 ? JSON.parse(bytes.toString("utf8")) : null;
        } catch {
          body = null;
        }
        return { status: response.status, body };
      }),
    (controller) => Effect.sync(() => controller.abort()),
  );
}

interface GmailPart {
  mimeType?: string | undefined;
  filename?: string | undefined;
  headers?: { name: string; value: string }[] | undefined;
  body?: { data?: string | undefined } | undefined;
  parts?: GmailPart[] | undefined;
}

const partSchema: z.ZodType<GmailPart> = z.lazy(() =>
  z.object({
    mimeType: z.string().optional(),
    filename: z.string().optional(),
    headers: z.array(z.object({ name: z.string(), value: z.string() })).optional(),
    body: z.object({ data: z.string().optional() }).optional(),
    parts: z.array(partSchema).optional(),
  }),
);
const draftSchema = z.object({
  message: z.object({ id: z.string(), snippet: z.string().optional(), payload: partSchema.optional() }),
});
const sentSchema = z.object({ id: z.string(), threadId: z.string().optional() });
const errorSchema = z.object({ error: z.object({ message: z.string() }) });

function gmailError(body: unknown): string | null {
  const parsed = errorSchema.safeParse(body);
  const message = parsed.success ? parsed.data.error.message.trim() : "";
  return message ? message.slice(0, 300) : null;
}

function readDraft(body: unknown, draftId: string, account: GmailAccountToken): GmailDraft | null {
  const parsed = draftSchema.safeParse(body);
  if (!parsed.success) return null;
  const message = parsed.data.message;
  const payload = message.payload ?? {};
  const headers = new Map((payload.headers ?? []).map((header) => [header.name.toLowerCase(), header.value]));
  const attachments: string[] = [];
  const plain = partText(payload, "text/plain", attachments);
  const html = partText(payload, "text/html", []);
  const full = mailText(html === null ? (plain ?? message.snippet ?? "") : htmlText(html));
  const text = html !== null && plain !== null && squashed(plain) !== squashed(full) ? mailText(plain) : "";
  const redirectedLinks = redirectTargets([plain, html]);
  const reserve = redirectedLinks.length > 0 ? REDIRECT_PREVIEW_RESERVE : 0;
  const limit = text ? PREVIEW_PART_LIMIT - reserve / 2 : PREVIEW_BODY_LIMIT - reserve;
  return {
    draftId,
    messageId: message.id,
    account,
    from: headers.get("from") ?? "",
    to: headers.get("to") ?? "",
    cc: headers.get("cc") ?? "",
    bcc: headers.get("bcc") ?? "",
    subject: headers.get("subject") ?? "",
    body: full.slice(0, limit),
    textBody: text.slice(0, limit),
    bodyCut: full.length > limit || text.length > limit,
    attachments,
    redirectedLinks,
  };
}

function redirectTargets(parts: readonly (string | null)[]): string[] {
  const targets = new Set<string>();
  for (const part of parts) {
    for (const [link] of (part ?? "").replace(/&(?:amp|#38|#x26);/giu, "&").matchAll(GMAIL_REDIRECT_LINK)) {
      const target = gmailRedirectTarget(link.replace(/[.,;:!?)\]}]+$/u, ""));
      if (target) targets.add(target);
    }
  }
  return [...targets];
}

function gmailRedirectTarget(link: string): string | null {
  if (!URL.canParse(link)) return null;
  const params = new URL(link).searchParams;
  const target = params.get("q");
  if (params.get("source") !== "gmail" || params.get("sa") !== "E" || !target || !URL.canParse(target)) return null;
  const protocol = new URL(target).protocol;
  return protocol === "https:" || protocol === "http:" ? target : null;
}

function mailText(text: string): string {
  return text.replace(/\r\n/gu, "\n").trim();
}

function squashed(text: string): string {
  return text.replace(/\s+/gu, " ").trim();
}

function partText(part: GmailPart, mimeType: string, attachments: string[]): string | null {
  if (part.filename) {
    attachments.push(part.filename);
    return null;
  }
  let found: string | null = null;
  if (part.mimeType?.toLowerCase() === mimeType && part.body?.data !== undefined)
    found = Buffer.from(part.body.data, "base64url").toString("utf8");
  for (const child of part.parts ?? []) {
    const childText = partText(child, mimeType, attachments);
    found ??= childText;
  }
  return found;
}

function htmlText(html: string): string {
  return html
    .replace(/<(style|script)[^>]*>[\s\S]*?<\/\1>/giu, "")
    .replace(/<br\s*\/?>|<\/(p|div|li|tr|h[1-6])>/giu, "\n")
    .replace(/<[^>]+>/gu, "")
    .replace(/&nbsp;/gu, " ")
    .replace(/&lt;/gu, "<")
    .replace(/&gt;/gu, ">")
    .replace(/&quot;/gu, '"')
    .replace(/&#39;/gu, "'")
    .replace(/&amp;/gu, "&")
    .replace(/\n{3,}/gu, "\n\n");
}

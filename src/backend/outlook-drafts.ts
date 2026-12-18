import type { FetchLike } from "@modelcontextprotocol/sdk/shared/transport.js";
import { normalizeUiBlockSpec, UI_BLOCK_LIMITS, type UiBlockSpec } from "@openbot/contracts/ui-blocks";
import { sourceText } from "@openbot/i18n/source";
import { Effect, Schema } from "effect";
import { z } from "zod";
import { readLimitedBody } from "./limited-body";
import { htmlToText, MICROSOFT_GRAPH_API_URL } from "./microsoft-graph-mcp";

const GRAPH_BODY_LIMIT = 4 * 1024 * 1024;
const GRAPH_REQUEST_TIMEOUT_MS = 20_000;
const PREVIEW_BODY_LIMIT = 6_000;

export interface OutlookAccountToken {
  name: string;
  token: string;
}

export interface OutlookDraft {
  draftId: string;
  changeKey: string;
  conversationId: string;
  account: OutlookAccountToken;
  from: string;
  to: string;
  cc: string;
  bcc: string;
  subject: string;
  body: string;
  bodyCut: boolean;
  attachments: string[];
}

interface OutlookSent {
  messageId: string;
  conversationId: string;
}

export class OutlookDraftFailed extends Schema.TaggedError<OutlookDraftFailed>()("OutlookDraftFailed", {
  message: Schema.String,
}) {}

export interface OutlookApi {
  apiUrl?: string;
  fetch?: FetchLike;
}

export const OUTLOOK_SEND_ACTION_ID = "send";

function validGraphSegment(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed !== "." && trimmed !== "..";
}

export const findOutlookDraft = Effect.fn("Outlook.findDraft")(function* (
  accounts: readonly OutlookAccountToken[],
  draftId: string,
  api: OutlookApi = {},
) {
  if (!validGraphSegment(draftId)) return null;
  for (const account of accounts) {
    const answer = yield* outlookRequest(
      api,
      account.token,
      `/me/messages/${encodeURIComponent(draftId)}?$select=id,changeKey,conversationId,isDraft,subject,from,toRecipients,ccRecipients,bccRecipients,body,bodyPreview&$expand=attachments($select=name,isInline)`,
    );
    if (answer.status === 404 || answer.status === 400 || answer.status === 401 || answer.status === 403) continue;
    if (answer.status !== 200) return yield* sendFailed(`HTTP ${answer.status}`);
    const draft = readDraft(answer.body, draftId, account);
    if (!draft) return yield* sendFailed("unreadable draft");
    return draft;
  }
  return null;
});

export const sendOutlookDraft = Effect.fn("Outlook.sendDraft")(function* (
  draft: OutlookDraft,
  accounts: Effect.Effect<readonly OutlookAccountToken[], unknown>,
  api: OutlookApi = {},
) {
  if (!validGraphSegment(draft.draftId)) return yield* sendFailed("invalid draft id");
  const signedIn = yield* accounts.pipe(Effect.catch(() => Effect.succeed<readonly OutlookAccountToken[]>([])));
  const token = signedIn.find((account) => account.name === draft.account.name)?.token;
  if (!token) return yield* sendFailed("the Outlook account is not signed in");
  const now = yield* outlookRequest(
    api,
    token,
    `/me/messages/${encodeURIComponent(draft.draftId)}?$select=id,changeKey,isDraft`,
  );
  if (now.status !== 200 && now.status !== 404) return yield* sendFailed(graphError(now.body) ?? `HTTP ${now.status}`);
  const current = now.status === 200 ? minimalDraftSchema.safeParse(now.body) : null;
  if (!current?.success || !current.data.isDraft || current.data.changeKey !== draft.changeKey) {
    return yield* new OutlookDraftFailed({ message: sourceText("error.backend.gmailDraftChanged") });
  }
  const sent = yield* outlookRequest(api, token, `/me/messages/${encodeURIComponent(draft.draftId)}/send`, "POST");
  if (sent.status !== 202 && sent.status !== 200 && sent.status !== 204) {
    return yield* sendFailed(graphError(sent.body) ?? `HTTP ${sent.status}`);
  }
  return { messageId: draft.draftId, conversationId: draft.conversationId } satisfies OutlookSent;
});

export function outlookSendCardSpec(draft: OutlookDraft): UiBlockSpec | null {
  const fields = [
    ["status.agent.gmailSend.from", draft.from],
    ["status.agent.gmailSend.to", draft.to],
    ["status.agent.gmailSend.cc", draft.cc],
    ["status.agent.gmailSend.bcc", draft.bcc],
    ["status.agent.gmailSend.subject", draft.subject || sourceText("status.agent.gmailSend.noSubject")],
    ["status.agent.gmailSend.attachments", draft.attachments.join(", ")],
  ] as const;
  const fence = "`".repeat(Math.max(3, ...[...draft.body.matchAll(/`+/gu)].map((run) => run[0].length + 1)));
  const cut = draft.bodyCut ? `\n\n${sourceText("status.agent.outlookSend.bodyCut")}` : "";
  return normalizeUiBlockSpec({
    type: "confirm",
    title: sourceText("status.agent.gmailSend.title"),
    fields: fields
      .filter(([, value]) => value.trim() !== "")
      .map(([label, value]) => ({ label: sourceText(label), value: value.slice(0, UI_BLOCK_LIMITS.text) })),
    preview: `${fence}text\n${draft.body}\n${fence}${cut}`.slice(0, UI_BLOCK_LIMITS.preview),
    actions: [
      { id: OUTLOOK_SEND_ACTION_ID, label: sourceText("status.agent.gmailSend.send"), style: "primary", confirm: true },
      { id: "cancel", label: sourceText("status.agent.gmailSend.cancel") },
    ],
  });
}

function sendFailed(reason: string) {
  return new OutlookDraftFailed({ message: sourceText("error.backend.outlookSendFailed", { reason }) });
}

function outlookRequest(api: OutlookApi, token: string, path: string, method: "GET" | "POST" = "GET") {
  const run = api.fetch ?? fetch;
  const baseUrl = (api.apiUrl ?? MICROSOFT_GRAPH_API_URL).replace(/\/+$/u, "");
  return Effect.acquireUseRelease(
    Effect.sync(() => new AbortController()),
    (controller) =>
      Effect.gen(function* () {
        const response = yield* Effect.tryPromise({
          try: () =>
            run(`${baseUrl}${path}`, {
              method,
              headers: {
                Authorization: `Bearer ${token}`,
                Accept: "application/json",
              },
              redirect: "error",
              signal: AbortSignal.any([controller.signal, AbortSignal.timeout(GRAPH_REQUEST_TIMEOUT_MS)]),
            }),
          catch: () => sendFailed("no connection to Outlook"),
        });
        const bytes = yield* readLimitedBody(response, GRAPH_BODY_LIMIT, (reason) =>
          sendFailed(reason === "too-large" ? "the draft is too large" : "no connection to Outlook"),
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

const emailAddressSchema = z.object({
  emailAddress: z.object({
    name: z.string().nullish(),
    address: z.string().nullish(),
  }),
});

const minimalDraftSchema = z.object({
  id: z.string(),
  changeKey: z.string().min(1),
  isDraft: z.boolean(),
});

const draftSchema = minimalDraftSchema.extend({
  conversationId: z.string().optional(),
  subject: z.string().nullish(),
  from: emailAddressSchema.nullish(),
  toRecipients: z.array(emailAddressSchema).optional(),
  ccRecipients: z.array(emailAddressSchema).optional(),
  bccRecipients: z.array(emailAddressSchema).optional(),
  body: z
    .object({
      contentType: z.string().optional(),
      content: z.string().optional(),
    })
    .optional(),
  bodyPreview: z.string().optional(),
  attachments: z.array(z.object({ name: z.string().nullish(), isInline: z.boolean().nullish() })).optional(),
});

const errorSchema = z.object({ error: z.object({ message: z.string() }) });

function graphError(body: unknown): string | null {
  const parsed = errorSchema.safeParse(body);
  const message = parsed.success ? parsed.data.error.message.trim() : "";
  return message ? message.slice(0, 300) : null;
}

function readDraft(body: unknown, draftId: string, account: OutlookAccountToken): OutlookDraft | null {
  const parsed = draftSchema.safeParse(body);
  if (!parsed.success || !parsed.data.isDraft) return null;
  const data = parsed.data;
  const rawBody = data.body?.content ?? data.bodyPreview ?? "";
  const contentType = (data.body?.contentType ?? "").toLowerCase();
  const full = (contentType === "html" ? htmlToText(rawBody) : rawBody.replace(/\r\n/gu, "\n")).trim();
  const attachments = (data.attachments ?? [])
    .filter((item) => !item.isInline && typeof item.name === "string" && item.name.trim() !== "")
    .map((item) => item.name?.trim() ?? "");
  return {
    draftId,
    changeKey: data.changeKey,
    conversationId: data.conversationId ?? "",
    account,
    from: formatRecipient(data.from),
    to: formatRecipients(data.toRecipients),
    cc: formatRecipients(data.ccRecipients),
    bcc: formatRecipients(data.bccRecipients),
    subject: data.subject ?? "",
    body: full.slice(0, PREVIEW_BODY_LIMIT),
    bodyCut: full.length > PREVIEW_BODY_LIMIT,
    attachments,
  };
}

function formatRecipient(recipient: z.infer<typeof emailAddressSchema> | null | undefined): string {
  const address = recipient?.emailAddress.address?.trim() ?? "";
  const name = recipient?.emailAddress.name?.trim() ?? "";
  if (!address) return name;
  return name && name.toLowerCase() !== address.toLowerCase() ? `${name} <${address}>` : address;
}

function formatRecipients(list: readonly z.infer<typeof emailAddressSchema>[] | undefined): string {
  return (list ?? []).map(formatRecipient).filter(Boolean).join(", ");
}

import { Effect, Result, Schema } from "effect";
import { z } from "zod";
import { GMAIL_API_URL, type GmailAccountToken, type GmailApi } from "../gmail-drafts";
import { readLimitedBody } from "../limited-body";
import type { DynamicToolCallParams } from "../protocol";
import { writeWorkspaceFile } from "./email-tool";
import { type OpenBotToolResponse, openBotToolFailure, openBotToolResult } from "./routine-tools";

export const GMAIL_ATTACHMENT_LIMIT = 25 * 1024 * 1024;
export const GMAIL_ATTACHMENTS_FOLDER = "gmail-attachments";

const MESSAGE_BODY_LIMIT = 8 * 1024 * 1024;
const ATTACHMENT_BODY_LIMIT = Math.ceil(GMAIL_ATTACHMENT_LIMIT / 3) * 4 + 64 * 1024;
const MESSAGE_TIMEOUT_MS = 20_000;
const ATTACHMENT_TIMEOUT_MS = 120_000;

const NO_ACCOUNT =
  "No Gmail account that you can use is signed in on this OpenBot server. Ask the user to install Gmail from Apps, sign in, and give it to you.";
const NO_MESSAGE =
  "No Gmail account that you can use has a message with this id. Use the message id from search_threads, get_thread or get_message.";
const NO_ATTACHMENT =
  "This message has no attachment with this id. Gmail can change attachment ids: call get_message again and pass the id and the partId of the attachment.";
const NO_MESSAGE_READ = "OpenBot did not find this message. Some Gmail accounts gave an error:";
const NO_CONNECTION = "OpenBot could not reach Gmail. Try again later.";
const MESSAGE_TOO_LARGE = "This Gmail message is too large for OpenBot to read.";
const NOT_SAVED = "OpenBot could not save the file in your workspace.";
const SAVED_NEXT =
  "Read the file from path. Use openbot.read_image for a picture. To give the file to the user, pass path to openbot.attach_files_to_response.";

export const downloadGmailAttachmentToolSchema = z.strictObject({
  messageId: z.string().regex(/^[A-Za-z0-9_-]{1,128}$/u),
  attachmentId: z.string().min(1).max(8192).describe("The attachment's id in get_message."),
  partId: z
    .string()
    .regex(/^(?:\d{1,4}(?:\.\d{1,4}){0,15})?$/u)
    .optional()
    .describe("The attachment's partId in get_message, such as 1 or 0.1."),
});

type DownloadInput = z.infer<typeof downloadGmailAttachmentToolSchema>;

export class GmailAttachmentFailed extends Schema.TaggedError<GmailAttachmentFailed>()("GmailAttachmentFailed", {
  message: Schema.String,
}) {}

export interface GmailAttachmentToolOptions {
  accounts: Effect.Effect<readonly GmailAccountToken[], unknown>;
  agentServerNames: () => ReadonlySet<string>;
  workspacePath: () => string;
  api: GmailApi;
}

export const handleDownloadGmailAttachmentTool = Effect.fn("GmailAttachmentTool.handle")(function* (
  params: DynamicToolCallParams,
  options: GmailAttachmentToolOptions,
): Effect.fn.Return<OpenBotToolResponse> {
  const parsed = downloadGmailAttachmentToolSchema.safeParse(params.arguments);
  if (!parsed.success) return openBotToolFailure(`${z.prettifyError(parsed.error)}\nCorrect the arguments and retry.`);
  const signedIn = yield* options.accounts.pipe(Effect.catch(() => Effect.succeed<readonly GmailAccountToken[]>([])));
  const agentServers = options.agentServerNames();
  const accounts = signedIn.filter((account) => agentServers.has(account.name));
  if (accounts.length === 0) return openBotToolFailure(NO_ACCOUNT);
  return yield* downloadAttachment(accounts, parsed.data, options).pipe(
    Effect.catch((failure) => Effect.succeed(openBotToolFailure(failure.message))),
  );
});

const downloadAttachment = Effect.fn("GmailAttachmentTool.download")(function* (
  accounts: readonly GmailAccountToken[],
  input: DownloadInput,
  options: GmailAttachmentToolOptions,
) {
  const { account, payload } = yield* findMessage(accounts, input.messageId, options.api);
  const parts = attachmentParts(payload);
  const part =
    parts.find((candidate) => candidate.body?.attachmentId === input.attachmentId) ??
    (input.partId === undefined ? undefined : parts.find((candidate) => (candidate.partId ?? "") === input.partId));
  if (!part) return yield* failed(NO_ATTACHMENT);
  const filename = part.filename?.trim() || "attachment";
  const mimeType = part.mimeType ?? "application/octet-stream";
  const declared = part.body?.size ?? 0;
  if (declared > GMAIL_ATTACHMENT_LIMIT) return yield* failed(tooLarge(declared));
  const attachmentId = part.body?.attachmentId;
  const data = attachmentId
    ? yield* loadAttachmentData(account.token, input.messageId, attachmentId, options.api)
    : (part.body?.data ?? "");
  const bytes = Buffer.from(data, "base64url");
  if (bytes.byteLength > GMAIL_ATTACHMENT_LIMIT) return yield* failed(tooLarge(bytes.byteLength));
  const path = yield* writeWorkspaceFile(options.workspacePath, GMAIL_ATTACHMENTS_FOLDER, { name: filename, bytes });
  if (path === null) return yield* failed(NOT_SAVED);
  return openBotToolResult({
    status: "saved",
    path,
    filename,
    mimeType,
    bytes: bytes.byteLength,
    account: account.name,
    next: SAVED_NEXT,
  });
});

const findMessage = Effect.fn("GmailAttachmentTool.findMessage")(function* (
  accounts: readonly GmailAccountToken[],
  messageId: string,
  api: GmailApi,
) {
  const problems: string[] = [];
  for (const account of accounts) {
    const answer = yield* Effect.result(
      gmailGet(api, account.token, `/messages/${encodeURIComponent(messageId)}?format=full`, {
        limit: MESSAGE_BODY_LIMIT,
        timeoutMs: MESSAGE_TIMEOUT_MS,
        tooLargeText: MESSAGE_TOO_LARGE,
      }),
    );
    if (Result.isFailure(answer)) {
      problems.push(`${account.name}: ${answer.failure.message}`);
      continue;
    }
    const { status, body } = answer.success;
    if (status === 404 || status === 400) continue;
    if (status !== 200) {
      problems.push(`${account.name}: ${refusal(status)}`);
      continue;
    }
    const message = messageSchema.safeParse(body);
    if (!message.success) return yield* failed("Gmail sent a message that OpenBot cannot read.");
    return { account, payload: message.data.payload ?? {} };
  }
  return yield* failed(problems.length === 0 ? NO_MESSAGE : `${NO_MESSAGE_READ} ${problems.join(" ")}`);
});

const loadAttachmentData = Effect.fn("GmailAttachmentTool.loadData")(function* (
  token: string,
  messageId: string,
  attachmentId: string,
  api: GmailApi,
) {
  const answer = yield* gmailGet(
    api,
    token,
    `/messages/${encodeURIComponent(messageId)}/attachments/${encodeURIComponent(attachmentId)}`,
    { limit: ATTACHMENT_BODY_LIMIT, timeoutMs: ATTACHMENT_TIMEOUT_MS, tooLargeText: tooLarge() },
  );
  if (answer.status === 404 || answer.status === 400) return yield* failed(NO_ATTACHMENT);
  if (answer.status !== 200) return yield* failed(refusal(answer.status));
  const attachment = attachmentSchema.safeParse(answer.body);
  if (!attachment.success) return yield* failed("Gmail sent an attachment that OpenBot cannot read.");
  return attachment.data.data;
});

function gmailGet(
  api: GmailApi,
  token: string,
  path: string,
  { limit, timeoutMs, tooLargeText }: { limit: number; timeoutMs: number; tooLargeText: string },
) {
  const run = api.fetch ?? fetch;
  return Effect.acquireUseRelease(
    Effect.sync(() => new AbortController()),
    (controller) =>
      Effect.gen(function* () {
        const response = yield* Effect.tryPromise({
          try: () =>
            run(`${api.apiUrl ?? GMAIL_API_URL}${path}`, {
              headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
              redirect: "error",
              signal: AbortSignal.any([controller.signal, AbortSignal.timeout(timeoutMs)]),
            }),
          catch: () => failure(NO_CONNECTION),
        });
        const bytes = yield* readLimitedBody(response, limit, (reason) =>
          failure(reason === "too-large" ? tooLargeText : NO_CONNECTION),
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
  partId?: string | undefined;
  mimeType?: string | undefined;
  filename?: string | undefined;
  body?: { attachmentId?: string | undefined; size?: number | undefined; data?: string | undefined } | undefined;
  parts?: GmailPart[] | undefined;
}

const partSchema: z.ZodType<GmailPart> = z.lazy(() =>
  z.object({
    partId: z.string().optional(),
    mimeType: z.string().optional(),
    filename: z.string().optional(),
    body: z
      .object({ attachmentId: z.string().optional(), size: z.number().optional(), data: z.string().optional() })
      .optional(),
    parts: z.array(partSchema).optional(),
  }),
);
const messageSchema = z.object({ payload: partSchema.optional() });
const attachmentSchema = z.object({ data: z.string() });

function attachmentParts(part: GmailPart): GmailPart[] {
  const own = part.filename || part.body?.attachmentId ? [part] : [];
  return [...own, ...(part.parts ?? []).flatMap(attachmentParts)];
}

function refusal(status: number): string {
  if (status === 401) return "Gmail refused the sign-in. Ask the user to sign in to Gmail again in Apps.";
  if (status === 403)
    return "Gmail refused the request (HTTP 403): a Gmail limit is reached, or this account has no access. Try again later.";
  if (status === 429) return "Gmail asks for fewer requests now. Try again in a few minutes.";
  return `Gmail answered HTTP ${status}. Try again later.`;
}

function tooLarge(bytes?: number): string {
  const megabytes = (value: number) => (value / (1024 * 1024)).toFixed(1);
  const size = bytes === undefined ? "" : ` (${megabytes(bytes)} MB)`;
  return `The attachment${size} is larger than ${megabytes(GMAIL_ATTACHMENT_LIMIT)} MB, the most that OpenBot downloads. Ask the user to open it in Gmail.`;
}

function failure(message: string) {
  return new GmailAttachmentFailed({ message });
}

function failed(message: string) {
  return Effect.fail(failure(message));
}

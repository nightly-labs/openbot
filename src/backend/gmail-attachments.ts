import { Effect } from "effect";
import { z } from "zod";
import { type GmailAccountToken, type GmailApi, gmailRequest } from "./gmail-drafts";

const MESSAGES_BODY_LIMIT = 16 * 1024 * 1024;
const ATTACHMENT_JSON_SLACK = 4096;
const SAVED_FILES = 10;
const SAVED_BYTES = 50 * 1024 * 1024;
const FALLBACK_TYPE = "application/octet-stream";
const NOT_FOUND_STATUSES: ReadonlySet<number> = new Set([400, 401, 403, 404]);

export interface GmailAttachmentFile {
  name: string;
  type: string;
  bytes: Uint8Array;
}

export type GmailAttachmentsResult =
  | { kind: "not-found" }
  | { kind: "failed" }
  | { kind: "none" }
  | { kind: "done"; saved: string[]; notSaved: string[] };

interface GmailPart {
  mimeType?: string | undefined;
  filename?: string | undefined;
  body?: { attachmentId?: string | undefined; size?: number | undefined; data?: string | undefined } | undefined;
  parts?: GmailPart[] | undefined;
}

interface FoundFile {
  messageId: string;
  name: string;
  type: string;
  size: number;
  attachmentId: string | undefined;
  data: string | undefined;
}

const partSchema: z.ZodType<GmailPart> = z.lazy(() =>
  z.object({
    mimeType: z.string().optional(),
    filename: z.string().optional(),
    body: z
      .object({ attachmentId: z.string().optional(), size: z.number().optional(), data: z.string().optional() })
      .optional(),
    parts: z.array(partSchema).optional(),
  }),
);
const messageSchema = z.object({ id: z.string(), payload: partSchema.optional() });
const threadSchema = z.object({ messages: z.array(messageSchema) });
const attachmentSchema = z.object({ data: z.string() });

type GmailMessage = z.infer<typeof messageSchema>;

export const saveGmailAttachments = Effect.fn("Gmail.saveAttachments")(function* (
  accounts: readonly GmailAccountToken[],
  id: string,
  save: (file: GmailAttachmentFile) => Effect.Effect<string | null>,
  api: GmailApi = {},
) {
  for (const account of accounts) {
    const messages = yield* readMessages(api, account.token, id);
    if (messages === "not-found") continue;
    if (messages === "failed") return { kind: "failed" } satisfies GmailAttachmentsResult;
    const files = attachmentFiles(messages);
    if (files.length === 0) return { kind: "none" } satisfies GmailAttachmentsResult;
    const saved: string[] = [];
    const notSaved: string[] = [];
    let bytesLeft = SAVED_BYTES;
    for (const file of files) {
      if (saved.length >= SAVED_FILES || file.size > bytesLeft) {
        notSaved.push(file.name);
        continue;
      }
      const bytes = yield* fileBytes(api, account.token, file, bytesLeft);
      const path =
        bytes === null || bytes.byteLength > bytesLeft
          ? null
          : yield* save({ name: file.name, type: file.type, bytes });
      if (bytes === null || path === null) {
        notSaved.push(file.name);
        continue;
      }
      bytesLeft -= bytes.byteLength;
      saved.push(path);
    }
    return { kind: "done", saved, notSaved } satisfies GmailAttachmentsResult;
  }
  return { kind: "not-found" } satisfies GmailAttachmentsResult;
});

function readMessages(api: GmailApi, token: string, id: string) {
  const path = encodeURIComponent(id);
  return Effect.gen(function* () {
    const thread = yield* gmailRequest(api, token, `/threads/${path}?format=full`, undefined, MESSAGES_BODY_LIMIT);
    if (thread.status === 200) {
      const parsed = threadSchema.safeParse(thread.body);
      return parsed.success ? parsed.data.messages : "failed";
    }
    if (!NOT_FOUND_STATUSES.has(thread.status)) return "failed";
    const message = yield* gmailRequest(api, token, `/messages/${path}?format=full`, undefined, MESSAGES_BODY_LIMIT);
    if (message.status === 200) {
      const parsed = messageSchema.safeParse(message.body);
      return parsed.success ? [parsed.data] : "failed";
    }
    return NOT_FOUND_STATUSES.has(message.status) ? "not-found" : "failed";
  }).pipe(Effect.catch(() => Effect.succeed("failed" as const)));
}

function attachmentFiles(messages: readonly GmailMessage[]): FoundFile[] {
  const files: FoundFile[] = [];
  const seen = new Set<string>();
  for (const message of [...messages].reverse()) {
    const found: FoundFile[] = [];
    if (message.payload) collectFiles(message.payload, message.id, found);
    for (const file of found) {
      const key = `${file.name}\u0000${file.size}`;
      if (seen.has(key)) continue;
      seen.add(key);
      files.push(file);
    }
  }
  return files;
}

function collectFiles(part: GmailPart, messageId: string, found: FoundFile[]) {
  const body = part.body;
  if (part.filename && body && (body.attachmentId !== undefined || body.data !== undefined))
    found.push({
      messageId,
      name: part.filename,
      type: part.mimeType || FALLBACK_TYPE,
      size: body.size ?? 0,
      attachmentId: body.attachmentId,
      data: body.data,
    });
  for (const child of part.parts ?? []) collectFiles(child, messageId, found);
}

function fileBytes(api: GmailApi, token: string, file: FoundFile, limit: number) {
  if (file.attachmentId === undefined)
    return Effect.succeed(file.data === undefined ? null : Buffer.from(file.data, "base64url"));
  const path = `/messages/${encodeURIComponent(file.messageId)}/attachments/${encodeURIComponent(file.attachmentId)}`;
  return gmailRequest(api, token, path, undefined, Math.ceil((limit * 4) / 3) + ATTACHMENT_JSON_SLACK).pipe(
    Effect.map((answer) => {
      if (answer.status !== 200) return null;
      const parsed = attachmentSchema.safeParse(answer.body);
      return parsed.success ? Buffer.from(parsed.data.data, "base64url") : null;
    }),
    Effect.catch(() => Effect.succeed(null)),
  );
}

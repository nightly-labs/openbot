import type { ServerResponse } from "node:http";
import type {
  EmailErrorCode,
  EmailListPage,
  EmailMessage,
  EmailSendResult,
  EmailThread,
  EmailThreadSummary,
} from "@openbot/contracts/ipc";
import { EMAIL_DRAFTS_CAPABILITY, EMAIL_DRAFTS_ROUTES } from "@openbot/contracts/team-protocol/email-drafts-v1";
import {
  EMAIL_ADMIN_ROUTES,
  EMAIL_CAPABILITY,
  EMAIL_LINK_ROUTES,
  EMAIL_LINKS_CAPABILITY,
  EMAIL_ROUTES,
  EMAIL_SEND_REFUSALS_CAPABILITY,
  EMAIL_SIGNATURE_CARD_ROUTES,
  EMAIL_SIGNATURE_CARDS_CAPABILITY,
  EMAIL_TEMPLATE_ROUTES,
  EMAIL_TEMPLATES_CAPABILITY,
} from "@openbot/contracts/team-protocol/email-v1";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { EmailFile } from "../email/email-operations";
import { EmailError } from "../email/email-operations";
import {
  parseEmailAccountInput,
  parseEmailAccountPatch,
  parseEmailAccountRef,
  parseEmailAttachment,
  parseEmailChange,
  parseEmailDetect,
  parseEmailDraft,
  parseEmailDraftRef,
  parseEmailEnhance,
  parseEmailList,
  parseEmailLocate,
  parseEmailMessageLink,
  parseEmailPictureRef,
  parseEmailPictureUpload,
  parseEmailSend,
  parseEmailSettings,
  parseEmailSignatureCardInput,
  parseEmailSignatureDefault,
  parseEmailSignatureInput,
  parseEmailSuggest,
  parseEmailTemplateInput,
  parseEmailTemplateRef,
  parseEmailThread,
} from "../ipc/email-inputs";
import type { TeamApiEmail } from "./dependencies";
import { seesEveryMailbox, singleMailboxOverview, singleMailboxTemplates } from "./email-single-mailbox";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAdmin, WEBRTC_FRAME_BODY_BUDGET } from "./request-helpers";

const DRAFT_PATHS: ReadonlySet<string> = new Set(Object.values(EMAIL_DRAFTS_ROUTES));
const LINK_PATHS: ReadonlySet<string> = new Set(Object.values(EMAIL_LINK_ROUTES));
const EMAIL_PATHS: ReadonlySet<string> = new Set([...Object.values(EMAIL_ROUTES), ...DRAFT_PATHS, ...LINK_PATHS]);
const CARD_PATHS: ReadonlySet<string> = new Set(Object.values(EMAIL_SIGNATURE_CARD_ROUTES));
const TEMPLATE_PATHS: ReadonlySet<string> = new Set([...Object.values(EMAIL_TEMPLATE_ROUTES), ...CARD_PATHS]);

const EMAIL_ERROR_STATUS: Record<EmailErrorCode, number> = {
  auth: 502,
  "app-password": 502,
  "oauth-only": 502,
  network: 502,
  tls: 502,
  timeout: 502,
  server: 502,
  keywords: 400,
  duplicate: 400,
  limit: 400,
  missing: 404,
  "too-large": 413,
  "files-gone": 409,
  "sender-refused": 502,
  "recipient-refused": 502,
  "message-refused": 502,
  busy: 502,
  "maybe-sent": 502,
};

function earlierSendError(code: EmailErrorCode): EmailErrorCode {
  switch (code) {
    case "sender-refused":
    case "recipient-refused":
    case "message-refused":
    case "busy":
      return "server";
    case "maybe-sent":
      return "timeout";
    default:
      return code;
  }
}

function sendResultFor(result: EmailSendResult, capabilities: ReadonlySet<string>): EmailSendResult {
  if (result.ok || capabilities.has(EMAIL_SEND_REFUSALS_CAPABILITY)) return result;
  return { ok: false, error: earlierSendError(result.error) };
}

function parse<A>(decode: (value: unknown) => A, body: unknown): A {
  try {
    return decode(body);
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : "Invalid email request.");
  }
}

async function run<A>(operation: Effect.Effect<A, EmailError>): Promise<A> {
  try {
    return await Effect.runPromise(operation);
  } catch (error) {
    if (error instanceof EmailError) throw new HttpError(EMAIL_ERROR_STATUS[error.code], error.message);
    throw error;
  }
}

function bytesOf(value: unknown): number {
  return Buffer.byteLength(JSON.stringify(value));
}

function fitted<A>(value: A): A {
  if (bytesOf(value) > WEBRTC_FRAME_BODY_BUDGET) throw new HttpError(413, sourceText("error.email.tooLargeToSend"));
  return value;
}

function cursorAfter(dropped: readonly EmailThreadSummary[], folderPath: string): number | null {
  const uids = dropped.flatMap((thread) =>
    thread.refs.filter((ref) => ref.folderPath === folderPath).map((ref) => ref.uid),
  );
  return uids.length === 0 ? null : Math.max(...uids) + 1;
}

function fittedList(page: EmailListPage, folderPath: string): EmailListPage {
  let bytes = bytesOf(page);
  if (bytes <= WEBRTC_FRAME_BODY_BUDGET) return page;
  const threads = [...page.threads];
  const dropped: EmailThreadSummary[] = [];
  while (threads.length > 1 && bytes > WEBRTC_FRAME_BODY_BUDGET) {
    const thread = threads.pop();
    if (thread) dropped.push(thread);
    bytes -= bytesOf(thread) + 1;
  }
  return fitted({ threads, next: cursorAfter(dropped, folderPath) ?? page.next });
}

function oldestIndex(messages: readonly EmailMessage[]): number {
  return messages.reduce(
    (oldest, message, index, all) =>
      Date.parse(message.at) < Date.parse(all[oldest]?.at ?? message.at) ? index : oldest,
    0,
  );
}

function withoutRich({ html: _html, inline: _inline, ...message }: EmailMessage): EmailMessage {
  return message;
}

function oldestFirst(messages: readonly EmailMessage[]): number[] {
  return messages
    .map((_, index) => index)
    .sort((a, b) => Date.parse(messages[a]?.at ?? "") - Date.parse(messages[b]?.at ?? ""));
}

function fittedThread(thread: EmailThread): EmailThread {
  let bytes = bytesOf(thread);
  if (bytes <= WEBRTC_FRAME_BODY_BUDGET) return thread;
  const messages = [...thread.messages];
  for (const index of oldestFirst(messages)) {
    const message = messages[index];
    if (bytes <= WEBRTC_FRAME_BODY_BUDGET) break;
    if (!message?.html) continue;
    const plain = withoutRich(message);
    bytes -= bytesOf(message) - bytesOf(plain);
    messages[index] = plain;
  }
  while (messages.length > 1 && bytes > WEBRTC_FRAME_BODY_BUDGET) {
    const [dropped] = messages.splice(oldestIndex(messages), 1);
    bytes -= bytesOf(dropped) + 1;
  }
  return fitted({ ...thread, messages });
}

function sendEmailFile(response: ServerResponse, file: EmailFile): "handled" {
  response.writeHead(200, {
    "Content-Type": file.type,
    "Content-Length": String(file.bytes.byteLength),
    "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,
  });
  response.end(file.bytes);
  return "handled";
}

export async function routeEmail(
  context: TeamApiRequestContext,
  email: TeamApiEmail | undefined,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, response, json } = context;
  const path = url.pathname;
  if (method !== "POST" || !(EMAIL_PATHS.has(path) || TEMPLATE_PATHS.has(path))) return "unmatched";
  if (!email || !capabilities.has(EMAIL_CAPABILITY)) throw new HttpError(400, sourceText("error.email.serverTooOld"));
  if (DRAFT_PATHS.has(path) && !capabilities.has(EMAIL_DRAFTS_CAPABILITY))
    throw new HttpError(400, sourceText("error.email.serverTooOld"));
  if (LINK_PATHS.has(path) && !capabilities.has(EMAIL_LINKS_CAPABILITY))
    throw new HttpError(400, sourceText("error.email.serverTooOld"));
  if (TEMPLATE_PATHS.has(path) && !capabilities.has(EMAIL_TEMPLATES_CAPABILITY))
    throw new HttpError(400, sourceText("error.email.serverTooOld"));
  if (CARD_PATHS.has(path) && !capabilities.has(EMAIL_SIGNATURE_CARDS_CAPABILITY))
    throw new HttpError(400, sourceText("error.email.serverTooOld"));
  if (EMAIL_ADMIN_ROUTES.has(path)) requireAdmin(member);
  const body = await readJson(request);
  if (path === EMAIL_ROUTES.apply && body.kind === "default-account") requireAdmin(member);
  switch (path) {
    case EMAIL_ROUTES.settings:
      return json(200, await run(email.settings()));
    case EMAIL_ROUTES.setSettings:
      return json(200, await run(email.setSettings(parse(parseEmailSettings, body))));
    case EMAIL_ROUTES.overview: {
      const overview = await run(email.overview());
      return json(200, fitted(seesEveryMailbox(capabilities) ? overview : singleMailboxOverview(overview)));
    }
    case EMAIL_ROUTES.detect:
      return json(200, await run(email.detect(parse(parseEmailDetect, body))));
    case EMAIL_ROUTES.addAccount:
      return json(200, await run(email.addAccount(parse(parseEmailAccountInput, body))));
    case EMAIL_ROUTES.updateAccount:
      return json(200, await run(email.updateAccount(parse(parseEmailAccountPatch, body))));
    case EMAIL_ROUTES.removeAccount:
      return json(200, await run(email.removeAccount(parse(parseEmailAccountRef, body))));
    case EMAIL_ROUTES.list: {
      const input = parse(parseEmailList, body);
      return json(200, fittedList(await run(email.list(input)), input.folderPath));
    }
    case EMAIL_ROUTES.thread:
      return json(200, fittedThread(await run(email.thread(parse(parseEmailThread, body)))));
    case EMAIL_ROUTES.apply:
      return json(200, await run(email.apply(parse(parseEmailChange, body))));
    case EMAIL_ROUTES.send:
      return json(200, sendResultFor(await run(email.send(parse(parseEmailSend, body))), capabilities));
    case EMAIL_DRAFTS_ROUTES.saveDraft:
      return json(200, await run(email.saveDraft(parse(parseEmailDraft, body))));
    case EMAIL_DRAFTS_ROUTES.deleteDraft:
      return json(200, await run(email.deleteDraft(parse(parseEmailDraftRef, body))));
    case EMAIL_ROUTES.enhance:
      return json(200, await run(email.enhance(parse(parseEmailEnhance, body))));
    case EMAIL_TEMPLATE_ROUTES.templates: {
      const library = await run(email.templates());
      return json(
        200,
        fitted(seesEveryMailbox(capabilities) ? library : singleMailboxTemplates(library, email.defaultAccountId())),
      );
    }
    case EMAIL_TEMPLATE_ROUTES.saveTemplate:
      return json(200, await run(email.saveTemplate(parse(parseEmailTemplateInput, body))));
    case EMAIL_TEMPLATE_ROUTES.removeTemplate:
      return json(200, await run(email.removeTemplate(parse(parseEmailTemplateRef, body))));
    case EMAIL_TEMPLATE_ROUTES.saveSignature:
      return json(200, await run(email.saveSignature(parse(parseEmailSignatureInput, body))));
    case EMAIL_TEMPLATE_ROUTES.removeSignature:
      return json(200, await run(email.removeSignature(parse(parseEmailTemplateRef, body))));
    case EMAIL_TEMPLATE_ROUTES.setDefaultSignature:
      return json(200, await run(email.setDefaultSignature(parse(parseEmailSignatureDefault, body))));
    case EMAIL_SIGNATURE_CARD_ROUTES.cards:
      return json(200, fitted(await run(email.signatureCards())));
    case EMAIL_SIGNATURE_CARD_ROUTES.saveCard:
      return json(200, await run(email.saveSignatureCard(parse(parseEmailSignatureCardInput, body))));
    case EMAIL_TEMPLATE_ROUTES.addPicture:
      return json(200, await run(email.addPicture(parse(parseEmailPictureUpload, body))));
    case EMAIL_TEMPLATE_ROUTES.picture:
      return json(200, await run(email.picture(parse(parseEmailPictureRef, body))));
    case EMAIL_ROUTES.suggest:
      return json(200, await run(email.suggest(parse(parseEmailSuggest, body))));
    case EMAIL_LINK_ROUTES.messageLink:
      return json(200, await run(email.messageLink(parse(parseEmailMessageLink, body))));
    case EMAIL_LINK_ROUTES.locate:
      return json(200, fitted(await run(email.locate(parse(parseEmailLocate, body)))));
    case EMAIL_ROUTES.attachment:
      return sendEmailFile(response, await run(email.attachment(parse(parseEmailAttachment, body))));
  }
  return "unmatched";
}

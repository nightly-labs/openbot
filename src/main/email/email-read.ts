import { readEmailDesignMarker } from "@openbot/brand/email-designs";
import type { EmailAttachment, EmailMessage, EmailMessageRef, EmailOwner, EmailPerson } from "@openbot/contracts/ipc";
import { canSendFromEmailAddress, EMAIL_LIMITS, ownsEmailAddress } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { FetchMessageObject, MessageStructureObject, SearchObject } from "imapflow";
import PostalMime, { type Address, type Attachment, type Email } from "postal-mime";
import { type BoundedCache, type MessageCacheScope, mailboxKey, messageKey } from "./email-cache";
import { emailError } from "./email-errors";
import type { ImapSession } from "./email-imap";
import { messageTime, person } from "./email-list";
import {
  attachmentsOf,
  contentIdOf,
  htmlPart,
  inlinePartsOf,
  partSource,
  partText,
  type TextPart,
  textPart,
} from "./email-structure";
import { clip, collapseBlankLines, htmlToText, mailHtml, messageIds } from "./email-text";

const FULL_SOURCE_LIMIT = 5 * 1024 * 1024;
const SOURCE_BATCH_BYTES = 8 * 1024 * 1024;
const SENT_REPLY_LIMIT = 50;
const SENT_SEARCH_IDS = 10;
const ENCODED_HTML_LIMIT = Math.ceil(EMAIL_LIMITS.html * 1.4);

export interface ReadMessage {
  message: EmailMessage;
  messageId: string | null;
  at: number;
}

function people(addresses: readonly Address[] | undefined): EmailPerson[] {
  const flat = (addresses ?? []).flatMap((address) => (address.group ? address.group : [address]));
  return flat.slice(0, EMAIL_LIMITS.recipients).map((mailbox) => person(mailbox));
}

function attachmentSize(attachment: Attachment): number {
  const { content } = attachment;
  return typeof content === "string" ? Buffer.byteLength(content) : content.byteLength;
}

function parsedAttachments(email: Email): EmailAttachment[] {
  return email.attachments
    .filter((attachment) => attachment.disposition === "attachment" || (attachment.filename && !attachment.related))
    .slice(0, EMAIL_LIMITS.attachments)
    .map((attachment) => ({
      name: (attachment.filename ?? "").slice(0, EMAIL_LIMITS.fileName),
      size: attachmentSize(attachment),
      type: attachment.mimeType.toLowerCase().slice(0, EMAIL_LIMITS.mimeType),
      part: "",
    }));
}

function bodyText(email: Email): string {
  if (email.text?.trim()) return collapseBlankLines(email.text);
  return email.html ? htmlToText(email.html) : "";
}

function templateOf(email: Email): Pick<EmailMessage, "template"> {
  if (!email.html || !email.text?.trim()) return {};
  const marker = readEmailDesignMarker(email.html);
  return marker ? { template: marker } : {};
}

const CID_REFERENCE = /cid:([^"'\s)>]+)/giu;

function contentIdKey(value: string): string {
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    decoded = value;
  }
  return contentIdOf(decoded).toLowerCase();
}

function usedContentIds(html: string): Set<string> {
  return new Set([...html.matchAll(CID_REFERENCE)].map((match) => contentIdKey(match[1] ?? "")));
}

function richOf(
  html: string | null,
  structure: MessageStructureObject | undefined,
): Pick<EmailMessage, "html" | "inline"> {
  if (!html) return {};
  const inline = inlinePartsOf(structure, usedContentIds(html));
  return inline.length > 0 ? { html, inline } : { html };
}

type ReadOwner = EmailOwner & { sentFolder: string | null };

function isOutgoing(own: ReadOwner, folderPath: string, address: string): boolean {
  if (ownsEmailAddress(own, address)) return true;
  return folderPath === own.sentFolder && canSendFromEmailAddress(own, address);
}

function baseMessage(folderPath: string, fetched: FetchMessageObject, own: ReadOwner) {
  const envelope = fetched.envelope;
  const from = person(envelope?.from?.[0] ?? envelope?.sender?.[0]);
  return {
    ref: { folderPath, uid: fetched.uid },
    from,
    to: (envelope?.to ?? []).slice(0, EMAIL_LIMITS.recipients).map(person),
    cc: (envelope?.cc ?? []).slice(0, EMAIL_LIMITS.recipients).map(person),
    subject: (envelope?.subject ?? "").slice(0, EMAIL_LIMITS.subject),
    at: new Date(messageTime(fetched)).toISOString(),
    unread: !(fetched.flags?.has("\\Seen") ?? false),
    starred: fetched.flags?.has("\\Flagged") ?? false,
    outgoing: isOutgoing(own, folderPath, from.address),
  };
}

const parseFull = Effect.fn("EmailRead.full")(function* (
  folderPath: string,
  fetched: FetchMessageObject,
  raw: Buffer,
  own: ReadOwner,
) {
  const email = yield* Effect.tryPromise({ try: () => PostalMime.parse(raw), catch: () => emailError("server") });
  const base = baseMessage(folderPath, fetched, own);
  const fromParsed = email.from && !email.from.group ? person(email.from) : base.from;
  const body = clip(bodyText(email), EMAIL_LIMITS.text);
  const outgoing = isOutgoing(own, folderPath, fromParsed.address);
  const template = outgoing ? templateOf(email) : {};
  const message: EmailMessage = {
    ...base,
    from: fromParsed,
    to: email.to ? people(email.to) : base.to,
    cc: email.cc ? people(email.cc) : base.cc,
    subject: (email.subject ?? base.subject).slice(0, EMAIL_LIMITS.subject),
    outgoing,
    text: body.text,
    truncated: body.truncated,
    attachments: fetched.bodyStructure ? attachmentsOf(fetched.bodyStructure) : parsedAttachments(email),
    ...(template.template ? template : richOf(mailHtml(email.html), fetched.bodyStructure)),
  };
  return message;
});

const fetchPart = Effect.fn("EmailRead.part")(function* (
  session: ImapSession,
  uid: number,
  part: TextPart,
  maxLength: number,
) {
  const fetched = yield* session.call((client) =>
    client.fetchOne(String(uid), { uid: true, bodyParts: [{ key: part.key, start: 0, maxLength }] }, { uid: true }),
  );
  return fetched || null;
});

const readHtmlPart = Effect.fn("EmailRead.htmlPart")(function* (session: ImapSession, fetched: FetchMessageObject) {
  const part = htmlPart(fetched.bodyStructure);
  if (!part || part.size > ENCODED_HTML_LIMIT) return null;
  const partFetch = yield* fetchPart(session, fetched.uid, part, ENCODED_HTML_LIMIT);
  return mailHtml(partFetch ? (partSource(partFetch, part) ?? undefined) : undefined);
});

const readTextOnly = Effect.fn("EmailRead.textOnly")(function* (
  session: ImapSession,
  folderPath: string,
  fetched: FetchMessageObject,
  own: ReadOwner,
) {
  const base = baseMessage(folderPath, fetched, own);
  const part = textPart(fetched.bodyStructure);
  const partFetch = part ? yield* fetchPart(session, fetched.uid, part, EMAIL_LIMITS.text * 4) : null;
  const text = part && partFetch ? (partText(partFetch, part) ?? "") : "";
  const body = clip(collapseBlankLines(text), EMAIL_LIMITS.text);
  const html = yield* readHtmlPart(session, fetched);
  const message: EmailMessage = {
    ...base,
    text: body.text,
    truncated: true,
    attachments: attachmentsOf(fetched.bodyStructure),
    ...richOf(html, fetched.bodyStructure),
  };
  return message;
});

const META_FIELDS = {
  uid: true,
  flags: true,
  envelope: true,
  bodyStructure: true,
  internalDate: true,
  size: true,
} as const;

function sourceBatches(messages: readonly FetchMessageObject[]): FetchMessageObject[][] {
  const batches: FetchMessageObject[][] = [];
  let current: FetchMessageObject[] = [];
  let bytes = 0;
  for (const message of messages) {
    const size = message.size ?? 0;
    if (current.length > 0 && bytes + size > SOURCE_BATCH_BYTES) {
      batches.push(current);
      current = [];
      bytes = 0;
    }
    current.push(message);
    bytes += size;
  }
  if (current.length > 0) batches.push(current);
  return batches;
}

function withFlags(read: ReadMessage, flags: Set<string> | undefined): ReadMessage {
  return {
    ...read,
    message: { ...read.message, unread: !(flags?.has("\\Seen") ?? false), starred: flags?.has("\\Flagged") ?? false },
  };
}

const readSources = Effect.fn("EmailRead.sources")(function* (
  session: ImapSession,
  folderPath: string,
  messages: readonly FetchMessageObject[],
  own: ReadOwner,
) {
  const read: ReadMessage[] = [];
  for (const batch of sourceBatches(messages)) {
    const meta = new Map(batch.map((message) => [message.uid, message]));
    const sources = yield* session.call((client) =>
      client.fetchAll([...meta.keys()], { uid: true, source: true }, { uid: true }),
    );
    for (const source of sources) {
      const fetched = meta.get(source.uid);
      if (!fetched || !source.source) continue;
      const message = yield* parseFull(folderPath, fetched, source.source, own);
      read.push({ message, messageId: messageIds(fetched.envelope?.messageId)[0] ?? null, at: messageTime(fetched) });
    }
  }
  return read;
});

const readFolder = Effect.fn("EmailRead.folder")(function* (
  session: ImapSession,
  scope: MessageCacheScope,
  uids: readonly number[],
  own: ReadOwner,
  cache: BoundedCache<ReadMessage>,
  validity: Map<string, string>,
) {
  const { folderPath } = scope;
  return yield* session.withMailbox(folderPath, (mailbox) =>
    Effect.gen(function* () {
      const box = mailboxKey(scope, mailbox);
      validity.set(folderPath, String(mailbox.uidValidity));
      const known = new Map<number, ReadMessage>();
      for (const uid of uids) {
        const cached = cache.get(messageKey(box, uid));
        if (cached) known.set(uid, cached);
      }
      const fields = known.size === uids.length ? { uid: true, flags: true } : META_FIELDS;
      const fetched = yield* session.call((client) => client.fetchAll([...uids], fields, { uid: true }));
      const read: ReadMessage[] = [];
      const small: FetchMessageObject[] = [];
      for (const item of fetched) {
        const cached = known.get(item.uid);
        if (cached) read.push(withFlags(cached, item.flags));
        else if ((item.size ?? 0) <= FULL_SOURCE_LIMIT) small.push(item);
        else {
          const message = yield* readTextOnly(session, folderPath, item, own);
          read.push({ message, messageId: messageIds(item.envelope?.messageId)[0] ?? null, at: messageTime(item) });
        }
      }
      read.push(...(yield* readSources(session, folderPath, small, own)));
      for (const item of read) cache.set(messageKey(box, item.message.ref.uid), item);
      return read;
    }),
  );
});

const findReplies = Effect.fn("EmailRead.replies")(function* (
  session: ImapSession,
  folderPath: string,
  ids: readonly string[],
) {
  const terms: SearchObject[] = ids
    .slice(0, SENT_SEARCH_IDS)
    .flatMap((id): SearchObject[] => [{ header: { "in-reply-to": id } }, { header: { references: id } }]);
  if (terms.length === 0) return [];
  const found = yield* session.withMailbox(folderPath, () =>
    session.call((client) => client.search({ or: terms }, { uid: true })),
  );
  return [...(found || [])].sort((left, right) => right - left).slice(0, SENT_REPLY_LIMIT);
});

function asDraft(read: ReadMessage): ReadMessage {
  return { ...read, message: { ...read.message, draft: true } };
}

export interface ThreadFolders {
  sent: string | null;
  drafts: string | null;
}

interface ReadThread {
  reads: ReadMessage[];
  validity: Record<string, string>;
}

export const readThread = Effect.fn("EmailRead.thread")(function* (
  session: ImapSession,
  own: EmailOwner & { id: string },
  refs: readonly EmailMessageRef[],
  folders: ThreadFolders,
  cache: BoundedCache<ReadMessage>,
) {
  const validity = new Map<string, string>();
  const sentFolder = folders.sent;
  const draftsFolder = folders.drafts;
  const scope = (folderPath: string) => ({ accountId: own.id, folderPath });
  const owner: ReadOwner = { ...own, sentFolder };
  const byFolder = new Map<string, number[]>();
  for (const ref of refs) byFolder.set(ref.folderPath, [...(byFolder.get(ref.folderPath) ?? []), ref.uid]);
  const read: ReadMessage[] = [];
  for (const [folderPath, uids] of byFolder) {
    const found = yield* readFolder(session, scope(folderPath), uids, owner, cache, validity);
    read.push(...(folderPath === draftsFolder ? found.map(asDraft) : found));
  }
  const ids = read.flatMap((item) => (item.messageId ? [item.messageId] : []));
  const known = new Set(ids);
  if (sentFolder && !byFolder.has(sentFolder)) {
    const replies = yield* findReplies(session, sentFolder, ids);
    if (replies.length > 0) {
      const sent = yield* readFolder(session, scope(sentFolder), replies, owner, cache, validity);
      read.push(...sent.filter((item) => !item.messageId || !known.has(item.messageId)));
    }
  }
  if (draftsFolder && !byFolder.has(draftsFolder)) {
    const replies = yield* findReplies(session, draftsFolder, ids);
    if (replies.length > 0) {
      const drafts = yield* readFolder(session, scope(draftsFolder), replies, owner, cache, validity);
      read.push(...drafts.filter((item) => !item.messageId || !known.has(item.messageId)).map(asDraft));
    }
  }
  const ordered = read.sort((left, right) => left.at - right.at || left.message.ref.uid - right.message.ref.uid);
  const thread: ReadThread = {
    reads: ordered.slice(-EMAIL_LIMITS.threadMessages),
    validity: Object.fromEntries(validity),
  };
  return thread;
});

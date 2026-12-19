import { readEmailDesignMarker } from "@openbot/brand/email-designs";
import type { EmailAttachment, EmailMessage, EmailMessageRef, EmailOwner, EmailPerson } from "@openbot/contracts/ipc";
import { canSendFromEmailAddress, EMAIL_LIMITS, ownsEmailAddress } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { FetchMessageObject, FetchQueryObject, MessageStructureObject, SearchObject } from "imapflow";
import PostalMime, { type Address, type Attachment, type Email } from "postal-mime";
import { type BoundedCache, type MessageCacheScope, mailboxKey, messageKey } from "./email-cache";
import { emailError } from "./email-errors";
import type { ImapSession } from "./email-imap";
import { messageParents, messageTime, person } from "./email-list";
import type { EmailError } from "./email-operations";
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
import { clip, collapseBlankLines, htmlToText, mailHtml, messageIds, parseHeaderBlock } from "./email-text";

const FULL_SOURCE_LIMIT = 5 * 1024 * 1024;
const INLINE_SOURCE_BYTES = 256 * 1024;
const SOURCE_BATCH_BYTES = 8 * 1024 * 1024;
const SENT_REPLY_LIMIT = 50;
const SENT_SEARCH_IDS = 10;
const REPLY_HEADER_FIELDS = {
  uid: true,
  envelope: true,
  headers: ["references", "in-reply-to"],
} satisfies FetchQueryObject;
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

function replyToOf(from: EmailPerson, replyTo: readonly EmailPerson[]): Pick<EmailMessage, "replyTo"> {
  const key = from.address.toLowerCase();
  const others = replyTo.filter((entry) => entry.address !== "");
  return others.some((entry) => entry.address.toLowerCase() !== key) ? { replyTo: others } : {};
}

function baseMessage(folderPath: string, fetched: FetchMessageObject, own: ReadOwner) {
  const envelope = fetched.envelope;
  const from = person(envelope?.from?.[0] ?? envelope?.sender?.[0]);
  return {
    ref: { folderPath, uid: fetched.uid },
    from,
    ...replyToOf(from, (envelope?.replyTo ?? []).slice(0, EMAIL_LIMITS.recipients).map(person)),
    to: (envelope?.to ?? []).slice(0, EMAIL_LIMITS.recipients).map(person),
    cc: (envelope?.cc ?? []).slice(0, EMAIL_LIMITS.recipients).map(person),
    bcc: (envelope?.bcc ?? []).slice(0, EMAIL_LIMITS.recipients).map(person),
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
  const { replyTo: envelopeReplyTo, ...rest } = base;
  const message: EmailMessage = {
    ...rest,
    from: fromParsed,
    ...replyToOf(fromParsed, email.replyTo ? people(email.replyTo) : (envelopeReplyTo ?? [])),
    to: email.to ? people(email.to) : base.to,
    cc: email.cc ? people(email.cc) : base.cc,
    bcc: email.bcc ? people(email.bcc) : base.bcc,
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
  const html =
    part?.html && part.size <= ENCODED_HTML_LIMIT && partFetch
      ? mailHtml(partSource(partFetch, part) ?? undefined)
      : yield* readHtmlPart(session, fetched);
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

function readOf(fetched: FetchMessageObject, message: EmailMessage): ReadMessage {
  return { message, messageId: messageIds(fetched.envelope?.messageId)[0] ?? null, at: messageTime(fetched) };
}

function wholeSource(source: Buffer): boolean {
  return source.length < INLINE_SOURCE_BYTES;
}

const readUnknown = Effect.fn("EmailRead.unknown")(function* (
  session: ImapSession,
  folderPath: string,
  uids: readonly number[],
  own: ReadOwner,
) {
  const fetched = yield* session.call((client) =>
    client.fetchAll([...uids], { ...META_FIELDS, source: { start: 0, maxLength: INLINE_SOURCE_BYTES } }, { uid: true }),
  );
  const read: ReadMessage[] = [];
  const rest: FetchMessageObject[] = [];
  for (const item of fetched) {
    if (item.source && wholeSource(item.source))
      read.push(readOf(item, yield* parseFull(folderPath, item, item.source, own)));
    else if ((item.size ?? 0) <= FULL_SOURCE_LIMIT) rest.push(item);
    else read.push(readOf(item, yield* readTextOnly(session, folderPath, item, own)));
  }
  read.push(...(yield* readSources(session, folderPath, rest, own)));
  return read;
});

export const readOneMessage = Effect.fn("EmailRead.one")(function* (
  session: ImapSession,
  ref: EmailMessageRef,
  owner: EmailOwner,
) {
  const own: ReadOwner = { address: owner.address, aliases: owner.aliases, catchAll: owner.catchAll, sentFolder: null };
  const read = yield* session.withMailbox(ref.folderPath, () => readUnknown(session, ref.folderPath, [ref.uid], own));
  return read[0]?.message ?? null;
});

export const findMessageUid = Effect.fn("EmailRead.findUid")(function* (
  session: ImapSession,
  folderPath: string,
  messageId: string,
) {
  const found = yield* session.withMailbox(folderPath, () =>
    session.call((client) => client.search({ header: { "message-id": messageId } }, { uid: true })),
  );
  return [...(found || [])].sort((left, right) => right - left)[0] ?? null;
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
      const read: ReadMessage[] = [];
      if (known.size > 0) {
        const flagged = yield* session.call((client) =>
          client.fetchAll([...known.keys()], { uid: true, flags: true }, { uid: true }),
        );
        for (const item of flagged) {
          const cached = known.get(item.uid);
          if (cached) read.push(withFlags(cached, item.flags));
        }
      }
      const unknown = uids.filter((uid) => !known.has(uid));
      if (unknown.length > 0) read.push(...(yield* readUnknown(session, folderPath, unknown, own)));
      for (const item of read) cache.set(messageKey(box, item.message.ref.uid), item);
      return read;
    }),
  );
});

function newestIds(found: readonly ReadMessage[]): string[] {
  const newestFirst = [...found].sort((left, right) => right.at - left.at);
  return [...new Set(newestFirst.flatMap((item) => (item.messageId ? [item.messageId] : [])))];
}

function searchedIds(ids: readonly string[]): string[] {
  return ids.slice(0, SENT_SEARCH_IDS);
}

function sameSearch(left: readonly string[], right: readonly string[]): boolean {
  const known = new Set(searchedIds(left));
  const other = searchedIds(right);
  return known.size === other.length && other.every((id) => known.has(id));
}

const findReplies = Effect.fn("EmailRead.replies")(function* (
  session: ImapSession,
  folderPath: string,
  ids: readonly string[],
) {
  const searched = searchedIds(ids);
  const terms: SearchObject[] = searched.flatMap((id): SearchObject[] => [
    { header: { "in-reply-to": id } },
    { header: { references: id } },
  ]);
  if (terms.length === 0) return [];
  const wanted = new Set(searched.map((id) => id.toLowerCase()));
  return yield* session.withMailbox(folderPath, () =>
    Effect.gen(function* () {
      const found = yield* session.call((client) => client.search({ or: terms }, { uid: true }));
      const newest = [...(found || [])].sort((left, right) => right - left).slice(0, SENT_REPLY_LIMIT);
      if (newest.length === 0) return [];
      const fetched = yield* session.call((client) => client.fetchAll(newest, REPLY_HEADER_FIELDS, { uid: true }));
      return fetched
        .filter((message) => messageParents(message).some((id) => wanted.has(id.toLowerCase())))
        .map((message) => message.uid)
        .sort((left, right) => right - left);
    }),
  );
});

export const earlierRecipient = Effect.fn("EmailRead.earlierRecipient")(function* (
  inFolder: InFolder,
  sent: string,
  incoming: ReadMessage,
  owner: EmailOwner,
) {
  const { folderPath, uid } = incoming.message.ref;
  const parent = yield* inFolder(folderPath, (session) =>
    session.withMailbox(folderPath, () =>
      session.call(async (client) => {
        const [message] = await client.fetchAll([uid], REPLY_HEADER_FIELDS, { uid: true });
        const envelope = message?.envelope;
        if (
          !message ||
          message.uid !== uid ||
          !envelope ||
          envelope.from?.length !== 1 ||
          messageIds(envelope.messageId)[0] !== incoming.messageId ||
          person(envelope.from[0]).address.toLowerCase() !== incoming.message.from.address.toLowerCase()
        )
          return null;
        const headers = parseHeaderBlock(message.headers);
        const parents = messageIds(envelope.inReplyTo ?? headers.get("in-reply-to"));
        if (parents.length) return parents.length === 1 ? parents[0] : null;
        return messageIds(headers.get("references")).at(-1) ?? null;
      }),
    ),
  );
  if (!parent || parent.length > 512 || incoming.message.replyTo?.length) return null;
  return yield* inFolder(sent, (session) =>
    session.withMailbox(sent, () =>
      session.call(async (client) => {
        const matches = await client.search({ header: { "message-id": parent } }, { uid: true });
        if (!Array.isArray(matches) || matches.length !== 1) return null;
        const [message] = await client.fetchAll(matches, { uid: true, envelope: true }, { uid: true });
        const envelope = message?.envelope;
        if (
          !message ||
          !envelope ||
          envelope.from?.length !== 1 ||
          envelope.cc?.length ||
          envelope.bcc?.length ||
          messageIds(envelope.messageId)[0] !== parent ||
          !messageTime(message) ||
          messageTime(message) >= incoming.at ||
          !canSendFromEmailAddress(owner, person(envelope.from?.[0]).address)
        )
          return null;
        const to = (envelope.to ?? []).slice(0, EMAIL_LIMITS.recipients).map(person);
        const name = to.length === 1 ? to[0]?.name : null;
        return {
          recipients: to.map((recipient) => recipient.address),
          ...(name ? { sentName: name } : {}),
          ...(envelope.subject ? { sentSubject: envelope.subject } : {}),
        };
      }),
    ),
  );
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

export type InFolder = <A>(
  folderPath: string,
  use: (session: ImapSession) => Effect.Effect<A, EmailError>,
) => Effect.Effect<A, EmailError>;

export interface ThreadHints {
  listedIds: readonly string[] | null;
  empty: (folderPath: string) => boolean;
}

export const readThread = Effect.fn("EmailRead.thread")(function* (
  inFolder: InFolder,
  own: EmailOwner & { id: string },
  refs: readonly EmailMessageRef[],
  folders: ThreadFolders,
  cache: BoundedCache<ReadMessage>,
  hints: ThreadHints,
) {
  const validity = new Map<string, string>();
  const sentFolder = folders.sent;
  const draftsFolder = folders.drafts;
  const scope = (folderPath: string) => ({ accountId: own.id, folderPath });
  const owner: ReadOwner = { ...own, sentFolder };
  const read = (folderPath: string, uids: readonly number[]) =>
    inFolder(folderPath, (session) => readFolder(session, scope(folderPath), uids, owner, cache, validity));
  const byFolder = new Map<string, number[]>();
  for (const ref of refs) byFolder.set(ref.folderPath, [...(byFolder.get(ref.folderPath) ?? []), ref.uid]);
  const repliesFrom = (folderPath: string | null, ids: readonly string[]) =>
    folderPath === null || ids.length === 0 || byFolder.has(folderPath) || hints.empty(folderPath)
      ? Effect.succeed([])
      : Effect.flatMap(
          inFolder(folderPath, (session) => findReplies(session, folderPath, ids)),
          (replies) => (replies.length > 0 ? read(folderPath, replies) : Effect.succeed([])),
        );
  const allReplies = (ids: readonly string[]) =>
    Effect.all([repliesFrom(sentFolder, ids), repliesFrom(draftsFolder, ids)], { concurrency: "unbounded" });
  const guessed = hints.listedIds === null ? null : [...new Set([...hints.listedIds].reverse())];
  const [groups, early] = yield* Effect.all(
    [
      Effect.forEach(
        [...byFolder],
        ([folderPath, uids]) =>
          Effect.map(read(folderPath, uids), (found) => (folderPath === draftsFolder ? found.map(asDraft) : found)),
        { concurrency: "unbounded" },
      ),
      guessed === null || guessed.length === 0 ? Effect.succeed(null) : allReplies(guessed),
    ],
    { concurrency: "unbounded" },
  );
  const found = groups.flat();
  const ids = newestIds(found);
  const known = new Set(ids);
  const [sent, drafts] =
    early !== null && guessed !== null && sameSearch(guessed, ids) ? early : yield* allReplies(ids);
  found.push(...sent.filter((item) => !item.messageId || !known.has(item.messageId)));
  found.push(...drafts.filter((item) => !item.messageId || !known.has(item.messageId)).map(asDraft));
  const ordered = found.sort((left, right) => left.at - right.at || left.message.ref.uid - right.message.ref.uid);
  const thread: ReadThread = {
    reads: ordered.slice(-EMAIL_LIMITS.threadMessages),
    validity: Object.fromEntries(validity),
  };
  return thread;
});

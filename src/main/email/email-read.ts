import { readEmailDesignMarker } from "@openbot/brand/email-designs";
import type { EmailAttachment, EmailMessage, EmailMessageRef, EmailOwner, EmailPerson } from "@openbot/contracts/ipc";
import { canSendFromEmailAddress, EMAIL_LIMITS, ownsEmailAddress } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { FetchMessageObject, SearchObject } from "imapflow";
import PostalMime, { type Address, type Attachment, type Email } from "postal-mime";
import { type BoundedCache, type MessageCacheScope, mailboxKey, messageKey, scopedKey } from "./email-cache";
import { emailError } from "./email-errors";
import type { ImapSession } from "./email-imap";
import { messageTime, person } from "./email-list";
import type { EmailError } from "./email-operations";
import { attachmentsOf, partText, textPart } from "./email-structure";
import { clip, collapseBlankLines, htmlToText, messageIds } from "./email-text";

const FULL_SOURCE_LIMIT = 5 * 1024 * 1024;
const SOURCE_BATCH_BYTES = 8 * 1024 * 1024;
const INLINE_SOURCE_BYTES = 256 * 1024;
const SENT_REPLY_LIMIT = 50;
const SENT_SEARCH_IDS = 10;

export interface ReadMessage {
  message: EmailMessage;
  messageId: string | null;
  at: number;
}

export interface StoredBodies {
  readonly read: (accountId: string, key: string) => Effect.Effect<ReadMessage | null>;
  readonly save: (accountId: string, key: string, body: ReadMessage) => Effect.Effect<void>;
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
    ...(outgoing ? templateOf(email) : {}),
  };
  return message;
});

const readTextOnly = Effect.fn("EmailRead.textOnly")(function* (
  session: ImapSession,
  folderPath: string,
  fetched: FetchMessageObject,
  own: ReadOwner,
) {
  const base = baseMessage(folderPath, fetched, own);
  const part = textPart(fetched.bodyStructure);
  const maxLength = EMAIL_LIMITS.text * 4;
  const partFetch = part
    ? yield* session.call((client) =>
        client.fetchOne(
          String(fetched.uid),
          { uid: true, bodyParts: [{ key: part.key, start: 0, maxLength }] },
          { uid: true },
        ),
      )
    : false;
  const text = part && partFetch ? (partText(partFetch, part) ?? "") : "";
  const body = clip(collapseBlankLines(text), EMAIL_LIMITS.text);
  const message: EmailMessage = {
    ...base,
    text: body.text,
    truncated: true,
    attachments: attachmentsOf(fetched.bodyStructure),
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
      read.push(yield* readParsed(folderPath, fetched, source.source, own));
    }
  }
  return read;
});

const readParsed = Effect.fn("EmailRead.parsed")(function* (
  folderPath: string,
  fetched: FetchMessageObject,
  raw: Buffer,
  own: ReadOwner,
) {
  const message = yield* parseFull(folderPath, fetched, raw, own);
  return {
    message,
    messageId: messageIds(fetched.envelope?.messageId)[0] ?? null,
    at: messageTime(fetched),
  } satisfies ReadMessage;
});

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
    if (item.source && wholeSource(item.source)) read.push(yield* readParsed(folderPath, item, item.source, own));
    else if ((item.size ?? 0) <= FULL_SOURCE_LIMIT) rest.push(item);
    else {
      const message = yield* readTextOnly(session, folderPath, item, own);
      read.push({ message, messageId: messageIds(item.envelope?.messageId)[0] ?? null, at: messageTime(item) });
    }
  }
  read.push(...(yield* readSources(session, folderPath, rest, own)));
  return read;
});

const recall = Effect.fn("EmailRead.recall")(function* (
  box: string,
  accountId: string,
  uids: readonly number[],
  cache: BoundedCache<ReadMessage>,
  stored: StoredBodies,
  current: () => boolean,
) {
  const known = new Map<number, ReadMessage>();
  const missing: number[] = [];
  for (const uid of uids) {
    const cached = cache.get(messageKey(box, uid));
    if (cached) known.set(uid, cached);
    else missing.push(uid);
  }
  const loaded = yield* Effect.forEach(
    missing,
    (uid) => Effect.map(stored.read(accountId, messageKey(box, uid)), (body) => ({ uid, body })),
    { concurrency: "unbounded" },
  );
  for (const { uid, body } of loaded) {
    if (!body) continue;
    known.set(uid, body);
    if (current()) cache.set(messageKey(box, uid), body);
  }
  return known;
});

const readFolder = Effect.fn("EmailRead.folder")(function* (
  session: ImapSession,
  scope: MessageCacheScope,
  uids: readonly number[],
  own: ReadOwner,
  cache: BoundedCache<ReadMessage>,
  stored: StoredBodies,
  current: () => boolean,
) {
  const { folderPath } = scope;
  return yield* session.withMailbox(folderPath, (mailbox) =>
    Effect.gen(function* () {
      const box = mailboxKey(scope, mailbox);
      const known = yield* recall(box, scope.accountId, uids, cache, stored, current);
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
      const fresh = unknown.length === 0 ? [] : yield* readUnknown(session, folderPath, unknown, own);
      for (const item of current() ? fresh : []) {
        const key = messageKey(box, item.message.ref.uid);
        cache.set(key, item);
        yield* stored.save(scope.accountId, key, item);
      }
      read.push(...fresh);
      return read;
    }),
  );
});

const findReplies = Effect.fn("EmailRead.replies")(function* (
  session: ImapSession,
  folderPath: string,
  ids: readonly string[],
) {
  const terms: SearchObject[] = searchedIds(ids).flatMap((id): SearchObject[] => [
    { header: { "in-reply-to": id } },
    { header: { references: id } },
  ]);
  if (terms.length === 0) return [];
  const found = yield* session.withMailbox(folderPath, () =>
    session.call((client) => client.search({ or: terms }, { uid: true })),
  );
  return [...(found || [])].sort((left, right) => right - left).slice(0, SENT_REPLY_LIMIT);
});

export interface Versioned<A> {
  readonly version: string;
  readonly value: A;
}

export type InFolder = <A>(
  folderPath: string,
  use: (session: ImapSession) => Effect.Effect<A, EmailError>,
) => Effect.Effect<A, EmailError>;

export interface ReadReuse {
  readonly version: (folderPath: string) => string | null;
  readonly empty: (folderPath: string) => boolean;
  readonly flagsVersioned: (folderPath: string) => boolean;
  readonly current: () => boolean;
  readonly reads: BoundedCache<Versioned<ReadMessage[]>>;
  readonly replies: BoundedCache<Versioned<number[]>>;
}

function reused<A, E>(
  cache: BoundedCache<Versioned<A>>,
  key: string,
  version: string | null,
  current: () => boolean,
  load: Effect.Effect<A, E>,
): Effect.Effect<A, E> {
  return Effect.suspend(() => {
    if (version === null) return load;
    const hit = cache.get(key);
    if (hit?.version === version) return Effect.succeed(hit.value);
    return Effect.tap(load, (value) =>
      Effect.sync(() => {
        if (current()) cache.set(key, { version, value });
      }),
    );
  });
}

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

function asDraft(read: ReadMessage): ReadMessage {
  return { ...read, message: { ...read.message, draft: true } };
}

export interface ThreadFolders {
  sent: string | null;
  drafts: string | null;
}

export const readThread = Effect.fn("EmailRead.thread")(function* (
  inFolder: InFolder,
  own: EmailOwner & { id: string },
  refs: readonly EmailMessageRef[],
  folders: ThreadFolders,
  cache: BoundedCache<ReadMessage>,
  stored: StoredBodies,
  reuse: ReadReuse,
  listedIds: readonly string[] | null,
) {
  const sentFolder = folders.sent;
  const draftsFolder = folders.drafts;
  const scope = (folderPath: string) => ({ accountId: own.id, folderPath });
  const owner: ReadOwner = { ...own, sentFolder };
  const read = (folderPath: string, uids: readonly number[]) =>
    reused(
      reuse.reads,
      scopedKey(scope(folderPath), ["read", ...[...uids].sort((left, right) => left - right)]),
      reuse.flagsVersioned(folderPath) ? reuse.version(folderPath) : null,
      reuse.current,
      inFolder(folderPath, (session) =>
        readFolder(session, scope(folderPath), uids, owner, cache, stored, reuse.current),
      ),
    );
  const repliesIn = (folderPath: string, ids: readonly string[]) =>
    reused(
      reuse.replies,
      scopedKey(scope(folderPath), ["replies", ...searchedIds(ids).sort()]),
      reuse.version(folderPath),
      reuse.current,
      inFolder(folderPath, (session) => findReplies(session, folderPath, ids)),
    );
  const byFolder = new Map<string, number[]>();
  for (const ref of refs) byFolder.set(ref.folderPath, [...(byFolder.get(ref.folderPath) ?? []), ref.uid]);
  const repliesFrom = (folderPath: string | null, ids: readonly string[]) =>
    folderPath === null || ids.length === 0 || byFolder.has(folderPath) || reuse.empty(folderPath)
      ? Effect.succeed([])
      : Effect.flatMap(repliesIn(folderPath, ids), (replies) =>
          replies.length > 0 ? read(folderPath, replies) : Effect.succeed([]),
        );
  const allReplies = (ids: readonly string[]) =>
    Effect.all([repliesFrom(sentFolder, ids), repliesFrom(draftsFolder, ids)], { concurrency: "unbounded" });
  const guessed = listedIds === null ? null : [...new Set([...listedIds].reverse())];
  const [groups, early] = yield* Effect.all(
    [
      Effect.forEach(
        [...byFolder],
        ([folderPath, uids]) =>
          Effect.map(read(folderPath, uids), (messages) =>
            folderPath === draftsFolder ? messages.map(asDraft) : messages,
          ),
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
  return { messages: ordered.slice(-EMAIL_LIMITS.threadMessages).map((item) => item.message) };
});

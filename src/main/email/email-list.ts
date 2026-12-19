import type { EmailListFlag, EmailPerson } from "@openbot/contracts/ipc";
import { EMAIL_LIMITS } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { FetchMessageObject, FetchQueryObject, MailboxObject, MessageAddressObject, SearchObject } from "imapflow";
import { type BoundedCache, type MessageCacheScope, mailboxKey, messageKey } from "./email-cache";
import { emailError } from "./email-errors";
import type { ImapSession } from "./email-imap";
import { hasAttachments, partText, type TextPart, textPart } from "./email-structure";
import { messageIds, parseHeaderBlock, previewText } from "./email-text";
import type { ListedMessage } from "./email-threads";

const LIST_PAGE_SIZE = 50;
const PREVIEW_BYTES = 4_096;
const HTML_PREVIEW_BYTES = 16_384;

export function person(address: MessageAddressObject | undefined): EmailPerson {
  return {
    name: (address?.name ?? "").slice(0, EMAIL_LIMITS.name),
    address: (address?.address ?? "").slice(0, EMAIL_LIMITS.address),
  };
}

function timestamp(value: Date | string | undefined): number | null {
  if (value === undefined) return null;
  const time = value instanceof Date ? value.getTime() : Date.parse(value);
  return Number.isFinite(time) ? time : null;
}

export function messageTime(message: FetchMessageObject): number {
  return timestamp(message.envelope?.date) ?? timestamp(message.internalDate) ?? 0;
}

function keywordsOf(flags: Set<string> | undefined): string[] {
  return [...(flags ?? [])].filter((flag) => !flag.startsWith("\\"));
}

export type CachedListing = Omit<ListedMessage, "seen" | "flagged" | "keywords">;

export function withoutFlags({
  seen: _seen,
  flagged: _flagged,
  keywords: _keywords,
  ...listing
}: ListedMessage): CachedListing {
  return listing;
}

function withFlags(listing: CachedListing, flags: Set<string> | undefined): ListedMessage {
  return {
    ...listing,
    seen: flags?.has("\\Seen") ?? false,
    flagged: flags?.has("\\Flagged") ?? false,
    keywords: keywordsOf(flags),
  };
}

export function messageParents(message: FetchMessageObject): string[] {
  const headers = parseHeaderBlock(message.headers);
  return [
    ...messageIds(message.envelope?.inReplyTo ?? headers.get("in-reply-to")),
    ...messageIds(headers.get("references")),
  ];
}

function listing(folderPath: string, message: FetchMessageObject, preview: string): CachedListing {
  const envelope = message.envelope;
  const parents = messageParents(message);
  return {
    uid: message.uid,
    folderPath,
    messageId: messageIds(envelope?.messageId)[0] ?? null,
    parents,
    subject: (envelope?.subject ?? "").slice(0, EMAIL_LIMITS.subject),
    from: person(envelope?.from?.[0] ?? envelope?.sender?.[0]),
    to: (envelope?.to ?? []).slice(0, EMAIL_LIMITS.recipients).map(person),
    at: messageTime(message),
    attachments: hasAttachments(message.bodyStructure),
    preview,
  };
}

function searchCriteria(
  query: string | undefined,
  before: number | undefined,
  tagId: string | undefined,
  flag: EmailListFlag | undefined,
): SearchObject | null {
  const trimmed = query?.trim();
  const range: SearchObject = {
    ...(before === undefined ? {} : { uid: `1:${before - 1}` }),
    ...(tagId === undefined ? {} : { keyword: tagId }),
    ...(flag === "starred" ? { flagged: true } : {}),
    ...(flag === "unread" ? { seen: false } : {}),
  };
  if (trimmed) return { ...range, or: [{ subject: trimmed }, { from: trimmed }, { body: trimmed }] };
  return Object.keys(range).length === 0 ? null : range;
}

const fetchPreviews = Effect.fn("EmailList.previews")(function* (
  session: ImapSession,
  messages: readonly FetchMessageObject[],
) {
  const groups = new Map<string, { key: string; html: boolean; parts: Map<number, TextPart> }>();
  for (const message of messages) {
    const part = textPart(message.bodyStructure);
    if (!part) continue;
    const id = `${part.key}\n${part.html}`;
    const group = groups.get(id) ?? { key: part.key, html: part.html, parts: new Map<number, TextPart>() };
    group.parts.set(message.uid, part);
    groups.set(id, group);
  }
  const previews = new Map<number, string>();
  for (const { key, html, parts } of groups.values()) {
    const maxLength = html ? HTML_PREVIEW_BYTES : PREVIEW_BYTES;
    const fetched = yield* session.call((client) =>
      client.fetchAll([...parts.keys()], { uid: true, bodyParts: [{ key, start: 0, maxLength }] }, { uid: true }),
    );
    for (const message of fetched) {
      const part = parts.get(message.uid);
      const text = part ? partText(message, part) : null;
      if (text !== null) previews.set(message.uid, previewText(text));
    }
  }
  return previews;
});

export interface ListedPage {
  messages: ListedMessage[];
  next: number | null;
}

const LISTING_FIELDS = {
  uid: true,
  flags: true,
  envelope: true,
  bodyStructure: true,
  internalDate: true,
  headers: ["references", "in-reply-to"],
} satisfies FetchQueryObject;

const fetchListings = Effect.fn("EmailList.listings")(function* (
  session: ImapSession,
  folderPath: string,
  uids: readonly number[],
) {
  if (uids.length === 0) return [];
  const fetched = yield* session.call((client) => client.fetchAll([...uids], LISTING_FIELDS, { uid: true }));
  const previews = yield* fetchPreviews(session, fetched);
  return fetched.map((message) => ({
    listing: listing(folderPath, message, previews.get(message.uid) ?? ""),
    flags: message.flags,
  }));
});

const fetchFlags = Effect.fn("EmailList.flags")(function* (session: ImapSession, uids: readonly number[]) {
  if (uids.length === 0) return new Map<number, Set<string> | undefined>();
  const fetched = yield* session.call((client) =>
    client.fetchAll([...uids], { uid: true, flags: true }, { uid: true }),
  );
  return new Map(fetched.map((message) => [message.uid, message.flags]));
});

interface PageUids {
  uids: number[];
  more: boolean;
  flags: Map<number, Set<string> | undefined> | null;
}

function newestRange(exists: number): number {
  return Math.max(1, exists - LIST_PAGE_SIZE + 1);
}

const newestUids = Effect.fn("EmailList.newest")(function* (
  session: ImapSession,
  mailbox: MailboxObject,
  alreadyOpen: boolean,
) {
  const fetchFrom = (first: number) =>
    session.call((client) => client.fetchAll(`${first}:*`, { uid: true, flags: true }));
  if (alreadyOpen) yield* session.call((client) => client.noop());
  const counted = mailbox.exists;
  if (counted === 0) return { uids: [], more: false, flags: null } satisfies PageUids;
  let first = newestRange(counted);
  let fetched = yield* fetchFrom(first);
  if (mailbox.exists !== counted && fetched.length < Math.min(LIST_PAGE_SIZE, mailbox.exists)) {
    first = newestRange(mailbox.exists);
    fetched = mailbox.exists === 0 ? [] : yield* fetchFrom(first);
  }
  const uids = fetched.map((message) => message.uid).sort((left, right) => right - left);
  return {
    uids: uids.slice(0, LIST_PAGE_SIZE),
    more: first > 1 || uids.length > LIST_PAGE_SIZE,
    flags: new Map(fetched.map((message) => [message.uid, message.flags])),
  } satisfies PageUids;
});

const searchedUids = Effect.fn("EmailList.searched")(function* (
  session: ImapSession,
  criteria: SearchObject,
  before: number | undefined,
) {
  const found = yield* session.call((client) => client.search(criteria, { uid: true }));
  if (found === false) return yield* Effect.fail(emailError("server"));
  const uids = [...(found ?? [])]
    .filter((uid) => before === undefined || uid < before)
    .sort((left, right) => right - left);
  return { uids: uids.slice(0, LIST_PAGE_SIZE), more: uids.length > LIST_PAGE_SIZE, flags: null } satisfies PageUids;
});

export const listMessages = Effect.fn("EmailList.messages")(function* (
  session: ImapSession,
  scope: MessageCacheScope,
  search: {
    query: string | undefined;
    before: number | undefined;
    tagId: string | undefined;
    flag: EmailListFlag | undefined;
  },
  cache: BoundedCache<CachedListing>,
) {
  if (search.before !== undefined && search.before <= 1) return { messages: [], next: null } satisfies ListedPage;
  const openBefore = session.client.mailbox ? session.client.mailbox.path : null;
  return yield* session.withMailbox(scope.folderPath, (mailbox) =>
    Effect.gen(function* () {
      const criteria = searchCriteria(search.query, search.before, search.tagId, search.flag);
      const listed = criteria
        ? yield* searchedUids(session, criteria, search.before)
        : yield* newestUids(session, mailbox, openBefore === mailbox.path);
      const page = listed.uids;
      if (page.length === 0) return { messages: [], next: null } satisfies ListedPage;
      const box = mailboxKey(scope, mailbox);
      const known = new Map<number, CachedListing>();
      for (const uid of page) {
        const cached = cache.get(messageKey(box, uid));
        if (cached) known.set(uid, cached);
      }
      const flags = listed.flags ?? (yield* fetchFlags(session, [...known.keys()]));
      const fresh = yield* fetchListings(
        session,
        scope.folderPath,
        page.filter((uid) => !known.has(uid)),
      );
      for (const entry of fresh) {
        cache.set(messageKey(box, entry.listing.uid), entry.listing);
        known.set(entry.listing.uid, entry.listing);
        flags.set(entry.listing.uid, entry.flags);
      }
      const messages = page.flatMap((uid) => {
        const cached = known.get(uid);
        return cached && flags.has(uid) ? [withFlags(cached, flags.get(uid))] : [];
      });
      const lowest = page.at(-1) ?? null;
      return { messages, next: listed.more ? lowest : null } satisfies ListedPage;
    }),
  );
});

const THREAD_LOOKUP_LIMIT = 100;

const listedOf = Effect.fn("EmailList.listedOf")(function* (
  session: ImapSession,
  folderPath: string,
  uids: readonly number[],
) {
  const fetched = yield* fetchListings(session, folderPath, uids);
  return fetched.map((entry) => withFlags(entry.listing, entry.flags));
});

const exactMatch = Effect.fn("EmailList.exactMatch")(function* (
  session: ImapSession,
  folderPath: string,
  messageId: string,
) {
  const found = yield* session.call((client) => client.search({ header: { "message-id": messageId } }, { uid: true }));
  const uids = [...(found || [])].sort((left, right) => right - left).slice(0, THREAD_LOOKUP_LIMIT);
  const listed = yield* listedOf(session, folderPath, uids);
  return listed.find((message) => message.messageId === messageId) ?? null;
});

interface LocatedMessages {
  target: ListedMessage;
  messages: ListedMessage[];
}

export const locateThreadMessages = Effect.fn("EmailList.locate")(function* (
  session: ImapSession,
  folderPath: string,
  messageId: string,
) {
  return yield* session.withMailbox(folderPath, () =>
    Effect.gen(function* () {
      const target = yield* exactMatch(session, folderPath, messageId);
      if (!target) return null;
      const ids = [...new Set([messageId, ...target.parents])].slice(0, THREAD_LOOKUP_LIMIT);
      const criteria: SearchObject[] = [
        { header: { references: messageId } },
        ...ids.map((id): SearchObject => ({ header: { "message-id": id } })),
      ];
      const found = yield* session.call((client) => client.search({ or: criteria }, { uid: true }));
      const uids = [...(found || [])]
        .filter((uid) => uid !== target.uid)
        .sort((left, right) => right - left)
        .slice(0, THREAD_LOOKUP_LIMIT);
      const related = yield* listedOf(session, folderPath, uids);
      return { target, messages: [target, ...related] } satisfies LocatedMessages;
    }),
  );
});

export const messageIdOf = Effect.fn("EmailList.messageIdOf")(function* (
  session: ImapSession,
  folderPath: string,
  uid: number,
) {
  const fetched = yield* session.withMailbox(folderPath, () =>
    session.call((client) => client.fetchOne(String(uid), { uid: true, envelope: true }, { uid: true })),
  );
  return fetched ? (messageIds(fetched.envelope?.messageId)[0] ?? null) : null;
});

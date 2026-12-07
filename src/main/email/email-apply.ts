import { randomBytes } from "node:crypto";
import type {
  EmailDomainRule,
  EmailFolder,
  EmailFolderIcon,
  EmailFolderPlace,
  EmailMessageRef,
  EmailRule,
  EmailTag,
} from "@openbot/contracts/ipc";
import { EMAIL_LIMITS, emailFolderNameAllowed } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { MailboxObject } from "imapflow";
import { emailError, requestRefused } from "./email-errors";
import { type FolderList, folderWithRole, parentOf } from "./email-folders";
import type { ImapSession } from "./email-imap";
import type { EmailError } from "./email-operations";
import type { EmailPreferences } from "./email-preferences";

const IDENTIFIER_LIMIT = 128;
const ARCHIVE_NAME = "Archive";
const GMAIL_EXTENSION = "X-GM-EXT-1";

export interface MessageChangeResult {
  id: string | null;
  refs: EmailMessageRef[];
}

interface FolderRenameResult extends MessageChangeResult {
  from: string;
  to: string;
}

export function refsByFolder(refs: readonly EmailMessageRef[]): Map<string, number[]> {
  const grouped = new Map<string, number[]>();
  for (const ref of refs) {
    const uids = grouped.get(ref.folderPath) ?? [];
    if (!uids.includes(ref.uid)) uids.push(ref.uid);
    grouped.set(ref.folderPath, uids);
  }
  return grouped;
}

function folderAt(list: FolderList, path: string): EmailFolder | undefined {
  return list.folders.find((folder) => folder.path === path);
}

function requireSelectable(list: FolderList, path: string): Effect.Effect<EmailFolder, EmailError> {
  const folder = folderAt(list, path);
  return folder?.selectable ? Effect.succeed(folder) : Effect.fail(emailError("missing"));
}

function pathId(path: string): string | null {
  return path.length <= IDENTIFIER_LIMIT ? path : null;
}

function isGmailSession(session: ImapSession): boolean {
  return session.client.capabilities.has(GMAIL_EXTENSION);
}

function changeFlags(session: ImapSession, run: (client: ImapSession["client"]) => Promise<boolean>) {
  return session
    .call(run)
    .pipe(Effect.flatMap((changed) => (changed ? Effect.void : Effect.fail(requestRefused("flags-not-changed")))));
}

export const setFlags = Effect.fn("EmailApply.flags")(function* (
  session: ImapSession,
  refs: readonly EmailMessageRef[],
  change: { seen?: boolean; flagged?: boolean },
) {
  const add = [...(change.seen === true ? ["\\Seen"] : []), ...(change.flagged === true ? ["\\Flagged"] : [])];
  const remove = [...(change.seen === false ? ["\\Seen"] : []), ...(change.flagged === false ? ["\\Flagged"] : [])];
  for (const [folderPath, uids] of refsByFolder(refs)) {
    yield* session.withMailbox(folderPath, () =>
      Effect.gen(function* () {
        if (add.length > 0) yield* changeFlags(session, (client) => client.messageFlagsAdd(uids, add, { uid: true }));
        if (remove.length > 0)
          yield* changeFlags(session, (client) => client.messageFlagsRemove(uids, remove, { uid: true }));
      }),
    );
  }
  return { id: null, refs: [...refs] } satisfies MessageChangeResult;
});

export const markFolderRead = Effect.fn("EmailApply.folderRead")(function* (session: ImapSession, path: string) {
  yield* session.withMailbox(path, (mailbox) =>
    mailbox.exists > 0 ? changeFlags(session, (client) => client.messageFlagsAdd("1:*", ["\\Seen"])) : Effect.void,
  );
  return { id: null, refs: [] } satisfies MessageChangeResult;
});

function keepsKeywords(mailbox: MailboxObject, keywords: readonly string[]): boolean {
  const permanent = mailbox.permanentFlags;
  if (!permanent) return true;
  if (permanent.has("\\*")) return true;
  return keywords.every((keyword) => permanent.has(keyword));
}

export const setKeywords = Effect.fn("EmailApply.tags")(function* (
  session: ImapSession,
  refs: readonly EmailMessageRef[],
  tags: readonly EmailTag[],
  add: readonly string[],
  remove: readonly string[],
) {
  const known = new Set(tags.map((tag) => tag.id));
  if (add.some((tagId) => !known.has(tagId))) return yield* emailError("missing");
  for (const [folderPath, uids] of refsByFolder(refs)) {
    yield* session.withMailbox(folderPath, (mailbox) =>
      Effect.gen(function* () {
        if (add.length > 0 && !keepsKeywords(mailbox, add)) return yield* emailError("keywords");
        if (add.length > 0)
          yield* changeFlags(session, (client) => client.messageFlagsAdd(uids, [...add], { uid: true }));
        if (remove.length > 0)
          yield* changeFlags(session, (client) => client.messageFlagsRemove(uids, [...remove], { uid: true }));
      }),
    );
  }
  return { id: null, refs: [...refs] } satisfies MessageChangeResult;
});

const moveFrom = Effect.fn("EmailApply.moveFrom")(function* (
  session: ImapSession,
  folderPath: string,
  uids: readonly number[],
  destination: string,
) {
  const moved = yield* session.withMailbox(folderPath, () =>
    session.call((client) => client.messageMove([...uids], destination, { uid: true })),
  );
  if (!moved) return yield* requestRefused("move-failed");
  const map = moved.uidMap;
  if (!map) return [];
  return uids.flatMap((uid) => {
    const next = map.get(uid);
    return next === undefined ? [] : [{ folderPath: destination, uid: next }];
  });
});

export const moveMessages = Effect.fn("EmailApply.move")(function* (
  session: ImapSession,
  list: FolderList,
  refs: readonly EmailMessageRef[],
  destination: string,
) {
  yield* requireSelectable(list, destination);
  const moved: EmailMessageRef[] = [];
  for (const [folderPath, uids] of refsByFolder(refs)) {
    if (folderPath === destination) {
      moved.push(...uids.map((uid) => ({ folderPath, uid })));
      continue;
    }
    moved.push(...(yield* moveFrom(session, folderPath, uids, destination)));
  }
  return { id: pathId(destination), refs: moved.slice(0, EMAIL_LIMITS.refs) } satisfies MessageChangeResult;
});

function namedFolder(list: FolderList, name: string): EmailFolder | undefined {
  const lower = name.toLowerCase();
  return list.folders.find(
    (folder) =>
      folder.selectable &&
      folder.name.toLowerCase() === lower &&
      (folder.parentPath === null || folder.parentPath.toUpperCase() === "INBOX"),
  );
}

export const archiveFolder = Effect.fn("EmailApply.archiveFolder")(function* (session: ImapSession, list: FolderList) {
  const role = folderWithRole(list, "archive") ?? (isGmailSession(session) ? folderWithRole(list, "all") : undefined);
  if (role) return { path: role.path, created: false };
  const named = namedFolder(list, ARCHIVE_NAME);
  if (named) return { path: named.path, created: false };
  const created = yield* session.call((client) => client.mailboxCreate(ARCHIVE_NAME));
  yield* session.call((client) => client.mailboxSubscribe(created.path)).pipe(Effect.ignore);
  return { path: created.path, created: true };
});

export const createFolder = Effect.fn("EmailApply.folderCreate")(function* (
  session: ImapSession,
  list: FolderList,
  parentPath: string | null,
  name: string,
) {
  const trimmed = name.trim();
  if (!emailFolderNameAllowed(trimmed, list.delimiter)) return yield* requestRefused("folder-name");
  if (parentPath !== null && !folderAt(list, parentPath)) return yield* emailError("missing");
  const path = parentPath === null ? trimmed : `${parentPath}${list.delimiter}${trimmed}`;
  if (folderAt(list, path)) return yield* emailError("duplicate");
  const created = yield* session.call((client) => client.mailboxCreate(path));
  if (!created.created) return yield* emailError("duplicate");
  yield* session.call((client) => client.mailboxSubscribe(created.path)).pipe(Effect.ignore);
  return { id: pathId(created.path), refs: [] } satisfies MessageChangeResult;
});

function isProtectedFolder(folder: EmailFolder): boolean {
  return folder.path.toUpperCase() === "INBOX" || folder.role !== null;
}

export const renameFolder = Effect.fn("EmailApply.folderRename")(function* (
  session: ImapSession,
  list: FolderList,
  path: string,
  name: string,
) {
  const folder = folderAt(list, path);
  if (!folder) return yield* emailError("missing");
  if (isProtectedFolder(folder)) return yield* requestRefused("system-folder");
  const trimmed = name.trim();
  if (!emailFolderNameAllowed(trimmed, list.delimiter)) return yield* requestRefused("folder-name");
  const parent = parentOf(path, list.delimiter);
  const newPath = parent === null ? trimmed : `${parent}${list.delimiter}${trimmed}`;
  if (newPath === path) return { id: pathId(path), refs: [], from: path, to: path } satisfies FolderRenameResult;
  if (folderAt(list, newPath)) return yield* emailError("duplicate");
  const renamed = yield* session.call((client) => client.mailboxRename(path, newPath));
  return { id: pathId(renamed.newPath), refs: [], from: path, to: renamed.newPath } satisfies FolderRenameResult;
});

export const deleteFolder = Effect.fn("EmailApply.folderDelete")(function* (
  session: ImapSession,
  list: FolderList,
  path: string,
) {
  const folder = folderAt(list, path);
  if (!folder) return yield* emailError("missing");
  if (isProtectedFolder(folder)) return yield* requestRefused("system-folder");
  yield* session
    .call((client) => client.mailboxDelete(path))
    .pipe(
      Effect.catch((error) =>
        folderListed(session, path).pipe(
          Effect.orElseSucceed(() => true),
          Effect.flatMap((listed) => (listed ? Effect.fail(error) : Effect.void)),
        ),
      ),
    );
  return { id: null, refs: [] } satisfies MessageChangeResult;
});

function folderListed(session: ImapSession, path: string): Effect.Effect<boolean, EmailError> {
  return session.call(async (client) => (await client.list()).some((folder) => folder.path === path));
}

function isInside(path: string, folder: string, delimiter: string): boolean {
  return path === folder || (delimiter.length > 0 && path.startsWith(`${folder}${delimiter}`));
}

interface FolderRule {
  accountId: string;
  folderPath: string;
}

export function rulesAfterRename<T extends FolderRule>(
  rules: readonly T[],
  accountId: string,
  from: string,
  to: string,
  delimiter: string,
): T[] {
  return rules.map((rule) =>
    rule.accountId === accountId && isInside(rule.folderPath, from, delimiter)
      ? { ...rule, folderPath: `${to}${rule.folderPath.slice(from.length)}` }
      : rule,
  );
}

export function rulesAfterDelete<T extends FolderRule>(
  rules: readonly T[],
  accountId: string,
  path: string,
  delimiter: string,
): T[] {
  return rules.filter((rule) => rule.accountId !== accountId || !isInside(rule.folderPath, path, delimiter));
}

export function placesAfterRename<T extends EmailFolderPlace>(
  places: readonly T[],
  accountId: string,
  from: string,
  to: string,
  delimiter: string,
): T[] {
  return places.map((entry) =>
    entry.accountId === accountId && isInside(entry.path, from, delimiter)
      ? { ...entry, path: `${to}${entry.path.slice(from.length)}` }
      : entry,
  );
}

export function placesAfterDelete<T extends EmailFolderPlace>(
  places: readonly T[],
  accountId: string,
  path: string,
  delimiter: string,
): T[] {
  return places.filter((entry) => entry.accountId !== accountId || !isInside(entry.path, path, delimiter));
}

export function folderIcon(icons: readonly EmailFolderIcon[], folder: EmailFolder): string | null {
  return icons.find((entry) => entry.accountId === folder.accountId && entry.path === folder.path)?.icon ?? null;
}

function tagSlug(name: string): string {
  const slug = name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, "-")
    .replace(/^-+|-+$/gu, "")
    .slice(0, 32);
  return slug || "tag";
}

function uniqueTagId(name: string, tags: readonly EmailTag[]): string {
  const taken = new Set(tags.map((tag) => tag.id.toLowerCase()));
  for (;;) {
    const candidate = `$ob-${tagSlug(name)}-${randomBytes(3).toString("hex")}`;
    if (!taken.has(candidate)) return candidate;
  }
}

function hasTagName(tags: readonly EmailTag[], name: string, except: string | null): boolean {
  const lower = name.trim().toLowerCase();
  return tags.some((tag) => tag.id !== except && tag.name.trim().toLowerCase() === lower);
}

export type PreferenceChange =
  | { ok: true; preferences: EmailPreferences; id: string | null }
  | { ok: false; error: EmailError };

export function createTag(current: EmailPreferences, name: string, hue: number): PreferenceChange {
  const trimmed = name.trim();
  if (hasTagName(current.tags, trimmed, null)) return { ok: false, error: emailError("duplicate") };
  if (current.tags.length >= EMAIL_LIMITS.tags) return { ok: false, error: requestRefused("tag-limit") };
  const tag: EmailTag = { id: uniqueTagId(trimmed, current.tags), name: trimmed, hue };
  return { ok: true, preferences: { ...current, tags: [...current.tags, tag] }, id: tag.id };
}

export function updateTag(
  current: EmailPreferences,
  tagId: string,
  change: { name?: string; hue?: number },
): PreferenceChange {
  const existing = current.tags.find((tag) => tag.id === tagId);
  if (!existing) return { ok: false, error: emailError("missing") };
  const name = change.name?.trim() ?? existing.name;
  if (hasTagName(current.tags, name, tagId)) return { ok: false, error: emailError("duplicate") };
  const updated: EmailTag = { ...existing, name, hue: change.hue ?? existing.hue };
  return {
    ok: true,
    preferences: { ...current, tags: current.tags.map((tag) => (tag.id === tagId ? updated : tag)) },
    id: tagId,
  };
}

export function deleteTag(current: EmailPreferences, tagId: string): PreferenceChange {
  if (!current.tags.some((tag) => tag.id === tagId)) return { ok: false, error: emailError("missing") };
  return {
    ok: true,
    preferences: {
      ...current,
      tags: current.tags.filter((tag) => tag.id !== tagId),
      order: { ...current.order, tags: current.order.tags.filter((id) => id !== tagId) },
    },
    id: null,
  };
}

function sentFirst(sent: readonly string[], saved: readonly string[], keep: (id: string) => boolean): string[] {
  const placed = new Set(sent.filter(keep));
  return [...placed, ...saved.filter((id) => keep(id) && !placed.has(id))];
}

export function orderTags(current: EmailPreferences, tagIds: readonly string[]): PreferenceChange {
  const known = new Set(current.tags.map((tag) => tag.id));
  const tags = sentFirst(tagIds, current.order.tags, (id) => known.has(id));
  return { ok: true, preferences: { ...current, order: { ...current.order, tags } }, id: null };
}

export function orderFolders(
  current: EmailPreferences,
  list: FolderList | undefined,
  accountId: string,
  paths: readonly string[],
): PreferenceChange {
  const saved = current.order.folders.filter((entry) => entry.accountId === accountId).map((entry) => entry.path);
  const places = sentFirst(paths, saved, (path) => list === undefined || folderAt(list, path) !== undefined)
    .slice(0, EMAIL_LIMITS.folders)
    .map((path) => ({ accountId, path }));
  const others = current.order.folders.filter((entry) => entry.accountId !== accountId);
  return {
    ok: true,
    preferences: { ...current, order: { ...current.order, folders: [...others, ...places] } },
    id: null,
  };
}

export function setRule(
  current: EmailPreferences,
  list: FolderList | null,
  accountId: string,
  address: string,
  folderPath: string | null,
): PreferenceChange {
  const lower = address.toLowerCase();
  const others = current.rules.filter((rule) => rule.accountId !== accountId || rule.address.toLowerCase() !== lower);
  if (folderPath === null) return { ok: true, preferences: { ...current, rules: others }, id: null };
  if (!list || !folderAt(list, folderPath)?.selectable) return { ok: false, error: emailError("missing") };
  if (others.length >= EMAIL_LIMITS.rules) return { ok: false, error: requestRefused("rule-limit") };
  const rule: EmailRule = { accountId, address: lower, folderPath };
  return { ok: true, preferences: { ...current, rules: [...others, rule] }, id: null };
}

export function setDomainRule(
  current: EmailPreferences,
  list: FolderList | null,
  accountId: string,
  domain: string,
  folderPath: string | null,
): PreferenceChange {
  const lower = domain.toLowerCase();
  const others = current.domainRules.filter((rule) => rule.accountId !== accountId || rule.domain !== lower);
  if (folderPath === null) return { ok: true, preferences: { ...current, domainRules: others }, id: null };
  if (!list || !folderAt(list, folderPath)?.selectable) return { ok: false, error: emailError("missing") };
  if (others.length >= EMAIL_LIMITS.rules) return { ok: false, error: requestRefused("rule-limit") };
  const rule: EmailDomainRule = { accountId, domain: lower, folderPath };
  return { ok: true, preferences: { ...current, domainRules: [...others, rule] }, id: null };
}

export function setFolderIcon(
  current: EmailPreferences,
  list: FolderList,
  accountId: string,
  path: string,
  icon: string | null,
): PreferenceChange {
  const others = current.icons.filter((entry) => entry.accountId !== accountId || entry.path !== path);
  if (icon === null) return { ok: true, preferences: { ...current, icons: others }, id: null };
  if (!folderAt(list, path)) return { ok: false, error: emailError("missing") };
  if (others.length >= EMAIL_LIMITS.folders * EMAIL_LIMITS.accounts)
    return { ok: false, error: requestRefused("icon-limit") };
  return { ok: true, preferences: { ...current, icons: [...others, { accountId, path, icon }] }, id: null };
}

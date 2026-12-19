import {
  type DraftAttachment,
  type EmailAccount,
  type EmailAccountInput,
  type EmailDetectResult,
  type EmailErrorCode,
  type EmailFolder,
  type EmailFolderRole,
  type EmailMessage,
  type EmailMessageRef,
  type EmailOverview,
  type EmailPictureType,
  type EmailRule,
  type EmailSecurity,
  type EmailSendInput,
  type EmailSignature,
  type EmailSignatureCardEntry,
  type EmailSignatureCardInput,
  type EmailSignatureInput,
  type EmailSuggestedReply,
  type EmailSuggestInput,
  type EmailTag,
  type EmailTemplate,
  type EmailTemplateInput,
  type EmailTemplateLibrary,
  type EmailTemplatePicture,
  type EmailTemplateStyle,
  type EmailThreadSummary,
  emailDraftsFolder,
  emailReplyRecipient,
  isEmailAddress,
  isEmailDomain,
} from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";

export interface EmailServerDraft {
  host: string;
  port: string;
  security: EmailSecurity;
}

export interface EmailConnectDraft {
  address: string;
  username: string;
  imap: EmailServerDraft;
  smtp: EmailServerDraft;
  detected: EmailDetectResult | null;
  detectedFor: string;
  servers: boolean;
}

export const EMAIL_SYSTEM_PLACES = ["inbox", "unread", "starred", "drafts", "sent", "archive"] as const;
export type EmailSystemPlace = (typeof EMAIL_SYSTEM_PLACES)[number];

export type EmailPlace =
  | { kind: EmailSystemPlace }
  | { kind: "folder"; accountId: string; path: string }
  | { kind: "tag"; tagId: string };

export const EMAIL_FILTERS = ["all", "unread", "attachments"] as const;
export type EmailFilter = (typeof EMAIL_FILTERS)[number];

export type EmailListItem = EmailThreadSummary & { key: string };

export type EmailLinkForm = "web" | "app";

export type EmailSenderMatch = { address: string } | { domain: string };

export function emailSenderMatch(input: string): EmailSenderMatch | null {
  const value = input.trim().toLowerCase();
  const domain = value.startsWith("@") ? value.slice(1) : value;
  if (isEmailAddress(value)) return { address: value };
  return isEmailDomain(domain) ? { domain } : null;
}

export interface EmailOpenThread {
  key: string;
  messages: EmailMessage[];
}

export interface EmailData {
  overview: EmailOverview | null;
  failed: boolean;
  place: EmailPlace;
  accountScope: string | null;
  allInboxes: boolean;
  query: string;
  threads: EmailListItem[];
  loading: boolean;
  more: boolean;
  selectedKey: string | null;
  keptUnread: string | null;
  thread: EmailOpenThread | null;
  threadLoading: boolean;
}

export type EmailDraftStatus = "saving" | "saved" | "failed";

export interface EmailDraftContent {
  accountId: string;
  from: string;
  to: string[];
  cc: string[];
  bcc?: string[];
  subject: string;
  text: string;
  replyTo: EmailMessageRef | null;
}

export interface EmailFlagsChange {
  seen?: boolean;
  flagged?: boolean;
}

export interface EmailModel {
  readonly data: EmailData;
  readonly canManage: boolean;
  readonly multiAccount: boolean;
  readonly templates: boolean;
  readonly templateLibrary: EmailTemplateLibrary;
  saveTemplate(input: EmailTemplateInput): Promise<EmailTemplate | null>;
  removeTemplate(id: string): void;
  saveSignature(input: EmailSignatureInput): Promise<EmailSignature | null>;
  removeSignature(id: string): void;
  setDefaultSignature(accountId: string, signatureId: string | null): Promise<boolean>;
  readonly canUseSignatureCards: boolean;
  readonly signatureCards: readonly EmailSignatureCardEntry[];
  saveSignatureCard(input: EmailSignatureCardInput): Promise<EmailSignature | null>;
  addPicture(type: EmailPictureType, data: string): Promise<EmailTemplatePicture | null>;
  pictureUrl(id: string): string | null;
  readonly canSuggest: boolean;
  readonly canUseFiles: boolean;
  readonly canPreviewPdf: boolean;
  readonly canReorder: boolean;
  reorderTags(tagIds: string[]): void;
  reorderFolders(accountId: string, paths: string[]): void;
  setPlace(place: EmailPlace): void;
  setAccountScope(accountId: string): void;
  showAllInboxes(): void;
  setQuery(query: string): void;
  loadMore(): void;
  select(key: string | null): void;
  preview(key: string | null): void;
  prefetch(key: string): void;
  setFlags(key: string, change: EmailFlagsChange): void;
  setTag(key: string, tagId: string, on: boolean): void;
  move(key: string, folderPath: string): void;
  archive(key: string): void;
  fileSender(accountId: string, address: string, folderPath: string | null): void;
  readonly canUseDomainRules: boolean;
  readonly canUseBcc: boolean;
  setRule(accountId: string, match: EmailSenderMatch, folderPath: string | null): Promise<boolean>;
  createFolder(accountId: string, parentPath: string | null, name: string): Promise<string | null>;
  renameFolder(accountId: string, path: string, name: string): void;
  deleteFolder(accountId: string, path: string): void;
  setFolderIcon(accountId: string, path: string, icon: string | null): void;
  markRead(accountId: string, path: string): void;
  createTag(name: string, hue: number): Promise<string | null>;
  updateTag(tagId: string, change: { name?: string; hue?: number }): void;
  deleteTag(tagId: string): void;
  detect(address: string): Promise<EmailDetectResult | null>;
  addAccount(input: EmailAccountInput): Promise<EmailErrorCode | null>;
  connectDraft(): EmailConnectDraft | null;
  keepConnectDraft(draft: EmailConnectDraft | null): void;
  setDefaultAccount(accountId: string | null): Promise<boolean>;
  removeAccount(accountId: string): void;
  renameAccount(accountId: string, name: string): Promise<boolean>;
  setAliases(accountId: string, change: { aliases: readonly string[]; catchAll: boolean }): Promise<boolean>;
  send(input: EmailSendInput, restore: () => void, draft?: string): void;
  readonly drafts: boolean;
  draftStatus(draft: string): EmailDraftStatus | null;
  saveDraft(draft: string, content: EmailDraftContent | null): void;
  adoptDraft(draft: string, accountId: string, ref: EmailMessageRef): void;
  discardDraft(draft: string): void;
  closeDraft(draft: string): void;
  suggestReplies(input: EmailSuggestInput, fresh: boolean): Promise<EmailSuggestedReply[] | null>;
  previewPdf(accountId: string, ref: EmailMessageRef, part: string): Promise<EmailPdfPreview | null>;
  saveAttachment(accountId: string, ref: EmailMessageRef, part: string): Promise<void>;
  inlinePictureUrl(accountId: string, ref: EmailMessageRef, part: string): string | null;
  addFiles(files: readonly File[]): Promise<DraftAttachment[] | null>;
  discardFiles(ids: readonly string[]): void;
  openUrl(url: string): void;
  readonly canLink: boolean;
  copyLink(item: EmailListItem, form: EmailLinkForm): void;
}

export const EMAIL_KEYS = {
  compose: "C",
  search: "/",
  next: "J",
  previous: "K",
  archive: "E",
  reply: "R",
  star: "S",
  unread: "U",
} as const;

export const EMAIL_PLACE_NAMES = {
  inbox: "email.place.inbox",
  unread: "email.place.unread",
  starred: "email.place.starred",
  drafts: "email.place.drafts",
  sent: "email.place.sent",
  archive: "email.place.archive",
} as const satisfies Record<EmailSystemPlace, AppTextKey>;

export const EMAIL_FILTER_NAMES = {
  all: "email.filter.all",
  unread: "email.filter.unread",
  attachments: "email.filter.attachments",
} as const satisfies Record<EmailFilter, AppTextKey>;

export const EMAIL_ERROR_KEYS = {
  auth: "error.email.auth",
  "app-password": "error.email.appPassword",
  "oauth-only": "error.email.oauthOnly",
  network: "error.email.network",
  tls: "error.email.tls",
  timeout: "error.email.timeout",
  server: "error.email.server",
  keywords: "error.email.keywords",
  duplicate: "error.email.duplicate",
  limit: "error.email.limit",
  missing: "error.email.missing",
  "too-large": "error.email.tooLarge",
  "files-gone": "error.email.filesGone",
} as const satisfies Record<EmailErrorCode, AppTextKey>;

export const FOLDER_ICONS = [
  "📁",
  "📥",
  "📤",
  "🗂️",
  "📌",
  "⭐",
  "❤️",
  "🔥",
  "💼",
  "🧾",
  "💰",
  "🏦",
  "📈",
  "🛒",
  "📦",
  "🚚",
  "✈️",
  "🏠",
  "🎓",
  "🩺",
  "🎉",
  "🎯",
  "🔒",
  "🌱",
] as const;

export const TAG_COLORS = [
  { name: "email.color.red", hue: 25 },
  { name: "email.color.orange", hue: 60 },
  { name: "email.color.yellow", hue: 95 },
  { name: "email.color.green", hue: 150 },
  { name: "email.color.teal", hue: 195 },
  { name: "email.color.blue", hue: 240 },
  { name: "email.color.purple", hue: 300 },
  { name: "email.color.pink", hue: 345 },
] as const satisfies ReadonlyArray<{ name: AppTextKey; hue: number }>;

export function freeTagHue(used: readonly number[]): number {
  return (
    TAG_COLORS.find((color) => !used.includes(color.hue))?.hue ?? TAG_COLORS[used.length % TAG_COLORS.length]?.hue ?? 0
  );
}

export function emailKey(accountId: string, id: string): string {
  return `${accountId}\u001f${id}`;
}

export function hueOf(text: string): number {
  let hash = 0;
  for (const char of text) hash = (hash * 31 + char.charCodeAt(0)) % 360;
  return hash;
}

export function initials(name: string): string {
  return name
    .split(/\s+/u)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function senderName(person: { name: string; address: string }): string {
  return person.name.trim() || person.address;
}

export function shownMailboxId(overview: EmailOverview | null | undefined, chosen: string | null): string | null {
  const accounts = overview?.accounts ?? [];
  if (chosen !== null && accounts.some((entry) => entry.id === chosen)) return chosen;
  const preferred = overview?.defaultAccountId;
  if (preferred && accounts.some((entry) => entry.id === preferred)) return preferred;
  return accounts[0]?.id ?? null;
}

export function listedMailboxId(
  overview: EmailOverview | null | undefined,
  scope: { accountScope: string | null; allInboxes: boolean },
): string | null {
  if (scope.allInboxes && (overview?.accounts.length ?? 0) > 1) return null;
  return shownMailboxId(overview, scope.accountScope);
}

const GREETING = /^(hi|hello|hey|dear)\b[^.!?]*,$/iu;

export function paragraphsOf(text: string): string[] {
  return text
    .split(/\n\s*\n/u)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

export function snippetOf(text: string): string {
  return paragraphsOf(text)
    .filter((paragraph, index) => index > 0 || !GREETING.test(paragraph))
    .join(" ")
    .replace(/\s+/gu, " ");
}

const RECIPIENT_SEPARATORS = new Set([",", ";", "\n", "\r", "\t"]);

function splitRecipients(text: string): { text: string; comma: boolean }[] {
  const parts: { text: string; comma: boolean }[] = [];
  let part = "";
  let quoted = false;
  let angled = false;
  for (const char of text) {
    if (char === '"' && !angled) quoted = !quoted;
    else if (char === "<" && !quoted) angled = true;
    else if (char === ">" && !quoted) angled = false;
    if (!quoted && !angled && RECIPIENT_SEPARATORS.has(char)) {
      parts.push({ text: part, comma: char === "," });
      part = "";
    } else part += char;
  }
  parts.push({ text: part, comma: false });
  return parts;
}

function isNameBeforeAngled(part: { text: string; comma: boolean }, next: string | undefined): boolean {
  return part.comma && part.text.trim() !== "" && !part.text.includes("@") && next?.includes("<") === true;
}

function recipientParts(text: string): string[] {
  const split = splitRecipients(text);
  const parts: string[] = [];
  let name = "";
  for (const [index, part] of split.entries()) {
    if (isNameBeforeAngled(part, split[index + 1]?.text)) name += `${part.text},`;
    else {
      parts.push(name + part.text);
      name = "";
    }
  }
  return parts;
}

function mailtoAddress(value: string): string {
  const address = value.replace(/^mailto:/iu, "").split("?")[0] ?? "";
  try {
    return decodeURIComponent(address);
  } catch {
    return address;
  }
}

function bareRecipient(token: string): string {
  const trimmed = token.trim();
  const angled = (/<([^<>]*)>/u.exec(trimmed)?.[1] ?? trimmed).trim();
  const address = /^mailto:/iu.test(angled) ? mailtoAddress(angled) : angled;
  return address.replace(/^["']+|["']+$/gu, "").trim();
}

function recipientsOfPart(part: string): string[] {
  const trimmed = part.trim();
  if (trimmed === "") return [];
  if (/<[^<>]*>/u.test(trimmed)) return [bareRecipient(trimmed)];
  const words = trimmed.split(/\s+/u).map(bareRecipient).filter(Boolean);
  const addressWords = words.filter((word) => word.includes("@"));
  return addressWords.length === 0 ? [bareRecipient(trimmed)] : addressWords;
}

export function recipientsIn(text: string): string[] {
  return recipientParts(text).flatMap(recipientsOfPart);
}

export function typedRecipients(text: string): { done: string[]; rest: string } {
  const parts = recipientParts(text);
  const rest = parts.pop() ?? "";
  const done = parts.flatMap(recipientsOfPart);
  const word = bareRecipient(rest);
  if (/\s$/u.test(rest) && !rest.includes("<") && !rest.includes('"') && isEmailAddress(word))
    return { done: [...done, word], rest: "" };
  return { done, rest };
}

export function withRecipients(list: readonly string[], added: readonly string[]): string[] {
  const seen = new Set(list.map((address) => address.toLowerCase()));
  const next = [...list];
  for (const address of added) {
    const key = address.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    next.push(address);
  }
  return next;
}

export function recipientCount(lists: readonly (readonly string[])[]): number {
  return new Set(lists.flat().map((address) => address.trim().toLowerCase())).size;
}

export function sameName(left: string, right: string): boolean {
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}

export function samePlace(left: EmailPlace, right: EmailPlace): boolean {
  if (left.kind === "folder" && right.kind === "folder")
    return left.accountId === right.accountId && left.path === right.path;
  if (left.kind === "tag" && right.kind === "tag") return left.tagId === right.tagId;
  return left.kind === right.kind;
}

export function roleFolder(
  overview: EmailOverview,
  accountId: string,
  ...roles: EmailFolderRole[]
): EmailFolder | undefined {
  for (const role of roles) {
    const found = overview.folders.find((folder) => folder.accountId === accountId && folder.role === role);
    if (found) return found;
  }
  return undefined;
}

const PLACE_ROLES: Record<EmailSystemPlace, EmailFolderRole[]> = {
  inbox: ["inbox"],
  unread: ["inbox"],
  starred: ["flagged"],
  drafts: ["drafts"],
  sent: ["sent"],
  archive: ["archive", "all"],
};

const TAGGED_ROLES: ReadonlySet<EmailFolderRole | null> = new Set([null, "inbox", "archive"]);

function taggedSources(overview: EmailOverview, accountId: string): EmailFolder[] {
  const all = roleFolder(overview, accountId, "all");
  if (all?.selectable) return [all];
  return overview.folders.filter(
    (folder) => folder.accountId === accountId && folder.selectable && TAGGED_ROLES.has(folder.role),
  );
}

export function placeSources(overview: EmailOverview, place: EmailPlace): EmailFolder[] {
  if (place.kind === "folder") {
    const folder = overview.folders.find(
      (entry) => entry.accountId === place.accountId && entry.path === place.path && entry.selectable,
    );
    return folder ? [folder] : [];
  }
  const accounts = overview.accounts;
  if (place.kind === "tag") return accounts.flatMap((account) => taggedSources(overview, account.id));
  if (place.kind === "starred")
    return accounts.flatMap((account) => {
      const flagged = roleFolder(overview, account.id, "flagged");
      return flagged?.selectable ? [flagged] : taggedSources(overview, account.id);
    });
  if (place.kind === "drafts")
    return accounts.flatMap((account) => {
      const drafts = emailDraftsFolder(overview.folders, account.id);
      return drafts ? [drafts] : [];
    });
  const roles = PLACE_ROLES[place.kind];
  return accounts.flatMap((account) => {
    const found = roleFolder(overview, account.id, ...roles);
    return found?.selectable ? [found] : [];
  });
}

export function placeMatches(place: EmailPlace, item: EmailListItem, kept: string | null): boolean {
  if (place.kind === "unread") return item.unread || item.key === kept;
  if (place.kind === "starred") return item.starred;
  if (place.kind === "tag") return item.tagIds.includes(place.tagId);
  return true;
}

export function filterMatches(filter: EmailFilter, item: EmailListItem, kept: string | null): boolean {
  if (filter === "unread") return item.unread || item.key === kept;
  if (filter === "attachments") return item.attachments;
  return true;
}

export function accountById(overview: EmailOverview | null, accountId: string): EmailAccount | undefined {
  return overview?.accounts.find((account) => account.id === accountId);
}

export function ruleOf(overview: EmailOverview | null, accountId: string, address: string): EmailRule | undefined {
  const lower = address.toLowerCase();
  return overview?.rules.find((rule) => rule.accountId === accountId && rule.address.toLowerCase() === lower);
}

const NAME_ORDER = new Intl.Collator();

function rankOf(order: readonly string[]): ReadonlyMap<string, number> {
  return new Map(order.map((id, index) => [id, index]));
}

function inOrder<T>(
  items: readonly T[],
  rank: ReadonlyMap<string, number>,
  key: (item: T) => string,
  name: (item: T) => string,
) {
  return items
    .map((item) => ({ item, place: rank.get(key(item)) ?? Number.MAX_SAFE_INTEGER, name: name(item) }))
    .sort((left, right) =>
      left.place === right.place ? NAME_ORDER.compare(left.name, right.name) : left.place - right.place,
    )
    .map((entry) => entry.item);
}

export function sortedTags(overview: EmailOverview | null): EmailTag[] {
  return inOrder(
    overview?.tags ?? [],
    rankOf(overview?.order?.tags ?? []),
    (tag) => tag.id,
    (tag) => tag.name,
  );
}

export function movedTo<T>(items: readonly T[], item: T, index: number): T[] {
  const rest = items.filter((entry) => entry !== item);
  rest.splice(Math.max(0, Math.min(index, rest.length)), 0, item);
  return rest;
}

export interface EmailFolderEntry {
  folder: EmailFolder;
  parent: string | null;
  depth: number;
}

export function folderTree(overview: EmailOverview | null, accountId: string, withDrafts: boolean): EmailFolderEntry[] {
  const folders = (overview?.folders ?? []).filter((folder) => folder.accountId === accountId);
  const byPath = new Map(folders.map((folder) => [folder.path, folder]));
  const drafts = withDrafts ? emailDraftsFolder(folders, accountId)?.path : undefined;
  const custom = folders.filter((folder) => folder.role === null && folder.path !== drafts);
  const shown = new Set<string>();
  for (const folder of custom) {
    if (!folder.selectable) continue;
    let current: EmailFolder | undefined = folder;
    while (current && current.role === null && !shown.has(current.path)) {
      shown.add(current.path);
      current = current.parentPath === null ? undefined : byPath.get(current.parentPath);
    }
  }
  const parentOf = (folder: EmailFolder): string | null => {
    let path = folder.parentPath;
    while (path !== null) {
      if (shown.has(path)) return path;
      path = byPath.get(path)?.parentPath ?? null;
    }
    return null;
  };
  const rank = rankOf(
    (overview?.order?.folders ?? []).filter((place) => place.accountId === accountId).map((place) => place.path),
  );
  const groups = new Map<string | null, EmailFolder[]>();
  for (const folder of custom) {
    if (!shown.has(folder.path)) continue;
    const parent = parentOf(folder);
    const group = groups.get(parent);
    if (group) group.push(folder);
    else groups.set(parent, [folder]);
  }
  const list: EmailFolderEntry[] = [];
  const walk = (parent: string | null, depth: number) => {
    const children = inOrder(
      groups.get(parent) ?? [],
      rank,
      (folder) => folder.path,
      (folder) => folder.name,
    );
    for (const folder of children) {
      list.push({ folder, parent, depth });
      walk(folder.path, depth + 1);
    }
  };
  walk(null, 0);
  return list;
}

export interface EmailFolderIndex {
  list: readonly EmailFolderEntry[];
  children: ReadonlyMap<string | null, readonly EmailFolderEntry[]>;
}

export function folderIndex(list: readonly EmailFolderEntry[]): EmailFolderIndex {
  const children = new Map<string | null, EmailFolderEntry[]>();
  for (const entry of list) {
    const group = children.get(entry.parent);
    if (group) group.push(entry);
    else children.set(entry.parent, [entry]);
  }
  return { list, children };
}

export function folderDelimiter(overview: EmailOverview | null, accountId: string): string {
  for (const folder of overview?.folders ?? []) {
    const parent = folder.parentPath;
    if (folder.accountId !== accountId || parent === null) continue;
    if (!folder.path.startsWith(parent) || !folder.path.endsWith(folder.name)) continue;
    const between = folder.path.slice(parent.length, folder.path.length - folder.name.length);
    if (between.length === 1) return between;
  }
  return "";
}

export function folderLabel(overview: EmailOverview | null, accountId: string, path: string): string {
  const folders = overview?.folders ?? [];
  const names: string[] = [];
  let current = folders.find((folder) => folder.accountId === accountId && folder.path === path);
  while (current) {
    if (current.role === null || current.role === "inbox") names.unshift(current.name);
    const parent: string | null = current.parentPath;
    current =
      parent === null ? undefined : folders.find((folder) => folder.accountId === accountId && folder.path === parent);
  }
  return names.join(" / ");
}

export const EMAIL_PROVIDER_NAMES: Readonly<Record<string, string>> = {
  gmail: "Gmail",
  icloud: "iCloud",
  yahoo: "Yahoo",
  aol: "AOL",
  fastmail: "Fastmail",
  zoho: "Zoho",
  gmx: "GMX",
  outlook: "Outlook",
  proton: "Proton",
  privateemail: "Private Email",
};

const REPLY_PREFIX = /^re:\s/iu;

export function defaultSignatureId(library: EmailTemplateLibrary, accountId: string): string | null {
  const id = library.defaults.find((entry) => entry.accountId === accountId)?.signatureId ?? null;
  return library.signatures.some((signature) => signature.id === id) ? id : null;
}

export function signatureText(library: EmailTemplateLibrary, id: string | null): string {
  return library.signatures.find((signature) => signature.id === id)?.text ?? "";
}

export function withSignature(text: string, signature: string): string {
  const trimmed = signature.trim();
  return trimmed === "" ? text : `${text}\n\n-- \n${trimmed}`;
}

export function resignedText(text: string, before: string, after: string, blank: boolean): string | null {
  if (before.trim() === "") return blank ? withSignature(text, after) : null;
  const tail = withSignature("", before);
  return text.endsWith(tail) ? withSignature(text.slice(0, -tail.length), after) : null;
}

export function withoutSignature(text: string, signature: string): string {
  const tail = withSignature("", signature);
  return signature.trim() !== "" && text.endsWith(tail) ? text.slice(0, -tail.length) : text;
}

const SIGNATURE_LINE = /^--[ \t]*$/u;

export function bodyBeforeSignature(text: string): string {
  const lines = text.split("\n");
  const delimiter = lines.findLastIndex((line) => SIGNATURE_LINE.test(line));
  return delimiter === -1 ? text : lines.slice(0, delimiter).join("\n");
}

export function restoredDraftText(restored: string, newer: string): string {
  const newerBody = bodyBeforeSignature(newer).trim();
  if (newerBody === "") return restored;
  const restoredBody = bodyBeforeSignature(restored).trimEnd();
  if (restoredBody.trim() === "" || restoredBody.trim() === newerBody) return newer;
  return `${restoredBody}\n\n${newer.trimStart()}`;
}

export function restoredDraftList<T>(restored: readonly T[], newer: readonly T[], id: (item: T) => string): T[] {
  const seen = new Set(restored.map(id));
  return [...restored, ...newer.filter((item) => !seen.has(id(item)))];
}

export interface EmailChosenTemplate {
  key: string;
  style: EmailTemplateStyle;
}

export function replySubject(subject: string): string {
  return REPLY_PREFIX.test(subject) ? subject : `Re: ${subject}`;
}

export interface EmailPdfPreview {
  url: string;
  release(): void;
}

export interface EmailThreadFile {
  pdf: boolean;
  key: string;
  ref: EmailMessageRef;
  part: string;
  name: string;
  size: number;
}

export function threadFiles(messages: readonly EmailMessage[]): EmailThreadFile[] {
  const files = new Map<string, EmailThreadFile>();
  for (const message of [...messages].reverse())
    for (const file of message.attachments) {
      const part = file.part ?? "";
      const key = `${message.ref.folderPath}\u001f${message.ref.uid}\u001f${part}\u001f${file.name}`;
      const same = file.name === "" ? key : `${file.name}\u001f${file.size}`;
      if (files.has(same)) continue;
      const pdf = /^application\/pdf(?:;|$)/iu.test(file.type) || /\.pdf$/iu.test(file.name);
      files.set(same, { key, ref: message.ref, part, name: file.name, size: file.size, pdf });
    }
  return [...files.values()].reverse();
}

export function addressesOf(account: { address: string; aliases: readonly string[] }): string[] {
  return [account.address, ...account.aliases];
}

export function isDraftsFolder(overview: EmailOverview | null, accountId: string, path: string): boolean {
  return overview !== null && emailDraftsFolder(overview.folders, accountId)?.path === path;
}

export function sentMessages(messages: readonly EmailMessage[]): EmailMessage[] {
  return messages.filter((message) => message.draft !== true);
}

export function newestDraft(messages: readonly EmailMessage[]): EmailMessage | undefined {
  return messages.findLast((message) => message.draft === true);
}

export function editableDraft(message: EmailMessage | undefined): EmailMessage | undefined {
  return message && message.attachments.length === 0 && !message.truncated ? message : undefined;
}

export function validAddresses(list: readonly string[]): string[] {
  return list.filter((part) => isEmailAddress(part));
}

export function replyTarget(item: EmailListItem, messages: readonly EmailMessage[]) {
  const incoming = [...messages].reverse().find((message) => !message.outgoing);
  const last = messages.at(-1);
  return {
    to: incoming ? emailReplyRecipient(incoming) : item.from,
    subject: replySubject(last?.subject ?? item.subject),
    replyTo: last?.ref ?? item.refs.at(-1) ?? null,
  };
}

import { type AgentProviderRef, isAgentProviderRef } from "./agent-providers";
import { isAgentModel } from "./ipc-agent-identity";
import { integerInRange, isBoundedString, isIdentifier } from "./ipc-bounded-values";
import { type DynamicRecord, isBoolean, isDynamicRecord, isOneOf } from "./runtime-values";

export const EMAIL_LIMITS = {
  address: 320,
  name: 200,
  host: 253,
  username: 320,
  password: 1_024,
  accounts: 10,
  aliases: 50,
  folders: 1_000,
  folderPath: 1_000,
  folderName: 200,
  subject: 1_000,
  preview: 300,
  text: 200_000,
  html: 300_000,
  inlinePictures: 50,
  inlinePictureBytes: 5 * 1024 * 1024,
  contentId: 255,
  dictation: 20_000,
  instruction: 2_000,
  suggestions: 3,
  suggestThread: 12,
  suggestionLabel: 80,
  page: 100,
  threadMessages: 100,
  recipients: 100,
  sendRecipients: 50,
  attachments: 100,
  sendFiles: 10,
  sendBytes: 25 * 1024 * 1024,
  fileBytes: 100 * 1024 * 1024,
  part: 64,
  fileName: 255,
  mimeType: 255,
  tags: 100,
  tagName: 40,
  rules: 1_000,
  query: 200,
  refs: 200,
  url: 2_000,
  messageId: 1_000,
  hue: 359,
  icon: 32,
  port: 65_535,
  uid: 4_294_967_295,
} as const;

export const EMAIL_FOLDER_NAME_WILDCARDS = ["%", "*"] as const;
const FOLDER_NAME_CONTROL = /[\r\n\0]/u;

export function emailFolderNameAllowed(name: string, delimiter: string): boolean {
  if (FOLDER_NAME_CONTROL.test(name)) return false;
  if (EMAIL_FOLDER_NAME_WILDCARDS.some((wildcard) => name.includes(wildcard))) return false;
  return delimiter === "" || !name.includes(delimiter);
}

export const EMAIL_SECURITY = ["tls", "starttls"] as const;
export type EmailSecurity = (typeof EMAIL_SECURITY)[number];

export const EMAIL_AUTH_KINDS = ["password", "app-password", "oauth-only"] as const;
export type EmailAuthKind = (typeof EMAIL_AUTH_KINDS)[number];

export const EMAIL_ERROR_CODES = [
  "auth",
  "app-password",
  "oauth-only",
  "network",
  "tls",
  "timeout",
  "server",
  "keywords",
  "duplicate",
  "limit",
  "missing",
  "too-large",
  "files-gone",
] as const;
export type EmailErrorCode = (typeof EMAIL_ERROR_CODES)[number];

export const EMAIL_ACCOUNT_STATES = ["ok", "error"] as const;
export type EmailAccountState = (typeof EMAIL_ACCOUNT_STATES)[number];

export const EMAIL_FOLDER_ROLES = ["inbox", "sent", "drafts", "archive", "trash", "junk", "all", "flagged"] as const;
export type EmailFolderRole = (typeof EMAIL_FOLDER_ROLES)[number];

export interface EmailServer {
  host: string;
  port: number;
  security: EmailSecurity;
}

export interface EmailAccount {
  id: string;
  address: string;
  name: string;
  hue: number;
  username: string;
  imap: EmailServer;
  smtp: EmailServer;
  providerId: string | null;
  savesSent: boolean;
  aliases: string[];
  catchAll: boolean;
  state: EmailAccountState;
  errorCode: EmailErrorCode | null;
}

export interface EmailFolder {
  accountId: string;
  path: string;
  name: string;
  parentPath: string | null;
  role: EmailFolderRole | null;
  unread: number;
  total: number;
  selectable: boolean;
  icon: string | null;
}

export interface EmailFolderIcon {
  accountId: string;
  path: string;
  icon: string;
}

export interface EmailTag {
  id: string;
  name: string;
  hue: number;
}

export interface EmailRule {
  accountId: string;
  address: string;
  folderPath: string;
}

export interface EmailDomainRule {
  accountId: string;
  domain: string;
  folderPath: string;
}

export interface EmailSettings {
  enabled: boolean;
}

export const DEFAULT_EMAIL_SETTINGS: EmailSettings = { enabled: false };

export interface EmailFolderPlace {
  accountId: string;
  path: string;
}

export interface EmailOrder {
  tags: string[];
  folders: EmailFolderPlace[];
}

export interface EmailSyncStatus {
  accountId: string;
  loaded: number;
  total: number;
  retryAt: string | null;
}

export interface EmailOverview {
  accounts: EmailAccount[];
  defaultAccountId?: string | null;
  folders: EmailFolder[];
  tags: EmailTag[];
  rules: EmailRule[];
  domainRules?: EmailDomainRule[];
  order?: EmailOrder;
  sync?: EmailSyncStatus[];
}

export interface EmailPerson {
  name: string;
  address: string;
}

export interface EmailMessageRef {
  folderPath: string;
  uid: number;
}

export interface EmailThreadSummary {
  id: string;
  accountId: string;
  folderPath: string;
  subject: string;
  from: EmailPerson;
  preview: string;
  at: string;
  unread: boolean;
  starred: boolean;
  attachments: boolean;
  noReply: boolean;
  tagIds: string[];
  count: number;
  refs: EmailMessageRef[];
}

export interface EmailListInput {
  accountId: string;
  folderPath: string;
  query?: string;
  before?: number;
  tagId?: string;
  flag?: EmailListFlag;
}

export const EMAIL_LIST_FLAGS = ["starred", "unread"] as const;
export type EmailListFlag = (typeof EMAIL_LIST_FLAGS)[number];

function isEmailListFlag(value: unknown): value is EmailListFlag {
  return EMAIL_LIST_FLAGS.some((flag) => flag === value);
}

export interface EmailListPage {
  threads: EmailThreadSummary[];
  next: number | null;
  unsearchable?: true;
}

export interface EmailThreadInput {
  accountId: string;
  refs: EmailMessageRef[];
  drafts?: boolean;
}

export interface EmailMessageLinkInput {
  accountId: string;
  ref: EmailMessageRef;
}

export interface EmailMessageLinkResult {
  messageId: string | null;
}

export interface EmailLocateInput {
  accountId: string;
  messageId: string;
}

export interface EmailLocateResult {
  thread: EmailThreadSummary | null;
}

export interface EmailAttachment {
  name: string;
  size: number;
  type: string;
  part?: string;
}

export interface EmailAttachmentInput {
  accountId: string;
  ref: EmailMessageRef;
  part: string;
}

export interface EmailInlinePart {
  contentId: string;
  part: string;
  size: number;
}

export const EMAIL_INLINE_PICTURE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp", "image/bmp"] as const;
export type EmailInlinePictureType = (typeof EMAIL_INLINE_PICTURE_TYPES)[number];

export interface EmailInlinePicture {
  type: EmailInlinePictureType;
  data: string;
}

export interface EmailMessage {
  ref: EmailMessageRef;
  from: EmailPerson;
  replyTo?: EmailPerson[];
  to: EmailPerson[];
  cc: EmailPerson[];
  bcc?: EmailPerson[];
  subject: string;
  at: string;
  text: string;
  truncated: boolean;
  unread: boolean;
  starred: boolean;
  outgoing: boolean;
  attachments: EmailAttachment[];
  html?: string;
  inline?: EmailInlinePart[];
  template?: EmailTemplateStyle;
  draft?: boolean;
}

export interface EmailThread {
  messages: EmailMessage[];
}

export interface EmailDetectInput {
  address: string;
}

export interface EmailDetectResult {
  providerId: string | null;
  auth: EmailAuthKind;
  imap: EmailServer | null;
  smtp: EmailServer | null;
  helpUrl: string | null;
}

export interface EmailAccountInput {
  address: string;
  name: string;
  username: string;
  password: string;
  imap: EmailServer;
  smtp: EmailServer;
}

export interface EmailAccountPatch {
  accountId: string;
  name?: string;
  hue?: number;
  username?: string;
  password?: string;
  imap?: EmailServer;
  smtp?: EmailServer;
  aliases?: string[];
  catchAll?: boolean;
}

export interface EmailAccountRef {
  accountId: string;
}

export type EmailAccountResult = { ok: true; account: EmailAccount } | { ok: false; error: EmailErrorCode };

export type EmailChange =
  | { kind: "flags"; accountId: string; refs: EmailMessageRef[]; seen?: boolean; flagged?: boolean }
  | { kind: "tags"; accountId: string; refs: EmailMessageRef[]; add: string[]; remove: string[] }
  | { kind: "move"; accountId: string; refs: EmailMessageRef[]; to: string }
  | { kind: "archive"; accountId: string; refs: EmailMessageRef[] }
  | { kind: "trash"; accountId: string; refs: EmailMessageRef[] }
  | { kind: "folder-create"; accountId: string; parentPath: string | null; name: string }
  | { kind: "folder-rename"; accountId: string; path: string; name: string }
  | { kind: "folder-delete"; accountId: string; path: string }
  | { kind: "folder-icon"; accountId: string; path: string; icon: string | null }
  | { kind: "folder-read"; accountId: string; path: string }
  | { kind: "tag-create"; name: string; hue: number }
  | { kind: "tag-update"; tagId: string; name?: string; hue?: number }
  | { kind: "tag-delete"; tagId: string }
  | { kind: "tag-order"; tagIds: string[] }
  | { kind: "folder-order"; accountId: string; paths: string[] }
  | { kind: "rule-set"; accountId: string; address: string; folderPath: string | null }
  | { kind: "domain-rule-set"; accountId: string; domain: string; folderPath: string | null }
  | { kind: "default-account"; accountId: string | null };

export type EmailChangeKind = EmailChange["kind"];

export type EmailApplyResult =
  | { ok: true; id: string | null; refs: EmailMessageRef[] }
  | { ok: false; error: EmailErrorCode };

export const EMAIL_TEMPLATE_DESIGNS = ["banner", "card", "letter", "editorial"] as const;
export type EmailTemplateDesign = (typeof EMAIL_TEMPLATE_DESIGNS)[number];

export const EMAIL_PICTURE_TYPES = ["image/png", "image/jpeg", "image/gif"] as const;
export type EmailPictureType = (typeof EMAIL_PICTURE_TYPES)[number];

export const EMAIL_TEMPLATE_LIMITS = {
  templates: 100,
  name: 100,
  signatures: 50,
  signature: 2_000,
  pictureBytes: 700_000,
  pictureSide: 10_000,
  unusedPictures: 20,
  libraryBytes: 1_000_000,
} as const;

export const EMAIL_SIGNATURE_CARD_LIMITS = {
  field: 200,
  lines: 6,
  links: 4,
  url: 2_000,
} as const;

export const EMAIL_TEMPLATE_DEFAULT_COLOR = "#7c5cbf";

export interface EmailTemplatePicture {
  id: string;
  width: number;
  height: number;
}

export interface EmailTemplateStyle {
  design: EmailTemplateDesign;
  color: string;
  logo: EmailTemplatePicture | null;
  picture: EmailTemplatePicture | null;
}

export interface EmailTemplateInput extends EmailTemplateStyle {
  id: string | null;
  name: string;
  subject: string;
  text: string;
}

export interface EmailTemplate extends EmailTemplateStyle {
  id: string;
  name: string;
  subject: string;
  text: string;
  updatedAt: number;
}

export interface EmailSignatureInput {
  id: string | null;
  name: string;
  text: string;
}

export interface EmailSignature {
  id: string;
  name: string;
  text: string;
  updatedAt: number;
}

export interface EmailSignatureLink {
  label: string;
  url: string;
}

export interface EmailSignatureCard {
  color: string;
  logo: EmailTemplatePicture | null;
  fullName: string;
  jobTitle: string;
  lines: string[];
  links: EmailSignatureLink[];
}

export interface EmailSignatureCardInput {
  id: string | null;
  name: string;
  card: EmailSignatureCard;
}

export interface EmailSignatureCardEntry {
  signatureId: string;
  card: EmailSignatureCard;
}

export interface EmailSignatureCardList {
  cards: EmailSignatureCardEntry[];
}

export interface EmailSignatureDefault {
  accountId: string;
  signatureId: string | null;
}

export interface EmailTemplateLibrary {
  templates: EmailTemplate[];
  signatures: EmailSignature[];
  defaults: EmailSignatureDefault[];
}

export interface EmailTemplateRef {
  id: string;
}

export type EmailSaveResult = { ok: true } | { ok: false; error: EmailErrorCode };

export type EmailTemplateResult = { ok: true; template: EmailTemplate } | { ok: false; error: EmailErrorCode };

export type EmailSignatureResult = { ok: true; signature: EmailSignature } | { ok: false; error: EmailErrorCode };

export interface EmailPictureUpload {
  type: EmailPictureType;
  data: string;
}

export const EMAIL_PICTURE_ERROR = "picture";

export type EmailPictureResult =
  | { ok: true; picture: EmailTemplatePicture }
  | { ok: false; error: EmailErrorCode | typeof EMAIL_PICTURE_ERROR };

export type EmailPictureData =
  | { ok: true; type: EmailPictureType; data: string }
  | { ok: false; error: EmailErrorCode };

export const EMAIL_EMPTY_TEMPLATE_LIBRARY: EmailTemplateLibrary = { templates: [], signatures: [], defaults: [] };

export interface EmailSendInput {
  accountId: string;
  from: string;
  to: string[];
  cc: string[];
  bcc?: string[];
  subject: string;
  text: string;
  replyTo: EmailMessageRef | null;
  template?: EmailTemplateStyle;
  signature?: string;
  attachments?: string[];
  draft?: EmailMessageRef;
}

export type EmailSendResult = { ok: true } | { ok: false; error: EmailErrorCode };

const EMAIL_DRAFT_FOLDER_NAMES: readonly string[] = ["drafts", "draft"];

function isTopLevelFolder(folder: EmailFolder): boolean {
  return folder.parentPath === null || folder.parentPath.toUpperCase() === "INBOX";
}

export function emailDraftsFolder(folders: readonly EmailFolder[], accountId: string): EmailFolder | undefined {
  const own = folders.filter((folder) => folder.accountId === accountId && folder.selectable);
  return (
    own.find((folder) => folder.role === "drafts") ??
    own.find((folder) => isTopLevelFolder(folder) && EMAIL_DRAFT_FOLDER_NAMES.includes(folder.name.toLowerCase()))
  );
}

export interface EmailDraftInput {
  accountId: string;
  from: string;
  to: string[];
  cc: string[];
  bcc?: string[];
  subject: string;
  text: string;
  replyTo: EmailMessageRef | null;
  replaces: EmailMessageRef | null;
}

export type EmailDraftResult = { ok: true; ref: EmailMessageRef } | { ok: false; error: EmailErrorCode };

export interface EmailDraftRef {
  accountId: string;
  ref: EmailMessageRef;
}

export interface EmailEnhanceInput {
  text: string;
  provider: AgentProviderRef | null;
  model: string | null;
}

export interface EmailEnhanceResult {
  text: string;
}

export const EMAIL_REWRITES = ["improve", "shorter", "friendlier", "formal", "custom"] as const;

export type EmailRewrite = (typeof EMAIL_REWRITES)[number];

export interface EmailSuggestInput {
  accountId: string;
  refs: EmailMessageRef[];
  from: string;
  instruction: string;
  draft: string;
  rewrite: EmailRewrite | null;
  provider: AgentProviderRef | null;
  model: string | null;
}

export interface EmailSuggestedReply {
  label: string;
  text: string;
}

export interface EmailSuggestResult {
  replies: EmailSuggestedReply[];
}

export const EMAIL_EMPTY_OVERVIEW: EmailOverview = { accounts: [], folders: [], tags: [], rules: [] };

const ADDRESS_PATTERN = /^[^\s@<>()",;:\\[\]]+@[^\s@<>()",;:\\[\]]+\.[^\s@<>()",;:\\[\]]+$/u;
const DOMAIN_PATTERN = /^[^\s@<>()",;:\\[\]]+\.[^\s@<>()",;:\\[\]]+$/u;
const HOST_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9.-]{0,251}[A-Za-z0-9])?$/u;
const HELP_URL_PATTERN = /^https:\/\/[^\s]+$/u;

function hasOnly(value: DynamicRecord, keys: readonly string[]): boolean {
  return Object.keys(value).every((key) => keys.includes(key));
}

function isNullable<T>(value: unknown, guard: (value: unknown) => value is T): value is T | null {
  return value === null || guard(value);
}

function isOptional<T>(value: unknown, guard: (value: unknown) => value is T): value is T | undefined {
  return value === undefined || guard(value);
}

function isListOf<T>(value: unknown, maximum: number, guard: (value: unknown) => value is T): value is T[] {
  return Array.isArray(value) && value.length <= maximum && value.every(guard);
}

function isCount(value: unknown): value is number {
  return integerInRange(value, 0, Number.MAX_SAFE_INTEGER);
}

function isFilledText(value: unknown, maximum: number): value is string {
  return isBoundedString(value, maximum) && value.trim().length > 0;
}

export function isEmailAddress(value: unknown): value is string {
  return isBoundedString(value, EMAIL_LIMITS.address) && ADDRESS_PATTERN.test(value);
}

export function isEmailDomain(value: unknown): value is string {
  return isBoundedString(value, EMAIL_LIMITS.address) && DOMAIN_PATTERN.test(value);
}

export function emailDomainCovers(domain: string, address: string): boolean {
  const own = emailDomainOf(address);
  const wanted = domain.toLowerCase();
  return own === wanted || own.endsWith(`.${wanted}`);
}

export function isEmailHue(value: unknown): value is number {
  return integerInRange(value, 0, EMAIL_LIMITS.hue);
}

function isFolderPath(value: unknown): value is string {
  return isFilledText(value, EMAIL_LIMITS.folderPath);
}

function isTimestamp(value: unknown): value is string {
  return isBoundedString(value, 64) && !Number.isNaN(Date.parse(value));
}

export function isEmailServer(value: unknown): value is EmailServer {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["host", "port", "security"]) &&
    isBoundedString(value.host, EMAIL_LIMITS.host) &&
    HOST_PATTERN.test(value.host) &&
    integerInRange(value.port, 1, EMAIL_LIMITS.port) &&
    isOneOf(EMAIL_SECURITY, value.security)
  );
}

export function isEmailAliasList(value: unknown): value is string[] {
  if (!isListOf(value, EMAIL_LIMITS.aliases, isEmailAddress)) return false;
  return new Set(value.map((address) => address.toLowerCase())).size === value.length;
}

export function emailDomainOf(address: string): string {
  return address.slice(address.lastIndexOf("@") + 1).toLowerCase();
}

export interface EmailOwner {
  address: string;
  aliases: readonly string[];
  catchAll: boolean;
}

export function ownsEmailAddress(owner: EmailOwner, address: string): boolean {
  const key = address.trim().toLowerCase();
  if (!isEmailAddress(key)) return false;
  return [owner.address, ...owner.aliases].some((own) => own.toLowerCase() === key);
}

export function canSendFromEmailAddress(owner: EmailOwner, address: string): boolean {
  if (ownsEmailAddress(owner, address)) return true;
  const key = address.trim().toLowerCase();
  return owner.catchAll && isEmailAddress(key) && emailDomainOf(key) === emailDomainOf(owner.address);
}

function ownAddressIn(
  owner: EmailOwner,
  people: readonly EmailPerson[],
  owns: (owner: EmailOwner, address: string) => boolean,
): string | undefined {
  const person = people.find((candidate) => owns(owner, candidate.address));
  if (!person) return undefined;
  const key = person.address.toLowerCase();
  return [owner.address, ...owner.aliases].find((address) => address.toLowerCase() === key) ?? person.address;
}

function replyFromWith(
  owner: EmailOwner,
  messages: readonly EmailMessage[],
  owns: (owner: EmailOwner, address: string) => boolean,
): string | undefined {
  for (const message of [...messages].reverse()) {
    const people = message.outgoing ? [message.from] : [...message.to, ...message.cc];
    const match = ownAddressIn(owner, people, owns);
    if (match) return match;
  }
  return undefined;
}

export function emailReplyFrom(owner: EmailOwner, messages: readonly EmailMessage[]): string {
  return (
    replyFromWith(owner, messages, ownsEmailAddress) ??
    replyFromWith(owner, messages, canSendFromEmailAddress) ??
    owner.address
  );
}

export function emailReplyRecipient(message: Pick<EmailMessage, "from" | "replyTo">): EmailPerson {
  return message.replyTo?.find((person) => isEmailAddress(person.address)) ?? message.from;
}

export function emailReplyAllAddresses(
  owner: EmailOwner,
  messages: readonly EmailMessage[],
  skip: readonly string[],
): string[] {
  const source = [...messages].reverse().find((message) => !message.outgoing) ?? messages.at(-1);
  if (!source) return [];
  const seen = new Set(skip.map((address) => address.trim().toLowerCase()));
  const addresses: string[] = [];
  for (const person of [...source.to, ...source.cc]) {
    const key = person.address.trim().toLowerCase();
    if (seen.has(key) || !isEmailAddress(key) || ownsEmailAddress(owner, key)) continue;
    seen.add(key);
    addresses.push(person.address.trim());
  }
  return addresses.slice(0, EMAIL_LIMITS.recipients);
}

function isErrorCode(value: unknown): value is EmailErrorCode {
  return isOneOf(EMAIL_ERROR_CODES, value);
}

export function isEmailAccount(value: unknown): value is EmailAccount {
  return (
    isDynamicRecord(value) &&
    isIdentifier(value.id) &&
    isEmailAddress(value.address) &&
    isBoundedString(value.name, EMAIL_LIMITS.name) &&
    isEmailHue(value.hue) &&
    isFilledText(value.username, EMAIL_LIMITS.username) &&
    isEmailServer(value.imap) &&
    isEmailServer(value.smtp) &&
    isNullable(value.providerId, isIdentifier) &&
    isBoolean(value.savesSent) &&
    isEmailAliasList(value.aliases) &&
    isBoolean(value.catchAll) &&
    isOneOf(EMAIL_ACCOUNT_STATES, value.state) &&
    isNullable(value.errorCode, isErrorCode)
  );
}

export function isEmailFolder(value: unknown): value is EmailFolder {
  return (
    isDynamicRecord(value) &&
    isIdentifier(value.accountId) &&
    isFolderPath(value.path) &&
    isBoundedString(value.name, EMAIL_LIMITS.folderName) &&
    isNullable(value.parentPath, isFolderPath) &&
    isNullable(value.role, (role): role is EmailFolderRole => isOneOf(EMAIL_FOLDER_ROLES, role)) &&
    isCount(value.unread) &&
    isCount(value.total) &&
    isBoolean(value.selectable) &&
    isNullable(value.icon, isEmailIcon)
  );
}

const EMOJI_PATTERN = /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20E3/u;

export function isEmailIcon(value: unknown): value is string {
  return isBoundedString(value, EMAIL_LIMITS.icon) && !/\s/u.test(value) && EMOJI_PATTERN.test(value);
}

export function isEmailFolderIcon(value: unknown): value is EmailFolderIcon {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["accountId", "path", "icon"]) &&
    isIdentifier(value.accountId) &&
    isFolderPath(value.path) &&
    isEmailIcon(value.icon)
  );
}

export function isEmailTag(value: unknown): value is EmailTag {
  return (
    isDynamicRecord(value) &&
    isIdentifier(value.id) &&
    isFilledText(value.name, EMAIL_LIMITS.tagName) &&
    isEmailHue(value.hue)
  );
}

export function isEmailRule(value: unknown): value is EmailRule {
  return (
    isDynamicRecord(value) &&
    isIdentifier(value.accountId) &&
    isEmailAddress(value.address) &&
    isFolderPath(value.folderPath)
  );
}

export function isEmailDomainRule(value: unknown): value is EmailDomainRule {
  return (
    isDynamicRecord(value) &&
    isIdentifier(value.accountId) &&
    isEmailDomain(value.domain) &&
    isFolderPath(value.folderPath)
  );
}

function isEmailDomainRuleList(value: unknown): value is EmailDomainRule[] {
  return isListOf(value, EMAIL_LIMITS.rules, isEmailDomainRule);
}

export function isEmailSettings(value: unknown): value is EmailSettings {
  return isDynamicRecord(value) && hasOnly(value, ["enabled"]) && isBoolean(value.enabled);
}

function isFolderPaths(value: unknown): value is string[] {
  return isListOf(value, EMAIL_LIMITS.folders, isFolderPath) && new Set(value).size === value.length;
}

export function isEmailFolderPlace(value: unknown): value is EmailFolderPlace {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["accountId", "path"]) &&
    isIdentifier(value.accountId) &&
    isFolderPath(value.path)
  );
}

export function isEmailOrder(value: unknown): value is EmailOrder {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["tags", "folders"]) &&
    isTagIds(value.tags) &&
    isListOf(value.folders, EMAIL_LIMITS.folders * EMAIL_LIMITS.accounts, isEmailFolderPlace)
  );
}

export function isEmailSyncStatus(value: unknown): value is EmailSyncStatus {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["accountId", "loaded", "total", "retryAt"]) &&
    isIdentifier(value.accountId) &&
    isCount(value.loaded) &&
    isCount(value.total) &&
    value.loaded <= value.total &&
    isNullable(value.retryAt, isTimestamp)
  );
}

export function isEmailSyncStatusList(value: unknown): value is EmailSyncStatus[] {
  return isListOf(value, EMAIL_LIMITS.accounts, isEmailSyncStatus);
}

export function isEmailOverview(value: unknown): value is EmailOverview {
  return (
    isDynamicRecord(value) &&
    isListOf(value.accounts, EMAIL_LIMITS.accounts, isEmailAccount) &&
    isOptional(value.defaultAccountId, (entry) => isNullable(entry, isIdentifier)) &&
    isListOf(value.folders, EMAIL_LIMITS.folders * EMAIL_LIMITS.accounts, isEmailFolder) &&
    isListOf(value.tags, EMAIL_LIMITS.tags, isEmailTag) &&
    isListOf(value.rules, EMAIL_LIMITS.rules, isEmailRule) &&
    isOptional(value.domainRules, isEmailDomainRuleList) &&
    isOptional(value.order, isEmailOrder) &&
    isOptional(value.sync, isEmailSyncStatusList)
  );
}

function isPerson(value: unknown): value is EmailPerson {
  return (
    isDynamicRecord(value) &&
    isBoundedString(value.name, EMAIL_LIMITS.name) &&
    isBoundedString(value.address, EMAIL_LIMITS.address)
  );
}

export function isEmailMessageRef(value: unknown): value is EmailMessageRef {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["folderPath", "uid"]) &&
    isFolderPath(value.folderPath) &&
    integerInRange(value.uid, 1, EMAIL_LIMITS.uid)
  );
}

function isRefs(value: unknown): value is EmailMessageRef[] {
  return isListOf(value, EMAIL_LIMITS.refs, isEmailMessageRef);
}

function isFilledRefs(value: unknown): value is EmailMessageRef[] {
  return isRefs(value) && value.length > 0;
}

function isThreadSummary(value: unknown): value is EmailThreadSummary {
  return (
    isDynamicRecord(value) &&
    isIdentifier(value.id) &&
    isIdentifier(value.accountId) &&
    isFolderPath(value.folderPath) &&
    isBoundedString(value.subject, EMAIL_LIMITS.subject) &&
    isPerson(value.from) &&
    isBoundedString(value.preview, EMAIL_LIMITS.preview) &&
    isTimestamp(value.at) &&
    isBoolean(value.unread) &&
    isBoolean(value.starred) &&
    isBoolean(value.attachments) &&
    isBoolean(value.noReply) &&
    isListOf(value.tagIds, EMAIL_LIMITS.tags, isIdentifier) &&
    integerInRange(value.count, 1, Number.MAX_SAFE_INTEGER) &&
    isFilledRefs(value.refs)
  );
}

export function isEmailListInput(value: unknown): value is EmailListInput {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["accountId", "folderPath", "query", "before", "tagId", "flag"]) &&
    isIdentifier(value.accountId) &&
    isFolderPath(value.folderPath) &&
    isOptional(value.query, (query): query is string => isBoundedString(query, EMAIL_LIMITS.query)) &&
    isOptional(value.before, (before): before is number => integerInRange(before, 1, EMAIL_LIMITS.uid)) &&
    isOptional(value.tagId, isIdentifier) &&
    isOptional(value.flag, isEmailListFlag)
  );
}

export function isEmailListPage(value: unknown): value is EmailListPage {
  return (
    isDynamicRecord(value) &&
    isListOf(value.threads, EMAIL_LIMITS.page, isThreadSummary) &&
    isNullable(value.next, (next): next is number => integerInRange(next, 1, EMAIL_LIMITS.uid)) &&
    (value.unsearchable === undefined || value.unsearchable === true)
  );
}

export function isEmailThreadInput(value: unknown): value is EmailThreadInput {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["accountId", "refs", "drafts"]) &&
    isIdentifier(value.accountId) &&
    isFilledRefs(value.refs) &&
    isOptional(value.drafts, isBoolean)
  );
}

const PART_PATTERN = /^(\d+(\.\d+)*)?$/;

function isPart(value: unknown): value is string {
  return isBoundedString(value, EMAIL_LIMITS.part) && PART_PATTERN.test(value);
}

function isAttachment(value: unknown): value is EmailAttachment {
  return (
    isDynamicRecord(value) &&
    isBoundedString(value.name, EMAIL_LIMITS.fileName) &&
    isCount(value.size) &&
    isBoundedString(value.type, EMAIL_LIMITS.mimeType) &&
    (value.part === undefined || isPart(value.part))
  );
}

const CONTENT_ID_PATTERN = /^[^\s<>]+$/u;

function isInlinePart(value: unknown): value is EmailInlinePart {
  return (
    isDynamicRecord(value) &&
    isBoundedString(value.contentId, EMAIL_LIMITS.contentId) &&
    CONTENT_ID_PATTERN.test(value.contentId) &&
    isPart(value.part) &&
    value.part.length > 0 &&
    isCount(value.size)
  );
}

const INLINE_PICTURE_SIGNATURES: ReadonlyArray<{ type: EmailInlinePictureType; offset: number; bytes: number[] }> = [
  { type: "image/png", offset: 0, bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { type: "image/jpeg", offset: 0, bytes: [0xff, 0xd8, 0xff] },
  { type: "image/gif", offset: 0, bytes: [0x47, 0x49, 0x46, 0x38] },
  { type: "image/webp", offset: 8, bytes: [0x57, 0x45, 0x42, 0x50] },
  { type: "image/bmp", offset: 0, bytes: [0x42, 0x4d] },
];

export function isEmailPdf(bytes: Uint8Array): boolean {
  if (bytes.byteLength > EMAIL_LIMITS.fileBytes) return false;
  const decoder = new TextDecoder();
  return decoder.decode(bytes.subarray(0, 5)) === "%PDF-" && decoder.decode(bytes.subarray(-1024)).includes("%%EOF");
}

export function emailInlinePictureType(bytes: Uint8Array): EmailInlinePictureType | null {
  if (bytes.byteLength === 0 || bytes.byteLength > EMAIL_LIMITS.inlinePictureBytes) return null;
  const match = INLINE_PICTURE_SIGNATURES.find((signature) =>
    signature.bytes.every((byte, index) => bytes[signature.offset + index] === byte),
  );
  if (
    match?.type === "image/webp" &&
    !(bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46)
  )
    return null;
  return match?.type ?? null;
}

export function isEmailInlinePicture(value: unknown): value is EmailInlinePicture {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["type", "data"]) &&
    isOneOf(EMAIL_INLINE_PICTURE_TYPES, value.type) &&
    isBoundedString(value.data, Math.ceil(EMAIL_LIMITS.inlinePictureBytes / 3) * 4) &&
    BASE64_PATTERN.test(value.data)
  );
}

export function isEmailAttachmentInput(value: unknown): value is EmailAttachmentInput {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["accountId", "ref", "part"]) &&
    isIdentifier(value.accountId) &&
    isEmailMessageRef(value.ref) &&
    isPart(value.part) &&
    value.part.length > 0
  );
}

function isMessage(value: unknown): value is EmailMessage {
  return (
    isDynamicRecord(value) &&
    isEmailMessageRef(value.ref) &&
    isPerson(value.from) &&
    isOptional(value.replyTo, (replyTo): replyTo is EmailPerson[] =>
      isListOf(replyTo, EMAIL_LIMITS.recipients, isPerson),
    ) &&
    isListOf(value.to, EMAIL_LIMITS.recipients, isPerson) &&
    isListOf(value.cc, EMAIL_LIMITS.recipients, isPerson) &&
    isOptional(value.bcc, (bcc): bcc is EmailPerson[] => isListOf(bcc, EMAIL_LIMITS.recipients, isPerson)) &&
    isBoundedString(value.subject, EMAIL_LIMITS.subject) &&
    isTimestamp(value.at) &&
    isBoundedString(value.text, EMAIL_LIMITS.text) &&
    isBoolean(value.truncated) &&
    isBoolean(value.unread) &&
    isBoolean(value.starred) &&
    isBoolean(value.outgoing) &&
    isListOf(value.attachments, EMAIL_LIMITS.attachments, isAttachment) &&
    isOptional(value.html, (html): html is string => isBoundedString(html, EMAIL_LIMITS.html)) &&
    isOptional(value.inline, (inline): inline is EmailInlinePart[] =>
      isListOf(inline, EMAIL_LIMITS.inlinePictures, isInlinePart),
    ) &&
    isOptional(value.draft, isBoolean) &&
    isOptional(value.template, isEmailTemplateStyle)
  );
}

export function isEmailThread(value: unknown): value is EmailThread {
  return isDynamicRecord(value) && isListOf(value.messages, EMAIL_LIMITS.threadMessages, isMessage);
}

const EMAIL_MESSAGE_ID = /^<[^<>\s]{1,998}>$/u;

export function isEmailMessageId(value: unknown): value is string {
  return typeof value === "string" && EMAIL_MESSAGE_ID.test(value);
}

export function isEmailMessageLinkInput(value: unknown): value is EmailMessageLinkInput {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["accountId", "ref"]) &&
    isIdentifier(value.accountId) &&
    isEmailMessageRef(value.ref)
  );
}

export function isEmailMessageLinkResult(value: unknown): value is EmailMessageLinkResult {
  return isDynamicRecord(value) && (value.messageId === null || isEmailMessageId(value.messageId));
}

export function isEmailLocateInput(value: unknown): value is EmailLocateInput {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["accountId", "messageId"]) &&
    isIdentifier(value.accountId) &&
    isEmailMessageId(value.messageId)
  );
}

export function isEmailLocateResult(value: unknown): value is EmailLocateResult {
  return isDynamicRecord(value) && (value.thread === null || isThreadSummary(value.thread));
}

export function isEmailDetectInput(value: unknown): value is EmailDetectInput {
  return isDynamicRecord(value) && hasOnly(value, ["address"]) && isEmailAddress(value.address);
}

export function isEmailDetectResult(value: unknown): value is EmailDetectResult {
  return (
    isDynamicRecord(value) &&
    isNullable(value.providerId, isIdentifier) &&
    isOneOf(EMAIL_AUTH_KINDS, value.auth) &&
    isNullable(value.imap, isEmailServer) &&
    isNullable(value.smtp, isEmailServer) &&
    isNullable(
      value.helpUrl,
      (url): url is string => isBoundedString(url, EMAIL_LIMITS.url) && HELP_URL_PATTERN.test(url),
    )
  );
}

function isPassword(value: unknown): value is string {
  return isBoundedString(value, EMAIL_LIMITS.password) && value.length > 0;
}

function isUsername(value: unknown): value is string {
  return isFilledText(value, EMAIL_LIMITS.username);
}

function isAccountName(value: unknown): value is string {
  return isBoundedString(value, EMAIL_LIMITS.name);
}

export function isEmailAccountInput(value: unknown): value is EmailAccountInput {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["address", "name", "username", "password", "imap", "smtp"]) &&
    isEmailAddress(value.address) &&
    isAccountName(value.name) &&
    isUsername(value.username) &&
    isPassword(value.password) &&
    isEmailServer(value.imap) &&
    isEmailServer(value.smtp)
  );
}

export function isEmailAccountPatch(value: unknown): value is EmailAccountPatch {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["accountId", "name", "hue", "username", "password", "imap", "smtp", "aliases", "catchAll"]) &&
    isIdentifier(value.accountId) &&
    isOptional(value.name, isAccountName) &&
    isOptional(value.hue, isEmailHue) &&
    isOptional(value.username, isUsername) &&
    isOptional(value.password, isPassword) &&
    isOptional(value.imap, isEmailServer) &&
    isOptional(value.smtp, isEmailServer) &&
    isOptional(value.aliases, isEmailAliasList) &&
    isOptional(value.catchAll, isBoolean)
  );
}

export function isEmailAccountRef(value: unknown): value is EmailAccountRef {
  return isDynamicRecord(value) && hasOnly(value, ["accountId"]) && isIdentifier(value.accountId);
}

export function isEmailAccountResult(value: unknown): value is EmailAccountResult {
  if (!isDynamicRecord(value)) return false;
  return value.ok === true ? isEmailAccount(value.account) : value.ok === false && isErrorCode(value.error);
}

function isTagName(value: unknown): value is string {
  return isFilledText(value, EMAIL_LIMITS.tagName);
}

function isTagIds(value: unknown): value is string[] {
  return isListOf(value, EMAIL_LIMITS.tags, isIdentifier) && new Set(value).size === value.length;
}

const CHANGE_KEYS: Record<EmailChangeKind, readonly string[]> = {
  flags: ["accountId", "refs", "seen", "flagged"],
  tags: ["accountId", "refs", "add", "remove"],
  move: ["accountId", "refs", "to"],
  archive: ["accountId", "refs"],
  trash: ["accountId", "refs"],
  "folder-create": ["accountId", "parentPath", "name"],
  "folder-rename": ["accountId", "path", "name"],
  "folder-delete": ["accountId", "path"],
  "folder-icon": ["accountId", "path", "icon"],
  "folder-read": ["accountId", "path"],
  "tag-create": ["name", "hue"],
  "tag-update": ["tagId", "name", "hue"],
  "tag-delete": ["tagId"],
  "tag-order": ["tagIds"],
  "folder-order": ["accountId", "paths"],
  "rule-set": ["accountId", "address", "folderPath"],
  "domain-rule-set": ["accountId", "domain", "folderPath"],
  "default-account": ["accountId"],
};

const CHANGE_KINDS: readonly EmailChangeKind[] = [
  "flags",
  "tags",
  "move",
  "archive",
  "trash",
  "folder-create",
  "folder-rename",
  "folder-delete",
  "folder-icon",
  "folder-read",
  "tag-create",
  "tag-update",
  "tag-delete",
  "tag-order",
  "folder-order",
  "rule-set",
  "domain-rule-set",
  "default-account",
];

function isFolderName(value: unknown): value is string {
  return isFilledText(value, EMAIL_LIMITS.folderName);
}

function isChangeBody(value: DynamicRecord, kind: EmailChangeKind): boolean {
  switch (kind) {
    case "flags":
      return (
        isIdentifier(value.accountId) &&
        isFilledRefs(value.refs) &&
        isOptional(value.seen, isBoolean) &&
        isOptional(value.flagged, isBoolean) &&
        (value.seen !== undefined || value.flagged !== undefined)
      );
    case "tags":
      return isIdentifier(value.accountId) && isFilledRefs(value.refs) && isTagIds(value.add) && isTagIds(value.remove);
    case "move":
      return isIdentifier(value.accountId) && isFilledRefs(value.refs) && isFolderPath(value.to);
    case "archive":
    case "trash":
      return isIdentifier(value.accountId) && isFilledRefs(value.refs);
    case "folder-create":
      return isIdentifier(value.accountId) && isNullable(value.parentPath, isFolderPath) && isFolderName(value.name);
    case "folder-rename":
      return isIdentifier(value.accountId) && isFolderPath(value.path) && isFolderName(value.name);
    case "folder-delete":
    case "folder-read":
      return isIdentifier(value.accountId) && isFolderPath(value.path);
    case "folder-icon":
      return isIdentifier(value.accountId) && isFolderPath(value.path) && isNullable(value.icon, isEmailIcon);
    case "tag-create":
      return isTagName(value.name) && isEmailHue(value.hue);
    case "tag-update":
      return (
        isIdentifier(value.tagId) &&
        isOptional(value.name, isTagName) &&
        isOptional(value.hue, isEmailHue) &&
        (value.name !== undefined || value.hue !== undefined)
      );
    case "tag-delete":
      return isIdentifier(value.tagId);
    case "tag-order":
      return isTagIds(value.tagIds);
    case "folder-order":
      return isIdentifier(value.accountId) && isFolderPaths(value.paths);
    case "rule-set":
      return (
        isIdentifier(value.accountId) && isEmailAddress(value.address) && isNullable(value.folderPath, isFolderPath)
      );
    case "domain-rule-set":
      return isIdentifier(value.accountId) && isEmailDomain(value.domain) && isNullable(value.folderPath, isFolderPath);
    case "default-account":
      return "accountId" in value && isNullable(value.accountId, isIdentifier);
  }
}

export function isEmailChange(value: unknown): value is EmailChange {
  if (!isDynamicRecord(value) || !isOneOf(CHANGE_KINDS, value.kind)) return false;
  return hasOnly(value, ["kind", ...CHANGE_KEYS[value.kind]]) && isChangeBody(value, value.kind);
}

export function isEmailApplyResult(value: unknown): value is EmailApplyResult {
  if (!isDynamicRecord(value)) return false;
  if (value.ok === false) return isErrorCode(value.error);
  return value.ok === true && isNullable(value.id, isIdentifier) && isRefs(value.refs);
}

const COLOR_PATTERN = /^#[0-9a-f]{6}$/u;
const PICTURE_ID_PATTERN = /^[a-z0-9]{8,64}$/u;
const BASE64_PATTERN = /^[A-Za-z0-9+/]*={0,2}$/u;
const PICTURE_DATA_LIMIT = Math.ceil(EMAIL_TEMPLATE_LIMITS.pictureBytes / 3) * 4;

export function isEmailTemplateColor(value: unknown): value is string {
  return typeof value === "string" && COLOR_PATTERN.test(value);
}

export function isEmailPictureId(value: unknown): value is string {
  return typeof value === "string" && PICTURE_ID_PATTERN.test(value);
}

function isPictureSide(value: unknown): value is number {
  return integerInRange(value, 1, EMAIL_TEMPLATE_LIMITS.pictureSide);
}

export function isEmailTemplatePicture(value: unknown): value is EmailTemplatePicture {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["id", "width", "height"]) &&
    isEmailPictureId(value.id) &&
    isPictureSide(value.width) &&
    isPictureSide(value.height)
  );
}

const STYLE_KEYS = ["design", "color", "logo", "picture"] as const;

function hasStyle(value: DynamicRecord): boolean {
  return (
    isOneOf(EMAIL_TEMPLATE_DESIGNS, value.design) &&
    isEmailTemplateColor(value.color) &&
    isNullable(value.logo, isEmailTemplatePicture) &&
    isNullable(value.picture, isEmailTemplatePicture)
  );
}

export function isEmailTemplateStyle(value: unknown): value is EmailTemplateStyle {
  return isDynamicRecord(value) && hasOnly(value, STYLE_KEYS) && hasStyle(value);
}

function hasTemplateText(value: DynamicRecord): boolean {
  return (
    isFilledText(value.name, EMAIL_TEMPLATE_LIMITS.name) &&
    isBoundedString(value.subject, EMAIL_LIMITS.subject) &&
    isBoundedString(value.text, EMAIL_LIMITS.text)
  );
}

export function isEmailTemplateInput(value: unknown): value is EmailTemplateInput {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, [...STYLE_KEYS, "id", "name", "subject", "text"]) &&
    isNullable(value.id, isIdentifier) &&
    hasTemplateText(value) &&
    hasStyle(value)
  );
}

export function isEmailTemplate(value: unknown): value is EmailTemplate {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, [...STYLE_KEYS, "id", "name", "subject", "text", "updatedAt"]) &&
    isIdentifier(value.id) &&
    isCount(value.updatedAt) &&
    hasTemplateText(value) &&
    hasStyle(value)
  );
}

function hasSignatureText(value: DynamicRecord): boolean {
  return (
    isFilledText(value.name, EMAIL_TEMPLATE_LIMITS.name) && isBoundedString(value.text, EMAIL_TEMPLATE_LIMITS.signature)
  );
}

export function isEmailSignatureInput(value: unknown): value is EmailSignatureInput {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["id", "name", "text"]) &&
    isNullable(value.id, isIdentifier) &&
    hasSignatureText(value)
  );
}

export function isEmailSignature(value: unknown): value is EmailSignature {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["id", "name", "text", "updatedAt"]) &&
    isIdentifier(value.id) &&
    isCount(value.updatedAt) &&
    hasSignatureText(value)
  );
}

const LINK_URL_PATTERN = /^(?:https?:\/\/[^\s<>"']+|mailto:[^\s<>"']+|tel:\+?[0-9 ().-]+)$/iu;

function isCardText(value: unknown): value is string {
  return isBoundedString(value, EMAIL_SIGNATURE_CARD_LIMITS.field);
}

export function isEmailSignatureLinkUrl(value: unknown): value is string {
  return isBoundedString(value, EMAIL_SIGNATURE_CARD_LIMITS.url) && LINK_URL_PATTERN.test(value);
}

export function isEmailSignatureLink(value: unknown): value is EmailSignatureLink {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["label", "url"]) &&
    isFilledText(value.label, EMAIL_SIGNATURE_CARD_LIMITS.field) &&
    isEmailSignatureLinkUrl(value.url)
  );
}

export function isEmailSignatureCard(value: unknown): value is EmailSignatureCard {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["color", "logo", "fullName", "jobTitle", "lines", "links"]) &&
    isEmailTemplateColor(value.color) &&
    isNullable(value.logo, isEmailTemplatePicture) &&
    isCardText(value.fullName) &&
    isCardText(value.jobTitle) &&
    isListOf(value.lines, EMAIL_SIGNATURE_CARD_LIMITS.lines, isCardText) &&
    isListOf(value.links, EMAIL_SIGNATURE_CARD_LIMITS.links, isEmailSignatureLink)
  );
}

export function isEmailSignatureCardInput(value: unknown): value is EmailSignatureCardInput {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["id", "name", "card"]) &&
    isNullable(value.id, isIdentifier) &&
    isFilledText(value.name, EMAIL_TEMPLATE_LIMITS.name) &&
    isEmailSignatureCard(value.card)
  );
}

export function isEmailSignatureCardEntry(value: unknown): value is EmailSignatureCardEntry {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["signatureId", "card"]) &&
    isIdentifier(value.signatureId) &&
    isEmailSignatureCard(value.card)
  );
}

export function isEmailSignatureCardList(value: unknown): value is EmailSignatureCardList {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["cards"]) &&
    isListOf(value.cards, EMAIL_TEMPLATE_LIMITS.signatures, isEmailSignatureCardEntry)
  );
}

export function isEmailSignatureDefault(value: unknown): value is EmailSignatureDefault {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["accountId", "signatureId"]) &&
    isIdentifier(value.accountId) &&
    isNullable(value.signatureId, isIdentifier)
  );
}

export function isEmailTemplateLibrary(value: unknown): value is EmailTemplateLibrary {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["templates", "signatures", "defaults"]) &&
    isListOf(value.templates, EMAIL_TEMPLATE_LIMITS.templates, isEmailTemplate) &&
    isListOf(value.signatures, EMAIL_TEMPLATE_LIMITS.signatures, isEmailSignature) &&
    isListOf(value.defaults, EMAIL_LIMITS.accounts, isEmailSignatureDefault)
  );
}

export function isEmailTemplateRef(value: unknown): value is EmailTemplateRef {
  return isDynamicRecord(value) && hasOnly(value, ["id"]) && isIdentifier(value.id);
}

export function isEmailSaveResult(value: unknown): value is EmailSaveResult {
  if (!isDynamicRecord(value)) return false;
  if (value.ok === false) return hasOnly(value, ["ok", "error"]) && isErrorCode(value.error);
  return value.ok === true && hasOnly(value, ["ok"]);
}

export function isEmailTemplateResult(value: unknown): value is EmailTemplateResult {
  if (!isDynamicRecord(value)) return false;
  if (value.ok === false) return hasOnly(value, ["ok", "error"]) && isErrorCode(value.error);
  return value.ok === true && hasOnly(value, ["ok", "template"]) && isEmailTemplate(value.template);
}

export function isEmailSignatureResult(value: unknown): value is EmailSignatureResult {
  if (!isDynamicRecord(value)) return false;
  if (value.ok === false) return hasOnly(value, ["ok", "error"]) && isErrorCode(value.error);
  return value.ok === true && hasOnly(value, ["ok", "signature"]) && isEmailSignature(value.signature);
}

function isPictureData(value: unknown): value is string {
  return (
    typeof value === "string" && value.length > 0 && value.length <= PICTURE_DATA_LIMIT && BASE64_PATTERN.test(value)
  );
}

export function isEmailPictureUpload(value: unknown): value is EmailPictureUpload {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["type", "data"]) &&
    isOneOf(EMAIL_PICTURE_TYPES, value.type) &&
    isPictureData(value.data)
  );
}

export function isEmailPictureResult(value: unknown): value is EmailPictureResult {
  if (!isDynamicRecord(value)) return false;
  if (value.ok === false)
    return hasOnly(value, ["ok", "error"]) && (value.error === EMAIL_PICTURE_ERROR || isErrorCode(value.error));
  return value.ok === true && hasOnly(value, ["ok", "picture"]) && isEmailTemplatePicture(value.picture);
}

export function isEmailPictureRef(value: unknown): value is EmailTemplateRef {
  return isDynamicRecord(value) && hasOnly(value, ["id"]) && isEmailPictureId(value.id);
}

export function isEmailPictureData(value: unknown): value is EmailPictureData {
  if (!isDynamicRecord(value)) return false;
  if (value.ok === false) return hasOnly(value, ["ok", "error"]) && isErrorCode(value.error);
  return (
    value.ok === true &&
    hasOnly(value, ["ok", "type", "data"]) &&
    isOneOf(EMAIL_PICTURE_TYPES, value.type) &&
    isPictureData(value.data)
  );
}

function isAddressList(value: unknown): value is string[] {
  return isListOf(value, EMAIL_LIMITS.recipients, isEmailAddress);
}

function isFileIds(value: unknown): value is string[] {
  return isListOf(value, EMAIL_LIMITS.sendFiles, isIdentifier) && new Set(value).size === value.length;
}

export function isEmailSendInput(value: unknown): value is EmailSendInput {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, [
      "accountId",
      "from",
      "to",
      "cc",
      "bcc",
      "subject",
      "text",
      "replyTo",
      "attachments",
      "draft",
      "template",
      "signature",
    ]) &&
    isIdentifier(value.accountId) &&
    isEmailAddress(value.from) &&
    isListOf(value.to, EMAIL_LIMITS.recipients, isEmailAddress) &&
    value.to.length > 0 &&
    isListOf(value.cc, EMAIL_LIMITS.recipients, isEmailAddress) &&
    isOptional(value.bcc, isAddressList) &&
    isBoundedString(value.subject, EMAIL_LIMITS.subject) &&
    isBoundedString(value.text, EMAIL_LIMITS.text) &&
    isNullable(value.replyTo, isEmailMessageRef) &&
    (value.attachments === undefined || isFileIds(value.attachments)) &&
    isOptional(value.draft, isEmailMessageRef) &&
    isOptional(value.template, isEmailTemplateStyle) &&
    isOptional(value.signature, isIdentifier)
  );
}

export function isEmailDraftInput(value: unknown): value is EmailDraftInput {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["accountId", "from", "to", "cc", "bcc", "subject", "text", "replyTo", "replaces"]) &&
    isIdentifier(value.accountId) &&
    isEmailAddress(value.from) &&
    isListOf(value.to, EMAIL_LIMITS.recipients, isEmailAddress) &&
    isListOf(value.cc, EMAIL_LIMITS.recipients, isEmailAddress) &&
    isOptional(value.bcc, isAddressList) &&
    isBoundedString(value.subject, EMAIL_LIMITS.subject) &&
    isBoundedString(value.text, EMAIL_LIMITS.text) &&
    isNullable(value.replyTo, isEmailMessageRef) &&
    isNullable(value.replaces, isEmailMessageRef)
  );
}

export function isEmailDraftResult(value: unknown): value is EmailDraftResult {
  if (!isDynamicRecord(value)) return false;
  if (value.ok === false) return isErrorCode(value.error);
  return value.ok === true && isEmailMessageRef(value.ref);
}

export function isEmailDraftRef(value: unknown): value is EmailDraftRef {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["accountId", "ref"]) &&
    isIdentifier(value.accountId) &&
    isEmailMessageRef(value.ref)
  );
}

export function isEmailEnhanceInput(value: unknown): value is EmailEnhanceInput {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["text", "provider", "model"]) &&
    isBoundedString(value.text, EMAIL_LIMITS.dictation) &&
    value.text.trim().length > 0 &&
    isNullable(value.provider, isAgentProviderRef) &&
    isNullable(value.model, isAgentModel)
  );
}

export function isEmailEnhanceResult(value: unknown): value is EmailEnhanceResult {
  return isDynamicRecord(value) && hasOnly(value, ["text"]) && isBoundedString(value.text, EMAIL_LIMITS.dictation);
}

export function isEmailSuggestInput(value: unknown): value is EmailSuggestInput {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["accountId", "refs", "from", "instruction", "draft", "rewrite", "provider", "model"]) &&
    isIdentifier(value.accountId) &&
    isFilledRefs(value.refs) &&
    isEmailAddress(value.from) &&
    isBoundedString(value.instruction, EMAIL_LIMITS.instruction) &&
    isBoundedString(value.draft, EMAIL_LIMITS.dictation) &&
    isNullable(value.rewrite, isEmailRewrite) &&
    hasRewriteText(value.rewrite, value.draft, value.instruction) &&
    isNullable(value.provider, isAgentProviderRef) &&
    isNullable(value.model, isAgentModel)
  );
}

function isEmailRewrite(value: unknown): value is EmailRewrite {
  return EMAIL_REWRITES.some((rewrite) => rewrite === value);
}

function hasRewriteText(rewrite: EmailRewrite | null, draft: string, instruction: string): boolean {
  if (rewrite === null) return true;
  if (draft.trim().length === 0) return false;
  return rewrite !== "custom" || instruction.trim().length > 0;
}

function isSuggestedReply(value: unknown): value is EmailSuggestedReply {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["label", "text"]) &&
    isBoundedString(value.label, EMAIL_LIMITS.suggestionLabel) &&
    isFilledText(value.text, EMAIL_LIMITS.dictation)
  );
}

export function isEmailSuggestResult(value: unknown): value is EmailSuggestResult {
  return (
    isDynamicRecord(value) &&
    hasOnly(value, ["replies"]) &&
    isListOf(value.replies, EMAIL_LIMITS.suggestions, isSuggestedReply)
  );
}

export function isEmailSendResult(value: unknown): value is EmailSendResult {
  if (!isDynamicRecord(value)) return false;
  return value.ok === true || (value.ok === false && isErrorCode(value.error));
}

export function isEmailNoReplyAddress(address: string): boolean {
  const local = address.split("@", 1)[0]?.toLowerCase() ?? "";
  return /^(?:no-?reply|do-?not-?reply|noreply-.+|mailer-daemon)$/u.test(local);
}

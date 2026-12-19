import { isArtifactPublicUrl } from "./artifact-links";
import { isCommunityDashboardMarkdown } from "./community-marketplace";
import { INPUT_LIMITS } from "./input-limits";
import { isIdentifier } from "./ipc-bounded-values";
import { CHANNEL_ICON_NAMES, type ChannelIconName } from "./ipc-chat-channels";
import type { ConversationMessage } from "./ipc-conversation-messages";
import { type DynamicRecord, isDynamicRecord, isNumber, isString } from "./runtime-values";
import { hasUnsafeAccountNameCharacters, isUuidV4 } from "./validation";

export const DASHBOARD_PAGE_LIMITS = {
  pages: 40,
  title: 80,
  markdown: 40_000,
  html: 256_000,
  sources: 8,
  source: 40,
  statTiles: 8,
  statValue: 40,
  statText: 120,
  hostname: 253,
  publicUrl: 2_048,
  contentHash: 128,
  passwordMin: 8,
  passwordMax: 128,
  protectionSalt: 24,
  protectionKey: 44,
} as const;

export type DashboardPageIcon = ChannelIconName;

export const DASHBOARD_PAGE_ICONS = CHANNEL_ICON_NAMES;

export function isDashboardPageIcon(value: unknown): value is DashboardPageIcon {
  return DASHBOARD_PAGE_ICONS.some((icon) => icon === value);
}

export const DASHBOARD_PAGE_ACTION_SCHEME = "action:";

export const DASHBOARD_PAGE_LINK_SCHEME = "dashboard:";

export const DASHBOARD_PAGE_EVENT_ITEM_TYPE_PREFIX = "dashboard-page:";

export type DashboardPageEventAction = "created" | "updated" | "shown";

export interface DashboardPageEvent {
  action: DashboardPageEventAction;
  pageId: string;
}

export function dashboardPageEventItemType(action: DashboardPageEventAction, pageId: string): string | null {
  const itemType = `${DASHBOARD_PAGE_EVENT_ITEM_TYPE_PREFIX}${action}:${pageId}`;
  return isIdentifier(pageId) && itemType.length <= INPUT_LIMITS.identifier ? itemType : null;
}

export function dashboardPageEvent(message: ConversationMessage): DashboardPageEvent | null {
  if (message.author !== "system" || message.source !== "system" || message.status !== "completed") return null;
  if (!message.itemType?.startsWith(DASHBOARD_PAGE_EVENT_ITEM_TYPE_PREFIX)) return null;
  const [action, pageId, ...extra] = message.itemType.slice(DASHBOARD_PAGE_EVENT_ITEM_TYPE_PREFIX.length).split(":");
  if (extra.length > 0 || (action !== "created" && action !== "updated" && action !== "shown") || !isIdentifier(pageId))
    return null;
  return { action, pageId };
}

export interface DashboardPageContent {
  markdown?: string;
  html?: string;
}

export interface DashboardPageProtection {
  salt: string;
  key: string;
}

export interface DashboardPagePublication {
  siteId: string;
  hostname: string;
  publicUrl: string;
  contentHash: string;
  publishedAt: string;
  expiresAt?: string | null;
  pageUpdatedAt?: string;
  access?: DashboardPageProtection;
}

export interface DashboardPage extends DashboardPageContent {
  id: string;
  agentId: string;
  title: string;
  icon?: DashboardPageIcon;
  sources?: string[];
  routineId?: string;
  published?: DashboardPagePublication;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardPagesSnapshot {
  revision: number;
  pages: DashboardPage[];
  mainPageId?: string;
}

export interface DashboardPageSummary {
  id: string;
  agentId: string;
  title: string;
  icon?: DashboardPageIcon;
  html?: true;
  sources?: string[];
  nextRefreshAt?: string;
  publicUrl?: string;
  publishedAt?: string;
  protected?: true;
  publicOutdated?: true;
  updatedAt: string;
}

export interface DashboardPageView extends Omit<DashboardPageSummary, "html">, DashboardPageContent {}

export interface DashboardPageList {
  revision: number;
  pages: DashboardPageSummary[];
  mainPageId?: string;
  canPublish?: true;
}

export interface DashboardPageRead {
  pageId: string;
}

export interface DashboardPageImport {
  agentId: string;
  revision: string;
  title: string;
  markdown: string;
}

export function dashboardImportPrefix(revision: string): string {
  return `marketplace-${revision}-`;
}

export type DashboardPageAction =
  | { type: "remove"; pageId: string }
  | { type: "set-main"; pageId: string }
  | { type: "set-icon"; pageId: string; icon: DashboardPageIcon | null }
  | {
      type: "publish";
      pageId: string;
      password?: string | null;
      expectedUpdatedAt?: string;
      expectedPublishedAt?: string | null;
    }
  | { type: "unpublish"; pageId: string };

export type DashboardPageStoreAction = Extract<DashboardPageAction, { type: "remove" | "set-main" | "set-icon" }>;

export interface DashboardPageDraft extends DashboardPageContent {
  id: string;
  agentId: string;
  title: string;
  icon?: DashboardPageIcon | null;
  sources?: string[];
  routineId?: string | null;
}

export type DashboardPageChange =
  | DashboardPageStoreAction
  | { type: "write"; page: DashboardPageDraft; edit?: { title: boolean; content: boolean }; createOnly?: boolean }
  | { type: "set-publication"; pageId: string; publication: DashboardPagePublication | null };

export function isDashboardPageStoreAction(action: DashboardPageAction): action is DashboardPageStoreAction {
  return action.type === "remove" || action.type === "set-main" || action.type === "set-icon";
}

export function dashboardPageBody(page: DashboardPageContent): string {
  return page.html ?? page.markdown ?? "";
}

export type DashboardPageRefusalReason = "changed" | "page-limit" | "unknown-page" | "content";

export class DashboardPageRefusal extends Error {
  readonly reason: DashboardPageRefusalReason;

  constructor(reason: DashboardPageRefusalReason) {
    super(`Dashboard page change refused: ${reason}.`);
    this.name = "DashboardPageRefusal";
    this.reason = reason;
  }
}

export const EMPTY_DASHBOARD_PAGES: DashboardPagesSnapshot = { revision: 0, pages: [] };

export type DashboardStatTone = "good" | "bad";

export interface DashboardStatTile {
  value: string;
  label: string;
  note?: string;
  tone?: DashboardStatTone;
}

const STAT_TONES: readonly DashboardStatTone[] = ["good", "bad"];

function statTile(line: string): DashboardStatTile | null {
  const [value = "", label = "", note = "", tone = ""] = line.split("|").map((part) => part.trim());
  if (value.length === 0 || value.length > DASHBOARD_PAGE_LIMITS.statValue) return null;
  const tile: DashboardStatTile = { value, label: label.slice(0, DASHBOARD_PAGE_LIMITS.statText) };
  if (note.length > 0) tile.note = note.slice(0, DASHBOARD_PAGE_LIMITS.statText);
  const knownTone = STAT_TONES.find((candidate) => candidate === tone.toLowerCase());
  if (knownTone !== undefined) tile.tone = knownTone;
  return tile;
}

export function parseDashboardStats(source: string): DashboardStatTile[] {
  return source
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map(statTile)
    .filter((tile): tile is DashboardStatTile => tile !== null)
    .slice(0, DASHBOARD_PAGE_LIMITS.statTiles);
}

export function dashboardPageLinkId(href: string): string | null {
  if (!href.startsWith(DASHBOARD_PAGE_LINK_SCHEME)) return null;
  const pageId = href.slice(DASHBOARD_PAGE_LINK_SCHEME.length);
  return isIdentifier(pageId) && !/\s/u.test(pageId) ? pageId : null;
}

const DASHBOARD_PAGE_LINK = /\[((?:\\.|[^\]\\\n])*)\]\(dashboard:[^)\s]+\)/gu;

export function withDashboardPageLinkTitles(text: string): string {
  return text.replace(DASHBOARD_PAGE_LINK, "$1");
}

export function dashboardPageActionId(href: string): string | null {
  if (!href.startsWith(DASHBOARD_PAGE_ACTION_SCHEME)) return null;
  const id = decodeURIComponentSafely(href.slice(DASHBOARD_PAGE_ACTION_SCHEME.length)).trim();
  return id.length > 0 && id.length <= DASHBOARD_PAGE_LIMITS.statText ? id : null;
}

function decodeURIComponentSafely(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function refuse(reason: DashboardPageRefusalReason): never {
  throw new DashboardPageRefusal(reason);
}

function fitsText(value: string, limit: number): boolean {
  return value.trim().length > 0 && value.length <= limit;
}

function checkedSources(sources: readonly string[] | undefined): string[] | undefined {
  if (sources === undefined) return undefined;
  if (sources.length > DASHBOARD_PAGE_LIMITS.sources) refuse("content");
  if (sources.some((source) => !fitsText(source, DASHBOARD_PAGE_LIMITS.source))) refuse("content");
  return sources.length === 0 ? undefined : [...new Set(sources.map((source) => source.trim()))];
}

function checkedContent(draft: DashboardPageContent): DashboardPageContent {
  if (draft.html !== undefined && draft.markdown !== undefined) refuse("content");
  if (draft.html !== undefined) {
    if (!fitsText(draft.html, DASHBOARD_PAGE_LIMITS.html)) refuse("content");
    return { html: draft.html };
  }
  if (draft.markdown === undefined || !fitsText(draft.markdown, DASHBOARD_PAGE_LIMITS.markdown)) refuse("content");
  return { markdown: draft.markdown };
}

function writtenPage(draft: DashboardPageDraft, existing: DashboardPage | undefined, now: string): DashboardPage {
  if (!isIdentifier(draft.id) || !isIdentifier(draft.agentId)) refuse("content");
  if (!fitsText(draft.title, DASHBOARD_PAGE_LIMITS.title)) refuse("content");
  const content = checkedContent(draft);
  if (draft.routineId !== undefined && draft.routineId !== null && !isIdentifier(draft.routineId)) refuse("content");
  if (draft.icon !== undefined && draft.icon !== null && !isDashboardPageIcon(draft.icon)) refuse("content");
  const sources = draft.sources === undefined ? existing?.sources : checkedSources(draft.sources);
  const routineId = draft.routineId === undefined ? existing?.routineId : (draft.routineId ?? undefined);
  const icon = draft.icon === undefined ? existing?.icon : (draft.icon ?? undefined);
  return {
    id: draft.id,
    agentId: existing?.agentId ?? draft.agentId,
    title: draft.title.trim(),
    ...(icon === undefined ? {} : { icon }),
    ...content,
    ...(sources === undefined ? {} : { sources }),
    ...(routineId === undefined ? {} : { routineId }),
    ...(existing?.published === undefined ? {} : { published: existing.published }),
    createdAt: existing?.createdAt ?? now,
    updatedAt:
      existing && Date.parse(now) <= Date.parse(existing.updatedAt)
        ? new Date(Date.parse(existing.updatedAt) + 1).toISOString()
        : now,
  };
}

function withMainPage(pages: DashboardPage[], mainPageId: string | undefined): string | undefined {
  return mainPageId !== undefined && pages.some((page) => page.id === mainPageId) ? mainPageId : undefined;
}

function snapshotOf(revision: number, pages: DashboardPage[], mainPageId: string | undefined): DashboardPagesSnapshot {
  const main = withMainPage(pages, mainPageId);
  return main === undefined ? { revision, pages } : { revision, pages, mainPageId: main };
}

function samePage(left: DashboardPage, right: DashboardPage): boolean {
  return left.icon === right.icon && sameContent(left, right);
}

function sameContent(left: DashboardPage, right: DashboardPage): boolean {
  return (
    left.title === right.title &&
    left.markdown === right.markdown &&
    left.html === right.html &&
    left.routineId === right.routineId &&
    (left.sources ?? []).join("\n") === (right.sources ?? []).join("\n")
  );
}

export function applyDashboardPageChange(
  current: DashboardPagesSnapshot,
  change: DashboardPageChange,
  now: string,
): DashboardPagesSnapshot {
  switch (change.type) {
    case "remove": {
      const pages = current.pages.filter((page) => page.id !== change.pageId);
      if (pages.length === current.pages.length) refuse("unknown-page");
      return snapshotOf(current.revision + 1, pages, current.mainPageId);
    }
    case "set-main": {
      if (!current.pages.some((page) => page.id === change.pageId)) refuse("unknown-page");
      if (current.mainPageId === change.pageId) return current;
      return snapshotOf(current.revision + 1, current.pages, change.pageId);
    }
    case "set-icon": {
      const existing = current.pages.find((page) => page.id === change.pageId);
      if (!existing) refuse("unknown-page");
      if (change.icon !== null && !isDashboardPageIcon(change.icon)) refuse("content");
      if (existing.icon === (change.icon ?? undefined)) return current;
      const { icon: _previous, ...rest } = existing;
      const page: DashboardPage = change.icon === null ? rest : { ...rest, icon: change.icon };
      const pages = current.pages.map((candidate) => (candidate.id === page.id ? page : candidate));
      return snapshotOf(current.revision + 1, pages, current.mainPageId);
    }
    case "write": {
      const index = current.pages.findIndex((page) => page.id === change.page.id);
      const existing = index === -1 ? undefined : current.pages[index];
      if (!existing && current.pages.length >= DASHBOARD_PAGE_LIMITS.pages) refuse("page-limit");
      if (change.edit && !existing) refuse("unknown-page");
      if (existing && existing.agentId !== change.page.agentId) refuse("unknown-page");
      if (existing && change.createOnly) return current;
      const draft = { ...change.page };
      if (change.edit && existing) {
        if (!change.edit.title) draft.title = existing.title;
        if (!change.edit.content) {
          delete draft.html;
          delete draft.markdown;
          if (existing.html !== undefined) draft.html = existing.html;
          else draft.markdown = existing.markdown ?? "";
        }
      }
      const written = writtenPage(draft, existing, now);
      if (existing && samePage(existing, written)) return current;
      const page = existing && sameContent(existing, written) ? { ...written, updatedAt: existing.updatedAt } : written;
      const pages = existing
        ? current.pages.map((candidate) => (candidate.id === page.id ? page : candidate))
        : [...current.pages, page];
      return snapshotOf(current.revision + 1, pages, current.mainPageId);
    }
    case "set-publication": {
      const existing = current.pages.find((page) => page.id === change.pageId);
      if (!existing) refuse("unknown-page");
      if (samePublication(existing.published, change.publication ?? undefined)) return current;
      const { published: _previous, ...rest } = existing;
      const page: DashboardPage = change.publication === null ? rest : { ...rest, published: change.publication };
      const pages = current.pages.map((candidate) => (candidate.id === page.id ? page : candidate));
      return snapshotOf(current.revision + 1, pages, current.mainPageId);
    }
  }
}

function samePublication(
  left: DashboardPagePublication | undefined,
  right: DashboardPagePublication | undefined,
): boolean {
  if (left === undefined || right === undefined) return left === right;
  return (
    left.siteId === right.siteId &&
    left.hostname === right.hostname &&
    left.publicUrl === right.publicUrl &&
    left.contentHash === right.contentHash &&
    left.publishedAt === right.publishedAt &&
    left.expiresAt === right.expiresAt &&
    left.pageUpdatedAt === right.pageUpdatedAt &&
    left.access?.salt === right.access?.salt &&
    left.access?.key === right.access?.key
  );
}

export function withoutDashboardPageAgents(
  snapshot: DashboardPagesSnapshot,
  keep: (agentId: string) => boolean,
): DashboardPagesSnapshot {
  const pages = snapshot.pages.filter((page) => keep(page.agentId));
  return pages.length === snapshot.pages.length ? snapshot : snapshotOf(snapshot.revision, pages, snapshot.mainPageId);
}

export function activeDashboardPublication(page: DashboardPage): DashboardPagePublication | undefined {
  const publication = page.published;
  return typeof publication?.expiresAt === "string" && Date.parse(publication.expiresAt) <= Date.now()
    ? undefined
    : publication;
}

export function dashboardPagePublicOutdated(page: DashboardPage): boolean {
  const publication = activeDashboardPublication(page);
  return (
    publication !== undefined && (publication.expiresAt === undefined || publication.pageUpdatedAt !== page.updatedAt)
  );
}

export function dashboardPageSummary(page: DashboardPage, nextRefreshAt: string | undefined): DashboardPageSummary {
  const publication = activeDashboardPublication(page);
  return {
    id: page.id,
    agentId: page.agentId,
    title: page.title,
    ...(page.icon === undefined ? {} : { icon: page.icon }),
    ...(page.html === undefined ? {} : { html: true as const }),
    ...(page.sources === undefined ? {} : { sources: page.sources }),
    ...(nextRefreshAt === undefined ? {} : { nextRefreshAt }),
    ...(publication === undefined ? {} : { publicUrl: publication.publicUrl, publishedAt: publication.publishedAt }),
    ...(publication?.access === undefined ? {} : { protected: true as const }),
    ...(dashboardPagePublicOutdated(page) ? { publicOutdated: true as const } : {}),
    updatedAt: page.updatedAt,
  };
}

export function dashboardPageView(page: DashboardPage, nextRefreshAt: string | undefined): DashboardPageView {
  const { html: _kind, ...summary } = dashboardPageSummary(page, nextRefreshAt);
  return page.html === undefined ? { ...summary, markdown: page.markdown ?? "" } : { ...summary, html: page.html };
}

function invalid(label: string): never {
  throw new Error(`Invalid ${label}.`);
}

function identifier(value: unknown, label: string): string {
  if (!isIdentifier(value)) invalid(label);
  return value;
}

function boundedText(value: unknown, limit: number, label: string): string {
  if (!isString(value) || value.length === 0 || value.length > limit) invalid(label);
  return value;
}

function time(value: unknown, label: string): string {
  if (!isString(value) || value.length > 64 || Number.isNaN(Date.parse(value))) invalid(label);
  return value;
}

function exact(value: unknown, names: readonly string[], label: string): DynamicRecord {
  if (!isDynamicRecord(value) || Object.keys(value).some((key) => !names.includes(key))) invalid(label);
  return value;
}

function decodeSources(value: unknown): string[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > DASHBOARD_PAGE_LIMITS.sources)
    invalid("dashboard page sources");
  return value.map((source) => boundedText(source, DASHBOARD_PAGE_LIMITS.source, "dashboard page source"));
}

function decodeIcon(value: unknown): DashboardPageIcon | undefined {
  if (value === undefined) return undefined;
  if (!isString(value) || value.length > INPUT_LIMITS.identifier) invalid("dashboard page icon");
  return isDashboardPageIcon(value) ? value : undefined;
}

function revision(value: unknown): number {
  if (!isNumber(value) || !Number.isSafeInteger(value) || value < 0) invalid("dashboard pages revision");
  return value;
}

function unique<Item extends { id: string }>(items: Item[]): Item[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

function decodeContent(input: DynamicRecord): DashboardPageContent {
  if (input.html !== undefined) {
    if (input.markdown !== undefined) invalid("dashboard page text");
    return { html: boundedText(input.html, DASHBOARD_PAGE_LIMITS.html, "dashboard page HTML") };
  }
  return { markdown: boundedText(input.markdown, DASHBOARD_PAGE_LIMITS.markdown, "dashboard page text") };
}

function artifactUrl(value: unknown, label: string): string {
  const text = boundedText(value, DASHBOARD_PAGE_LIMITS.publicUrl, label);
  if (!isArtifactPublicUrl(text)) invalid(label);
  return text;
}

const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

function base64Text(value: unknown, length: number, label: string): string {
  if (!isString(value) || value.length !== length || !BASE64.test(value)) invalid(label);
  return value;
}

function decodeProtection(value: unknown): DashboardPageProtection {
  const input = exact(value, ["salt", "key"], "dashboard publication access");
  return {
    salt: base64Text(input.salt, DASHBOARD_PAGE_LIMITS.protectionSalt, "dashboard publication access"),
    key: base64Text(input.key, DASHBOARD_PAGE_LIMITS.protectionKey, "dashboard publication access"),
  };
}

function decodePublication(value: unknown): DashboardPagePublication {
  const input = exact(
    value,
    ["siteId", "hostname", "publicUrl", "contentHash", "publishedAt", "expiresAt", "pageUpdatedAt", "access"],
    "dashboard publication",
  );
  const publication: DashboardPagePublication = {
    siteId: identifier(input.siteId, "dashboard publication site"),
    hostname: boundedText(input.hostname, DASHBOARD_PAGE_LIMITS.hostname, "dashboard publication host"),
    publicUrl: artifactUrl(input.publicUrl, "dashboard publication link"),
    contentHash: boundedText(input.contentHash, DASHBOARD_PAGE_LIMITS.contentHash, "dashboard publication hash"),
    publishedAt: time(input.publishedAt, "dashboard publication time"),
  };
  if (input.expiresAt !== undefined)
    publication.expiresAt = input.expiresAt === null ? null : time(input.expiresAt, "dashboard publication expiry");
  if (input.pageUpdatedAt !== undefined)
    publication.pageUpdatedAt = time(input.pageUpdatedAt, "dashboard publication page time");
  if (input.access !== undefined) publication.access = decodeProtection(input.access);
  return publication;
}

function decodeStoredPage(value: unknown): DashboardPage {
  const input = exact(
    value,
    [
      "id",
      "agentId",
      "title",
      "icon",
      "markdown",
      "html",
      "sources",
      "routineId",
      "published",
      "createdAt",
      "updatedAt",
    ],
    "dashboard page",
  );
  const page: DashboardPage = {
    id: identifier(input.id, "dashboard page"),
    agentId: identifier(input.agentId, "dashboard page agent"),
    title: boundedText(input.title, DASHBOARD_PAGE_LIMITS.title, "dashboard page title"),
    ...decodeContent(input),
    createdAt: time(input.createdAt, "dashboard page time"),
    updatedAt: time(input.updatedAt, "dashboard page time"),
  };
  const icon = decodeIcon(input.icon);
  if (icon !== undefined) page.icon = icon;
  if (input.sources !== undefined) page.sources = decodeSources(input.sources);
  if (input.routineId !== undefined) page.routineId = identifier(input.routineId, "dashboard page routine");
  if (input.published !== undefined) page.published = decodePublication(input.published);
  return page;
}

export function decodeDashboardPagesSnapshot(value: unknown): DashboardPagesSnapshot {
  if (!isDynamicRecord(value)) invalid("dashboard pages");
  if (!Array.isArray(value.pages) || value.pages.length > DASHBOARD_PAGE_LIMITS.pages) invalid("dashboard pages");
  const pages = unique(value.pages.map(decodeStoredPage));
  const main = value.mainPageId === undefined ? undefined : identifier(value.mainPageId, "dashboard main page");
  return snapshotOf(revision(value.revision), pages, main);
}

const VIEW_FIELDS = [
  "id",
  "agentId",
  "title",
  "icon",
  "sources",
  "nextRefreshAt",
  "publicUrl",
  "publishedAt",
  "protected",
  "publicOutdated",
  "updatedAt",
] as const;

function decodeViewFields(input: DynamicRecord): Omit<DashboardPageSummary, "html"> {
  const summary: Omit<DashboardPageSummary, "html"> = {
    id: identifier(input.id, "dashboard page"),
    agentId: identifier(input.agentId, "dashboard page agent"),
    title: boundedText(input.title, DASHBOARD_PAGE_LIMITS.title, "dashboard page title"),
    updatedAt: time(input.updatedAt, "dashboard page time"),
  };
  const icon = decodeIcon(input.icon);
  if (icon !== undefined) summary.icon = icon;
  if (input.sources !== undefined) summary.sources = decodeSources(input.sources);
  if (input.nextRefreshAt !== undefined) summary.nextRefreshAt = time(input.nextRefreshAt, "dashboard page schedule");
  if (input.publicUrl !== undefined) summary.publicUrl = artifactUrl(input.publicUrl, "dashboard page link");
  if (input.publishedAt !== undefined) {
    if (!summary.publicUrl) invalid("dashboard publication");
    summary.publishedAt = time(input.publishedAt, "dashboard publication time");
  }
  if (input.protected !== undefined) {
    if (input.protected !== true || summary.publicUrl === undefined) invalid("dashboard page access");
    summary.protected = true;
  }
  if (input.publicOutdated !== undefined) {
    if (input.publicOutdated !== true || summary.publicUrl === undefined) invalid("dashboard page publication");
    summary.publicOutdated = true;
  }
  return summary;
}

export function decodeDashboardPageSummary(value: unknown): DashboardPageSummary {
  const input = exact(value, [...VIEW_FIELDS, "html"], "dashboard page");
  if (input.html !== undefined && input.html !== true) invalid("dashboard page kind");
  const summary = decodeViewFields(input);
  return input.html === true ? { ...summary, html: true } : summary;
}

export function decodeDashboardPageList(value: unknown): DashboardPageList {
  const input = exact(value, ["revision", "pages", "mainPageId", "canPublish"], "dashboard pages");
  if (!Array.isArray(input.pages) || input.pages.length > DASHBOARD_PAGE_LIMITS.pages) invalid("dashboard pages");
  if (input.canPublish !== undefined && input.canPublish !== true) invalid("dashboard pages");
  const pages = unique(input.pages.map(decodeDashboardPageSummary));
  const list: DashboardPageList = { revision: revision(input.revision), pages };
  if (input.canPublish === true) list.canPublish = true;
  if (input.mainPageId === undefined) return list;
  const main = identifier(input.mainPageId, "dashboard main page");
  return pages.some((page) => page.id === main) ? { ...list, mainPageId: main } : list;
}

export function decodeOptionalDashboardPageList(value: unknown): DashboardPageList | null {
  return value === null ? null : decodeDashboardPageList(value);
}

export function decodeDashboardPageView(value: unknown): DashboardPageView {
  const input = exact(value, [...VIEW_FIELDS, "markdown", "html"], "dashboard page");
  return { ...decodeViewFields(input), ...decodeContent(input) };
}

export function decodeOptionalDashboardPageView(value: unknown): DashboardPageView | null {
  return value === null ? null : decodeDashboardPageView(value);
}

export function parseDashboardPageRead(value: unknown): DashboardPageRead {
  const input = exact(value, ["pageId"], "dashboard page request");
  return { pageId: identifier(input.pageId, "dashboard page") };
}

export function parseDashboardPageImport(value: unknown): DashboardPageImport {
  const input = exact(value, ["agentId", "revision", "title", "markdown"], "dashboard page import");
  if (!isString(input.revision) || !isUuidV4(input.revision)) invalid("dashboard revision");
  const title = boundedText(input.title, DASHBOARD_PAGE_LIMITS.title, "dashboard title");
  if (!title.trim() || hasUnsafeAccountNameCharacters(title) || !isCommunityDashboardMarkdown(input.markdown))
    invalid("dashboard page content");
  return {
    agentId: identifier(input.agentId, "dashboard agent"),
    revision: input.revision.toLowerCase(),
    title: title.trim(),
    markdown: input.markdown,
  };
}

export function isDashboardPagePassword(value: string): boolean {
  const length = [...value.normalize("NFC")].length;
  return (
    value.trim().length > 0 &&
    !/[\r\n]/u.test(value) &&
    length >= DASHBOARD_PAGE_LIMITS.passwordMin &&
    length <= DASHBOARD_PAGE_LIMITS.passwordMax
  );
}

function decodePassword(value: unknown): string | null {
  if (value === null) return null;
  if (!isString(value) || value.length > DASHBOARD_PAGE_LIMITS.passwordMax * 4 || !isDashboardPagePassword(value))
    invalid("dashboard page password");
  return value;
}

function publishAction(pageId: string, password: unknown): Extract<DashboardPageAction, { type: "publish" }> {
  return password === undefined
    ? { type: "publish", pageId }
    : { type: "publish", pageId, password: decodePassword(password) };
}

function setIcon(value: unknown): DashboardPageIcon | null {
  if (value === null) return null;
  if (!isDashboardPageIcon(value)) invalid("dashboard page icon");
  return value;
}

export function parseDashboardPageAction(value: unknown): DashboardPageAction {
  const input = exact(
    value,
    ["type", "pageId", "password", "icon", "expectedUpdatedAt", "expectedPublishedAt"],
    "dashboard page action",
  );
  const pageId = identifier(input.pageId, "dashboard page");
  if (
    input.type !== "publish" &&
    (input.password !== undefined || input.expectedUpdatedAt !== undefined || input.expectedPublishedAt !== undefined)
  )
    invalid("dashboard page action");
  if (input.type !== "set-icon" && input.icon !== undefined) invalid("dashboard page action");
  if (input.type === "remove") return { type: "remove", pageId };
  if (input.type === "set-main") return { type: "set-main", pageId };
  if (input.type === "set-icon") return { type: "set-icon", pageId, icon: setIcon(input.icon) };
  if (input.type === "publish") {
    const action = publishAction(pageId, input.password);
    if (input.expectedUpdatedAt !== undefined)
      action.expectedUpdatedAt = time(input.expectedUpdatedAt, "dashboard page time");
    if (input.expectedPublishedAt !== undefined)
      action.expectedPublishedAt =
        input.expectedPublishedAt === null ? null : time(input.expectedPublishedAt, "dashboard publication time");
    return action;
  }
  if (input.type === "unpublish") return { type: "unpublish", pageId };
  return invalid("dashboard page action");
}

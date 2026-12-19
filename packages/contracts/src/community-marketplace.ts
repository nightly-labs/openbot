import { APP_THEME_PALETTE_COLORS, type AppThemePalette, isAppThemePalette } from "./app-appearance";
import { INPUT_LIMITS } from "./input-limits";
import { guardedDecoder, guardedListDecoder } from "./ipc-decoding";
import { COMPUTER_USE_MCP_SERVER_NAME, isReservedMcpServerName } from "./ipc-mcp-servers";
import { type DynamicRecord, isBoolean, isDynamicRecord, isOneOf, isString } from "./runtime-values";
import { hasUnsafeAccountNameCharacters, isUuidV4, isValidHostname } from "./validation";

export const COMMUNITY_KINDS = ["app", "agent", "skill", "dashboard", "theme"] as const;
export type CommunityKind = (typeof COMMUNITY_KINDS)[number];

export type CommunityThemePayload = Pick<AppThemePalette, "scheme" | "colors">;

export type CommunityContent =
  | { kind: "app"; payload: { url: string } }
  | { kind: "agent"; payload: { instructions: string } }
  | { kind: "skill"; payload: { instructions: string } }
  | { kind: "dashboard"; payload: { markdown: string } }
  | { kind: "theme"; payload: CommunityThemePayload };

interface CommunityMetadata {
  name: string;
  tagline: string;
  version: string;
  notes: string;
}

export type CommunityDraft = CommunityMetadata &
  CommunityContent & {
    requestId: string;
    listingId?: string;
    baseRevision?: string;
  };

export type CommunityListing = CommunityMetadata &
  CommunityContent & {
    id: string;
    revision: string;
    creator: string;
    verified: boolean;
    updatedAt: string;
  };

const COMMUNITY_STATUSES = ["inReview", "changesRequested", "listed", "verified"] as const;
export type CommunitySubmissionStatus = (typeof COMMUNITY_STATUSES)[number];

export interface CommunityPage {
  listings: CommunityListing[];
  nextCursor: string | null;
}

export interface CommunitySubmission {
  listing: CommunityListing;
  status: CommunitySubmissionStatus;
  feedback?: string;
  liveVersion?: string;
  removedVersion?: string;
  versions: { version: string; notes: string; updatedAt: string }[];
}

const METADATA_KEYS = ["kind", "name", "tagline", "version", "notes", "payload"];
const DRAFT_KEYS = [...METADATA_KEYS, "requestId", "listingId", "baseRevision"];
const LISTING_KEYS = [...METADATA_KEYS, "id", "revision", "creator", "verified", "updatedAt"];
const VERSION = /^(?:(?:0|[1-9]\d{0,5})\.){2}(?:0|[1-9]\d{0,5})$/u;

export function isCommunityVersion(value: unknown): value is string {
  return isString(value) && VERSION.test(value);
}

export function compareCommunityVersions(left: string, right: string): number {
  const other = right.split(".");
  for (const [index, part] of left.split(".").entries()) {
    const difference = Number(part) - Number(other[index]);
    if (difference) return difference;
  }
  return 0;
}

export function validCommunityUpdateVersion(version: string, entry?: CommunitySubmission) {
  const prior = entry?.liveVersion ?? entry?.removedVersion;
  return isCommunityVersion(version) && (!prior || compareCommunityVersions(version, prior) > 0);
}

export function nextCommunityVersion(entry?: CommunitySubmission) {
  if (!entry) return "1.0.0";
  const version = entry.listing.version;
  if (
    entry.status === "inReview" ||
    (entry.status === "changesRequested" && validCommunityUpdateVersion(version, entry))
  )
    return version;
  const [major = 0, minor = 0, patch = 0] = version.split(".").map(Number);
  if (patch < 999999) return `${major}.${minor}.${patch + 1}`;
  if (minor < 999999) return `${major}.${minor + 1}.0`;
  return `${major + 1}.0.0`;
}

export function communityBodyLimit(kind: CommunityKind): number {
  return kind === "agent" ? INPUT_LIMITS.agentDescription : 40_000;
}

export function communityTaglineLimit(kind: CommunityKind): number {
  return kind === "agent" ? INPUT_LIMITS.agentTitle : 180;
}

function onlyKeys(record: DynamicRecord, keys: readonly string[]): boolean {
  return Object.keys(record).every((key) => keys.includes(key));
}

function identifier(value: unknown): value is string {
  return isString(value) && isUuidV4(value) && value === value.toLowerCase();
}

function timestamp(value: unknown): value is string {
  if (!isString(value) || value.length !== 24) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString() === value;
}

function label(value: unknown, limit: number): value is string {
  return (
    isString(value) &&
    value.length > 0 &&
    value.length <= limit &&
    value.trim() === value &&
    !hasUnsafeAccountNameCharacters(value)
  );
}

function text(value: unknown, limit: number): value is string {
  return (
    isString(value) && value.length <= limit && !/[\p{Cs}\p{Bidi_Control}\u200b\ufeff]|(?![\t\n\r])\p{Cc}/u.test(value)
  );
}

export function isCommunityAppUrl(value: unknown): value is string {
  if (!isString(value) || value.length > 2048 || !/^https:\/\/[a-z0-9.-]+(?:\/[a-zA-Z0-9._~/-]*)?$/u.test(value))
    return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (!isValidHostname(url.hostname) || (value !== url.href && value !== url.origin)) return false;
  return (
    /\.[a-z]{2,}$/u.test(url.hostname) &&
    !/\.(?:localhost|local|internal|localdomain|lan|home|invalid|onion|arpa|test|corp)$/u.test(url.hostname)
  );
}

export function isCommunityDashboardMarkdown(value: unknown): value is string {
  return (
    text(value, communityBodyLimit("dashboard")) &&
    value.trim() !== "" &&
    !/(?:<[/!?a-z]|\]\s*[([]|!\[|^\s{0,3}\[[^\]\n]*\]\s*:|(?:https?|file|javascript|data|action|dashboard|openbot):|www\.)/imu.test(
      value,
    )
  );
}

function luminance(color: string): number {
  const channel = (offset: number) => {
    const value = Number.parseInt(color.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function readable(foreground: string, background: string): boolean {
  const a = luminance(foreground);
  const b = luminance(background);
  return Math.max(a, b) + 0.05 >= 3 * (Math.min(a, b) + 0.05);
}

export function isCommunityThemePayload(value: unknown): value is CommunityThemePayload {
  if (!isDynamicRecord(value) || !onlyKeys(value, ["scheme", "colors"])) return false;
  const palette = { ...value, id: "community", name: "community" };
  if (!isAppThemePalette(palette)) return false;
  const { colors } = palette;
  return (
    onlyKeys(colors, APP_THEME_PALETTE_COLORS) &&
    APP_THEME_PALETTE_COLORS.every((key) => colors[key].length === 7) &&
    [colors.canvas, colors.surface, colors.sidebar].every((background) => readable(colors.text, background)) &&
    readable(colors.accentForeground, colors.accent)
  );
}

export function isMarketplaceTheme(value: unknown): value is AppThemePalette {
  return (
    isAppThemePalette(value) &&
    Object.keys(value).length === 4 &&
    value.id.startsWith("marketplace-") &&
    identifier(value.id.slice("marketplace-".length)) &&
    label(value.name, 64) &&
    isCommunityThemePayload({ scheme: value.scheme, colors: value.colors })
  );
}

function content(value: DynamicRecord): boolean {
  const { kind, name, tagline, version, notes, payload } = value;
  if (
    !isOneOf(COMMUNITY_KINDS, kind) ||
    !isDynamicRecord(payload) ||
    !label(name, 64) ||
    !label(tagline, communityTaglineLimit(kind)) ||
    !isCommunityVersion(version) ||
    !text(notes, 1000)
  )
    return false;
  switch (kind) {
    case "app":
      return (
        onlyKeys(payload, ["url"]) &&
        isCommunityAppUrl(payload.url) &&
        !isReservedMcpServerName(name) &&
        name.toLowerCase() !== COMPUTER_USE_MCP_SERVER_NAME
      );
    case "dashboard":
      return onlyKeys(payload, ["markdown"]) && isCommunityDashboardMarkdown(payload.markdown);
    case "theme":
      return isCommunityThemePayload(payload);
    case "agent":
    case "skill":
      return (
        onlyKeys(payload, ["instructions"]) &&
        text(payload.instructions, communityBodyLimit(kind)) &&
        payload.instructions.trim() !== ""
      );
  }
}

export function isCommunityDraft(value: unknown): value is CommunityDraft {
  return (
    isDynamicRecord(value) &&
    onlyKeys(value, DRAFT_KEYS) &&
    identifier(value.requestId) &&
    ((value.listingId === undefined && value.baseRevision === undefined) ||
      (identifier(value.listingId) && identifier(value.baseRevision))) &&
    content(value)
  );
}

export function isCommunityListing(value: unknown): value is CommunityListing {
  return (
    isDynamicRecord(value) &&
    onlyKeys(value, LISTING_KEYS) &&
    identifier(value.id) &&
    identifier(value.revision) &&
    label(value.creator, INPUT_LIMITS.accountName) &&
    timestamp(value.updatedAt) &&
    isBoolean(value.verified) &&
    content(value)
  );
}

export function isCommunitySubmission(value: unknown): value is CommunitySubmission {
  return (
    isDynamicRecord(value) &&
    onlyKeys(value, ["listing", "status", "feedback", "liveVersion", "removedVersion", "versions"]) &&
    isCommunityListing(value.listing) &&
    isOneOf(COMMUNITY_STATUSES, value.status) &&
    (value.feedback === undefined || text(value.feedback, 2000)) &&
    (value.liveVersion === undefined || isCommunityVersion(value.liveVersion)) &&
    (value.removedVersion === undefined || isCommunityVersion(value.removedVersion)) &&
    Array.isArray(value.versions) &&
    value.versions.every(
      (item) =>
        isDynamicRecord(item) &&
        onlyKeys(item, ["version", "notes", "updatedAt"]) &&
        isCommunityVersion(item.version) &&
        text(item.notes, 1000) &&
        timestamp(item.updatedAt),
    )
  );
}

export const decodeCommunityDraft = guardedDecoder(isCommunityDraft, "marketplace submission");
export const decodeCommunityListing = guardedDecoder(isCommunityListing, "community listing");
export function decodeCommunityPage(value: unknown): CommunityPage {
  if (
    !isDynamicRecord(value) ||
    !Array.isArray(value.listings) ||
    !value.listings.every(isCommunityListing) ||
    !(
      value.nextCursor === null ||
      (isString(value.nextCursor) && value.nextCursor.length > 0 && value.nextCursor.length <= 512)
    )
  ) {
    throw new Error("Invalid community page.");
  }
  return { listings: value.listings, nextCursor: value.nextCursor };
}
export const decodeCommunitySubmission = guardedDecoder(isCommunitySubmission, "community submission");
export const decodeCommunitySubmissions = guardedListDecoder(isCommunitySubmission, "community submissions");

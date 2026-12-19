import type { DisplayList, SheetInfo, Viewport } from "@betteroffice/xlsx";
import { isDocxMimeType, isXlsxMimeType, playableMediaKind } from "./attachment-files";
import { isImageSizeValue } from "./image-size";
import { INPUT_LIMITS } from "./input-limits";
import { isBoundedString, isIdentifier, isNullableBoundedString } from "./ipc-bounded-values";
import { guardedDecoder } from "./ipc-decoding";
import { isBoolean, isDynamicRecord, isNumber, isOneOf } from "./runtime-values";
import { isAttachmentThumbhash } from "./team-protocol/attachment-thumbhash-v1";

export type AttachmentKind = "image" | "file";
export type AttachmentPreviewKind = "image" | "pdf" | "text" | "none";

export interface AttachmentSummary {
  id: string;
  name: string;
  size: number;
  kind: AttachmentKind;
  mimeType: string;
  previewKind: AttachmentPreviewKind;
  previewUrl: string | null;
  width?: number;
  height?: number;
  thumbhash?: string;
}

export function isAttachmentSummary(value: unknown): value is AttachmentSummary {
  return (
    isDynamicRecord(value) &&
    isIdentifier(value.id) &&
    isBoundedString(value.name, INPUT_LIMITS.attachmentName) &&
    isNumber(value.size) &&
    value.size >= 0 &&
    isOneOf(["image", "file"] as const, value.kind) &&
    isBoundedString(value.mimeType, INPUT_LIMITS.mimeType) &&
    isOneOf(["image", "pdf", "text", "none"] as const, value.previewKind) &&
    (value.previewUrl === null || isBoundedString(value.previewUrl, INPUT_LIMITS.avatarUrl)) &&
    (value.width === undefined || isImageSizeValue(value.width)) &&
    (value.height === undefined || isImageSizeValue(value.height)) &&
    (value.thumbhash === undefined || isAttachmentThumbhash(value.thumbhash))
  );
}

export function canPreviewAttachment(attachment: AttachmentSummary): boolean {
  return (
    attachment.previewKind !== "none" ||
    playableMediaKind(attachment.mimeType) !== null ||
    isXlsxMimeType(attachment.mimeType) ||
    isDocxMimeType(attachment.mimeType)
  );
}

export type DraftAttachment = AttachmentSummary;

export interface ChooseAttachmentsInput {
  filter: "all" | "images";
}

export interface AttachmentDataInput {
  name: string;
  mimeType: string;
  bytes: Uint8Array;
}

export interface ImportAttachmentsInput {
  paths: string[];
  data: AttachmentDataInput[];
  requestId?: string;
}

export interface AttachmentImportFile {
  preview?: Promise<string | null> | undefined;
  name: string;
  size: number;
}

export type AttachmentImportEvent =
  | { type: "started"; requestId: string; serverId: string; files: AttachmentImportFile[] }
  | { type: "progress"; requestId: string; serverId: string; sent: number; total: number }
  | { type: "completed"; requestId: string; serverId: string; attachments: DraftAttachment[] }
  | { type: "error"; requestId: string; serverId: string; message: string };

export interface AttachmentImportProgress {
  serverId: string;
  requestId: string;
  sent: number;
  total: number;
}

export interface DownloadAttachmentsInput {
  attachments: { id: string; name: string }[];
}

export interface OpenAttachmentInput {
  attachmentId: string;
  action: "open" | "reveal" | "download";
  size?: number;
}

export interface AttachmentDownloadProgress {
  serverId: string;
  attachmentId: string;
  received: number;
  total: number;
}

export type FileAction = "open" | "reveal" | "download";

export interface OpenSharedFileInput {
  path: string;
  action?: FileAction;
}

export interface OpenWorkspaceFileInput {
  agentId: string;
  path: string;
  action?: FileAction;
}

export interface PreviewSharedFileInput extends OpenSharedFileInput {
  maxBytes?: number;
}

export interface PreviewWorkspaceFileInput extends OpenWorkspaceFileInput {
  maxBytes?: number;
  exactPath?: boolean;
}

export const WORKSPACE_DIRECTORY_LIMIT = 500;

export interface WorkspaceDirectoryEntry {
  name: string;
  path: string;
  kind: "file" | "directory";
  size: number;
  modifiedAt: number;
}

export interface WorkspaceDirectory {
  name: string;
  path: string;
  root: string;
  parentPath: string | null;
  entries: WorkspaceDirectoryEntry[];
  truncated: boolean;
}

const WORKSPACE_DIRECTORY_ENTRY_KINDS = ["file", "directory"] as const;

function isWorkspaceDirectoryEntry(value: unknown): value is WorkspaceDirectoryEntry {
  return (
    isDynamicRecord(value) &&
    isBoundedString(value.name, 1_024) &&
    isBoundedString(value.path, INPUT_LIMITS.path) &&
    isOneOf(WORKSPACE_DIRECTORY_ENTRY_KINDS, value.kind) &&
    isNumber(value.size) &&
    isNumber(value.modifiedAt)
  );
}

export function isWorkspaceDirectory(value: unknown): value is WorkspaceDirectory {
  return (
    isDynamicRecord(value) &&
    isBoundedString(value.name, 1_024) &&
    isBoundedString(value.path, INPUT_LIMITS.path) &&
    isBoundedString(value.root, INPUT_LIMITS.path) &&
    isNullableBoundedString(value.parentPath, INPUT_LIMITS.path) &&
    Array.isArray(value.entries) &&
    value.entries.length <= WORKSPACE_DIRECTORY_LIMIT &&
    value.entries.every(isWorkspaceDirectoryEntry) &&
    isBoolean(value.truncated)
  );
}

export const decodeWorkspaceDirectory = guardedDecoder(isWorkspaceDirectory, "workspace directory");

export const SPREADSHEET_CELL_LIMITS = {
  input: 32_767,
  sheetName: 255,
  rows: 1_048_576,
  columns: 16_384,
} as const;

export type SpreadsheetFileTarget =
  | { kind: "workspace"; agentId: string; path: string }
  | { kind: "shared"; path: string };

export interface SpreadsheetCellInput {
  file: SpreadsheetFileTarget;
  sheet: string;
  row: number;
  column: number;
}

export interface EditSpreadsheetCellInput extends SpreadsheetCellInput {
  input: string;
}

export interface SpreadsheetCellValue {
  input: string;
  formula: boolean;
}

function isSpreadsheetCellValue(value: unknown): value is SpreadsheetCellValue {
  return (
    isDynamicRecord(value) && isBoundedString(value.input, SPREADSHEET_CELL_LIMITS.input) && isBoolean(value.formula)
  );
}

export const decodeSpreadsheetCellValue = guardedDecoder(isSpreadsheetCellValue, "spreadsheet cell");

export const SPREADSHEET_PREVIEW_LIMITS = {
  bytes: 50 * 1024 * 1024,
  sheets: 1_000,
  viewportExtent: 16_384,
  viewportOffset: 100_000_000,
  assetId: 512,
  handleId: 128,
} as const;

export interface SpreadsheetPreviewSession {
  handleId: string;
  sheetInfo: SheetInfo;
}

export interface SpreadsheetViewportInput {
  handleId: string;
  sheetIndex: number;
  viewport: Viewport;
}

export interface SpreadsheetViewportFrame {
  sheetInfo: SheetInfo;
  displayList: DisplayList;
}

export interface SpreadsheetMediaInput {
  handleId: string;
  assetId: string;
}

export interface SpreadsheetPreviewCellInput {
  handleId: string;
  sheetIndex: number;
  row: number;
  column: number;
}

function isNonNegativeFinite(value: unknown): value is number {
  return isNumber(value) && Number.isFinite(value) && value >= 0;
}

function isSpreadsheetSheetInfo(value: unknown): value is SheetInfo {
  return (
    isDynamicRecord(value) &&
    Array.isArray(value.sheetIds) &&
    value.sheetIds.length <= SPREADSHEET_PREVIEW_LIMITS.sheets &&
    value.sheetIds.every((id) => isBoundedString(id, SPREADSHEET_CELL_LIMITS.sheetName)) &&
    Array.isArray(value.sheetNames) &&
    value.sheetNames.length <= SPREADSHEET_PREVIEW_LIMITS.sheets &&
    value.sheetNames.every((name) => isBoundedString(name, SPREADSHEET_CELL_LIMITS.sheetName)) &&
    isNonNegativeFinite(value.activeSheet) &&
    isNonNegativeFinite(value.contentWidth) &&
    isNonNegativeFinite(value.contentHeight) &&
    isNonNegativeFinite(value.frozenRows) &&
    isNonNegativeFinite(value.frozenCols) &&
    isNonNegativeFinite(value.initialScrollX) &&
    isNonNegativeFinite(value.initialScrollY)
  );
}

function isSpreadsheetDisplayList(value: unknown): value is DisplayList {
  if (!isDynamicRecord(value)) return false;
  if (!isNonNegativeFinite(value.width) || !isNonNegativeFinite(value.height) || !Array.isArray(value.commands))
    return false;
  if (value.grid !== undefined) {
    if (!isDynamicRecord(value.grid)) return false;
    if (
      !isNonNegativeFinite(value.grid.startRow) ||
      !isNonNegativeFinite(value.grid.startCol) ||
      !Array.isArray(value.grid.rowOffsets) ||
      !Array.isArray(value.grid.colOffsets)
    )
      return false;
  }
  return true;
}

function isSpreadsheetPreviewSession(value: unknown): value is SpreadsheetPreviewSession {
  return (
    isDynamicRecord(value) &&
    isBoundedString(value.handleId, SPREADSHEET_PREVIEW_LIMITS.handleId) &&
    isSpreadsheetSheetInfo(value.sheetInfo)
  );
}

function isSpreadsheetViewportFrame(value: unknown): value is SpreadsheetViewportFrame {
  return (
    isDynamicRecord(value) && isSpreadsheetSheetInfo(value.sheetInfo) && isSpreadsheetDisplayList(value.displayList)
  );
}

function isOptionalSpreadsheetBytes(value: unknown): value is Uint8Array | null {
  return value === null || value instanceof Uint8Array;
}

function isOptionalSpreadsheetCellValue(value: unknown): value is SpreadsheetCellValue | null {
  return value === null || isSpreadsheetCellValue(value);
}

export const decodeSpreadsheetPreviewSession = guardedDecoder(
  isSpreadsheetPreviewSession,
  "spreadsheet preview session",
);
export const decodeSpreadsheetViewportFrame = guardedDecoder(isSpreadsheetViewportFrame, "spreadsheet viewport frame");
export const decodeOptionalSpreadsheetBytes = guardedDecoder(isOptionalSpreadsheetBytes, "spreadsheet media bytes");
export const decodeOptionalSpreadsheetCellValue = guardedDecoder(
  isOptionalSpreadsheetCellValue,
  "spreadsheet preview cell",
);

export const FILE_PREVIEW_KINDS = [
  "markdown",
  "text",
  "image",
  "pdf",
  "audio",
  "video",
  "spreadsheet",
  "document",
  "none",
] as const;

export type FilePreviewKind = (typeof FILE_PREVIEW_KINDS)[number];

export function isFilePreviewKind(value: unknown): value is FilePreviewKind {
  return isOneOf(FILE_PREVIEW_KINDS, value);
}

export interface FilePreview {
  name: string;
  size: number;
  mimeType: string;
  previewKind: FilePreviewKind;
  bytes: Uint8Array | null;
  pageUrl?: string;
  revealOnly?: true;
}

export function isFilePreviewPageUrl(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^openbot-visual:\/\/preview\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u.test(value)
  );
}

export function filePreviewKindForFile(name: string, mimeType: string): FilePreviewKind {
  if (/\.(md|markdown)$/iu.test(name)) return "markdown";
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType === "application/pdf") return "pdf";
  if (isXlsxMimeType(mimeType)) return "spreadsheet";
  if (isDocxMimeType(mimeType)) return "document";
  const media = playableMediaKind(mimeType);
  if (media) return media;
  if (mimeType.startsWith("text/") || mimeType === "application/json" || mimeType === "message/rfc822") return "text";
  return "none";
}

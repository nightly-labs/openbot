import type {
  SpreadsheetCellValue,
  SpreadsheetPreviewCellInput,
  SpreadsheetPreviewSession,
  SpreadsheetViewportFrame,
  SpreadsheetViewportInput,
} from "@openbot/contracts/ipc";

export type SpreadsheetEditRefusal = "too-large" | "sheet-missing" | "not-editable";
export type SpreadsheetWorkerRefusal = SpreadsheetEditRefusal | "preview-closed";

interface SpreadsheetCellTarget {
  path: string;
  sheet: string;
  row: number;
  column: number;
}

export type SpreadsheetWorkerJob =
  | (SpreadsheetCellTarget & { kind: "read" })
  | (SpreadsheetCellTarget & { kind: "edit"; input: string })
  | { kind: "preview-open"; bytes: Uint8Array }
  | ({ kind: "preview-render" } & SpreadsheetViewportInput)
  | { kind: "preview-media"; handleId: string; assetId: string }
  | ({ kind: "preview-cell" } & SpreadsheetPreviewCellInput)
  | { kind: "preview-close"; handleId: string };

export type SpreadsheetWorkerRequest = SpreadsheetWorkerJob & { id: number };

export type SpreadsheetWorkerValue =
  | SpreadsheetCellValue
  | SpreadsheetPreviewSession
  | SpreadsheetViewportFrame
  | Uint8Array
  | null;

export type SpreadsheetWorkerReply =
  | { id: number; value: SpreadsheetWorkerValue }
  | { id: number; refusal: SpreadsheetWorkerRefusal }
  | { id: number; failure: string };

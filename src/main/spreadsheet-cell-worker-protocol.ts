import type { SpreadsheetCellValue } from "@openbot/contracts/ipc";

export type SpreadsheetEditRefusal = "too-large" | "sheet-missing" | "not-editable";

interface SpreadsheetCellTarget {
  path: string;
  sheet: string;
  row: number;
  column: number;
}

export type SpreadsheetWorkerJob =
  | (SpreadsheetCellTarget & { kind: "read" })
  | (SpreadsheetCellTarget & { kind: "edit"; input: string });

export type SpreadsheetWorkerRequest = SpreadsheetWorkerJob & { id: number };

export type SpreadsheetWorkerReply =
  | { id: number; value: SpreadsheetCellValue | null }
  | { id: number; refusal: SpreadsheetEditRefusal }
  | { id: number; failure: string };

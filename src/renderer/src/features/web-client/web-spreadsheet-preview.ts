import type { WorkbookHandle } from "@betteroffice/xlsx";
import {
  SPREADSHEET_PREVIEW_LIMITS,
  type SpreadsheetCellValue,
  type SpreadsheetMediaInput,
  type SpreadsheetPreviewCellInput,
  type SpreadsheetPreviewSession,
  type SpreadsheetViewportFrame,
  type SpreadsheetViewportInput,
} from "@openbot/contracts/ipc";

const MAX_BROWSER_PREVIEWS = 4;

let enginePromise: Promise<typeof import("@betteroffice/xlsx")> | null = null;
const handles = new Map<string, WorkbookHandle>();
let nextId = 0;

function loadEngine(): Promise<typeof import("@betteroffice/xlsx")> {
  enginePromise ??= import("@betteroffice/xlsx")
    .then(async (module) => {
      await module.initWasm(undefined, { png: false });
      return module;
    })
    .catch((error: unknown) => {
      enginePromise = null;
      throw error;
    });
  return enginePromise;
}

function disposeHandle(handleId: string): void {
  const handle = handles.get(handleId);
  if (!handle) return;
  handles.delete(handleId);
  try {
    handle.dispose();
  } catch {
    return;
  }
}

export async function openWebSpreadsheetPreview(bytes: Uint8Array): Promise<SpreadsheetPreviewSession> {
  if (bytes.byteLength === 0 || bytes.byteLength > SPREADSHEET_PREVIEW_LIMITS.bytes)
    throw new Error("Invalid spreadsheet workbook.");
  const { openWorkbook } = await loadEngine();
  const workbook = openWorkbook(bytes);
  try {
    const sheetInfo = workbook.sheetInfo();
    if (sheetInfo.sheetNames.length === 0) throw new Error("The workbook contains no readable sheets.");
    while (handles.size >= MAX_BROWSER_PREVIEWS) {
      const oldest = handles.keys().next().value;
      if (!oldest) break;
      disposeHandle(oldest);
    }
    const handleId = `web-xlsx-${++nextId}`;
    handles.set(handleId, workbook);
    return { handleId, sheetInfo };
  } catch (error) {
    workbook.dispose();
    throw error;
  }
}

export async function renderWebSpreadsheetViewport(input: SpreadsheetViewportInput): Promise<SpreadsheetViewportFrame> {
  const workbook = handles.get(input.handleId);
  if (!workbook) throw new Error("Spreadsheet preview closed.");
  const count = workbook.sheetCount();
  if (input.sheetIndex < 0 || input.sheetIndex >= count) throw new Error("Sheet not found.");
  const current = workbook.sheetInfo();
  if (current.activeSheet !== input.sheetIndex) workbook.setActiveSheet(input.sheetIndex);
  const sheetInfo = current.activeSheet === input.sheetIndex ? current : workbook.sheetInfo();
  return { sheetInfo, displayList: workbook.displayList(input.viewport) };
}

export async function readWebSpreadsheetMedia(input: SpreadsheetMediaInput): Promise<Uint8Array | null> {
  const workbook = handles.get(input.handleId);
  if (!workbook) return null;
  try {
    return workbook.mediaBytes(input.assetId);
  } catch {
    return null;
  }
}

export async function readWebSpreadsheetPreviewCell(
  input: SpreadsheetPreviewCellInput,
): Promise<SpreadsheetCellValue | null> {
  const workbook = handles.get(input.handleId);
  if (!workbook) return null;
  try {
    const count = workbook.sheetCount();
    if (input.sheetIndex < 0 || input.sheetIndex >= count) return null;
    const cell = workbook.cell(input.sheetIndex, input.row, input.column);
    return { input: cell.input, formula: cell.isFormula };
  } catch {
    return null;
  }
}

export async function closeWebSpreadsheetPreview(handleId: string): Promise<void> {
  disposeHandle(handleId);
}

import { randomUUID } from "node:crypto";
import { readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { basename, dirname, extname, join } from "node:path";
import { initWasm, openWorkbook, type WorkbookHandle } from "@betteroffice/xlsx";
import type { SpreadsheetCellValue } from "@openbot/contracts/ipc";

const MAX_WORKBOOK_BYTES = 50 * 1024 * 1024;

let engine: Promise<void> | null = null;
const pendingWrites = new Map<string, Promise<unknown>>();

function startEngine(): Promise<void> {
  engine ??= initWasm(undefined, { png: false }).catch((error: unknown) => {
    engine = null;
    throw error;
  });
  return engine;
}

function serialized<T>(path: string, run: () => Promise<T>): Promise<T> {
  const previous = pendingWrites.get(path) ?? Promise.resolve();
  const next = previous.then(run, run);
  const settled = next.catch(() => undefined);
  pendingWrites.set(path, settled);
  void settled.then(() => {
    if (pendingWrites.get(path) === settled) pendingWrites.delete(path);
  });
  return next;
}

async function withWorkbook<T>(path: string, sheet: string, use: (workbook: WorkbookHandle, index: number) => T) {
  if (extname(path).toLowerCase() !== ".xlsx") throw new Error("Only .xlsx workbooks can be edited.");
  const metadata = await stat(path);
  if (metadata.size > MAX_WORKBOOK_BYTES) throw new Error("The workbook is too large to edit.");
  await startEngine();
  const workbook = openWorkbook(new Uint8Array(await readFile(path)));
  try {
    const index = workbook.sheetInfo().sheetNames.indexOf(sheet);
    if (index < 0) throw new Error("The sheet is no longer in the workbook.");
    return { result: use(workbook, index), mode: metadata.mode };
  } finally {
    workbook.dispose();
  }
}

async function replaceFile(path: string, bytes: Uint8Array, mode: number) {
  const temporary = join(dirname(path), `.${basename(path)}.${randomUUID()}.tmp`);
  try {
    await writeFile(temporary, bytes, { mode: mode & 0o777, flag: "wx" });
    await rename(temporary, path);
  } catch (error) {
    await rm(temporary, { force: true });
    throw error;
  }
}

export function readSpreadsheetCell(
  path: string,
  sheet: string,
  row: number,
  column: number,
): Promise<SpreadsheetCellValue> {
  return serialized(path, async () => {
    const { result } = await withWorkbook(path, sheet, (workbook, index) => workbook.cell(index, row, column));
    return { input: result.input, formula: result.isFormula };
  });
}

export function editSpreadsheetCell(
  path: string,
  sheet: string,
  row: number,
  column: number,
  input: string,
): Promise<void> {
  return serialized(path, async () => {
    const { result, mode } = await withWorkbook(path, sheet, (workbook, index) => {
      const edit = workbook.editCell(index, row, column, input);
      return edit.applied ? workbook.save() : null;
    });
    if (result) await replaceFile(path, result, mode);
  });
}

import { randomUUID } from "node:crypto";
import { chmod, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { basename, dirname, extname, join } from "node:path";
import { parentPort } from "node:worker_threads";
import { initWasm, openWorkbook, type WorkbookHandle } from "@betteroffice/xlsx";
import type {
  SpreadsheetEditRefusal,
  SpreadsheetWorkerReply,
  SpreadsheetWorkerRequest,
} from "./spreadsheet-cell-worker-protocol";

const MAX_WORKBOOK_BYTES = 50 * 1024 * 1024;

class EngineRefused extends Error {
  constructor(readonly reason: SpreadsheetEditRefusal) {
    super(reason);
  }
}

let engine: Promise<void> | null = null;

function startEngine(): Promise<void> {
  engine ??= initWasm(undefined, { png: false }).catch((error: unknown) => {
    engine = null;
    throw error;
  });
  return engine;
}

function engineStep<T>(run: () => T): T {
  try {
    return run();
  } catch {
    throw new EngineRefused("not-editable");
  }
}

async function withWorkbook<T>(path: string, sheet: string, use: (workbook: WorkbookHandle, index: number) => T) {
  if (extname(path).toLowerCase() !== ".xlsx") throw new EngineRefused("not-editable");
  const metadata = await stat(path);
  if (metadata.size > MAX_WORKBOOK_BYTES) throw new EngineRefused("too-large");
  await startEngine().catch(() => {
    throw new EngineRefused("not-editable");
  });
  const bytes = new Uint8Array(await readFile(path));
  const workbook = engineStep(() => openWorkbook(bytes));
  try {
    const index = workbook.sheetInfo().sheetNames.indexOf(sheet);
    if (index < 0) throw new EngineRefused("sheet-missing");
    return { result: engineStep(() => use(workbook, index)), mode: metadata.mode };
  } finally {
    workbook.dispose();
  }
}

async function replaceFile(path: string, bytes: Uint8Array, mode: number) {
  const temporary = join(dirname(path), `.${basename(path)}.${randomUUID()}.tmp`);
  try {
    await writeFile(temporary, bytes, { mode: 0o600, flag: "wx" });
    await chmod(temporary, mode & 0o7777);
    await rename(temporary, path);
  } catch (error) {
    await rm(temporary, { force: true });
    throw error;
  }
}

async function run(request: SpreadsheetWorkerRequest): Promise<SpreadsheetWorkerReply> {
  try {
    if (request.kind === "read") {
      const { result } = await withWorkbook(request.path, request.sheet, (workbook, index) =>
        workbook.cell(index, request.row, request.column),
      );
      return { id: request.id, value: { input: result.input, formula: result.isFormula } };
    }
    const { result, mode } = await withWorkbook(request.path, request.sheet, (workbook, index) => {
      const edit = workbook.editCell(index, request.row, request.column, request.input);
      return edit.applied ? workbook.save() : null;
    });
    if (result) await replaceFile(request.path, result, mode);
    return { id: request.id, value: null };
  } catch (error) {
    if (error instanceof EngineRefused) return { id: request.id, refusal: error.reason };
    return { id: request.id, failure: error instanceof Error ? error.message : String(error) };
  }
}

const port = parentPort;
if (!port) throw new Error("The spreadsheet worker must run in a worker thread.");
port.on("message", (request: SpreadsheetWorkerRequest) => {
  void run(request).then((reply) => port.postMessage(reply));
});

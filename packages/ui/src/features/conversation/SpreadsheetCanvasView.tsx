import { type DisplayList, type GridMeta, paintDisplayList, type SheetInfo, type Viewport } from "@betteroffice/xlsx";
import {
  type CellAddr,
  type CellRange,
  cellAtPoint,
  cellRect,
  extendTo,
  hyperlinkAtCell,
  normalizeRange,
  parseHyperlinkLocation,
  rangeRect,
  type Selection,
  safeExternalHyperlink,
  selectionAt,
  selectionKeyReducer,
} from "@betteroffice/xlsx/headless";
import type { SpreadsheetCellValue } from "@openbot/contracts/ipc";
import { Button, Input } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, For, flush, onCleanup, Show, untrack } from "solid-js";

export interface SpreadsheetCanvasHandle {
  sheetInfo: SheetInfo;
  renderViewport: (
    sheetIndex: number,
    viewport: Viewport,
  ) => Promise<{ sheetInfo: SheetInfo; displayList: DisplayList }>;
  readMedia: (assetId: string) => Promise<Uint8Array | null>;
  readCell?: ((sheetIndex: number, row: number, column: number) => Promise<SpreadsheetCellValue | null>) | undefined;
  dispose: () => void;
}

export type OpenSpreadsheetCanvas = (bytes: Uint8Array) => Promise<SpreadsheetCanvasHandle>;

interface SpreadsheetCanvasCellRef {
  sheet: string;
  row: number;
  column: number;
}

interface SpreadsheetCanvasEditing {
  read: (cell: SpreadsheetCanvasCellRef) => Promise<SpreadsheetCellValue>;
  save: (cell: SpreadsheetCanvasCellRef, input: string) => Promise<void>;
}

export interface SpreadsheetCanvasViewProps {
  bytes: Uint8Array;
  fileKey?: string | undefined;
  openCanvas: OpenSpreadsheetCanvas;
  editing?: SpreadsheetCanvasEditing | undefined;
  onOpenLink?: ((url: string) => void) | undefined;
  onFallback?: (() => void) | undefined;
}

interface CanvasDraft {
  sheet: string;
  row: number;
  column: number;
  value: string;
  original: string | null;
  busy: boolean;
  replaced: boolean;
  source: "cell" | "bar";
}

const COL_HEADER_HEIGHT = 26;
const MIN_ROW_HEADER_WIDTH = 46;
const EXTRA_SCROLL_PADDING = 240;
const MAX_SHEET_ROWS = 1_048_576;
const MAX_SHEET_COLS = 16_384;
const HEADER_BG = "#f8f9fa";
const HEADER_ACTIVE_BG = "#d3e3fd";
const HEADER_BORDER = "#e1e3e6";
const HEADER_TEXT = "#5f6368";
const HEADER_ACTIVE_TEXT = "#0b57d0";
const ACCENT_BLUE = "#1a73e8";
const SELECTION_TINT = "rgba(26, 115, 232, 0.1)";
const DEFAULT_GRIDLINE_RAW = "#d4d4d4";
const SOFT_GRIDLINE = "#e6e8ec";
const HANDLE_OUTLINE = "#ffffff";
const HEADER_FONT = '500 12px -apple-system, BlinkMacSystemFont, "Inter Variable", "Segoe UI", sans-serif';
const HEADER_ACTIVE_FONT = '600 12px -apple-system, BlinkMacSystemFont, "Inter Variable", "Segoe UI", sans-serif';

function softenGridlines(frame: DisplayList): DisplayList {
  let changed = false;
  const commands = frame.commands.map((command) => {
    if (command.op === "line" && command.width === 1 && command.color.toLowerCase() === DEFAULT_GRIDLINE_RAW) {
      changed = true;
      return { ...command, color: SOFT_GRIDLINE };
    }
    return command;
  });
  return changed ? { ...frame, commands } : frame;
}

function columnName(column: number): string {
  let name = "";
  for (let rest = column + 1; rest > 0; rest = Math.floor((rest - 1) / 26))
    name = String.fromCharCode(65 + ((rest - 1) % 26)) + name;
  return name;
}

function rowHeaderWidthFor(grid: GridMeta | undefined): number {
  if (!grid || grid.rowOffsets.length <= 1) return MIN_ROW_HEADER_WIDTH;
  const count = grid.rowOffsets.length - 1;
  const maxRow = (grid.rowIndices ? grid.rowIndices[count - 1] : grid.startRow + count - 1) ?? 0;
  const digits = String(maxRow + 1).length;
  return Math.max(MIN_ROW_HEADER_WIDTH, digits * 8 + 18);
}

function cellTextFromDisplayList(displayList: DisplayList | null, row: number, col: number): string {
  const grid = displayList?.grid;
  if (!displayList || !grid) return "";
  const rect = cellRect(grid, row, col);
  if (!rect) return "";
  const parts: string[] = [];
  for (const command of displayList.commands) {
    if (command.op !== "text" || command.ghost || command.chart) continue;
    const clip = command.clip;
    if (clip) {
      if (Math.abs(clip.x - rect.x) <= 2 && Math.abs(clip.y - rect.y) <= 2) parts.push(command.text);
    } else if (
      command.x >= rect.x - 1 &&
      command.x <= rect.x + rect.w + 1 &&
      command.y >= rect.y - 1 &&
      command.y <= rect.y + rect.h + 1
    ) {
      parts.push(command.text);
    }
  }
  return parts.join("");
}

function selectionTsvFromDisplayList(displayList: DisplayList | null, range: CellRange): string {
  if (!displayList) return "";
  const rows: string[] = [];
  const maxRows = Math.min(range.bottom, range.top + 200);
  const maxCols = Math.min(range.right, range.left + 100);
  for (let row = range.top; row <= maxRows; row++) {
    const cells: string[] = [];
    for (let col = range.left; col <= maxCols; col++) cells.push(cellTextFromDisplayList(displayList, row, col));
    rows.push(cells.join("\t"));
  }
  return rows.join("\n");
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function paintHeadersAndSelection(
  ctx: CanvasRenderingContext2D,
  displayList: DisplayList,
  selection: Selection,
  headerW: number,
  headerH: number,
  stageW: number,
  stageH: number,
  dpr: number,
  showFillHandle: boolean,
): void {
  const grid = displayList.grid;
  const range = normalizeRange(selection);
  const cellW = Math.max(0, stageW - headerW);
  const cellH = Math.max(0, stageH - headerH);

  ctx.save();
  ctx.scale(dpr, dpr);

  if (grid && cellW > 0 && cellH > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(headerW, headerH, cellW, cellH);
    ctx.clip();

    const multi = range.top !== range.bottom || range.left !== range.right;
    const selectedRect = rangeRect(grid, range);
    if (selectedRect) {
      if (multi) {
        ctx.fillStyle = SELECTION_TINT;
        ctx.fillRect(headerW + selectedRect.x, headerH + selectedRect.y, selectedRect.w, selectedRect.h);
      }
      ctx.strokeStyle = ACCENT_BLUE;
      ctx.lineWidth = multi ? 1.5 : 2;
      const inset = multi ? 0.75 : 1;
      ctx.strokeRect(
        headerW + selectedRect.x + inset,
        headerH + selectedRect.y + inset,
        Math.max(1, selectedRect.w - inset * 2),
        Math.max(1, selectedRect.h - inset * 2),
      );
      if (showFillHandle) {
        const hx = headerW + selectedRect.x + selectedRect.w - 3.5;
        const hy = headerH + selectedRect.y + selectedRect.h - 3.5;
        ctx.fillStyle = HANDLE_OUTLINE;
        ctx.fillRect(hx - 1, hy - 1, 9, 9);
        ctx.fillStyle = ACCENT_BLUE;
        ctx.fillRect(hx, hy, 7, 7);
      }
    }

    if (multi) {
      const focusRect = cellRect(grid, selection.focus.row, selection.focus.col);
      if (focusRect) {
        ctx.strokeStyle = ACCENT_BLUE;
        ctx.lineWidth = 2;
        ctx.strokeRect(
          headerW + focusRect.x + 1,
          headerH + focusRect.y + 1,
          Math.max(1, focusRect.w - 2),
          Math.max(1, focusRect.h - 2),
        );
      }
    }
    ctx.restore();
  }

  ctx.fillStyle = HEADER_BG;
  ctx.fillRect(headerW, 0, cellW, headerH);
  ctx.fillRect(0, headerH, headerW, cellH);

  if (grid) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(headerW, 0, cellW, headerH);
    ctx.clip();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const colCount = grid.colOffsets.length - 1;
    for (let index = 0; index < colCount; index++) {
      const left = headerW + (grid.colOffsets[index] ?? 0);
      const right = headerW + (grid.colOffsets[index + 1] ?? 0);
      const width = right - left;
      if (width <= 0) continue;
      const col = grid.colIndices?.[index] ?? grid.startCol + index;
      const active = col >= range.left && col <= range.right;
      if (active) {
        ctx.fillStyle = HEADER_ACTIVE_BG;
        ctx.fillRect(left, 0, width, headerH);
      }
      ctx.strokeStyle = HEADER_BORDER;
      ctx.lineWidth = 1;
      const lineX = Math.floor(right) + 0.5;
      ctx.beginPath();
      ctx.moveTo(lineX, 0);
      ctx.lineTo(lineX, headerH);
      ctx.stroke();
      if (width >= 14) {
        ctx.fillStyle = active ? HEADER_ACTIVE_TEXT : HEADER_TEXT;
        ctx.font = active ? HEADER_ACTIVE_FONT : HEADER_FONT;
        ctx.fillText(columnName(col), left + width / 2, headerH / 2 + 0.5, Math.max(4, width - 4));
      }
    }
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, headerH, headerW, cellH);
    ctx.clip();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const rowCount = grid.rowOffsets.length - 1;
    for (let index = 0; index < rowCount; index++) {
      const top = headerH + (grid.rowOffsets[index] ?? 0);
      const bottom = headerH + (grid.rowOffsets[index + 1] ?? 0);
      const height = bottom - top;
      if (height <= 0) continue;
      const row = grid.rowIndices?.[index] ?? grid.startRow + index;
      const active = row >= range.top && row <= range.bottom;
      if (active) {
        ctx.fillStyle = HEADER_ACTIVE_BG;
        ctx.fillRect(0, top, headerW, height);
      }
      ctx.strokeStyle = HEADER_BORDER;
      ctx.lineWidth = 1;
      const lineY = Math.floor(bottom) + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, lineY);
      ctx.lineTo(headerW, lineY);
      ctx.stroke();
      if (height >= 12) {
        ctx.fillStyle = active ? HEADER_ACTIVE_TEXT : HEADER_TEXT;
        ctx.font = active ? HEADER_ACTIVE_FONT : HEADER_FONT;
        ctx.fillText(String(row + 1), headerW / 2, top + height / 2 + 0.5, Math.max(4, headerW - 6));
      }
    }
    ctx.restore();
  }

  ctx.strokeStyle = HEADER_BORDER;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(headerW, headerH - 0.5);
  ctx.lineTo(stageW, headerH - 0.5);
  ctx.moveTo(headerW - 0.5, headerH);
  ctx.lineTo(headerW - 0.5, stageH);
  ctx.stroke();

  ctx.fillStyle = HEADER_BG;
  ctx.fillRect(0, 0, headerW, headerH);
  ctx.strokeStyle = HEADER_BORDER;
  ctx.beginPath();
  ctx.moveTo(0, headerH - 0.5);
  ctx.lineTo(headerW, headerH - 0.5);
  ctx.moveTo(headerW - 0.5, 0);
  ctx.lineTo(headerW - 0.5, headerH);
  ctx.stroke();

  ctx.restore();
}

export function SpreadsheetCanvasView(props: SpreadsheetCanvasViewProps) {
  const { t, errorMessage } = useText();
  const [sheetInfo, setSheetInfo] = createSignal<SheetInfo | null>(null);
  const [activeSheet, setActiveSheet] = createSignal(0);
  const [selection, setSelection] = createSignal<Selection>(selectionAt({ row: 0, col: 0 }));
  const [draft, setDraft] = createSignal<CanvasDraft | null>(null);
  const [editError, setEditError] = createSignal<string | null>(null);
  const [loading, setLoading] = createSignal(true);
  const [hoverLink, setHoverLink] = createSignal(false);
  const [stageSize, setStageSize] = createSignal({ width: 0, height: 0 });
  const [currentFrame, setCurrentFrame] = createSignal<DisplayList | null>(null);
  const [formulaPreview, setFormulaPreview] = createSignal<{ key: string; input: string } | null>(null);
  const [handleRevision, setHandleRevision] = createSignal(0);
  const [draggingSelection, setDraggingSelection] = createSignal(false);

  let scroller: HTMLDivElement | undefined;
  let canvas: HTMLCanvasElement | undefined;
  let formulaInput: HTMLInputElement | undefined;
  let cellInput: HTMLInputElement | undefined;
  let resizeObserver: ResizeObserver | undefined;
  let activeHandle: SpreadsheetCanvasHandle | null = null;
  let openGeneration = 0;
  let renderGeneration = 0;
  let formulaReadGeneration = 0;
  let editGeneration = 0;
  let activeSave: Promise<boolean> | null = null;
  let renderRaf = 0;
  let dragging = false;
  let cancelled = false;
  let lastFileKey: string | undefined = untrack(() => props.fileKey);
  let recoveredAfterClose = false;
  const imageCache = new Map<string, ImageBitmap | "loading" | null>();
  const sheetNames = createMemo(() => sheetInfo()?.sheetNames ?? []);

  const clearImageCache = () => {
    for (const entry of imageCache.values()) {
      if (entry && entry !== "loading") entry.close();
    }
    imageCache.clear();
  };

  const disposeHandle = () => {
    const previous = activeHandle;
    activeHandle = null;
    clearImageCache();
    previous?.dispose();
  };

  const paintCurrent = (
    sel: Selection = untrack(selection),
    frame: DisplayList | null = untrack(currentFrame),
    size: { width: number; height: number } = untrack(stageSize),
    editingCell: boolean = untrack(() => draft()?.source === "cell"),
  ) => {
    const element = canvas;
    if (!frame || !element) return;
    const { width, height } = size;
    if (width <= 0 || height <= 0) return;
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const backingW = Math.max(1, Math.round(width * dpr));
    const backingH = Math.max(1, Math.round(height * dpr));
    if (element.width !== backingW || element.height !== backingH) {
      element.width = backingW;
      element.height = backingH;
    }
    const ctx = element.getContext("2d");
    if (!ctx) return;
    const headerW = rowHeaderWidthFor(frame.grid);
    const headerH = COL_HEADER_HEIGHT;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, backingW, backingH);

    ctx.save();
    ctx.beginPath();
    ctx.rect(Math.round(headerW * dpr), Math.round(headerH * dpr), backingW, backingH);
    ctx.clip();
    paintDisplayList(
      ctx,
      softenGridlines(frame),
      dpr,
      { x: Math.round(headerW * dpr), y: Math.round(headerH * dpr) },
      {
        resolveImage: (assetId) => {
          const cached = imageCache.get(assetId);
          if (cached && cached !== "loading") return cached;
          if (cached === undefined && activeHandle) {
            const handle = activeHandle;
            imageCache.set(assetId, "loading");
            void handle
              .readMedia(assetId)
              .then(async (media) => {
                if (activeHandle !== handle) return;
                if (!media) {
                  imageCache.set(assetId, null);
                  return;
                }
                const bytesCopy = new Uint8Array(media.byteLength);
                bytesCopy.set(media);
                const bitmap = await createImageBitmap(new Blob([bytesCopy]));
                if (activeHandle !== handle) {
                  bitmap.close();
                  return;
                }
                imageCache.set(assetId, bitmap);
                paintCurrent();
              })
              .catch(() => {
                if (activeHandle === handle) imageCache.set(assetId, null);
              });
          }
          return null;
        },
      },
    );
    ctx.restore();

    paintHeadersAndSelection(ctx, frame, sel, headerW, headerH, width, height, dpr, !editingCell);
  };

  const requestFrame = async (targetSheet = untrack(activeSheet)) => {
    const handle = activeHandle;
    const { width, height } = untrack(stageSize);
    if (!handle || width <= 0 || height <= 0) return;
    const headerW = rowHeaderWidthFor(untrack(currentFrame)?.grid);
    const cellW = Math.max(1, Math.ceil(width - headerW));
    const cellH = Math.max(1, Math.ceil(height - COL_HEADER_HEIGHT));
    const scrollX = Math.max(0, Math.round(scroller?.scrollLeft ?? 0));
    const scrollY = Math.max(0, Math.round(scroller?.scrollTop ?? 0));
    const generation = ++renderGeneration;
    try {
      const result = await handle.renderViewport(targetSheet, {
        x: scrollX,
        y: scrollY,
        width: cellW,
        height: cellH,
      });
      if (generation !== renderGeneration || activeHandle !== handle) return;
      recoveredAfterClose = false;
      setSheetInfo(result.sheetInfo);
      setCurrentFrame(result.displayList);
    } catch {
      if (generation !== renderGeneration || activeHandle !== handle) return;
      if (!recoveredAfterClose) {
        recoveredAfterClose = true;
        void openWorkbookBytes(
          untrack(() => props.bytes),
          false,
          untrack(() => props.openCanvas),
        );
      } else {
        untrack(() => props.onFallback)?.();
      }
    }
  };

  const scheduleRender = () => {
    if (renderRaf) return;
    renderRaf = requestAnimationFrame(() => {
      renderRaf = 0;
      void requestFrame();
    });
  };

  const openWorkbookBytes = async (bytes: Uint8Array, resetView: boolean, openCanvas: OpenSpreadsheetCanvas) => {
    const generation = ++openGeneration;
    if (resetView) setLoading(true);
    try {
      const opened = await openCanvas(bytes);
      if (generation !== openGeneration) {
        opened.dispose();
        return;
      }
      disposeHandle();
      activeHandle = opened;
      setHandleRevision((count) => count + 1);
      const sheetCount = opened.sheetInfo.sheetNames.length;
      const nextSheet = resetView ? 0 : Math.min(activeSheet(), Math.max(0, sheetCount - 1));
      setSheetInfo(opened.sheetInfo);
      setActiveSheet(nextSheet);
      if (resetView) {
        editGeneration++;
        formulaReadGeneration++;
        setSelection(selectionAt({ row: 0, col: 0 }));
        setDraft(null);
        setFormulaPreview(null);
        setEditError(null);
        if (scroller) {
          scroller.scrollLeft = opened.sheetInfo.initialScrollX;
          scroller.scrollTop = opened.sheetInfo.initialScrollY;
        }
      }
      setLoading(false);
      await requestFrame(nextSheet);
    } catch {
      if (generation !== openGeneration) return;
      setLoading(false);
      untrack(() => props.onFallback)?.();
    }
  };

  createEffect(
    () => ({ bytes: props.bytes, key: props.fileKey, openCanvas: props.openCanvas }),
    ({ bytes, key, openCanvas }) => {
      const switchedFile = key !== lastFileKey;
      lastFileKey = key;
      const resetView = switchedFile || !activeHandle;
      void openWorkbookBytes(bytes, resetView, openCanvas);
    },
  );

  createEffect(
    () => [selection(), currentFrame(), stageSize(), draft()?.source === "cell"] as const,
    ([sel, frame, size, editingCell]) => {
      paintCurrent(sel, frame, size, editingCell);
    },
  );

  createEffect(
    () => ({
      revision: handleRevision(),
      sheetIndex: activeSheet(),
      sheet: sheetInfo()?.sheetNames[activeSheet()] ?? sheetInfo()?.sheetNames[0] ?? "",
      focus: selection().focus,
      dragging: draggingSelection(),
    }),
    ({ sheetIndex, sheet, focus, dragging: isDragging }) => {
      const generation = ++formulaReadGeneration;
      if (isDragging) return;
      const handle = activeHandle;
      if (!handle?.readCell || !sheet) {
        setFormulaPreview(null);
        return;
      }
      const key = `${sheet}:${focus.row}:${focus.col}`;
      void handle
        .readCell(sheetIndex, focus.row, focus.col)
        .then((cell) => {
          if (generation !== formulaReadGeneration || activeHandle !== handle) return;
          setFormulaPreview(cell ? { key, input: cell.input } : null);
        })
        .catch(() => {
          if (generation !== formulaReadGeneration || activeHandle !== handle) return;
          setFormulaPreview(null);
        });
    },
  );

  onCleanup(() => {
    openGeneration++;
    renderGeneration++;
    formulaReadGeneration++;
    editGeneration++;
    if (renderRaf) cancelAnimationFrame(renderRaf);
    resizeObserver?.disconnect();
    resizeObserver = undefined;
    disposeHandle();
  });

  const attachScroller = (element: HTMLDivElement) => {
    scroller = element;
    resizeObserver?.disconnect();
    const measure = () => {
      const rect = element.getBoundingClientRect();
      const width = Math.max(0, Math.floor(element.clientWidth || rect.width));
      const height = Math.max(0, Math.floor(element.clientHeight || rect.height));
      setStageSize((current) => (current.width === width && current.height === height ? current : { width, height }));
      scheduleRender();
    };
    resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(element);
    queueMicrotask(measure);
  };

  const currentSheetName = (): string => {
    const info = sheetInfo();
    return info?.sheetNames[activeSheet()] ?? info?.sheetNames[0] ?? "";
  };

  const ensureCellVisible = (addr: CellAddr) => {
    const frame = currentFrame();
    const grid = frame?.grid;
    const element = scroller;
    if (!grid || !element) return;
    const rect = cellRect(grid, addr.row, addr.col);
    const headerW = rowHeaderWidthFor(grid);
    const viewW = Math.max(1, stageSize().width - headerW);
    const viewH = Math.max(1, stageSize().height - COL_HEADER_HEIGHT);
    const frozenX = grid.dividerX ?? 0;
    const frozenY = grid.dividerY ?? 0;
    if (rect) {
      let nextX = element.scrollLeft;
      let nextY = element.scrollTop;
      if (rect.x + rect.w > viewW) nextX += rect.x + rect.w - viewW + 16;
      else if (rect.x < frozenX && addr.col >= (grid.frozenCols ?? 0)) nextX = Math.max(0, nextX + rect.x - frozenX);
      if (rect.y + rect.h > viewH) nextY += rect.y + rect.h - viewH + 16;
      else if (rect.y < frozenY && addr.row >= (grid.frozenRows ?? 0)) nextY = Math.max(0, nextY + rect.y - frozenY);
      if (nextX !== element.scrollLeft || nextY !== element.scrollTop) {
        element.scrollLeft = nextX;
        element.scrollTop = nextY;
      }
      return;
    }
    const rowStep = 20;
    const colStep = 80;
    const visibleRows = grid.rowOffsets.length - 1;
    const visibleCols = grid.colOffsets.length - 1;
    const lastRow = (grid.rowIndices?.[visibleRows - 1] ?? grid.startRow + visibleRows - 1) || 0;
    const lastCol = (grid.colIndices?.[visibleCols - 1] ?? grid.startCol + visibleCols - 1) || 0;
    if (addr.row < grid.startRow)
      element.scrollTop = Math.max(0, element.scrollTop - (grid.startRow - addr.row) * rowStep);
    else if (addr.row > lastRow) element.scrollTop += (addr.row - lastRow) * rowStep;
    if (addr.col < grid.startCol)
      element.scrollLeft = Math.max(0, element.scrollLeft - (grid.startCol - addr.col) * colStep);
    else if (addr.col > lastCol) element.scrollLeft += (addr.col - lastCol) * colStep;
  };

  const startEdit = async (addr: CellAddr, typed?: string, source: "cell" | "bar" = "cell") => {
    const editing = props.editing;
    const sheet = currentSheetName();
    if (!editing || !sheet || draft()) return;
    const generation = ++editGeneration;
    cancelled = false;
    setEditError(null);
    setSelection(selectionAt(addr));
    ensureCellVisible(addr);
    if (typed !== undefined) {
      setDraft({
        sheet,
        row: addr.row,
        column: addr.col,
        value: typed,
        original: null,
        busy: false,
        replaced: true,
        source,
      });
      return;
    }
    const key = `${sheet}:${addr.row}:${addr.col}`;
    const prefetched = formulaPreview();
    const shown =
      prefetched && prefetched.key === key
        ? prefetched.input
        : cellTextFromDisplayList(currentFrame(), addr.row, addr.col);
    setDraft({
      sheet,
      row: addr.row,
      column: addr.col,
      value: shown,
      original: null,
      busy: true,
      replaced: false,
      source,
    });
    try {
      const cell = await editing.read({ sheet, row: addr.row, column: addr.col });
      if (generation !== editGeneration) return;
      setFormulaPreview({ key, input: cell.input });
      setDraft((current) =>
        current && current.sheet === sheet && current.row === addr.row && current.column === addr.col
          ? { ...current, value: cell.input, original: cell.input, busy: false }
          : current,
      );
    } catch (error) {
      if (generation !== editGeneration) return;
      setDraft(null);
      setEditError(errorMessage(error, t("preview.spreadsheet.readCellFailed")));
    }
  };

  const finishEdit = async (refocus: boolean, move?: { rowDelta: number; colDelta: number }): Promise<boolean> => {
    if (activeSave) return activeSave;
    const current = draft();
    const editing = props.editing;
    if (!current || !editing) return true;
    const saving = current.busy && (current.original !== null || current.replaced);
    if (saving || (current.busy && !cancelled)) {
      cancelled = false;
      return !saving;
    }
    const nextAddr: CellAddr = move
      ? {
          row: clamp(current.row + move.rowDelta, 0, MAX_SHEET_ROWS - 1),
          col: clamp(current.column + move.colDelta, 0, MAX_SHEET_COLS - 1),
        }
      : { row: current.row, col: current.column };

    if (cancelled || (!current.replaced && current.value === current.original)) {
      editGeneration++;
      cancelled = false;
      setDraft(null);
      flush();
      if (move) {
        setSelection(selectionAt(nextAddr));
        ensureCellVisible(nextAddr);
      }
      if (refocus) scroller?.focus({ preventScroll: true });
      return true;
    }
    const generation = editGeneration;
    const workbookGeneration = openGeneration;
    setDraft({ ...current, busy: true });
    const savePromise = (async (): Promise<boolean> => {
      try {
        await editing.save({ sheet: current.sheet, row: current.row, column: current.column }, current.value);
        if (workbookGeneration === openGeneration) setFormulaPreview(null);
        if (generation !== editGeneration) return true;
        setDraft(null);
        flush();
        if (move) {
          setSelection(selectionAt(nextAddr));
          ensureCellVisible(nextAddr);
        }
        if (refocus) scroller?.focus({ preventScroll: true });
        return true;
      } catch (error) {
        if (workbookGeneration === openGeneration) {
          setEditError(errorMessage(error, t("preview.spreadsheet.saveCellFailed")));
        }
        if (generation === editGeneration) {
          setDraft({ ...current, busy: false });
        }
        return false;
      }
    })();
    activeSave = savePromise;
    try {
      return await savePromise;
    } finally {
      if (activeSave === savePromise) activeSave = null;
    }
  };

  const openHyperlink = (addr: CellAddr) => {
    const frame = currentFrame();
    if (!frame) return;
    const link = hyperlinkAtCell(frame, addr.row, addr.col);
    if (!link) return;
    const external = safeExternalHyperlink(link);
    if (external) {
      props.onOpenLink?.(external);
      return;
    }
    if (link.location) {
      const target = parseHyperlinkLocation(link.location, currentSheetName());
      const names = sheetInfo()?.sheetNames ?? [];
      if (!target) return;
      const index = names.indexOf(target.sheetName);
      if (index >= 0 && index !== activeSheet()) {
        setActiveSheet(index);
        if (scroller) {
          scroller.scrollLeft = 0;
          scroller.scrollTop = 0;
        }
        void requestFrame(index);
      }
      const next = { row: target.row, col: target.col };
      setSelection(selectionAt(next));
      ensureCellVisible(next);
    }
  };

  const pointerToCell = (
    event: PointerEvent | MouseEvent,
  ): { area: "cell" | "col" | "row" | "corner"; addr: CellAddr | null } => {
    const element = canvas;
    const grid = currentFrame()?.grid;
    if (!element || !grid) return { area: "cell", addr: null };
    const rect = element.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const headerW = rowHeaderWidthFor(grid);
    if (x < headerW && y < COL_HEADER_HEIGHT) return { area: "corner", addr: { row: 0, col: 0 } };
    if (y < COL_HEADER_HEIGHT) {
      const hit = cellAtPoint(grid, x - headerW, 1);
      return { area: "col", addr: hit ? { row: 0, col: hit.col } : null };
    }
    if (x < headerW) {
      const hit = cellAtPoint(grid, 1, y - COL_HEADER_HEIGHT);
      return { area: "row", addr: hit ? { row: hit.row, col: 0 } : null };
    }
    return { area: "cell", addr: cellAtPoint(grid, x - headerW, y - COL_HEADER_HEIGHT) };
  };

  const onCanvasPointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    if (draft()) void finishEdit(false);
    const hit = pointerToCell(event);
    scroller?.focus({ preventScroll: true });
    if (hit.area === "corner") {
      setSelection({
        anchor: { row: 0, col: 0 },
        focus: { row: 0, col: 0 },
        range: { top: 0, left: 0, bottom: 999, right: 99 },
      });
      return;
    }
    const addr = hit.addr;
    if (!addr) return;
    if (hit.area === "col") {
      setSelection({
        anchor: { row: 0, col: addr.col },
        focus: { row: 0, col: addr.col },
        range: { top: 0, left: addr.col, bottom: 999, right: addr.col },
      });
      return;
    }
    if (hit.area === "row") {
      setSelection({
        anchor: { row: addr.row, col: 0 },
        focus: { row: addr.row, col: 0 },
        range: { top: addr.row, left: 0, bottom: addr.row, right: 99 },
      });
      return;
    }
    const frame = currentFrame();
    if ((event.metaKey || event.ctrlKey) && frame && hyperlinkAtCell(frame, addr.row, addr.col)) {
      event.preventDefault();
      openHyperlink(addr);
      return;
    }
    if (event.shiftKey) {
      setSelection((current) =>
        extendTo(current, addr, { rows: MAX_SHEET_ROWS, cols: MAX_SHEET_COLS, rowsPerPage: 20 }),
      );
    } else {
      setSelection(selectionAt(addr));
      dragging = true;
      setDraggingSelection(true);
      canvas?.setPointerCapture(event.pointerId);
    }
  };

  const onCanvasPointerMove = (event: PointerEvent) => {
    const hit = pointerToCell(event);
    const addr = hit.addr;
    if (dragging && hit.area === "cell" && addr) {
      setSelection((current) =>
        extendTo(current, addr, { rows: MAX_SHEET_ROWS, cols: MAX_SHEET_COLS, rowsPerPage: 20 }),
      );
      return;
    }
    const frame = currentFrame();
    setHoverLink(
      Boolean(frame && hit.area === "cell" && hit.addr && hyperlinkAtCell(frame, hit.addr.row, hit.addr.col)),
    );
  };

  const onCanvasPointerUp = (event: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    setDraggingSelection(false);
    if (canvas?.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
  };

  const onCanvasDblClick = (event: MouseEvent) => {
    const hit = pointerToCell(event);
    if (hit.area !== "cell" || !hit.addr) return;
    if (props.editing) {
      void startEdit(hit.addr);
      return;
    }
    openHyperlink(hit.addr);
  };

  const onScrollerKeyDown = (event: KeyboardEvent) => {
    if (draft()) return;
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "c") {
      const text = selectionTsvFromDisplayList(currentFrame(), normalizeRange(selection()));
      if (text && navigator.clipboard?.writeText) {
        event.preventDefault();
        void navigator.clipboard.writeText(text);
      }
      return;
    }
    const rowsPerPage = Math.max(1, Math.floor((stageSize().height - COL_HEADER_HEIGHT) / 20));
    const action = selectionKeyReducer(
      selection(),
      {
        key: event.key,
        shiftKey: event.shiftKey,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        altKey: event.altKey,
      },
      { rows: MAX_SHEET_ROWS, cols: MAX_SHEET_COLS, rowsPerPage },
    );
    if (action.type === "move") {
      event.preventDefault();
      setSelection(action.selection);
      ensureCellVisible(action.selection.focus);
    } else if (action.type === "startEdit" && props.editing) {
      event.preventDefault();
      void startEdit(selection().focus, action.initialInput);
    } else if (action.type === "clear" && props.editing) {
      event.preventDefault();
      const focus = selection().focus;
      const sheet = currentSheetName();
      if (sheet) {
        const workbookGeneration = openGeneration;
        void props.editing
          .save({ sheet, row: focus.row, column: focus.col }, "")
          .then(() => {
            if (workbookGeneration === openGeneration) setFormulaPreview(null);
          })
          .catch((error: unknown) => {
            if (workbookGeneration === openGeneration) {
              setEditError(errorMessage(error, t("preview.spreadsheet.saveCellFailed")));
            }
          });
      }
    }
  };

  const onDraftKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter") {
      event.preventDefault();
      void finishEdit(true, { rowDelta: event.shiftKey ? -1 : 1, colDelta: 0 });
    } else if (event.key === "Tab") {
      event.preventDefault();
      void finishEdit(true, { rowDelta: 0, colDelta: event.shiftKey ? -1 : 1 });
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      cancelled = true;
      void finishEdit(true);
    }
  };

  const selectSheet = async (index: number) => {
    if (index === activeSheet()) return;
    if (activeSave || draft()) {
      const saved = await finishEdit(false);
      if (!saved) return;
    }
    editGeneration++;
    setDraft(null);
    setActiveSheet(index);
    setSelection(selectionAt({ row: 0, col: 0 }));
    setEditError(null);
    if (scroller) {
      scroller.scrollLeft = 0;
      scroller.scrollTop = 0;
    }
    void requestFrame(index);
  };

  const spacerWidth = () => {
    const info = sheetInfo();
    const headerW = rowHeaderWidthFor(currentFrame()?.grid);
    return Math.max(stageSize().width, headerW + (info?.contentWidth ?? 0) + EXTRA_SCROLL_PADDING);
  };

  const spacerHeight = () => {
    const info = sheetInfo();
    return Math.max(stageSize().height, COL_HEADER_HEIGHT + (info?.contentHeight ?? 0) + EXTRA_SCROLL_PADDING);
  };

  const editorStyle = () => {
    const current = draft();
    const grid = currentFrame()?.grid;
    if (!current || !grid) return undefined;
    const { width: stageW, height: stageH } = stageSize();
    const headerW = rowHeaderWidthFor(grid);
    const rect = cellRect(grid, current.row, current.column);
    const cellLeft = headerW + (rect?.x ?? 0);
    const cellTop = COL_HEADER_HEIGHT + (rect?.y ?? 0);
    const cellW = Math.max(rect?.w ?? 80, 48);
    const desiredW = Math.max(cellW, Math.min(240, current.value.length * 8 + 20));
    const maxW = Math.max(48, stageW - headerW);
    const width = Math.min(desiredW, maxW);
    const left = clamp(cellLeft, headerW, Math.max(headerW, stageW - width));
    const height = Math.max(rect?.h ?? 22, 22);
    const top = clamp(cellTop, COL_HEADER_HEIGHT, Math.max(COL_HEADER_HEIGHT, stageH - height));
    return {
      left: `${left}px`,
      top: `${top}px`,
      width: `${width}px`,
      height: `${height}px`,
    };
  };

  const draftCellName = () => {
    const current = draft();
    return current ? `${columnName(current.column)}${current.row + 1}` : "";
  };

  const focusCellName = () => {
    const focus = selection().focus;
    return `${columnName(focus.col)}${focus.row + 1}`;
  };

  const selectionAddress = () => {
    const range = normalizeRange(selection());
    const start = `${columnName(range.left)}${range.top + 1}`;
    if (range.top === range.bottom && range.left === range.right) return start;
    return `${start}:${columnName(range.right)}${range.bottom + 1}`;
  };

  const formulaBarValue = () => {
    const current = draft();
    if (current) return current.value;
    const focus = selection().focus;
    const key = `${currentSheetName()}:${focus.row}:${focus.col}`;
    const prefetched = formulaPreview();
    if (prefetched && prefetched.key === key) return prefetched.input;
    return cellTextFromDisplayList(currentFrame(), focus.row, focus.col);
  };

  const onFormulaBarFocus = () => {
    if (!props.editing) return;
    const current = draft();
    if (current) {
      if (current.source !== "bar") setDraft({ ...current, source: "bar" });
      return;
    }
    void startEdit(selection().focus, undefined, "bar");
  };

  const onFormulaBarBlur = (event: FocusEvent) => {
    if (event.relatedTarget && event.relatedTarget === cellInput) return;
    if (draft()?.source === "bar") void finishEdit(false);
  };

  const onCellEditorBlur = (event: FocusEvent) => {
    if (event.relatedTarget && event.relatedTarget === formulaInput) {
      setDraft((current) => (current ? { ...current, source: "bar" } : current));
      return;
    }
    void finishEdit(false);
  };

  return (
    <div class="spreadsheet-canvas-shell">
      <div class="spreadsheet-formula-bar">
        <span class="spreadsheet-name-box">{selectionAddress()}</span>
        <span class="spreadsheet-formula-divider" aria-hidden="true" />
        <span class="spreadsheet-formula-fx" aria-hidden="true">
          <svg viewBox="0 0 18 18" width="16" height="16" fill="none" aria-hidden="true">
            <path
              d="M7.8 3.2c-1.1 0-1.9.7-2.2 2.1L4.1 13.8c-.2 1-.7 1.4-1.4 1.4-.3 0-.5-.1-.7-.2M3.6 7.8h4.2M9.8 7.8l4.4 6M14.2 7.8l-4.4 6"
              stroke="currentColor"
              stroke-width="1.45"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </span>
        <Input
          size="sm"
          class="spreadsheet-formula-input"
          aria-label={t("preview.spreadsheet.editCell", { cell: focusCellName() })}
          readonly={!props.editing || draft()?.busy === true}
          value={formulaBarValue()}
          onFocus={onFormulaBarFocus}
          onBlur={onFormulaBarBlur}
          onValueChange={(next) => {
            if (!props.editing) return;
            setDraft((state) => (state ? { ...state, value: next } : state));
          }}
          onKeyDown={onDraftKeyDown}
          ref={(element: HTMLInputElement) => {
            formulaInput = element;
          }}
        />
      </div>
      <div class="spreadsheet-canvas-viewport">
        <div
          class="spreadsheet-canvas-scroller"
          tabindex={0}
          role="application"
          aria-label={currentSheetName()}
          ref={attachScroller}
          onScroll={scheduleRender}
          onKeyDown={onScrollerKeyDown}
        >
          <div class="spreadsheet-canvas-spacer" style={{ width: `${spacerWidth()}px`, height: `${spacerHeight()}px` }}>
            <div
              class="spreadsheet-canvas-stage"
              style={{
                width: `${stageSize().width}px`,
                height: `${stageSize().height}px`,
              }}
            >
              <canvas
                ref={canvas}
                class="spreadsheet-canvas"
                data-hover-link={hoverLink() ? "true" : undefined}
                onPointerDown={onCanvasPointerDown}
                onPointerMove={onCanvasPointerMove}
                onPointerUp={onCanvasPointerUp}
                onPointerCancel={onCanvasPointerUp}
                onDblClick={onCanvasDblClick}
              />
            </div>
          </div>
        </div>
        <Show when={draft()?.source === "cell" ? draft() : null}>
          {(current) => (
            <Input
              size="sm"
              class="spreadsheet-canvas-editor"
              style={editorStyle()}
              aria-label={t("preview.spreadsheet.editCell", { cell: draftCellName() })}
              aria-busy={current().busy ? "true" : undefined}
              readonly={current().busy}
              value={current().value}
              onValueChange={(next) => setDraft((state) => (state ? { ...state, value: next } : state))}
              onKeyDown={onDraftKeyDown}
              onBlur={onCellEditorBlur}
              ref={(element: HTMLInputElement) => {
                cellInput = element;
                queueMicrotask(() => {
                  element.focus({ preventScroll: true });
                  const end = element.value.length;
                  element.setSelectionRange(end, end);
                });
              }}
            />
          )}
        </Show>
        <Show when={loading()}>
          <div class="spreadsheet-canvas-loading">{t("common.loading")}</div>
        </Show>
      </div>
      <Show when={editError()}>
        {(message) => (
          <p class="spreadsheet-canvas-error" role="alert">
            {message()}
          </p>
        )}
      </Show>
      <Show when={sheetNames().length > 0}>
        <div class="spreadsheet-canvas-tabs">
          <For each={sheetNames()}>
            {(name, index) => (
              <Button
                variant="ghost"
                size="sm"
                type="button"
                class="spreadsheet-canvas-tab"
                aria-pressed={activeSheet() === index() ? "true" : "false"}
                data-cuelume-tap="select"
                onClick={() => void selectSheet(index())}
              >
                {name}
              </Button>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
}

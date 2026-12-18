import type { SpreadsheetCellValue } from "@openbot/contracts/ipc";
import { OfficePreviewTooLargeError } from "@openbot/contracts/office-zip";
import {
  parseSpreadsheet,
  SPREADSHEET_MAX_COLUMNS,
  SPREADSHEET_MAX_ROWS,
  type SpreadsheetData,
  type SpreadsheetSheet,
} from "@openbot/contracts/spreadsheet-workbook";
import { Button, Input } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { createEffect, createMemo, createSignal, For, flush, onCleanup, Show, untrack } from "solid-js";
import {
  type OpenSpreadsheetCanvas,
  type SpreadsheetCanvasHandle,
  SpreadsheetCanvasView,
} from "./SpreadsheetCanvasView";

export type { OpenSpreadsheetCanvas, SpreadsheetCanvasHandle };

export interface SpreadsheetCellRef {
  sheet: string;
  row: number;
  column: number;
}

export interface SpreadsheetCellEditing {
  read: (cell: SpreadsheetCellRef) => Promise<SpreadsheetCellValue>;
  save: (cell: SpreadsheetCellRef, input: string) => Promise<void>;
}

export interface SpreadsheetFilePreviewProps {
  bytes: Uint8Array | null;
  fileKey?: string | undefined;
  loading?: boolean;
  error?: string | null;
  class?: string;
  editing?: SpreadsheetCellEditing | undefined;
  openCanvas?: OpenSpreadsheetCanvas | undefined;
  onOpenLink?: ((url: string) => void) | undefined;
}

interface GridPoint {
  position: number;
  column: number;
}

interface CellDraft extends GridPoint {
  target: SpreadsheetCellRef;
  value: string;
  original: string | null;
  busy: boolean;
}

function columnName(column: number): string {
  let name = "";
  for (let rest = column + 1; rest > 0; rest = Math.floor((rest - 1) / 26))
    name = String.fromCharCode(65 + ((rest - 1) % 26)) + name;
  return name;
}

function samePoint(left: GridPoint | null, right: GridPoint): boolean {
  return left?.position === right.position && left.column === right.column;
}

function pointKey(point: GridPoint): string {
  return `${point.position}:${point.column}`;
}

function savedKey(sheet: string, point: GridPoint): string {
  return `${sheet}\u0000${pointKey(point)}`;
}

function EditableSheet(props: {
  workbook: SpreadsheetData;
  sheet: SpreadsheetSheet;
  fileKey?: string | undefined;
  editing: SpreadsheetCellEditing | undefined;
}) {
  const { t, errorMessage } = useText();
  const [active, setActive] = createSignal<GridPoint>({ position: 0, column: 0 });
  const [draft, setDraft] = createSignal<CellDraft | null>(null);
  const [saved, setSaved] = createSignal<{ workbook: SpreadsheetData; values: Map<string, string> } | null>(null);
  const [editError, setEditError] = createSignal<string | null>(null);
  const editable = createMemo(() => props.editing !== undefined);
  let table: HTMLTableElement | undefined;
  let cancelled = false;
  let refocusAfterReload = false;
  let editGeneration = 0;
  let disposed = false;
  let lastSheetName = untrack(() => props.sheet.name);
  let lastFileKey = untrack(() => props.fileKey);

  const rowCount = () => props.sheet.rows.length;
  const columnCount = () => props.sheet.rows[0]?.length ?? 0;
  const cellRef = (point: GridPoint): SpreadsheetCellRef => ({
    sheet: props.sheet.name,
    row: props.sheet.rowIndexes[point.position] ?? point.position,
    column: point.column,
  });
  const cellName = (point: GridPoint) => {
    const cell = cellRef(point);
    return `${columnName(cell.column)}${cell.row + 1}`;
  };
  const shownValue = (point: GridPoint, value: string) => {
    const pending = saved();
    return pending?.workbook === props.workbook
      ? (pending.values.get(savedKey(props.sheet.name, point)) ?? value)
      : value;
  };

  const focusCell = (point: GridPoint) => {
    setActive(point);
    table?.querySelector<HTMLElement>(`[data-cell="${pointKey(point)}"]`)?.focus();
  };

  const startEdit = async (point: GridPoint, value: string) => {
    const editing = props.editing;
    if (!editing || draft()) return;
    const target = cellRef(point);
    const generation = ++editGeneration;
    cancelled = false;
    setEditError(null);
    setActive(point);
    setDraft({ ...point, target, value, original: null, busy: true });
    try {
      const cell = await editing.read(target);
      if (generation !== editGeneration) return;
      setDraft((current) =>
        current && current.target.sheet === target.sheet && samePoint(current, point)
          ? { ...current, value: cell.input, original: cell.input, busy: false }
          : current,
      );
    } catch (error) {
      if (generation !== editGeneration) return;
      setDraft(null);
      setEditError(errorMessage(error, t("preview.spreadsheet.readCellFailed")));
    }
  };

  const finishEdit = async (refocus: boolean) => {
    const current = draft();
    const editing = props.editing;
    if (!current || !editing) return;
    const saving = current.busy && current.original !== null;
    if (saving || (current.busy && !cancelled)) {
      cancelled = false;
      return;
    }
    if (cancelled || current.value === current.original) {
      editGeneration++;
      cancelled = false;
      setDraft(null);
      flush();
      if (refocus) focusCell(current);
      return;
    }
    const generation = editGeneration;
    const workbook = props.workbook;
    const fileKey = props.fileKey;
    const target = current.target;
    setDraft({ ...current, busy: true });
    try {
      await editing.save(target, current.value);
      if (!disposed && props.workbook === workbook) {
        const pending = saved();
        const values = new Map(pending?.workbook === workbook ? pending.values : []);
        values.set(savedKey(target.sheet, current), current.value);
        setSaved({ workbook, values });
      }
      if (generation !== editGeneration) return;
      setDraft(null);
      flush();
      if (refocus) {
        refocusAfterReload = true;
        focusCell(current);
      }
    } catch (error) {
      if (!disposed && fileKey === lastFileKey) {
        setEditError(errorMessage(error, t("preview.spreadsheet.saveCellFailed")));
      }
      if (generation === editGeneration) {
        setDraft({ ...current, busy: false });
      }
    }
  };

  createEffect(
    () => ({ sheet: props.sheet, fileKey: props.fileKey }),
    ({ sheet, fileKey }) => {
      const switched = sheet.name !== lastSheetName || fileKey !== lastFileKey;
      lastSheetName = sheet.name;
      lastFileKey = fileKey;
      if (switched) {
        editGeneration++;
        cancelled = false;
        refocusAfterReload = false;
        setDraft(null);
        setEditError(null);
        setActive({ position: 0, column: 0 });
        return;
      }
      if (!refocusAfterReload) return;
      refocusAfterReload = false;
      queueMicrotask(() => focusCell(active()));
    },
  );

  onCleanup(() => {
    disposed = true;
    editGeneration++;
  });

  const onCellKeyDown = (event: KeyboardEvent, point: GridPoint, value: string) => {
    if (draft()) return;
    const moves: Record<string, GridPoint> = {
      ArrowUp: { position: Math.max(0, point.position - 1), column: point.column },
      ArrowDown: { position: Math.min(rowCount() - 1, point.position + 1), column: point.column },
      ArrowLeft: { position: point.position, column: Math.max(0, point.column - 1) },
      ArrowRight: { position: point.position, column: Math.min(columnCount() - 1, point.column + 1) },
    };
    const next = moves[event.key];
    if (next) {
      event.preventDefault();
      focusCell(next);
      return;
    }
    if (event.key === "Enter" || event.key === "F2") {
      event.preventDefault();
      void startEdit(point, value);
    }
  };

  const onDraftKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter") {
      event.preventDefault();
      void finishEdit(true);
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      cancelled = true;
      void finishEdit(true);
    }
  };

  const editableCell = (point: () => GridPoint, value: string, header: boolean): JSX.Element => {
    const editingHere = createMemo(() => {
      const current = draft();
      return current !== null && current.target.sheet === props.sheet.name && samePoint(current, point());
    });
    const content = (
      <Show when={editingHere()} fallback={shownValue(point(), value)}>
        <Input
          size="sm"
          class="file-preview-spreadsheet-input"
          aria-label={t("preview.spreadsheet.editCell", { cell: cellName(point()) })}
          aria-busy={draft()?.busy ? "true" : undefined}
          readonly={draft()?.busy ?? false}
          value={draft()?.value ?? ""}
          onValueChange={(next) => setDraft((current) => (current ? { ...current, value: next } : current))}
          onKeyDown={onDraftKeyDown}
          onBlur={() => void finishEdit(false)}
          ref={(element: HTMLInputElement) => queueMicrotask(() => element.focus())}
        />
      </Show>
    );
    const cellProps = {
      get "data-cell"() {
        return pointKey(point());
      },
      get tabIndex() {
        return samePoint(active(), point()) ? 0 : -1;
      },
      onDblClick: () => void startEdit(point(), value),
      onFocus: () => setActive(point()),
      onKeyDown: (event: KeyboardEvent) => onCellKeyDown(event, point(), value),
    };
    return header ? (
      <th scope="col" {...cellProps}>
        {content}
      </th>
    ) : (
      <td {...cellProps}>{content}</td>
    );
  };

  const cell = (point: () => GridPoint, value: string, header: boolean): JSX.Element => (
    <Show when={editable()} fallback={header ? <th scope="col">{value}</th> : <td>{value}</td>}>
      {editableCell(point, value, header)}
    </Show>
  );

  return (
    <>
      <div class="file-preview-spreadsheet-table-wrap">
        <table class="file-preview-spreadsheet-table" ref={table}>
          <caption>{props.sheet.name}</caption>
          <Show when={props.sheet.rows[0]}>
            {(header) => (
              <thead>
                <tr>
                  <For each={header()}>
                    {(value, column) => cell(() => ({ position: 0, column: column() }), value, true)}
                  </For>
                </tr>
              </thead>
            )}
          </Show>
          <tbody>
            <For each={props.sheet.rows.slice(1)}>
              {(row, index) => (
                <tr>
                  <For each={row}>
                    {(value, column) => cell(() => ({ position: index() + 1, column: column() }), value, false)}
                  </For>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
      <Show when={editError()}>
        {(message) => (
          <p class="file-preview-spreadsheet-note" role="alert">
            {message()}
          </p>
        )}
      </Show>
    </>
  );
}

export function SpreadsheetFilePreview(props: SpreadsheetFilePreviewProps) {
  const { t, format } = useText();
  const [canvasFailed, setCanvasFailed] = createSignal(false);
  createEffect(
    () => [props.bytes, props.openCanvas],
    () => {
      setCanvasFailed(false);
    },
  );
  const canvasInput = createMemo(() =>
    !props.loading && !props.error && props.bytes !== null && props.openCanvas !== undefined && !canvasFailed()
      ? { bytes: props.bytes, openCanvas: props.openCanvas }
      : null,
  );
  const read = createMemo(() => {
    if (canvasInput() || props.loading || props.error || !props.bytes) return null;
    try {
      return { workbook: parseSpreadsheet(props.bytes, format), tooLarge: false };
    } catch (error) {
      return { workbook: null, tooLarge: error instanceof OfficePreviewTooLargeError };
    }
  });
  const parsed = () => read()?.workbook ?? null;
  const parseError = () => {
    const result = read();
    if (!result || result.workbook) return null;
    return result.tooLarge ? t("preview.spreadsheet.tooLarge") : t("preview.spreadsheet.readFailed");
  };

  return (
    <div
      class={`spreadsheet-file-preview${props.class ? ` ${props.class}` : ""}`}
      data-canvas={canvasInput() ? "true" : undefined}
    >
      <Show
        when={canvasInput()}
        fallback={
          <Show
            when={parsed()}
            fallback={
              <pre class="file-preview-spreadsheet-status">
                {props.loading ? t("common.loading") : (props.error ?? parseError() ?? t("preview.unavailable"))}
              </pre>
            }
          >
            {(workbook) => {
              const [activeSheet, setActiveSheet] = createSignal(0);
              const sheet = () => workbook().sheets[activeSheet()] ?? workbook().sheets[0];
              return (
                <>
                  <Show when={workbook().sheets.length > 1}>
                    <div class="file-preview-spreadsheet-tabs">
                      <For each={workbook().sheets}>
                        {(current, index) => (
                          <Button
                            variant="outline"
                            type="button"
                            aria-pressed={activeSheet() === index() ? "true" : "false"}
                            data-cuelume-tap="select"
                            onClick={() => setActiveSheet(index())}
                          >
                            {current.name}
                          </Button>
                        )}
                      </For>
                    </div>
                  </Show>
                  <Show when={sheet()}>
                    {(shown) => (
                      <EditableSheet
                        workbook={workbook()}
                        sheet={shown()}
                        fileKey={props.fileKey}
                        editing={props.editing}
                      />
                    )}
                  </Show>
                  <Show when={workbook().truncated}>
                    <p class="file-preview-spreadsheet-note">
                      {t("preview.spreadsheet.truncated", {
                        rows: format.number(SPREADSHEET_MAX_ROWS),
                        columns: format.number(SPREADSHEET_MAX_COLUMNS),
                      })}
                    </p>
                  </Show>
                </>
              );
            }}
          </Show>
        }
      >
        {(input) => (
          <SpreadsheetCanvasView
            bytes={input().bytes}
            fileKey={props.fileKey}
            openCanvas={input().openCanvas}
            editing={props.editing}
            onOpenLink={props.onOpenLink}
            onFallback={() => setCanvasFailed(true)}
          />
        )}
      </Show>
    </div>
  );
}

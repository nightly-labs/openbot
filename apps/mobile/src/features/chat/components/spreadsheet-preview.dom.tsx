"use dom";

import { OfficePreviewTooLargeError } from "@openbot/contracts/office-zip";
import { parseSpreadsheet, type SpreadsheetData } from "@openbot/contracts/spreadsheet-workbook";
import { useEffect, useMemo, useRef, useState } from "react";
import { type ReadFileChunk, readChunkedFile } from "../model/chunked-file";

interface SpreadsheetPreviewProps {
  source: string;
  size: number;
  readChunk: ReadFileChunk;
  title: string;
  locale: string;
  insets: { top: number; bottom: number };
  colors: { background: string; foreground: string; muted: string; border: string; field: string };
  loadingText: string;
  failedText: string;
  tooLargeText: string;
  truncatedText: string;
  dom?: import("expo/dom").DOMProps;
}

const NO_INSETS = { top: 0, bottom: 0 };
const NO_COLORS = { background: "#fff", foreground: "#000", muted: "#666", border: "#ddd", field: "#f2f2f2" };
const FONT = "13px/18px system-ui";

interface Cell {
  id: string;
  value: string;
}

interface ShownSheet {
  id: string;
  name: string;
  header: Cell[];
  rows: { id: string; cells: Cell[] }[];
}

function shownSheets(workbook: SpreadsheetData): ShownSheet[] {
  const cells = (row: string[]) => row.map((value, column) => ({ id: String(column), value }));
  return workbook.sheets.map((sheet, index) => ({
    id: String(index),
    name: sheet.name,
    header: cells(sheet.rows[0] ?? []),
    rows: sheet.rows.slice(1).map((row, number) => ({ id: String(number), cells: cells(row) })),
  }));
}

interface ParsedWorkbook {
  workbook: SpreadsheetData | null;
  tooLarge: boolean;
}

function parsedWorkbook(bytes: Uint8Array<ArrayBuffer>, locale: string): ParsedWorkbook {
  try {
    const workbook = parseSpreadsheet(bytes, {
      number: (value, options) => new Intl.NumberFormat(locale, options).format(value),
    });
    return { workbook, tooLarge: false };
  } catch (error) {
    return { workbook: null, tooLarge: error instanceof OfficePreviewTooLargeError };
  }
}

export default function SpreadsheetPreview({
  source = "",
  size = 0,
  readChunk,
  title = "",
  locale = "en",
  insets = NO_INSETS,
  colors = NO_COLORS,
  loadingText = "",
  failedText = "",
  tooLargeText = "",
  truncatedText = "",
}: SpreadsheetPreviewProps) {
  const reader = useRef(readChunk);
  reader.current = readChunk;
  const [bytes, setBytes] = useState<{ source: string; data: Uint8Array<ArrayBuffer> | null } | null>(null);
  useEffect(() => {
    if (!source || !size) return;
    let cancelled = false;
    readChunkedFile(size, reader.current).then(
      (data) => {
        if (!cancelled) setBytes({ source, data });
      },
      () => {
        if (!cancelled) setBytes({ source, data: null });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [source, size]);
  const loaded = bytes?.source === source ? bytes : null;
  const { workbook, tooLarge } = useMemo<ParsedWorkbook>(
    () => (loaded?.data ? parsedWorkbook(loaded.data, locale) : { workbook: null, tooLarge: false }),
    [loaded, locale],
  );
  const sheets = useMemo(() => (workbook ? shownSheets(workbook) : []), [workbook]);
  const [active, setActive] = useState("0");
  const sheet = sheets.find((current) => current.id === active) ?? sheets[0];
  const cell = {
    padding: "6px 10px",
    border: `1px solid ${colors.border}`,
    whiteSpace: "pre",
    textAlign: "left",
  } as const;

  return (
    <div
      role="document"
      aria-label={title}
      style={{
        position: "fixed",
        inset: 0,
        overflow: "auto",
        background: colors.background,
        color: colors.foreground,
        font: FONT,
        paddingTop: insets.top,
        paddingBottom: insets.bottom + 16,
        boxSizing: "border-box",
      }}
    >
      {!loaded || !workbook ? (
        <p style={{ color: colors.muted, textAlign: "center", font: "15px system-ui", margin: "48px 24px" }}>
          {!loaded ? loadingText : tooLarge ? tooLargeText : failedText}
        </p>
      ) : null}
      {sheets.length > 1 ? (
        <div role="tablist" style={{ display: "flex", gap: 8, padding: "8px 16px", overflowX: "auto" }}>
          {sheets.map((current) => (
            <button
              key={current.id}
              type="button"
              role="tab"
              aria-selected={current.id === sheet?.id}
              onClick={() => setActive(current.id)}
              style={{
                flex: "none",
                font: FONT,
                fontWeight: 600,
                padding: "6px 14px",
                borderRadius: 999,
                border: `1px solid ${colors.border}`,
                background: current.id === sheet?.id ? colors.foreground : colors.field,
                color: current.id === sheet?.id ? colors.background : colors.foreground,
              }}
            >
              {current.name}
            </button>
          ))}
        </div>
      ) : null}
      {sheet ? (
        <table style={{ borderCollapse: "collapse", margin: "8px 16px" }}>
          <caption style={{ textAlign: "left", fontWeight: 600, padding: "4px 0 8px" }}>{sheet.name}</caption>
          {sheet.header.length ? (
            <thead>
              <tr>
                {sheet.header.map((header) => (
                  <th key={header.id} scope="col" style={{ ...cell, background: colors.field, fontWeight: 600 }}>
                    {header.value}
                  </th>
                ))}
              </tr>
            </thead>
          ) : null}
          <tbody>
            {sheet.rows.map((row) => (
              <tr key={row.id}>
                {row.cells.map((value) => (
                  <td key={value.id} style={cell}>
                    {value.value}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {workbook?.truncated ? <p style={{ color: colors.muted, margin: "8px 16px" }}>{truncatedText}</p> : null}
    </div>
  );
}

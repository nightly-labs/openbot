import { XLSX_MIME_TYPE } from "@openbot/contracts/attachment-files";
import { Schema } from "effect";
import { strToU8, zipSync } from "fflate";

const Name = Schema.Trim.check(Schema.isNonEmpty(), Schema.isMaxLength(80));
const Cell = Schema.Union([Schema.String.check(Schema.isMaxLength(1600)), Schema.Finite, Schema.Boolean]);
const Row = Schema.Array(Cell).check(Schema.isMinLength(1), Schema.isMaxLength(20));

export const MeetFileRequest = Schema.Union([
  Schema.Struct({
    tool: Schema.Literal("create_spreadsheet"),
    name: Name,
    rows: Schema.Array(Row).check(Schema.isMinLength(1), Schema.isMaxLength(150)),
  }),
  Schema.Struct({
    tool: Schema.Literal("create_document"),
    name: Name,
    text: Schema.Trim.check(Schema.isNonEmpty(), Schema.isMaxLength(24000)),
  }),
]);

export interface MeetFile {
  name: string;
  mimeType: string;
  bytes: Uint8Array;
}

function escapeMarkup(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function workbook(rows: (typeof Row.Type)[]) {
  const office = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const sheets = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const rels = (type: string, target: string) =>
    strToU8(
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${office}/${type}" Target="${target}"/></Relationships>`,
    );
  const widths: number[] = [];
  const data = rows.map((row, i) => {
    const cells = row.map((value, j) => {
      const at = String.fromCharCode(65 + j) + (i + 1);
      widths[j] = Math.max(widths[j] ?? 12, Math.min(60, String(value).length + 4));
      if (typeof value === "number") return `<c r="${at}"><v>${value}</v></c>`;
      if (typeof value === "boolean") return `<c r="${at}" t="b"><v>${Number(value)}</v></c>`;
      const literal = escapeMarkup(value.replace(/_x(?=[\da-f]{4}_)/giu, "_x005F_x"));
      return `<c r="${at}" t="inlineStr"><is><t xml:space="preserve">${literal}</t></is></c>`;
    });
    return `<row r="${i + 1}">${cells.join("")}</row>`;
  });
  const columns = widths.map((width, i) => `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`);
  const last = String.fromCharCode(64 + widths.length) + rows.length;
  const types = "application/vnd.openxmlformats-officedocument.spreadsheetml";
  return zipSync({
    "[Content_Types].xml": strToU8(
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${types}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${types}.worksheet+xml"/></Types>`,
    ),
    "_rels/.rels": rels("officeDocument", "xl/workbook.xml"),
    "xl/workbook.xml": strToU8(
      `<workbook xmlns="${sheets}" xmlns:r="${office}"><sheets><sheet name="Meet" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    ),
    "xl/_rels/workbook.xml.rels": rels("worksheet", "worksheets/sheet1.xml"),
    "xl/worksheets/sheet1.xml": strToU8(
      `<worksheet xmlns="${sheets}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${columns.join("")}</cols><sheetData>${data.join("")}</sheetData><autoFilter ref="A1:${last}"/></worksheet>`,
    ),
  });
}

export function makeMeetFile(request: typeof MeetFileRequest.Type, clean: (text: string) => string): MeetFile {
  const safe = (value: string) =>
    clean(value).replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]|\p{Bidi_Control}/gu, "");
  const base = safe(request.name)
    .replace(/\.(?:xlsx|txt|csv|md)$/iu, "")
    .replace(/[^\p{L}\p{N}_ -]/gu, " ")
    .trim()
    .replace(/\s+/gu, "-");
  const name = !base || /^(?:con|prn|aux|nul|com\d|lpt\d)$/iu.test(base) ? "Meet" : base;
  if (request.tool === "create_document") {
    const text = safe(request.text);
    return { name: `${name}.txt`, mimeType: "text/plain", bytes: strToU8(text) };
  }
  const rows = request.rows.map((row) =>
    row.map((cell) => {
      const value = safe(String(cell));
      return value === String(cell) ? cell : value;
    }),
  );
  return {
    name: `${name}.xlsx`,
    mimeType: XLSX_MIME_TYPE,
    bytes: workbook(rows),
  };
}

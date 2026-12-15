import { nestedMarkdownFenceClose } from "@openbot/contracts/chat-code-fence";
import { Button, Check, Copy } from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createSignal, For, onCleanup } from "solid-js";
import { ScrollEdges } from "../../components/ScrollEdges";
import { firstTextDirection, plainTextDirectionOverride } from "../../content-direction";
import { useText } from "../../text";

export type DataTableAlignment = "left" | "center" | "right";

export interface DataTableBlock {
  type: "table";
  headers: string[];
  alignments: DataTableAlignment[];
  rows: string[][];
}

export interface ComparisonTableBlock {
  type: "comparison-table";
  headers: string[];
  rows: string[][];
}

export interface MessageTextBlock {
  type: "text";
  text: string;
}

export interface MessageCodeBlock {
  type: "code";
  code: string;
  language: string;
  filename?: string;
}

export type MessageContentBlock = ComparisonTableBlock | DataTableBlock | MessageCodeBlock | MessageTextBlock;

type DataTableFormat = "markdown" | "csv";

export function DataTable(props: {
  table: DataTableBlock;
  renderCell?: (text: string) => JSX.Element;
  selectionMessageId?: string | undefined;
}) {
  const { t } = useText();
  const [copied, setCopied] = createSignal<DataTableFormat | null>(null);
  let copiedTimer: ReturnType<typeof setTimeout> | undefined;
  let table: HTMLTableElement | undefined;
  onCleanup(() => {
    if (copiedTimer) clearTimeout(copiedTimer);
  });

  const copy = async (format: DataTableFormat) => {
    const text =
      format === "markdown"
        ? dataTableMarkdown(props.table)
        : dataTableCsv([...(table?.rows ?? [])].map((row) => [...row.cells].map((cell) => cell.innerText.trim())));
    try {
      await navigator.clipboard.writeText(text);
      setCopied(format);
      if (copiedTimer) clearTimeout(copiedTimer);
      copiedTimer = setTimeout(() => setCopied(null), 1_500);
    } catch {
      setCopied(null);
    }
  };

  const copyButton = (format: DataTableFormat, label: string) => (
    <Button type="button" variant="ghost" size="xs" class="message-code-copy" onClick={() => void copy(format)}>
      <span class="message-code-copy-icons" aria-hidden="true">
        <span data-visible={copied() !== format ? "true" : undefined}>
          <Copy />
        </span>
        <span data-visible={copied() === format ? "true" : undefined}>
          <Check />
        </span>
      </span>
      <span>{copied() === format ? t("common.copied") : label}</span>
    </Button>
  );

  return (
    <div class="message-data-table-frame">
      <ScrollEdges
        axis="x"
        class="message-table-frame"
        viewClass="message-data-table-scroll"
        label={t("chat.table.data")}
      >
        <table
          ref={(element) => (table = element)}
          class="message-data-table"
          style={`--message-data-table-columns: ${props.table.headers.length}`}
          data-selection-message-id={props.selectionMessageId}
          dir={firstTextDirection([...props.table.headers, ...props.table.rows.flat()])}
        >
          <thead>
            <tr>
              <For each={props.table.headers}>
                {(header, index) => (
                  <th scope="col" data-align={props.table.alignments[index()]} dir={plainTextDirectionOverride(header)}>
                    {props.renderCell?.(header) ?? header}
                  </th>
                )}
              </For>
            </tr>
          </thead>
          <tbody>
            <For each={props.table.rows}>
              {(row) => (
                <tr>
                  <For each={row}>
                    {(cell, index) => (
                      <td data-align={props.table.alignments[index()]} dir={plainTextDirectionOverride(cell)}>
                        {props.renderCell?.(cell) ?? cell}
                      </td>
                    )}
                  </For>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </ScrollEdges>
      <div class="message-data-table-actions">
        {copyButton("markdown", t("chat.table.copyMarkdown"))}
        {copyButton("csv", t("chat.table.copyCsv"))}
      </div>
    </div>
  );
}

export function dataTableMarkdown(table: Pick<DataTableBlock, "headers" | "alignments" | "rows">): string {
  const row = (cells: readonly string[]) =>
    `| ${cells.map((cell) => cell.replace(/\\(?=[\\|]|$)/gu, "\\\\").replace(/\|/gu, "\\|")).join(" | ")} |`;
  const separator = table.headers.map((_, index) => {
    const alignment = table.alignments[index];
    return alignment === "center" ? ":---:" : alignment === "right" ? "---:" : "---";
  });
  return [row(table.headers), `| ${separator.join(" | ")} |`, ...table.rows.map(row)].join("\n");
}

export function dataTableCsv(rows: readonly (readonly string[])[]): string {
  return rows
    .map((cells) => cells.map((cell) => (/[",\r\n]/u.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell)).join(","))
    .join("\n");
}

export function messageContentBlocks(body: string, streaming = false): MessageContentBlock[] {
  const lines = body.split("\n");
  const blocks: MessageContentBlock[] = [];
  let textLines: string[] = [];
  let foundStructuredBlock = false;

  const flushText = () => {
    while (textLines[0] === "") textLines.shift();
    while (textLines.at(-1) === "") textLines.pop();
    if (textLines.length > 0) blocks.push({ type: "text", text: textLines.join("\n") });
    textLines = [];
  };

  for (let index = 0; index < lines.length; ) {
    const code = parseCodeAt(lines, index, streaming);
    if (code) {
      flushText();
      blocks.push(code.block);
      foundStructuredBlock = true;
      index = code.nextIndex;
      continue;
    }

    const table = parseTableAt(lines, index, streaming && !body.endsWith("\n"));
    if (!table) {
      textLines.push(lines[index] ?? "");
      index += 1;
      continue;
    }
    if (isListItemContent(lines[index] ?? "", textLines)) {
      textLines.push(...lines.slice(index, table.nextIndex));
      index = table.nextIndex;
      continue;
    }

    flushText();
    blocks.push(table.block);
    foundStructuredBlock = true;
    index = table.nextIndex;
  }

  flushText();
  return foundStructuredBlock ? blocks : [{ type: "text", text: body }];
}

export function reuseUnchangedBlocks(
  previous: readonly MessageContentBlock[],
  next: MessageContentBlock[],
): MessageContentBlock[] {
  return next.map((block, index) => {
    const earlier = previous[index];
    return earlier && sameContentBlock(earlier, block) ? earlier : block;
  });
}

function sameContentBlock(earlier: MessageContentBlock, block: MessageContentBlock): boolean {
  switch (earlier.type) {
    case "text":
      return block.type === "text" && earlier.text === block.text;
    case "code":
      return (
        block.type === "code" &&
        earlier.code === block.code &&
        earlier.language === block.language &&
        earlier.filename === block.filename
      );
    case "table":
      return (
        block.type === "table" &&
        sameRows(
          [earlier.headers, earlier.alignments, ...earlier.rows],
          [block.headers, block.alignments, ...block.rows],
        )
      );
    case "comparison-table":
      return (
        block.type === "comparison-table" &&
        sameRows([earlier.headers, ...earlier.rows], [block.headers, ...block.rows])
      );
  }
}

function sameRows(earlier: readonly (readonly string[])[], rows: readonly (readonly string[])[]): boolean {
  return (
    earlier.length === rows.length &&
    earlier.every((row, index) => {
      const other = rows[index];
      return (
        other !== undefined && row.length === other.length && row.every((cell, cellIndex) => cell === other[cellIndex])
      );
    })
  );
}

function parseCodeAt(
  lines: string[],
  startIndex: number,
  streaming: boolean,
): { block: MessageCodeBlock; nextIndex: number } | null {
  const opening = /^(?: {0,3})(`{3,})([^`]*)$/u.exec(lines[startIndex] ?? "");
  if (!opening) return null;

  const fenceLength = opening[1]?.length ?? 3;
  const closingPattern = new RegExp(`^(?: {0,3})\`{${fenceLength},}\\s*$`, "u");
  let closingIndex = nestedMarkdownFenceClose(lines, startIndex) ?? startIndex + 1;
  while (closingIndex < lines.length && !closingPattern.test(lines[closingIndex] ?? "")) closingIndex += 1;

  const hasClosingFence = closingIndex < lines.length;
  if (!hasClosingFence && !streaming) return null;

  const { language, filename } = parseCodeInfo(opening[2] ?? "");
  return {
    block: {
      type: "code",
      code: lines.slice(startIndex + 1, hasClosingFence ? closingIndex : lines.length).join("\n"),
      language,
      ...(filename ? { filename } : {}),
    },
    nextIndex: hasClosingFence ? closingIndex + 1 : lines.length,
  };
}

function parseCodeInfo(info: string): { language: string; filename?: string } {
  const [language = "", ...filenameParts] = info.trim().split(/\s+/u).filter(Boolean);
  const filename = filenameParts.join(" ");
  return {
    language,
    ...(filename ? { filename } : {}),
  };
}

function parseTableAt(
  lines: string[],
  startIndex: number,
  incompleteLastLine: boolean,
): { block: ComparisonTableBlock | DataTableBlock; nextIndex: number } | null {
  if (startIndex + 2 >= lines.length) return null;
  if (incompleteLastLine && startIndex + 1 === lines.length - 1) return null;

  const headers = parseRow(lines[startIndex] ?? "");
  const separatorCells = parseRow(lines[startIndex + 1] ?? "");
  if (!headers || headers.length < 2 || !separatorCells || separatorCells.length !== headers.length) return null;

  const alignments: DataTableAlignment[] = [];
  for (const separator of separatorCells) {
    const alignment = separatorAlignment(separator);
    if (!alignment) return null;
    alignments.push(alignment);
  }

  const rows: string[][] = [];
  let nextIndex = startIndex + 2;
  while (nextIndex < lines.length) {
    if (incompleteLastLine && nextIndex === lines.length - 1) break;
    const line = lines[nextIndex] ?? "";
    const row = parseRow(line);
    if (!row) {
      if (hasUnescapedPipe(line.trim())) return null;
      break;
    }
    if (row.length !== headers.length) return null;
    rows.push(row);
    nextIndex += 1;
  }
  if (rows.length === 0) return null;

  if (headers.length >= 3 && rows.every((row) => row.slice(1).every(isComparisonValue))) {
    return {
      block: {
        type: "comparison-table",
        headers,
        rows,
      },
      nextIndex,
    };
  }

  return {
    block: {
      type: "table",
      headers,
      alignments,
      rows,
    },
    nextIndex,
  };
}

const LIST_ITEM_LINE = /^(\s*(?:[-*+]|\d{1,9}[.)])\s+)\S/u;
const THEMATIC_BREAK_LINE = /^\s*([-*_])(?:\s*\1){2,}\s*$/u;
const INDENTED_CODE_DEPTH = 4;

function leadingSpaces(line: string): number {
  return line.length - line.trimStart().length;
}

function listItemContentOffset(line: string): number | undefined {
  if (THEMATIC_BREAK_LINE.test(line)) return undefined;
  return LIST_ITEM_LINE.exec(line)?.[1]?.length;
}

function isListItemContent(line: string, textBefore: readonly string[]): boolean {
  const indent = leadingSpaces(line);
  if (indent === 0) return false;
  for (let index = textBefore.length - 1; index >= 0; index -= 1) {
    const previous = textBefore[index] ?? "";
    if (previous.trim() === "") continue;
    const offset = listItemContentOffset(previous);
    if (offset !== undefined) return indent >= offset && indent < offset + INDENTED_CODE_DEPTH;
    if (leadingSpaces(previous) === 0) return false;
  }
  return false;
}

function isComparisonValue(value: string): boolean {
  return value === "✓" || value === "—";
}

function parseRow(line: string): string[] | null {
  let source = line.trim();
  if (!hasUnescapedPipe(source)) return null;
  if (source.startsWith("|")) source = source.slice(1);
  if (endsWithUnescapedPipe(source)) source = source.slice(0, -1);

  const cells: string[] = [];
  let cell = "";
  let escaped = false;
  for (const character of source) {
    if (escaped) {
      cell += character === "|" || character === "\\" ? character : `\\${character}`;
      escaped = false;
      continue;
    }
    if (character === "\\") {
      escaped = true;
      continue;
    }
    if (character === "|") {
      cells.push(cell.trim());
      cell = "";
      continue;
    }
    cell += character;
  }
  if (escaped) cell += "\\";
  cells.push(cell.trim());
  return cells.length >= 2 ? cells : null;
}

function hasUnescapedPipe(value: string): boolean {
  if (!value.includes("|")) return false;
  for (let index = 0; index < value.length; index += 1) {
    if (value[index] !== "|") continue;
    let slashCount = 0;
    for (let cursor = index - 1; cursor >= 0 && value[cursor] === "\\"; cursor -= 1) slashCount += 1;
    if (slashCount % 2 === 0) return true;
  }
  return false;
}

function endsWithUnescapedPipe(value: string): boolean {
  if (!value.endsWith("|")) return false;
  let slashCount = 0;
  for (let index = value.length - 2; index >= 0 && value[index] === "\\"; index -= 1) slashCount += 1;
  return slashCount % 2 === 0;
}

function separatorAlignment(value: string): DataTableAlignment | null {
  if (!/^:?-{3,}:?$/u.test(value)) return null;
  if (value.startsWith(":") && value.endsWith(":")) return "center";
  return value.endsWith(":") ? "right" : "left";
}

export interface MarkdownListEdit {
  text: string;
  caret: number;
  replacements?: MarkdownListReplacement[];
}

export interface MarkdownListReplacement {
  start: number;
  end: number;
  text: string;
}

const LIST_ITEM = /^([ \t]*)(?:([-*+])|(\d{1,9})([.)]))([ \t]+)(\[[ xX]\][ \t]+)?/u;
const THEMATIC_BREAK = /^[ \t]*([-*_])(?:[ \t]*\1){2,}[ \t]*$/u;
const CODE_FENCE = /^([ \t]*(?:(?:[-*+]|\d{1,9}[.)])[ \t]+)?)(`{3,}|~{3,})(.*)$/u;

function renumberFollowingItems(
  text: string,
  lineEnd: number,
  indent: string,
  number: number,
  delimiter: string,
  shift: 1 | -1,
): { text: string; replacements: MarkdownListReplacement[] } {
  const lines = text.slice(lineEnd).split("\n");
  const replacements: MarkdownListReplacement[] = [];
  let lineStart = lineEnd + 1;
  let expected = number + 1;
  for (let index = 1; index < lines.length; index += 1) {
    const line = lines[index];
    if (line === undefined) break;
    if (!line.trim() || line.length - line.trimStart().length > indent.length) {
      lineStart += line.length + 1;
      continue;
    }
    const item = LIST_ITEM.exec(line);
    const [, itemIndent = "", bullet, itemNumber, itemDelimiter] = item ?? [];
    if (
      bullet ||
      itemIndent !== indent ||
      itemDelimiter !== delimiter ||
      itemNumber === undefined ||
      Number(itemNumber) !== expected
    )
      break;
    const start = lineStart + indent.length;
    replacements.push({ start, end: start + itemNumber.length, text: String(expected + shift) });
    lines[index] = `${line.slice(0, indent.length)}${expected + shift}${line.slice(indent.length + itemNumber.length)}`;
    lineStart += line.length + 1;
    expected += 1;
  }
  return { text: text.slice(0, lineEnd) + lines.join("\n"), replacements };
}

export function markdownListLineBreak(text: string, caret: number): MarkdownListEdit | null {
  const lineStart = text.lastIndexOf("\n", caret - 1) + 1;
  const nextBreak = text.indexOf("\n", caret);
  const lineEnd = nextBreak === -1 ? text.length : nextBreak;
  const line = text.slice(lineStart, lineEnd);
  if (THEMATIC_BREAK.test(line) || insideCodeFence(text.slice(0, lineEnd))) return null;
  const item = LIST_ITEM.exec(line);
  if (!item || lineStart + item[0].length > caret) return null;

  const [marker, indent = "", bullet, number, delimiter, spacing = " ", task] = item;
  const currentNumber = number === undefined ? null : Number(number);
  const renumber = (shift: 1 | -1) =>
    currentNumber === null || delimiter === undefined
      ? { text, replacements: [] }
      : renumberFollowingItems(text, lineEnd, indent, currentNumber, delimiter, shift);
  if (!line.slice(marker.length).trim()) {
    const renumbered = renumber(-1);
    return {
      text: renumbered.text.slice(0, lineStart) + renumbered.text.slice(lineEnd),
      caret: lineStart,
      ...(renumbered.replacements.length > 0 ? { replacements: renumbered.replacements } : {}),
    };
  }
  const nextMarker = bullet ?? `${(currentNumber ?? 0) + 1}${delimiter}`;
  const insert = `\n${indent}${nextMarker}${spacing}${task ? "[ ] " : ""}`;
  const renumbered = renumber(1);
  return {
    text: renumbered.text.slice(0, caret) + insert + renumbered.text.slice(caret),
    caret: caret + insert.length,
    ...(renumbered.replacements.length > 0 ? { replacements: renumbered.replacements } : {}),
  };
}

export type MarkdownListIndentDirection = "in" | "out";

export interface MarkdownListIndentEdit {
  start: number;
  end: number;
  replacements: MarkdownListReplacement[];
}

interface ListLine {
  start: number;
  indent: number;
  markerWidth: number;
}

function listLineAt(text: string, lineStart: number): ListLine | null {
  const nextBreak = text.indexOf("\n", lineStart);
  const content = text.slice(lineStart, nextBreak === -1 ? text.length : nextBreak);
  const item = THEMATIC_BREAK.test(content) ? null : LIST_ITEM.exec(content);
  if (!item) return null;
  const indent = item[1]?.length ?? 0;
  return { start: lineStart, indent, markerWidth: item[0].length - (item[6]?.length ?? 0) - indent };
}

function previousListLine(text: string, lineStart: number, accept: (line: ListLine) => boolean): ListLine | null {
  let start = lineStart;
  while (start > 0) {
    start = start < 2 ? 0 : text.lastIndexOf("\n", start - 2) + 1;
    const line = listLineAt(text, start);
    if (line && accept(line)) return line;
    if (line) continue;
    const nextBreak = text.indexOf("\n", start);
    const content = text.slice(start, nextBreak === -1 ? text.length : nextBreak);
    if (content.trim() && !/^[ \t]/u.test(content)) return null;
  }
  return null;
}

function targetIndent(text: string, line: ListLine, direction: MarkdownListIndentDirection): number {
  if (direction === "in") {
    const sibling = previousListLine(text, line.start, (item) => item.indent <= line.indent);
    return sibling?.indent === line.indent ? line.indent + sibling.markerWidth : line.indent;
  }
  if (line.indent === 0) return 0;
  return previousListLine(text, line.start, (item) => item.indent < line.indent)?.indent ?? 0;
}

function moveSubtree(text: string, line: ListLine, delta: number, replacements: MarkdownListReplacement[]): number {
  for (let lineStart = line.start; ; ) {
    const nextBreak = text.indexOf("\n", lineStart);
    const content = text.slice(lineStart, nextBreak === -1 ? text.length : nextBreak);
    const indent = content.length - content.trimStart().length;
    if (lineStart !== line.start && content.trim() && indent <= line.indent) return lineStart;
    if (delta !== 0 && content.trim()) {
      replacements.push({ start: lineStart, end: lineStart + indent, text: " ".repeat(Math.max(0, indent + delta)) });
    }
    if (nextBreak === -1) return text.length + 1;
    lineStart = nextBreak + 1;
  }
}

export function markdownListIndent(
  text: string,
  start: number,
  end: number,
  direction: MarkdownListIndentDirection,
): MarkdownListIndentEdit | null {
  const lastOffset = end > start && text[end - 1] === "\n" ? end - 1 : end;
  const replacements: MarkdownListReplacement[] = [];
  let movedUntil = -1;
  for (let lineStart = start === 0 ? 0 : text.lastIndexOf("\n", start - 1) + 1; lineStart <= lastOffset; ) {
    const nextBreak = text.indexOf("\n", lineStart);
    const lineEnd = nextBreak === -1 ? text.length : nextBreak;
    if (lineStart >= movedUntil) {
      const line = listLineAt(text, lineStart);
      if (line && !insideCodeFence(text.slice(0, lineEnd))) {
        movedUntil = moveSubtree(text, line, targetIndent(text, line, direction) - line.indent, replacements);
      } else if (text.slice(lineStart, lineEnd).trim()) {
        return null;
      }
    }
    if (nextBreak === -1) break;
    lineStart = nextBreak + 1;
  }
  if (replacements.length === 0) return null;
  const shift = (offset: number) =>
    replacements.reduce((moved, replacement) => {
      if (replacement.start > offset) return moved;
      const removed = Math.min(offset, replacement.end) - replacement.start;
      return moved - removed + replacement.text.length;
    }, offset);
  return { start: shift(start), end: shift(end), replacements };
}

function insideCodeFence(lines: string): boolean {
  let open: { marks: string; itemIndent: number } | null = null;
  let itemIndent: number | null = null;
  for (const line of lines.split("\n")) {
    const indent = line.length - line.trimStart().length;
    if (open && open.itemIndent > 0 && line.trim() && indent < open.itemIndent) open = null;
    const fence = CODE_FENCE.exec(line);
    if (!open) {
      const item = LIST_ITEM.exec(line);
      if (item) itemIndent = item[0].length - (item[6]?.length ?? 0);
      else if (line.trim() && itemIndent !== null && indent < itemIndent) itemIndent = null;
    }
    if (!fence) continue;
    const [, lead = "", marks = "", rest = ""] = fence;
    if (open === null) {
      if (marks[0] === "`" && rest.includes("`")) continue;
      const onItemLine = lead.length > indent ? lead.length : null;
      open = { marks, itemIndent: onItemLine ?? (itemIndent !== null && indent >= itemIndent ? itemIndent : 0) };
    } else if (
      lead.length === indent &&
      marks[0] === open.marks[0] &&
      marks.length >= open.marks.length &&
      !rest.trim()
    ) {
      open = null;
    }
  }
  return open !== null;
}

const FENCE_LINE = /^( {0,3})(`{3,}|~{3,})(.*?)\r?$/u;
const MARKDOWN_FENCE_START = /^ {0,3}`{3,}[ \t]*(?:markdown|md)(?:[ \t][^\n`]*)?(?:\n|$)/iu;
const NESTING_LANGUAGES = new Set(["markdown", "md"]);

interface FenceLine {
  indent: number;
  marker: string;
  info: string;
}

export interface NestedMarkdownFence {
  raw: string;
  lang: string;
  text: string;
}

function fenceLine(line: string): FenceLine | null {
  const match = FENCE_LINE.exec(line);
  if (!match) return null;
  const marker = match[2] ?? "";
  const info = (match[3] ?? "").trim();
  if (marker.startsWith("`") && info.includes("`")) return null;
  return { indent: match[1]?.length ?? 0, marker, info };
}

function closesFence(line: FenceLine, open: FenceLine): boolean {
  return line.info === "" && line.marker[0] === open.marker[0] && line.marker.length >= open.marker.length;
}

function standardParseMisreadsOuterClose(lines: readonly string[], from: number, target: number): boolean {
  let open: FenceLine | null = null;
  for (let index = from; index < target; index += 1) {
    const fence = fenceLine(lines[index] ?? "");
    if (!fence) continue;
    if (!open) open = fence;
    else if (closesFence(fence, open)) open = null;
  }
  const outerClose = fenceLine(lines[target] ?? "");
  if (open || !outerClose) return false;
  for (let index = target + 1; index < lines.length; index += 1) {
    const fence = fenceLine(lines[index] ?? "");
    if (!fence) continue;
    if (closesFence(fence, outerClose)) return false;
    if (fence.info !== "") return true;
  }
  return true;
}

export function nestedMarkdownFenceClose(lines: readonly string[], start: number): number | null {
  const open = fenceLine(lines[start] ?? "");
  const language = open?.info.split(/\s+/u)[0]?.toLowerCase() ?? "";
  if (!open?.marker.startsWith("`") || !NESTING_LANGUAGES.has(language)) return null;
  let depth = 0;
  let firstBareFence: number | null = null;
  for (let index = start + 1; index < lines.length; index += 1) {
    const fence = fenceLine(lines[index] ?? "");
    if (!fence?.marker.startsWith("`") || fence.marker.length < open.marker.length) continue;
    if (fence.info !== "") {
      depth += 1;
      continue;
    }
    firstBareFence ??= index;
    if (depth > 0) {
      depth -= 1;
      continue;
    }
    if (index === firstBareFence) return null;
    return standardParseMisreadsOuterClose(lines, firstBareFence + 1, index) ? index : null;
  }
  return null;
}

function withoutIndent(line: string, indent: number): string {
  const leading = /^ */u.exec(line)?.[0].length ?? 0;
  return line.slice(Math.min(leading, indent));
}

export function nestedMarkdownFence(source: string): NestedMarkdownFence | null {
  if (!MARKDOWN_FENCE_START.test(source)) return null;
  const lines = source.split("\n");
  const close = nestedMarkdownFenceClose(lines, 0);
  if (close === null) return null;
  const opening = fenceLine(lines[0] ?? "");
  const indent = opening?.indent ?? 0;
  return {
    raw: lines.slice(0, close + 1).join("\n"),
    lang: opening?.info ?? "",
    text: lines
      .slice(1, close)
      .map((line) => withoutIndent(line, indent))
      .join("\n"),
  };
}

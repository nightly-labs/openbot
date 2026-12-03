import { attachmentReferences } from "@openbot/contracts/attachment-references";
import type { AttachmentSummary } from "@openbot/contracts/ipc";

export type MessageFileReference =
  | {
      kind: "attachment";
      attachment: AttachmentSummary;
      name: string;
      start: number;
      end: number;
    }
  | {
      kind: "shared";
      path: string;
      name: string;
      start: number;
      end: number;
    };

interface TextRange {
  start: number;
  end: number;
}

const PATH_CHARACTER_EXCLUSIONS = "\\s\"'`<>()[\\]";
const UNQUOTED_PATH_PATTERNS = [
  new RegExp(`~[/\\\\][^${PATH_CHARACTER_EXCLUSIONS}]+`, "gu"),
  new RegExp(`[A-Za-z]:[/\\\\][^${PATH_CHARACTER_EXCLUSIONS}]+`, "gu"),
  new RegExp(`[/\\\\][^${PATH_CHARACTER_EXCLUSIONS}]+`, "gu"),
  /(?:^|[\s"'`([{])((?:OpenBot[/\\])?Shared[/\\][^\s"'`<>()[\]]+)/gu,
];
const QUOTED_PATH_PATTERN = /(["'`])([^"'`\r\n]+)\1/gu;
const FILENAME_CHARACTER_PATTERN = /[\p{L}\p{N}_.-]/u;
const FILE_NAME_PATTERN = /^(?:.*\.[^.\s/\\]+|Dockerfile|Makefile)$/iu;
const URL_PREFIX_PATTERN = /^(?:(?:https?:)?\/\/|[A-Za-z]:\/\/)/iu;
const NEXT_PATH_PATTERN = /^(?:[/\\~]|[A-Za-z]:[/\\]|https?:)/iu;
const SENTENCE_BREAK_PATTERN = /[.,;:!?]$/u;
const FILE_NAME_LIMIT = 255;
const FILE_NAME_EXTRA_WORDS = 4;

export function messageFileReferences(
  body: string,
  attachments: AttachmentSummary[] = [],
  options: { sharedFolders?: boolean } = {},
): MessageFileReference[] {
  const references: MessageFileReference[] = [];
  const occupied: TextRange[] = [];
  const attachmentsById = new Map(attachments.map((attachment) => [attachment.id, attachment]));

  for (const reference of attachmentReferences(body)) {
    markOccupied(occupied, reference);
    const attachment = attachmentsById.get(reference.attachmentId);
    if (!attachment) continue;
    references.push({
      kind: "attachment",
      attachment,
      name: attachment.name,
      start: reference.start,
      end: reference.end,
    });
  }

  for (const candidate of sharedPathCandidates(body, options.sharedFolders !== false)) {
    if (isOccupied(occupied, candidate)) continue;
    const candidatePath = body.slice(candidate.start, candidate.end);
    if (!isSharedFilePath(candidatePath)) continue;
    const attachment = attachmentForPath(candidatePath, attachments);
    const reference: MessageFileReference = attachment
      ? {
          kind: "attachment",
          attachment,
          name: attachment.name,
          start: candidate.start,
          end: candidate.end,
        }
      : {
          kind: "shared",
          path: candidatePath,
          name: fileName(candidatePath),
          start: candidate.start,
          end: candidate.end,
        };
    references.push(reference);
    markOccupied(occupied, candidate);
  }

  if (attachments.length === 0)
    return references.sort((left, right) => left.start - right.start || left.end - right.end);
  const sortedAttachments = [...attachments].sort((left, right) => right.name.length - left.name.length);
  for (const attachment of sortedAttachments) {
    let searchStart = 0;
    while (searchStart < body.length) {
      const index = body.indexOf(attachment.name, searchStart);
      if (index < 0) break;
      const end = index + attachment.name.length;
      searchStart = end;
      if (!isFilenameMatch(body, index, end)) continue;

      const range = attachmentPathRange(body, index, end);
      if (!range) continue;
      if (isOccupied(occupied, range)) continue;
      references.push({
        kind: "attachment",
        attachment,
        name: attachment.name,
        start: range.start,
        end: range.end,
      });
      markOccupied(occupied, range);
    }
  }

  return references.sort((left, right) => left.start - right.start || left.end - right.end);
}

function isSharedFilePath(value: string): boolean {
  const normalized = value.replaceAll("\\", "/");
  const segments = normalized.split("/").filter(Boolean);
  if (segments[0] === "Shared" && segments.length > 1) return true;
  return segments.some((segment, index) => segment === "OpenBot" && segments[index + 1] === "Shared");
}

function sharedPathCandidates(body: string, sharedFolders: boolean): TextRange[] {
  const ranges: TextRange[] = [];
  const seen = new Set<string>();
  const add = (start: number, rawValue: string, quoted: boolean) => {
    const value = trimPathPunctuation(rawValue);
    if (!value || URL_PREFIX_PATTERN.test(value) || !isSharedFilePath(value)) return;
    const end = quoted || endsInFileName(value) ? start + value.length : wholeFileNameEnd(body, start, rawValue);
    if (!quoted && !sharedFolders && !endsInFileName(body.slice(start, end))) return;
    const key = `${start}:${end}`;
    if (seen.has(key)) return;
    seen.add(key);
    ranges.push({ start, end });
  };

  for (const match of body.matchAll(QUOTED_PATH_PATTERN)) {
    const value = match[2] ?? "";
    const start = (match.index ?? 0) + (match[0]?.indexOf(value) ?? 0);
    add(start, value, true);
  }

  for (const expression of UNQUOTED_PATH_PATTERNS) {
    for (const match of body.matchAll(expression)) {
      const value = match[1] ?? match[0] ?? "";
      const offset = match[1] ? (match[0]?.indexOf(value) ?? 0) : 0;
      add((match.index ?? 0) + offset, value, false);
    }
  }

  return ranges.sort((left, right) => left.start - right.start || right.end - left.end);
}

function endsInFileName(path: string): boolean {
  return FILE_NAME_PATTERN.test(fileName(path));
}

function wholeFileNameEnd(body: string, start: number, rawValue: string): number {
  const cutEnd = start + rawValue.length;
  const folderEnd = start + trimPathPunctuation(rawValue).length;
  const cutAt = body[cutEnd] ?? "";
  if (!/[ \t([]/u.test(cutAt) || (/[ \t]/u.test(cutAt) && /[/\\.,;:!?]$/u.test(rawValue))) return folderEnd;
  const rest = /^[^\r\n"'`<>]*/u.exec(body.slice(cutEnd, cutEnd + FILE_NAME_LIMIT))?.[0] ?? "";
  for (const [index, word] of [...rest.matchAll(/[^ \t]+/gu)].entries()) {
    if (index >= FILE_NAME_EXTRA_WORDS) break;
    const wordStart = word.index ?? 0;
    if (wordStart > 0 && NEXT_PATH_PATTERN.test(word[0])) break;
    const value = trimPathPunctuation(body.slice(start, cutEnd + wordStart + word[0].length));
    if (endsInFileName(value)) return start + value.length;
    if (SENTENCE_BREAK_PATTERN.test(word[0])) break;
  }
  return folderEnd;
}

function attachmentForPath(path: string, attachments: AttachmentSummary[]): AttachmentSummary | undefined {
  const name = fileName(path);
  return attachments.find((attachment) => attachment.name === name);
}

function fileName(path: string): string {
  return path.replaceAll("\\", "/").split("/").filter(Boolean).at(-1) ?? path;
}

function attachmentPathRange(body: string, start: number, end: number): TextRange | null {
  let rangeStart = start;
  while (rangeStart > 0 && !isPathBoundary(body[rangeStart - 1])) rangeStart -= 1;
  const candidate = body.slice(rangeStart, end);
  if (candidate.includes("/") || candidate.includes("\\")) {
    if (URL_PREFIX_PATTERN.test(candidate)) return null;
    return { start: rangeStart, end };
  }
  return { start, end };
}

function isPathBoundary(value: string | undefined): boolean {
  return value === undefined || value === "[" || value === "]" || /[\s"'`(){}<>]/u.test(value);
}

function isFilenameMatch(body: string, start: number, end: number): boolean {
  const previous = body[start - 1];
  const next = body[end];
  if (isFilenameCharacter(previous)) return false;
  if (next !== ".") return !isFilenameCharacter(next);
  const following = body[end + 1];
  return following === undefined || following === "." || !isFilenameCharacter(following);
}

function isFilenameCharacter(value: string | undefined): boolean {
  return value !== undefined && FILENAME_CHARACTER_PATTERN.test(value);
}

function trimPathPunctuation(value: string): string {
  let result = value;
  while (/[.,!?;:)}\]]/u.test(result.at(-1) ?? "")) result = result.slice(0, -1);
  return result;
}

function rangesOverlap(left: TextRange, right: TextRange): boolean {
  return left.start < right.end && right.start < left.end;
}

function isOccupied(occupied: TextRange[], range: TextRange): boolean {
  let low = 0;
  let high = occupied.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if ((occupied[mid]?.start ?? 0) < range.start) low = mid + 1;
    else high = mid;
  }
  for (const index of [low - 1, low]) {
    const neighbor = occupied[index];
    if (neighbor && rangesOverlap(neighbor, range)) return true;
  }
  return false;
}

function markOccupied(occupied: TextRange[], range: TextRange): void {
  let low = 0;
  let high = occupied.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if ((occupied[mid]?.start ?? 0) < range.start) low = mid + 1;
    else high = mid;
  }
  occupied.splice(low, 0, range);
}

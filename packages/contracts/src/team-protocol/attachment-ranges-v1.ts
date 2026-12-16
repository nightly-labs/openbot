import { TEAM_API_ROUTES } from "../team-api-routes";

export const ATTACHMENT_RANGES_CAPABILITY = "attachment-ranges-v1";

export const ATTACHMENT_RANGE_MAX_BYTES = 8 * 1024 * 1024;

export interface AttachmentByteRange {
  start: number;
  length: number;
}

export function attachmentRangePath(attachmentId: string, range: AttachmentByteRange): string {
  const query = new URLSearchParams({ offset: String(range.start), length: String(range.length) });
  return `${TEAM_API_ROUTES.attachment(attachmentId)}?${query}`;
}

function rangeNumber(text: string | null): number | null {
  if (text === null || !/^\d{1,16}$/u.test(text)) return null;
  const value = Number(text);
  return Number.isSafeInteger(value) ? value : null;
}

export function readAttachmentRange(search: URLSearchParams): AttachmentByteRange | "invalid" | null {
  const offset = search.get("offset");
  const length = search.get("length");
  if (offset === null && length === null) return null;
  const start = rangeNumber(offset);
  const count = rangeNumber(length);
  if (start === null || count === null || count < 1 || count > ATTACHMENT_RANGE_MAX_BYTES) return "invalid";
  return { start, length: count };
}

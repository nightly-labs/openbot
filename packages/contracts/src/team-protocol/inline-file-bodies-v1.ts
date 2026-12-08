import { isDynamicRecord, isNumber, isString } from "../runtime-values";

export const INLINE_FILE_BODIES_CAPABILITY = "inline-file-bodies-v1";

export const INLINE_FILE_BODY_MAX_BYTES = 192 * 1024;

const INLINE_FILE_BODY_MAX_BASE64_LENGTH = Math.ceil(INLINE_FILE_BODY_MAX_BYTES / 3) * 4;

export interface InlineFileBody {
  name: string;
  mimeType: string;
  size: number;
  inline: string;
}

export function readInlineFileBody(file: unknown): InlineFileBody | null {
  if (!isDynamicRecord(file) || !isString(file.inline)) return null;
  if (!isString(file.name) || !isString(file.mimeType) || !isNumber(file.size)) return null;
  if (!Number.isSafeInteger(file.size) || file.size < 0 || file.size > INLINE_FILE_BODY_MAX_BYTES) return null;
  if (file.inline.length > INLINE_FILE_BODY_MAX_BASE64_LENGTH) return null;
  return { name: file.name, mimeType: file.mimeType, size: file.size, inline: file.inline };
}

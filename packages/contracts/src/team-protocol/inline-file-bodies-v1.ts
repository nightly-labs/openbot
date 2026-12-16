import { isDynamicRecord, isNumber, isString } from "../runtime-values";

export const INLINE_FILE_BODIES_CAPABILITY = "inline-file-bodies-v1";

export const INLINE_FILE_BODY_MAX_BYTES = 192 * 1024;

const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/u;

export interface InlineFileBody {
  name: string;
  mimeType: string;
  size: number;
  inline: string;
}

export function readInlineFileBody(file: unknown): InlineFileBody | null {
  if (!isDynamicRecord(file) || !Object.hasOwn(file, "inline")) return null;
  if (
    !isString(file.inline) ||
    !isString(file.name) ||
    !isString(file.mimeType) ||
    !isNumber(file.size) ||
    !Number.isSafeInteger(file.size) ||
    file.size < 0 ||
    file.size > INLINE_FILE_BODY_MAX_BYTES ||
    file.inline.length !== Math.ceil(file.size / 3) * 4 ||
    !BASE64.test(file.inline)
  )
    throw new Error("The host sent an invalid inline file.");
  return { name: file.name, mimeType: file.mimeType, size: file.size, inline: file.inline };
}

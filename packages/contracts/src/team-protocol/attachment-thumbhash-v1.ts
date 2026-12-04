export const ATTACHMENT_THUMBHASH_CAPABILITY = "attachment-thumbhash-v1";

export type AttachmentThumbhashLookup = (attachmentIds: ReadonlySet<string>) => ReadonlyMap<string, string>;

const THUMBHASH_PATTERN = /^[A-Za-z0-9+/]{6,64}={0,2}$/u;

export function isAttachmentThumbhash(value: unknown): value is string {
  return typeof value === "string" && THUMBHASH_PATTERN.test(value);
}

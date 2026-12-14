export const MASKED_VALUE = "•••";

const MASKED_LINK_TARGET = /•••|\[redacted[\]-]/u;

export function isMaskedLinkTarget(value: string): boolean {
  return MASKED_LINK_TARGET.test(value);
}

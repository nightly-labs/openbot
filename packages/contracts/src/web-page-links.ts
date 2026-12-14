export const WEB_PAGE_LINK_MAX_LENGTH = 32_768;

const WEB_PAGE_PROTOCOLS: ReadonlySet<string> = new Set(["http:", "https:"]);

export function parseWebPageUrl(value: string): string | null {
  if (value.length > WEB_PAGE_LINK_MAX_LENGTH || !URL.canParse(value)) return null;
  const url = new URL(value);
  return WEB_PAGE_PROTOCOLS.has(url.protocol) && url.hostname !== "" ? url.href : null;
}

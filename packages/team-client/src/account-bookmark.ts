import {
  ACCOUNT_BOOKMARK_HEADER,
  ACCOUNT_HOST_BOOKMARK_HEADER,
  newerAccountBookmark,
} from "@openbot/contracts/account-bookmark";

const BOOKMARK_HEADERS = [ACCOUNT_BOOKMARK_HEADER, ACCOUNT_HOST_BOOKMARK_HEADER] as const;

type BookmarkHeader = (typeof BOOKMARK_HEADERS)[number];

const bookmarks: Record<BookmarkHeader, Map<string, string>> = {
  [ACCOUNT_BOOKMARK_HEADER]: new Map(),
  [ACCOUNT_HOST_BOOKMARK_HEADER]: new Map(),
};

function accountOrigin(url: string | URL): string | null {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

function keepNewer(header: BookmarkHeader, origin: string, bookmark: string | null): void {
  const kept = bookmarks[header];
  const next = newerAccountBookmark(kept.get(origin) ?? null, bookmark);
  if (next !== null) kept.set(origin, next);
}

export function accountBookmark(url: string | URL): string | null {
  const origin = accountOrigin(url);
  return origin === null ? null : (bookmarks[ACCOUNT_BOOKMARK_HEADER].get(origin) ?? null);
}

export function accountBookmarkHeaders(url: string | URL): Record<string, string> {
  const origin = accountOrigin(url);
  if (origin === null) return {};
  const headers: Record<string, string> = {};
  for (const header of BOOKMARK_HEADERS) {
    const bookmark = bookmarks[header].get(origin);
    if (bookmark !== undefined) headers[header] = bookmark;
  }
  return headers;
}

export function rememberAccountBookmark(
  url: string | URL,
  response: { readonly status: number; readonly headers: { get(name: string): string | null } },
): void {
  const origin = accountOrigin(url);
  if (origin === null) return;
  for (const header of BOOKMARK_HEADERS) {
    if (response.status >= 500) bookmarks[header].delete(origin);
    else keepNewer(header, origin, response.headers.get(header));
  }
}

export function adoptAccountBookmark(url: string | URL, bookmark: string | null): void {
  const origin = accountOrigin(url);
  if (origin !== null) keepNewer(ACCOUNT_BOOKMARK_HEADER, origin, bookmark);
}

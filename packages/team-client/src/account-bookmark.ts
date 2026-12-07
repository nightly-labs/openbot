import { ACCOUNT_BOOKMARK_HEADER, newerAccountBookmark } from "@openbot/contracts/account-bookmark";

const bookmarks = new Map<string, string>();

function accountOrigin(url: string | URL): string | null {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

export function accountBookmark(url: string | URL): string | null {
  const origin = accountOrigin(url);
  return origin === null ? null : (bookmarks.get(origin) ?? null);
}

export function accountBookmarkHeaders(url: string | URL): Record<string, string> {
  const bookmark = accountBookmark(url);
  return bookmark === null ? {} : { [ACCOUNT_BOOKMARK_HEADER]: bookmark };
}

export function rememberAccountBookmark(
  url: string | URL,
  response: { readonly status: number; readonly headers: { get(name: string): string | null } },
): void {
  const origin = accountOrigin(url);
  if (origin === null) return;
  if (response.status >= 500) {
    bookmarks.delete(origin);
    return;
  }
  const next = newerAccountBookmark(bookmarks.get(origin) ?? null, response.headers.get(ACCOUNT_BOOKMARK_HEADER));
  if (next !== null) bookmarks.set(origin, next);
}

export function adoptAccountBookmark(url: string | URL, bookmark: string | null): void {
  const origin = accountOrigin(url);
  if (origin === null) return;
  const next = newerAccountBookmark(bookmarks.get(origin) ?? null, bookmark);
  if (next !== null) bookmarks.set(origin, next);
}

export const SESSION_COOKIE_LIFETIME_SECONDS = 30 * 24 * 60 * 60;

export function keptSessionCookieExpiration(nowMs: number): number {
  return Math.floor(nowMs / 1000) + SESSION_COOKIE_LIFETIME_SECONDS;
}

function setCookieHasExpiry(setCookie: string): boolean {
  return setCookie
    .split(";")
    .slice(1)
    .some((attribute) => {
      const name = attribute.split("=", 1)[0]?.trim().toLowerCase();
      return name === "expires" || name === "max-age";
    });
}

export function withSessionCookieMaxAge(setCookie: string): string {
  return setCookieHasExpiry(setCookie) ? setCookie : `${setCookie}; Max-Age=${SESSION_COOKIE_LIFETIME_SECONDS}`;
}

export function headersKeepingSessionCookies(
  headers: Record<string, string[]> | undefined,
): Record<string, string[]> | null {
  const key = headers && Object.keys(headers).find((name) => name.toLowerCase() === "set-cookie");
  if (!headers || !key) return null;
  const received = headers[key] ?? [];
  const kept = received.map(withSessionCookieMaxAge);
  if (kept.every((value, index) => value === received[index])) return null;
  return { ...headers, [key]: kept };
}

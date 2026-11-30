export const SESSION_COOKIE_LIFETIME_SECONDS = 30 * 24 * 60 * 60;

export function keptSessionCookieExpiration(nowMs: number): number {
  return Math.floor(nowMs / 1000) + SESSION_COOKIE_LIFETIME_SECONDS;
}

function setCookieHasExpiry(attributes: readonly string[]): boolean {
  return attributes.some((attribute) => {
    const name = attribute.split("=", 1)[0]?.trim().toLowerCase();
    return name === "expires" || name === "max-age";
  });
}

function setCookieClearsValue(pair: string): boolean {
  const separator = pair.indexOf("=");
  return separator >= 0 && pair.slice(separator + 1).trim() === "";
}

export function withSessionCookieMaxAge(setCookie: string): string {
  const [pair = "", ...attributes] = setCookie.split(";");
  if (setCookieHasExpiry(attributes) || setCookieClearsValue(pair)) return setCookie;
  return `${setCookie}; Max-Age=${SESSION_COOKIE_LIFETIME_SECONDS}`;
}

export function headersKeepingSessionCookies(
  headers: Record<string, string[]> | undefined,
): Record<string, string[]> | null {
  if (!headers) return null;
  let changed = false;
  const kept = Object.fromEntries(
    Object.entries(headers).map(([name, values]) => {
      if (name.toLowerCase() !== "set-cookie") return [name, values];
      const rewritten = values.map(withSessionCookieMaxAge);
      if (rewritten.some((value, index) => value !== values[index])) changed = true;
      return [name, rewritten];
    }),
  );
  return changed ? kept : null;
}

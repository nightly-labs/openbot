export const HUMAN_CHECK_PATH = "/human-check";
export const TURNSTILE_ORIGIN = "https://challenges.cloudflare.com";

export function humanCheckHeaders(nonce: string | undefined): Record<string, string> {
  const scripts = nonce ? `'self' 'nonce-${nonce}' ${TURNSTILE_ORIGIN}` : `'self' ${TURNSTILE_ORIGIN}`;
  return {
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
    "X-Robots-Tag": "noindex, nofollow, noarchive",
    "Content-Security-Policy": [
      "default-src 'none'",
      `script-src ${scripts}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
      "font-src 'self'",
      "connect-src 'self'",
      `frame-src ${TURNSTILE_ORIGIN}`,
      "manifest-src 'self'",
      "base-uri 'none'",
      "form-action 'none'",
      "frame-ancestors 'self' chrome-extension:",
      "object-src 'none'",
    ].join("; "),
    "Permissions-Policy": "camera=(), geolocation=(), microphone=(), payment=(), usb=()",
  };
}

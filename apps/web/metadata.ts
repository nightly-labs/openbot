export const WEB_TITLE = "OpenBot web";

export const WEB_HEADERS = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), geolocation=(), microphone=(self), payment=(), usb=()",
  "Content-Security-Policy": "frame-ancestors 'none'; img-src 'self' data: blob: https:",
  "X-Frame-Options": "DENY",
} as const;

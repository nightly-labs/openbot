const WEB_SCHEMES = new Set(["http:", "https:"]);
const CORS_SCHEMES = new Set(["openbot-attachment:", "openbot-remote-attachment:"]);

function mediaUrl(source: string) {
  try {
    return new URL(source, document.baseURI);
  } catch {
    return null;
  }
}

export function foreignMediaUrl(source: string) {
  const url = mediaUrl(source);
  return !url || (WEB_SCHEMES.has(url.protocol) && url.origin !== location.origin);
}

export function mediaCrossOrigin(source: string | null | undefined) {
  const url = source ? mediaUrl(source) : null;
  return url && CORS_SCHEMES.has(url.protocol) ? "anonymous" : undefined;
}

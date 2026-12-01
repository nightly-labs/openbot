const WEB_SCHEMES = new Set(["http:", "https:"]);
const LOCAL_SCHEMES = new Set(["blob:", "data:"]);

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
  return url && !WEB_SCHEMES.has(url.protocol) && !LOCAL_SCHEMES.has(url.protocol) ? "anonymous" : undefined;
}

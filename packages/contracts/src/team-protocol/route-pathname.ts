const PLAIN_PATH = /^\/(?!\/)[A-Za-z0-9\-._~!$&'()*+,;=:@/]*$/u;
const DOT_SEGMENT = /(?:^|\/)\.{1,2}(?:\/|$)/u;
const PATH_END = /[?#]/u;

export function teamRoutePathname(path: string): string {
  const end = path.search(PATH_END);
  const head = end < 0 ? path : path.slice(0, end);
  if (PLAIN_PATH.test(head) && !DOT_SEGMENT.test(head)) return head;
  return new URL(path, "http://openbot.invalid").pathname;
}

import type { IPty } from "@lydell/node-pty";

/**
 * A sign-in CLI that cannot start a browser prints its authorization link and waits for a pasted key.
 * With an embedded pseudo-terminal that text stays invisible, so OpenBot reads the tail and opens the
 * link with the app's own browser surface instead: the sign-in page then appears in OpenBot, which also
 * works on a host with no browser or no display. The tail is bounded and never logged or stored, because
 * the manual fallback can echo a pasted key.
 */
const TAIL_LIMIT = 8 * 1024;
const BROWSER_UNAVAILABLE = /could not open (?:the )?browser/iu;
const URL_PATTERN = /\bhttps?:\/\/[^\s"'<>]+/gu;
const ESC = 0x1b;
const BEL = 0x07;
const CSI_FINAL = /[\u0040-\u007e]/u;

/** Ink repaints with cursor moves and colours; the words stay inside those control sequences. */
export function plainTerminalText(value: string): string {
  let result = "";
  let index = 0;
  while (index < value.length) {
    const code = value.charCodeAt(index);
    if (code === ESC && value[index + 1] === "]") {
      // An OSC sequence (a window title) ends with BEL or ST.
      index += 2;
      while (index < value.length && value.charCodeAt(index) !== BEL && value.charCodeAt(index) !== ESC) {
        index += 1;
      }
      index += value.charCodeAt(index) === ESC ? 2 : 1;
      continue;
    }
    if (code === ESC && value[index + 1] === "[") {
      index += 2;
      while (index < value.length && !CSI_FINAL.test(value[index] ?? "")) index += 1;
      index += 1;
      continue;
    }
    const character = value[index] ?? "";
    if (character === "\r") {
      // A pseudo-terminal ends every line with CRLF; one "\n" is all the text needs.
      result += "\n";
      index += value[index + 1] === "\n" ? 2 : 1;
      continue;
    }
    result += character;
    index += 1;
  }
  return result;
}

/**
 * The last link that points at the provider's own authorization page: an `https` page on the
 * provider's domain, so a message that merely contains a URL cannot make OpenBot open something else.
 */
export function authorizationLink(text: string, domains: readonly string[]): string | null {
  const matches = [...text.matchAll(URL_PATTERN)].map((match) => match[0].replace(/[),.;]+$/u, ""));
  for (let index = matches.length - 1; index >= 0; index -= 1) {
    const candidate = matches[index];
    if (!candidate) continue;
    let parsed: URL;
    try {
      parsed = new URL(candidate);
    } catch {
      continue;
    }
    if (parsed.protocol !== "https:") continue;
    if (!domains.some((domain) => parsed.hostname === domain || parsed.hostname.endsWith(`.${domain}`))) continue;
    return parsed.href;
  }
  return null;
}

/**
 * Opens at most one authorization link per login. A pseudo-terminal blocks the child once its output
 * buffer fills, so the subscription must stay attached for the whole login even after the link was
 * found.
 */
export function watchAuthorizationLink(
  pty: Pick<IPty, "onData">,
  domains: readonly string[],
  open: (url: string) => Promise<void>,
): { dispose(): void } {
  let tail = "";
  let opened = false;
  const subscription = pty.onData((data: string) => {
    tail = (tail + plainTerminalText(data)).slice(-TAIL_LIMIT);
    if (opened || !BROWSER_UNAVAILABLE.test(tail)) return;
    const link = authorizationLink(tail, domains);
    if (!link) return;
    opened = true;
    void open(link).catch(() => undefined);
  });
  return { dispose: () => subscription.dispose() };
}

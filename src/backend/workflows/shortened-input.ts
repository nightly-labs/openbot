const MARKER_ROOM = 96;
const SHORTENED_MARKER = /\[\d[\d,]* characters were removed here because the text was too long\.\]/u;

function removedMarker(removed: number): string {
  return `[${removed.toLocaleString("en-US")} characters were removed here because the text was too long.]`;
}

export function isShortenedInput(text: string): boolean {
  return SHORTENED_MARKER.test(text);
}

function cutAt(text: string, length: number): number {
  if (length <= 0 || length >= text.length) return Math.max(0, Math.min(length, text.length));
  const code = text.charCodeAt(length - 1);
  return code >= 0xd800 && code <= 0xdbff ? length - 1 : length;
}

function keptPart(text: string, kept: number): string {
  if (kept >= text.length) return text;
  const end = cutAt(text, kept);
  return `${text.slice(0, end).trimEnd()}\n\n${removedMarker(text.length - end)}`;
}

function fairShares(lengths: readonly number[], budget: number): number[] {
  const order = lengths.map((length, index) => ({ length, index })).sort((left, right) => left.length - right.length);
  const shares = lengths.map(() => 0);
  let left = Math.max(0, budget);
  let remaining = lengths.length;
  for (const { length, index } of order) {
    const kept = Math.min(length, Math.floor(left / remaining));
    shares[index] = kept;
    left -= kept;
    remaining -= 1;
  }
  return shares;
}

export function shortenedParts(
  parts: readonly string[],
  limit: number,
  frame: (part: string, index: number) => string,
  separator: string,
): string {
  const whole = parts.map(frame).join(separator);
  if (whole.length <= limit) return whole;
  const overhead = whole.length - parts.reduce((sum, part) => sum + part.length, 0);
  const shares = fairShares(
    parts.map((part) => part.length),
    limit - overhead - parts.length * MARKER_ROOM,
  );
  const text = parts.map((part, index) => frame(keptPart(part, shares[index] ?? 0), index)).join(separator);
  return text.length <= limit ? text : text.slice(0, cutAt(text, limit));
}

export function shortenedText(text: string, limit: number): string {
  return shortenedParts([text], limit, (part) => part, "");
}

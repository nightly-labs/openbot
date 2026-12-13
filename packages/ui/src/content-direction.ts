const RTL_LETTER = /[֐-ࣿיִ-﷿ﹰ-ﻼ\u{10800}-\u{10fff}\u{1e800}-\u{1efff}]/u;
const LETTER = /\p{L}/u;
const NON_PROSE = /@\[[^\]\r\n]*\]\([^)\r\n]*\)|`[^`\n]*`|https?:\/\/\S+/gu;

export function textDirection(text: string): "ltr" | "rtl" | undefined {
  const letter = LETTER.exec(text)?.[0];
  if (!letter) return undefined;
  return RTL_LETTER.test(letter) ? "rtl" : "ltr";
}

export function firstTextDirection(texts: Iterable<string>): "ltr" | "rtl" | undefined {
  for (const text of texts) {
    const direction = plainTextDirectionOverride(text) ?? textDirection(text);
    if (direction) return direction;
  }
  return undefined;
}

const LABEL_END = /[:：]$/u;

function latinFirstLineReadsRightToLeft(line: string): boolean {
  let rightToLeftWords = 0;
  let latinWords = 0;
  for (const word of line.split(/\s+/u)) {
    const direction = textDirection(word);
    if (direction === "rtl") rightToLeftWords += 1;
    else if (direction === "ltr") {
      if (rightToLeftWords === 0 && LABEL_END.test(word)) return false;
      latinWords += 1;
    }
  }
  return rightToLeftWords > latinWords;
}

const SYMBOL = /\p{So}/u;

function startsWithSymbol(line: string): boolean {
  const firstLetter = LETTER.exec(line);
  return firstLetter !== null && SYMBOL.test(line.slice(0, firstLetter.index));
}

export function blockDirectionOverride(text: string): "rtl" | undefined {
  let needsOverride = false;
  for (const line of text.split("\n")) {
    const direction = textDirection(line);
    if (direction === "rtl" && startsWithSymbol(line)) needsOverride = true;
    if (direction !== "ltr") continue;
    if (!latinFirstLineReadsRightToLeft(line)) return undefined;
    needsOverride = true;
  }
  return needsOverride ? "rtl" : undefined;
}

function proseLine(line: string): string | undefined {
  const prose = line.replace(NON_PROSE, " ");
  return textDirection(prose) || !textDirection(line) ? prose : undefined;
}

export function plainTextDirectionOverride(text: string): "rtl" | undefined {
  const lines = text.split("\n").map(proseLine);
  if (!lines.every((line): line is string => line !== undefined)) return undefined;
  return blockDirectionOverride(lines.join("\n"));
}

export function hasRightToLeftLetter(text: string): boolean {
  for (const character of text) if (LETTER.test(character) && RTL_LETTER.test(character)) return true;
  return false;
}

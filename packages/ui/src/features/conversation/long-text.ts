const LONG_TEXT_CHARACTERS = 20_000;
const PREVIEW_CHARACTERS = 3_000;

export function isLongText(text: string): boolean {
  return text.length > LONG_TEXT_CHARACTERS;
}

export function longTextPreview(text: string): string {
  const lineEnd = text.lastIndexOf("\n", PREVIEW_CHARACTERS);
  let end = lineEnd > PREVIEW_CHARACTERS / 2 ? lineEnd : PREVIEW_CHARACTERS;
  const last = text.charCodeAt(end - 1);
  if (last >= 0xd800 && last <= 0xdbff) end -= 1;
  return text.slice(0, end).trimEnd();
}

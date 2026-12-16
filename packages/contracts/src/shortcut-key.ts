export interface LayoutKeyEvent {
  readonly key: string;
  readonly code?: string | undefined;
}

const PUNCTUATION_CODES: Readonly<Record<string, string>> = {
  BracketLeft: "[",
  BracketRight: "]",
  Comma: ",",
  Equal: "=",
  Minus: "-",
  Period: ".",
  Slash: "/",
};

/**
 * The key a shortcut means, in lower case. The digit row is read by its position, because layouts such
 * as Thai type other characters there. A letter or punctuation key is read by its position only when the
 * layout types a character outside ASCII, so Latin layouts such as AZERTY and Dvorak keep their own letters.
 */
export function shortcutKey({ key, code = "" }: LayoutKeyEvent): string {
  if (/^Digit[0-9]$/.test(code)) return code.slice(5);
  if (key.length === 1 && !/^[\x20-\x7e]$/.test(key)) {
    if (/^Key[A-Z]$/.test(code)) return code.slice(3).toLowerCase();
    return PUNCTUATION_CODES[code] ?? key.toLowerCase();
  }
  return key.toLowerCase();
}

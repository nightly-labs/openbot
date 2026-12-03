const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  copy: "©",
  reg: "®",
  trade: "™",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  bull: "•",
  middot: "·",
  times: "×",
  larr: "←",
  rarr: "→",
  deg: "°",
  euro: "€",
};

const REPLACEMENT_CHARACTER = "�";
const LAST_CODE_POINT = 0x10ffff;

function decodeCodePoint(codePoint: number): string {
  const surrogate = codePoint >= 0xd800 && codePoint <= 0xdfff;
  if (codePoint === 0 || codePoint > LAST_CODE_POINT || surrogate) return REPLACEMENT_CHARACTER;
  return String.fromCodePoint(codePoint);
}

export function decodeHtmlEntities(value: string): string {
  if (!value.includes("&")) return value;
  return value.replace(
    /&(?:#[xX]([\da-fA-F]{1,6})|#(\d{1,7})|([a-zA-Z]+));/gu,
    (entity: string, hex: string | undefined, decimal: string | undefined, name: string) => {
      if (hex) return decodeCodePoint(Number.parseInt(hex, 16));
      if (decimal) return decodeCodePoint(Number.parseInt(decimal, 10));
      return NAMED_ENTITIES[name] ?? entity;
    },
  );
}

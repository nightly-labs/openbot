export const VAULT_CSV_FILE_LIMIT = 4 * 1024 * 1024;

export interface VaultCsvImportCount {
  readonly imported: number;
  readonly skipped: number;
}

export type VaultCsvParts =
  | { readonly kind: "parts"; readonly parts: readonly string[] }
  | { readonly kind: "rowTooLarge" }
  | { readonly kind: "invalid" };

const BYTE_ORDER_MARK = 0xfeff;
const BLANK_ROW = /^[\s,"\uFEFF]*$/u;

function csvRowEnds(csv: string): number[] | null {
  const ends: number[] = [];
  let quoted = false;
  let fieldEmpty = true;
  for (let index = csv.charCodeAt(0) === BYTE_ORDER_MARK ? 1 : 0; index < csv.length; index += 1) {
    const char = csv[index];
    if (quoted) {
      if (char === '"' && csv[index + 1] === '"') {
        fieldEmpty = false;
        index += 1;
      } else if (char === '"') quoted = false;
      else fieldEmpty = false;
    } else if (char === '"' && fieldEmpty) quoted = true;
    else if (char === ",") fieldEmpty = true;
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && csv[index + 1] === "\n") index += 1;
      ends.push(index + 1);
      fieldEmpty = true;
    } else fieldEmpty = false;
  }
  if (quoted) return null;
  if (ends.at(-1) !== csv.length) ends.push(csv.length);
  return ends;
}

export function vaultCsvParts(csv: string, limit: number): VaultCsvParts {
  if (csv.length <= limit) return { kind: "parts", parts: [csv] };
  const ends = csvRowEnds(csv);
  if (!ends) return { kind: "invalid" };
  const headerIndex = ends.findIndex((end, index) => !BLANK_ROW.test(csv.slice(ends[index - 1] ?? 0, end)));
  if (headerIndex < 0) return { kind: "invalid" };
  const headerEnd = ends[headerIndex] ?? csv.length;
  const header = csv.slice(ends[headerIndex - 1] ?? 0, headerEnd);
  const rowEnds = ends.slice(headerIndex + 1);
  const room = limit - header.length;
  const parts: string[] = [];
  let partStart = headerEnd;
  let previous = headerEnd;
  for (const end of rowEnds) {
    if (end - previous > room) return { kind: "rowTooLarge" };
    if (end - partStart > room) {
      parts.push(header + csv.slice(partStart, previous));
      partStart = previous;
    }
    previous = end;
  }
  if (previous > partStart) parts.push(header + csv.slice(partStart, previous));
  return parts.length ? { kind: "parts", parts } : { kind: "rowTooLarge" };
}

export async function importVaultCsvParts(
  parts: readonly string[],
  importPart: (csv: string) => Promise<VaultCsvImportCount>,
  stoppedAfter: (imported: number, cause: unknown) => unknown,
): Promise<VaultCsvImportCount> {
  let imported = 0;
  let skipped = 0;
  for (const part of parts) {
    try {
      const result = await importPart(part);
      imported += result.imported;
      skipped += result.skipped;
    } catch (cause) {
      throw imported > 0 ? stoppedAfter(imported, cause) : cause;
    }
  }
  return { imported, skipped };
}

import { base64ToBytes } from "@openbot/team-client/base64";
import { PDF_CMAP_PARTS } from "./pdf-cmaps.generated";

interface PdfBinaryDataRequest {
  kind: string;
  filename: string;
}

let bundledCMaps: ReadonlyMap<string, string> | null = null;

function cmapEntry(entry: string): [string, string] {
  const separator = entry.indexOf(":");
  return [entry.slice(0, separator), entry.slice(separator + 1)];
}

function bundledCMap(filename: string): string | undefined {
  bundledCMaps ??= new Map(PDF_CMAP_PARTS.flatMap((part) => part.split(";")).map(cmapEntry));
  return bundledCMaps.get(filename);
}

export class BundledPdfBinaryData {
  async fetch({ kind, filename }: PdfBinaryDataRequest): Promise<Uint8Array> {
    const data = kind === "cMapUrl" ? bundledCMap(filename) : undefined;
    if (data === undefined) throw new Error(`No bundled PDF ${kind} data for ${filename}.`);
    return base64ToBytes(data);
  }
}

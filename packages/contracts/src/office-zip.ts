import { unzipSync } from "fflate";

const MAX_ZIP_ENTRY_BYTES = 8 * 1024 * 1024;
const MAX_ZIP_EXPANDED_BYTES = 32 * 1024 * 1024;
const MAX_ZIP_OPTIONAL_EXPANDED_BYTES = 24 * 1024 * 1024;

export class OfficePreviewTooLargeError extends Error {
  constructor() {
    super("The file preview is too large to read safely.");
    this.name = "OfficePreviewTooLargeError";
  }
}

export function unzipOfficeXml(bytes: Uint8Array, entry: RegExp) {
  let expandedBytes = 0;
  return unzipSync(bytes, {
    filter: (file) => {
      if (!entry.test(file.name)) return false;
      if (file.originalSize > MAX_ZIP_ENTRY_BYTES) throw new OfficePreviewTooLargeError();
      expandedBytes += file.originalSize;
      if (expandedBytes > MAX_ZIP_EXPANDED_BYTES) throw new OfficePreviewTooLargeError();
      return true;
    },
  });
}

export function unzipOfficeOptionalEntries(bytes: Uint8Array, entry: RegExp): Record<string, Uint8Array> {
  let expandedBytes = 0;
  try {
    return unzipSync(bytes, {
      filter: (file) => {
        if (!entry.test(file.name)) return false;
        if (file.originalSize > MAX_ZIP_ENTRY_BYTES) return false;
        if (expandedBytes + file.originalSize > MAX_ZIP_OPTIONAL_EXPANDED_BYTES) return false;
        expandedBytes += file.originalSize;
        return true;
      },
    });
  } catch {
    return {};
  }
}

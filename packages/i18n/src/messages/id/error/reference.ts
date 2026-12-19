import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/reference";

export const messages = {
  "error.reference.label": "Kode: {code}",
  "error.reference.copy": "Salin kode error",
  "error.reference.copied": "Kode error tersalin",
} as const satisfies PartialTranslation<typeof source>;

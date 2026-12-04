import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/reference";

export const messages = {
  "error.reference.label": "Kod: {code}",
  "error.reference.copy": "Salin kod ralat",
  "error.reference.copied": "Kod ralat disalin",
} as const satisfies PartialTranslation<typeof source>;

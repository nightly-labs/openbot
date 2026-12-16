import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/reference";

export const messages = {
  "error.reference.label": "Codice errore: {code}",
  "error.reference.copy": "Copia il codice dell’errore",
  "error.reference.copied": "Codice dell’errore copiato",
} as const satisfies PartialTranslation<typeof source>;

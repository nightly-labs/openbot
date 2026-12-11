import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/storage";

export const messages = {
  "error.storage.unsupported": "O armazenamento não é compatível com este servidor.",
  "error.storage.agentMissing": "Esse agente não existe.",
  "error.storage.unreadableFile": "O OpenBot não consegue ler {path}. O arquivo está danificado.",
} as const satisfies PartialTranslation<typeof source>;

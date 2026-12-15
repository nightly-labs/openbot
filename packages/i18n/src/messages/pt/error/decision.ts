import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/decision";

export const messages = {
  "error.decision.noKey": "Ligue o OpenCode Go antes de usar um modelo de decisão.",
  "error.decision.unauthorized": "A chave do OpenCode Go não é válida.",
  "error.decision.forbidden": "Esta conta não tem uma subscrição do OpenCode Go.",
  "error.decision.rateLimited": "O limite do modelo de decisão foi atingido. Tente mais tarde.",
  "error.decision.failed": "O modelo de decisão não conseguiu responder.",
  "error.decision.invalidResponse": "O modelo de decisão enviou uma resposta que o OpenBot não consegue ler.",
  "error.decision.notConfigured": "Os modelos de decisão não estão ativados neste servidor.",
} as const satisfies PartialTranslation<typeof source>;

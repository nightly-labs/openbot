import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/storage";

export const messages = {
  "error.storage.unsupported": "Хранилище на этом сервере не поддерживается.",
  "error.storage.agentMissing": "Агент не существует.",
  "error.storage.unreadableFile": "OpenBot не может прочитать {path}. Файл повреждён.",
} as const satisfies PartialTranslation<typeof source>;

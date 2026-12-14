import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/storage";

export const messages = {
  "error.storage.unsupported": "Bu sunucu depolamayı desteklemiyor.",
  "error.storage.agentMissing": "Ajan yok.",
  "error.storage.unreadableFile": "OpenBot {path} dosyasını okuyamıyor. Dosya bozuk.",
} as const satisfies PartialTranslation<typeof source>;

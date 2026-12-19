import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/storage";

export const messages = {
  "error.storage.unsupported": "Server ini tidak mendukung penyimpanan.",
  "error.storage.agentMissing": "Agen tidak ada.",
  "error.storage.unreadableFile": "OpenBot tidak dapat membaca {path}. File rusak.",
} as const satisfies PartialTranslation<typeof source>;

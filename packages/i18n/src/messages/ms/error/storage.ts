import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/storage";

export const messages = {
  "error.storage.unsupported": "Storan tidak disokong oleh pelayan ini.",
  "error.storage.agentMissing": "Ejen tidak wujud.",
  "error.storage.unreadableFile": "OpenBot tidak dapat membaca {path}. Fail rosak.",
} as const satisfies PartialTranslation<typeof source>;

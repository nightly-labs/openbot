import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/computerUse";

export const messages = {
  "error.computerUse.noAppToDrag": "Binaan OpenBot ini tiada aplikasi untuk diseret.",
  "error.computerUse.helpWindowChanged": "Tetingkap bantuan kebenaran telah berubah sebelum seretan bermula.",
  "error.computerUse.noAppToShow": "Binaan OpenBot ini tiada aplikasi untuk ditunjukkan.",
  "error.computerUse.noDriver": "Komputer ini tiada pemacu Kawalan Komputer.",
  "error.computerUse.socketPathTooLong":
    "Laluan soket Kawalan Komputer ialah {length} aksara, dan sistem ini membenarkan {limit}.",
  "error.computerUse.socketDirectoryNotDirectory": "Direktori soket Kawalan Komputer {path} bukan direktori.",
  "error.computerUse.socketDirectoryOtherOwner": "Direktori soket Kawalan Komputer {path} milik pengguna lain.",
  "error.computerUse.socketDirectoryShared": "Direktori soket Kawalan Komputer {path} terbuka kepada pengguna lain.",
  "error.computerUse.socketNotReady": "Ia tidak menerima sambungan dalam {seconds} saat. {reason}",
} as const satisfies PartialTranslation<typeof source>;

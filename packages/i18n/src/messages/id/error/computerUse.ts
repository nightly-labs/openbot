import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/computerUse";

export const messages = {
  "error.computerUse.noAppToDrag": "Build OpenBot ini tidak memiliki aplikasi untuk diseret.",
  "error.computerUse.helpWindowChanged": "Jendela bantuan izin berubah sebelum penyeretan dimulai.",
  "error.computerUse.noAppToShow": "Build OpenBot ini tidak memiliki aplikasi untuk ditampilkan.",
  "error.computerUse.noDriver": "Komputer ini tidak memiliki driver Kontrol Komputer.",
  "error.computerUse.socketPathTooLong":
    "Panjang path socket Kontrol Komputer adalah {length} karakter, sedangkan sistem ini mengizinkan {limit}.",
  "error.computerUse.socketDirectoryNotDirectory": "Direktori socket Kontrol Komputer {path} bukan direktori.",
  "error.computerUse.socketDirectoryOtherOwner": "Direktori socket Kontrol Komputer {path} dimiliki pengguna lain.",
  "error.computerUse.socketDirectoryShared": "Direktori socket Kontrol Komputer {path} terbuka untuk pengguna lain.",
  "error.computerUse.socketNotReady": "Koneksi tidak diterima dalam {seconds} detik. {reason}",
  "error.computerUse.stoppedByUser":
    "Pengguna menghentikan Kontrol Komputer untuk agen ini. Jangan gunakan Kontrol Komputer lagi pada giliran ini.",
} as const satisfies PartialTranslation<typeof source>;

import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/attachment";

export const messages = {
  "attachment.openFile": "Buka fail",
  "attachment.preview": "Pratonton {name}",
  "attachment.notFound": "Fail tidak ditemui",
  "attachment.download": "Muat turun {name}",
  "attachment.downloadProgress": "{received} daripada {total}",
  "attachment.stopDownload": "Hentikan muat turun {name}, {percent}%",
  "attachment.downloadFailed": "Muat turun gagal",
  "attachment.retryDownload": "Cuba muat turun {name} semula",
  "attachment.open": "Buka {name}",
  "attachment.loadMedia": "Mainkan {name}",
  "attachment.previewUnavailable": "Pratonton tidak tersedia.",
  "attachment.error.preview": "Tidak dapat mempratonton {name}. Cuba lagi.",
  "attachment.error.download": "Tidak dapat memuat turun lampiran. Cuba lagi.",
  "attachment.error.open": "Tidak dapat membuka atau menyimpan lampiran ini. Cuba lagi.",
  "attachment.error.openFile": "Tidak dapat membuka fail ini. Cuba lagi.",
  "attachment.error.fileFallback": "Fail",
  "attachment.error.fileNotFound": "“{name}” tidak ditemui di laluan ini. Ia mungkin telah dialihkan atau dipadamkan.",
  "attachment.error.linkBesideOriginal":
    "Pautan ini relatif kepada fail asal, dan lampiran tidak menyimpan foldernya. Minta ejen menghantar fail yang dipautkan juga, atau buka fail asal daripada folder ejen.",
  "attachment.error.previewFile": "Tidak dapat mempratonton “{name}”. Cuba lagi.",
} as const satisfies PartialTranslation<typeof source>;

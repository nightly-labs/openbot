import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/attachment";

export const messages = {
  "attachment.openFile": "Buka file",
  "attachment.preview": "Pratinjau {name}",
  "attachment.notFound": "File tidak ditemukan",
  "attachment.download": "Unduh {name}",
  "attachment.downloadProgress": "{received} dari {total}",
  "attachment.stopDownload": "Hentikan unduhan {name}, {percent}%",
  "attachment.downloadFailed": "Unduhan gagal",
  "attachment.retryDownload": "Coba unduh lagi {name}",
  "attachment.open": "Buka {name}",
  "attachment.loadMedia": "Putar {name}",
  "attachment.previewUnavailable": "Pratinjau tidak tersedia.",
  "attachment.error.preview": "Tidak dapat menampilkan pratinjau {name}. Coba lagi.",
  "attachment.error.download": "Tidak dapat mengunduh lampiran. Coba lagi.",
  "attachment.error.open": "Tidak dapat membuka atau menyimpan lampiran ini. Coba lagi.",
  "attachment.error.openFile": "Tidak dapat membuka file ini. Coba lagi.",
  "attachment.error.fileFallback": "File",
  "attachment.error.fileNotFound":
    "“{name}” tidak ditemukan di jalur ini. File mungkin sudah dipindahkan atau dihapus.",
  "attachment.error.linkBesideOriginal":
    "Tautan ini relatif terhadap file asli, dan lampiran tidak menyimpan foldernya. Minta agen untuk mengirim file yang ditautkan juga, atau buka file asli dari folder agen.",
  "attachment.error.previewFile": "Tidak dapat menampilkan pratinjau “{name}”. Coba lagi.",
} as const satisfies PartialTranslation<typeof source>;

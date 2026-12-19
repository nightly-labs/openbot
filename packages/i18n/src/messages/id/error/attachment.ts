import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/attachment";

export const messages = {
  "error.attachment.notFound": "Lampiran tidak ditemukan.",
  "error.attachment.fileTooLarge": "Ada file yang melebihi batas 100 MB.",
  "error.attachment.namedFileTooLarge": "{name} melebihi batas 100 MB.",
  "error.attachment.emptyFile":
    "{name} kosong atau tidak dapat dibaca OpenBot. Simpan ulang file tersebut, lalu lampirkan lagi.",
  "error.attachment.totalTooLarge": "Lampiran melebihi batas total 250 MB.",
  "error.attachment.unavailable": "File ini tidak tersedia lagi.",
  "error.attachment.noApp":
    "Tidak ada aplikasi di komputer ini yang membuka file ini. Unduh file, lalu buka dari pengelola file.",
  "error.attachment.tooMany": "Pilih paling banyak {limit} file.",
  "error.attachment.mediaUnsupported":
    "Server ini tidak mendukung lampiran MP3 atau MOV. Perbarui OpenBot di host, lalu coba lagi.",
  "error.attachment.emlUnsupported":
    "Server ini tidak mendukung lampiran EML. Perbarui OpenBot di host, lalu coba lagi.",
  "error.attachment.zipUnsupported":
    "Server ini tidak mendukung lampiran ZIP. Perbarui OpenBot di host, lalu coba lagi.",
  "error.attachment.mp4Unsupported":
    "Server ini tidak mendukung lampiran MP4. Perbarui OpenBot di host, lalu coba lagi.",
  "error.attachment.svgUnsupported":
    "Server ini tidak mendukung lampiran SVG. Perbarui OpenBot di host, lalu coba lagi.",
  "error.attachment.previewTooLarge": "File melebihi batas 100 MB.",
} as const satisfies PartialTranslation<typeof source>;

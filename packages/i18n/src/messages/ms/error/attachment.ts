import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/attachment";

export const messages = {
  "error.attachment.notFound": "Lampiran tidak ditemui.",
  "error.attachment.fileTooLarge": "Satu fail melebihi had 100 MB.",
  "error.attachment.namedFileTooLarge": "{name} melebihi had 100 MB.",
  "error.attachment.emptyFile": "{name} kosong atau OpenBot tidak dapat membacanya. Simpan fail itu semula, kemudian lampirkannya semula.",
  "error.attachment.totalTooLarge": "Lampiran melebihi jumlah had 250 MB.",
  "error.attachment.unavailable": "Fail ini tidak lagi tersedia.",
  "error.attachment.noApp":
    "Tiada aplikasi pada komputer ini yang dapat membuka fail ini. Muat turunnya, kemudian buka daripada pengurus fail anda.",
  "error.attachment.tooMany": "Pilih paling banyak {limit} fail.",
  "error.attachment.mediaUnsupported":
    "Pelayan ini tidak menyokong lampiran MP3 atau MOV. Kemas kini OpenBot pada hos dan cuba lagi.",
  "error.attachment.emlUnsupported":
    "Pelayan ini tidak menyokong lampiran EML. Kemas kini OpenBot pada hos dan cuba lagi.",
  "error.attachment.zipUnsupported":
    "Pelayan ini tidak menyokong lampiran ZIP. Kemas kini OpenBot pada hos dan cuba lagi.",
  "error.attachment.mp4Unsupported":
    "Pelayan ini tidak menyokong lampiran MP4. Kemas kini OpenBot pada hos dan cuba lagi.",
  "error.attachment.svgUnsupported":
    "Pelayan ini tidak menyokong lampiran SVG. Kemas kini OpenBot pada hos dan cuba lagi.",
  "error.attachment.previewTooLarge": "Fail melebihi had 100 MB.",
} as const satisfies PartialTranslation<typeof source>;

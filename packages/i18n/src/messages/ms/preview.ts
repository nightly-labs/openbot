import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/preview";

export const messages = {
  "preview.panel.label": "Pratonton fail",
  "preview.panel.resize": "Ubah saiz pratonton fail",
  "preview.panel.copy": "Salin teks fail",
  "preview.panel.openExternally": "Buka fail secara luaran",
  "preview.panel.download": "Muat turun fail",
  "preview.panel.reveal": "Tunjukkan fail dalam Finder",
  "preview.panel.close": "Tutup pratonton fail",
  "preview.panel.back": "Kembali",
  "preview.panel.rawMarkdown": "Tunjukkan sumber Markdown",
  "preview.panel.rawHtml": "Tunjukkan sumber HTML",
  "preview.panel.wrapLines": "Balut baris panjang",
  "preview.folder.empty": "Folder ini kosong.",
  "preview.folder.truncated": "Hanya {limit} item pertama dipaparkan.",
  "preview.truncated": "Pratonton dipendekkan selepas {limit} aksara.",
  "preview.unavailable": "Pratonton tidak tersedia.",
  "preview.unsupported.title": "Pratonton tidak tersedia",
  "preview.unsupported.description": "Jenis fail ini boleh dibuka dalam aplikasi lalainya.",
  "preview.unsupported.openExternally": "Buka secara luaran",
  "preview.tooLarge.title": "Fail terlalu besar untuk pratonton",
  "preview.tooLarge.description": "Pratonton terhad hingga 100 MB. Anda boleh membuka fail ini dalam aplikasi lalainya.",
  "preview.spreadsheet.readFailed": "Tidak dapat membaca hamparan ini.",
  "preview.spreadsheet.tooLarge":
    "Hamparan ini terlalu besar untuk pratonton. Buka atau muat turun fail untuk melihat keseluruhannya.",
  "preview.spreadsheet.truncated": "Pratonton terhad kepada {rows} baris dan {columns} lajur pertama.",
  "preview.document.readFailed": "Tidak dapat membaca dokumen ini.",
  "preview.document.empty": "Dokumen ini tiada teks untuk dipaparkan.",
  "preview.document.truncated": "Pratonton terhad kepada bahagian pertama dokumen.",
} as const satisfies PartialTranslation<typeof source>;

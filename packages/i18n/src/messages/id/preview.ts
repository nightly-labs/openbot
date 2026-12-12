import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/preview";

export const messages = {
  "preview.panel.label": "Pratinjau file",
  "preview.panel.resize": "Ubah ukuran pratinjau file",
  "preview.panel.copy": "Salin teks file",
  "preview.panel.openExternally": "Buka file di aplikasi lain",
  "preview.panel.download": "Unduh file",
  "preview.panel.reveal": "Tampilkan file di Finder",
  "preview.panel.transfer.title": "Mengunduh dari server",
  "preview.panel.transfer.speed": "{size}/s",
  "preview.panel.transfer.timeLeft": "Sisa {time}",
  "preview.panel.close": "Tutup pratinjau file",
  "preview.panel.back": "Kembali",
  "preview.panel.rawMarkdown": "Tampilkan sumber Markdown",
  "preview.panel.rawHtml": "Tampilkan sumber HTML",
  "preview.panel.wrapLines": "Bungkus baris panjang",
  "preview.folder.empty": "Folder ini kosong.",
  "preview.folder.truncated": "Hanya {limit} item pertama yang ditampilkan.",
  "preview.truncated": "Pratinjau dipotong setelah {limit} karakter.",
  "preview.unavailable": "Pratinjau tidak tersedia.",
  "preview.unsupported.title": "Pratinjau tidak tersedia",
  "preview.unsupported.description": "Jenis file ini dapat dibuka di aplikasi default-nya.",
  "preview.unsupported.openExternally": "Buka di aplikasi lain",
  "preview.tooLarge.title": "File terlalu besar untuk dipratinjau",
  "preview.tooLarge.description":
    "Pratinjau dibatasi hingga 100 MB. Anda dapat membuka file ini di aplikasi default-nya.",
  "preview.spreadsheet.readFailed": "Tidak dapat membaca spreadsheet ini.",
  "preview.spreadsheet.tooLarge":
    "Spreadsheet ini terlalu besar untuk dipratinjau. Buka atau unduh file untuk melihat semuanya.",
  "preview.spreadsheet.truncated": "Pratinjau dibatasi pada {rows} baris dan {columns} kolom pertama.",
  "preview.document.readFailed": "Tidak dapat membaca dokumen ini.",
  "preview.document.empty": "Dokumen ini tidak memiliki teks untuk ditampilkan.",
  "preview.document.truncated": "Pratinjau dibatasi pada bagian pertama dokumen.",
} as const satisfies PartialTranslation<typeof source>;

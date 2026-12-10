import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/kind";

export const messages = {
  "error.kind.network": "Tidak dapat menyambung. Semak sambungan anda dan cuba lagi.",
  "error.kind.timeout": "Permintaan mengambil masa terlalu lama. Semak sama ada tindakan selesai sebelum anda mencuba lagi.",
  "error.kind.storage":
    "Ruang storan tidak mencukupi. Kosongkan sedikit ruang pada komputer yang menjalankan OpenBot, kemudian cuba lagi.",
  "error.kind.filePermission":
    "OpenBot tiada kebenaran untuk melengkapkan tindakan ini. Semak kebenaran fail atau folder, kemudian cuba lagi.",
  "error.kind.notFound":
    "Fail atau folder yang diperlukan tidak ditemui. Pulihkannya atau pilih yang lain, kemudian cuba lagi.",
  "error.kind.readOnly": "Folder ini baca sahaja. Pilih folder yang boleh anda tulis, kemudian cuba lagi.",
  "error.kind.conflict": "Item dengan nama ini sudah wujud. Pilih nama yang berbeza, kemudian cuba lagi.",
  "error.kind.auth": "Pengesahan gagal. Semak akaun atau sambungan pelayan anda, kemudian cuba lagi.",
  "error.kind.permission": "Anda tiada kebenaran untuk melengkapkan tindakan ini. Minta akses daripada pemilik.",
  "error.kind.rateLimit": "Terlalu banyak permintaan. Tunggu sebentar, kemudian cuba lagi.",
  "error.kind.service": "Perkhidmatan tidak tersedia. Tunggu sebentar, kemudian cuba lagi.",
  "error.kind.clock":
    "Sambungan selamat gagal kerana tarikh atau masa pada komputer yang menjalankan OpenBot mungkin salah. Betulkan tarikh dan masa, kemudian cuba lagi.",
  "error.kind.interrupted": "Sambungan ditutup sebelum jawapan selesai. Hantar mesej anda semula.",
} as const satisfies PartialTranslation<typeof source>;

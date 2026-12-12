import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/kind";

export const messages = {
  "error.kind.network": "Tidak dapat terhubung. Periksa koneksi Anda, lalu coba lagi.",
  "error.kind.timeout":
    "Permintaan memakan waktu terlalu lama. Periksa apakah tindakan sudah selesai sebelum mencoba lagi.",
  "error.kind.storage":
    "Ruang penyimpanan tidak cukup. Kosongkan sebagian ruang di komputer yang menjalankan OpenBot, lalu coba lagi.",
  "error.kind.filePermission":
    "OpenBot tidak memiliki izin untuk menyelesaikan tindakan ini. Periksa izin file atau folder, lalu coba lagi.",
  "error.kind.notFound":
    "File atau folder yang diperlukan tidak ditemukan. Pulihkan atau pilih yang lain, lalu coba lagi.",
  "error.kind.readOnly": "Folder ini hanya-baca. Pilih folder yang dapat ditulisi, lalu coba lagi.",
  "error.kind.conflict": "Item dengan nama ini sudah ada. Pilih nama lain, lalu coba lagi.",
  "error.kind.auth": "Autentikasi gagal. Periksa akun atau koneksi server Anda, lalu coba lagi.",
  "error.kind.permission": "Anda tidak memiliki izin untuk menyelesaikan tindakan ini. Minta akses kepada pemilik.",
  "error.kind.rateLimit": "Terlalu banyak permintaan. Tunggu sebentar, lalu coba lagi.",
  "error.kind.service": "Layanan tidak tersedia. Tunggu sebentar, lalu coba lagi.",
  "error.kind.clock":
    "Koneksi aman gagal karena tanggal atau waktu di komputer yang menjalankan OpenBot kemungkinan salah. Perbaiki tanggal dan waktu, lalu coba lagi.",
  "error.kind.interrupted": "Koneksi tertutup sebelum jawaban selesai. Kirim ulang pesan Anda.",
} as const satisfies PartialTranslation<typeof source>;

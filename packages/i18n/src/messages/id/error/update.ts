import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/update";

export const messages = {
  "error.update.unsupported": "Pembaruan tersedia di build desktop yang terinstal.",
  "error.update.notReady": "Belum ada pembaruan yang siap diinstal.",
  "error.update.restartFailed": "OpenBot tidak dapat memulai ulang untuk menginstal pembaruan.",
  "error.update.downloadStalled": "Unduhan pembaruan berhenti merespons. Coba lagi.",
  "error.update.downloadStopped": "Unduhan pembaruan terhenti. Periksa koneksi internet, lalu coba lagi.",
  "error.update.installFailed": "Tidak dapat menginstal pembaruan. Keluar dan buka kembali OpenBot, lalu coba lagi.",
  "error.update.notInstalled": "Mulai ulang terakhir tidak menginstal pembaruan. Mulai ulang untuk mencoba lagi.",
  "error.update.notInstalledAgain":
    "Pembaruan kembali gagal diinstal. Mulai ulang untuk membuka halaman unduhan, lalu instal OpenBot dari sana.",
  "error.update.needsAdministrator":
    "OpenBot tidak dapat menginstal pembaruan sendiri, karena macOS meminta kata sandi administrator untuk mengganti OpenBot. Klik Mulai ulang di komputer ini, lalu masukkan kata sandi.",
  "error.update.downloadFailed": "Tidak dapat mengunduh pembaruan. Coba lagi.",
  "error.update.signatureNotConfirmed":
    "OpenBot tidak dapat memverifikasi pembaruan. Coba lagi. Jika error ini terus terjadi, unduh OpenBot dari openbot.run/download.",
  "error.update.checkFailed": "Tidak dapat memeriksa pembaruan. Coba lagi.",
  "error.update.checkStalled": "Pemeriksaan pembaruan berhenti merespons. Coba lagi.",
  "error.update.checkOffline":
    "Tidak dapat menjangkau layanan pembaruan. Periksa koneksi internet Anda, lalu coba lagi.",
  "error.update.checkUnavailable":
    "Layanan pembaruan tidak merespons. OpenBot akan mencoba lagi secara otomatis dalam beberapa menit.",
  "error.update.checkNoRelease":
    "Tidak ditemukan pembaruan yang dipublikasikan untuk platform ini. OpenBot akan mencoba lagi secara otomatis dalam beberapa menit.",
  "error.update.managedByNix": "Nix menginstal pembaruan untuk salinan OpenBot ini. Perbarui dengan Nix.",
  "error.update.managedByHost":
    "Pembaruan di Mac ini diinstal oleh host. Pembaruan tetap siap sampai pemeliharaan host berjalan.",
  "error.update.siblingSession":
    "Sesi OpenBot lain masih berjalan dari aplikasi ini. Hentikan OpenBot di setiap akun pengguna macOS lainnya terlebih dahulu, lalu instal pembaruan lagi.",
  "error.update.siblingSessionSameAccount":
    "Proses OpenBot lain masih berjalan di akun pengguna ini. Tutup proses tersebut, lalu instal pembaruan lagi.",
  "error.update.siblingCheckFailed": "Tidak dapat memverifikasi sesi OpenBot lainnya. Coba lagi sebelum menginstal.",
  "error.update.readOnlyLocation":
    "OpenBot tidak dapat menginstal pembaruan dari lokasi ini. Keluar dari OpenBot. Di Finder, seret OpenBot ke folder Applications (jika sudah ada di sana, seret keluar lalu masukkan kembali). Lalu buka OpenBot dan instal pembaruan lagi.",
  "error.update.appImageMissing":
    "OpenBot tidak dapat menginstal pembaruan karena file AppImage-nya telah dipindahkan, diganti namanya, atau diganti. Keluar dari OpenBot, lalu buka file AppImage lagi.",
  "error.update.appImageReadOnly":
    "OpenBot tidak dapat menginstal pembaruan di folder file AppImage-nya. Keluar dari OpenBot, pindahkan file AppImage ke folder di dalam folder home Anda, lalu buka dan instal pembaruan lagi.",
  "error.update.remoteDisabled": "Pembaruan dari admin server dinonaktifkan di komputer ini.",
  "error.update.restartStarted": "OpenBot sedang memulai ulang untuk menginstal pembaruan.",
  "error.update.alreadyRestarting": "OpenBot sedang memulai ulang.",
} as const satisfies PartialTranslation<typeof source>;

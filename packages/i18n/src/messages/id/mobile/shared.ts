import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/shared";

export const messages = {
  "mobile.shared.crop.choose": "Pilih",
  "mobile.shared.crop.label": "Pangkas foto",
  "mobile.shared.crop.hint": "Seret untuk memindahkan foto. Cubit untuk mengubah ukurannya.",
  "mobile.shared.splash.loading": "Memuat akun",
  "mobile.shared.photo.openFailed": "Tidak dapat membuka foto ini. Coba lagi.",
  "mobile.shared.photo.tooLarge": "OpenBot tidak dapat memperkecil foto ini. Pilih foto yang lebih sederhana.",
  "mobile.shared.save.changes": "Simpan perubahan",
  "mobile.shared.permission.openSettings": "Buka Pengaturan",
  "mobile.shared.permission.notNow": "Lain kali",
  "mobile.shared.permission.camera.title": "Akses kamera nonaktif",
  "mobile.shared.permission.camera.body":
    "Aktifkan kamera untuk OpenBot di Pengaturan untuk memindai kode dan mengambil foto.",
  "mobile.shared.permission.microphone.title": "Mikrofon nonaktif",
  "mobile.shared.permission.microphone.body":
    "Aktifkan mikrofon untuk OpenBot di Pengaturan untuk dikte dan berbicara.",
  "mobile.shared.permission.photos.title": "Akses foto nonaktif",
  "mobile.shared.permission.photos.body":
    "Aktifkan akses foto untuk OpenBot di Pengaturan untuk menyimpan dan melampirkan foto.",
  "mobile.shared.permission.notifications.title": "Notifikasi nonaktif",
  "mobile.shared.permission.notifications.body":
    "Aktifkan notifikasi untuk OpenBot di Pengaturan untuk menerima balasan dan permintaan.",
  "mobile.shared.permission.location.title": "Akses lokasi nonaktif",
  "mobile.shared.permission.location.body":
    "Aktifkan akses lokasi untuk OpenBot di Pengaturan untuk membagikan lokasi Anda.",
  "mobile.shared.unavailable.permissionTitle": "Tidak tersedia untuk peran Anda",
  "mobile.shared.unavailable.permissionBody": "Hubungi pemilik atau admin server ini.",
  "mobile.shared.unavailable.updateTitle": "Server ini perlu diperbarui",
  "mobile.shared.unavailable.updateBody": "Perbarui OpenBot di server ini untuk menggunakan fitur ini di ponsel.",
  "mobile.shared.unavailable.offlineTitle": "Server ini offline",
  "mobile.shared.unavailable.offlineBody": "Ini akan muncul saat server terhubung.",
} as const satisfies PartialTranslation<typeof source>;

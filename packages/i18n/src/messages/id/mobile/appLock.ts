import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/appLock";

export const messages = {
  "mobile.appLock.title": "Kunci aplikasi",
  "mobile.appLock.method.pin": "Kode PIN",
  "mobile.appLock.method.faceId": "Face ID",
  "mobile.appLock.method.touchId": "Touch ID",
  "mobile.appLock.method.phone": "Buka kunci ponsel",
  "mobile.appLock.methods.title": "Buka kunci dengan",
  "mobile.appLock.methods.footer":
    "Aktifkan PIN, {method}, atau keduanya. OpenBot akan terkunci saat Anda meninggalkannya dan meminta salah satunya saat Anda kembali.",
  "mobile.appLock.methods.footerPinOnly":
    "Aktifkan PIN. OpenBot akan terkunci saat Anda meninggalkannya dan meminta PIN saat Anda kembali.",
  "mobile.appLock.changePin": "Ubah PIN",
  "mobile.appLock.lockAfter.title": "Kunci OpenBot",
  "mobile.appLock.lockAfter.immediately": "Segera",
  "mobile.appLock.lockAfter.minutes": { other: "Setelah {count} menit" },
  "mobile.appLock.lockAfter.hours": { other: "Setelah {count} jam" },
  "mobile.appLock.lockWithPhone": "Saat ponsel terkunci",
  "mobile.appLock.lockAfter.footer":
    "Waktu mulai dihitung saat Anda meninggalkan OpenBot. OpenBot selalu terkunci saat dimulai lagi.",
  "mobile.appLock.device.turnOnPrompt": "Aktifkan {method} untuk OpenBot",
  "mobile.appLock.device.failed": "{method} tidak berhasil mengonfirmasi. Coba lagi.",
  "mobile.appLock.device.unavailable": "Atur kode sandi di ponsel Anda terlebih dahulu.",
  "mobile.appLock.pinSetup.title": "Kode PIN",
  "mobile.appLock.pinSetup.enter": "Masukkan PIN baru 4 digit",
  "mobile.appLock.pinSetup.confirm": "Masukkan PIN sekali lagi",
  "mobile.appLock.pinSetup.mismatch": "PIN tidak sama. Coba lagi.",
  "mobile.appLock.pinSetup.saveFailed": "Tidak dapat menyimpan PIN. Coba lagi.",
  "mobile.appLock.lock.title": "OpenBot terkunci",
  "mobile.appLock.lock.confirmTitle": "Konfirmasi bahwa ini Anda",
  "mobile.appLock.lock.enterPin": "Masukkan PIN Anda",
  "mobile.appLock.lock.unlockPrompt": "Buka kunci OpenBot",
  "mobile.appLock.lock.useDevice": "Gunakan {method}",
  "mobile.appLock.lock.unlock": "Buka kunci",
  "mobile.appLock.lock.wrongPin": "PIN salah.",
  "mobile.appLock.lock.attemptsLeft": { other: "PIN salah. Sisa {count} percobaan sebelum Anda dikeluarkan." },
  "mobile.appLock.lock.waitSeconds": { other: "Terlalu banyak percobaan. Coba lagi dalam {count} detik." },
  "mobile.appLock.lock.waitMinutes": { other: "Terlalu banyak percobaan. Coba lagi dalam {count} menit." },
  "mobile.appLock.lock.checkFailed": "Tidak dapat memeriksa PIN. Coba lagi.",
  "mobile.appLock.lock.pinMissing":
    "Ponsel ini tidak memiliki PIN untuk OpenBot. Keluar untuk mengatur ulang kunci aplikasi.",
  "mobile.appLock.lock.loadFailed": "Tidak dapat membaca pengaturan kunci aplikasi.",
  "mobile.appLock.lock.retry": "Coba lagi",
  "mobile.appLock.lock.forgotPin": "Lupa PIN?",
  "mobile.appLock.lock.signOut": "Keluar",
  "mobile.appLock.lock.signOutTitle": "Keluar dari OpenBot?",
  "mobile.appLock.lock.signOutBody":
    "Tindakan ini menghapus kunci aplikasi dan mengeluarkan Anda di ponsel ini. Hubungkan lagi dengan memindai kode baru dari OpenBot di desktop.",
  "mobile.appLock.lock.signedOut": "Terlalu banyak PIN salah. OpenBot telah mengeluarkan Anda di ponsel ini.",
  "mobile.appLock.lock.delete": "Hapus digit",
  "mobile.appLock.lock.progress": { other: "{count} dari 4 digit dimasukkan" },
} as const satisfies PartialTranslation<typeof source>;

import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/appLock";

export const messages = {
  "mobile.appLock.title": "Kunci aplikasi",
  "mobile.appLock.method.pin": "Kod PIN",
  "mobile.appLock.method.faceId": "Face ID",
  "mobile.appLock.method.touchId": "Touch ID",
  "mobile.appLock.method.phone": "Buka kunci telefon",
  "mobile.appLock.methods.title": "Buka kunci dengan",
  "mobile.appLock.methods.footer":
    "Hidupkan PIN, {method}, atau kedua-duanya. OpenBot akan mengunci apabila anda meninggalkannya dan meminta salah satu daripadanya apabila anda kembali.",
  "mobile.appLock.methods.footerPinOnly":
    "Hidupkan PIN. OpenBot akan mengunci apabila anda meninggalkannya dan meminta PIN apabila anda kembali.",
  "mobile.appLock.changePin": "Tukar PIN",
  "mobile.appLock.lockAfter.title": "Kunci OpenBot",
  "mobile.appLock.lockAfter.immediately": "Serta-merta",
  "mobile.appLock.lockAfter.minutes": { other: "Selepas {count} minit" },
  "mobile.appLock.lockAfter.hours": { other: "Selepas {count} jam" },
  "mobile.appLock.lockWithPhone": "Apabila telefon dikunci",
  "mobile.appLock.lockAfter.footer":
    "Masa bermula apabila anda meninggalkan OpenBot. OpenBot sentiasa dikunci apabila dimulakan semula.",
  "mobile.appLock.device.turnOnPrompt": "Hidupkan {method} untuk OpenBot",
  "mobile.appLock.device.failed": "{method} tidak dapat disahkan. Cuba lagi.",
  "mobile.appLock.device.unavailable": "Tetapkan kod laluan pada telefon anda dahulu.",
  "mobile.appLock.pinSetup.title": "Kod PIN",
  "mobile.appLock.pinSetup.enter": "Masukkan PIN 4 digit baharu",
  "mobile.appLock.pinSetup.confirm": "Masukkan PIN sekali lagi",
  "mobile.appLock.pinSetup.mismatch": "PIN tidak sama. Cuba lagi.",
  "mobile.appLock.pinSetup.saveFailed": "Tidak dapat menyimpan PIN. Cuba lagi.",
  "mobile.appLock.lock.title": "OpenBot dikunci",
  "mobile.appLock.lock.confirmTitle": "Sahkan bahawa ini anda",
  "mobile.appLock.lock.enterPin": "Masukkan PIN anda",
  "mobile.appLock.lock.unlockPrompt": "Buka kunci OpenBot",
  "mobile.appLock.lock.useDevice": "Gunakan {method}",
  "mobile.appLock.lock.unlock": "Buka kunci",
  "mobile.appLock.lock.wrongPin": "PIN salah.",
  "mobile.appLock.lock.attemptsLeft": {
    other: "PIN salah. {count} percubaan lagi sebelum log keluar.",
  },
  "mobile.appLock.lock.waitSeconds": {
    other: "Terlalu banyak percubaan. Cuba lagi dalam {count} saat.",
  },
  "mobile.appLock.lock.waitMinutes": {
    other: "Terlalu banyak percubaan. Cuba lagi dalam {count} minit.",
  },
  "mobile.appLock.lock.checkFailed": "Tidak dapat menyemak PIN. Cuba lagi.",
  "mobile.appLock.lock.pinMissing": "Telefon ini tiada PIN untuk OpenBot. Log keluar untuk menetapkan semula kunci aplikasi.",
  "mobile.appLock.lock.loadFailed": "Tidak dapat membaca tetapan kunci aplikasi.",
  "mobile.appLock.lock.retry": "Cuba lagi",
  "mobile.appLock.lock.forgotPin": "Terlupa PIN?",
  "mobile.appLock.lock.signOut": "Log keluar",
  "mobile.appLock.lock.signOutTitle": "Log keluar daripada OpenBot?",
  "mobile.appLock.lock.signOutBody":
    "Ini membuang kunci aplikasi dan melog keluar anda pada telefon ini. Sambung semula dengan mengimbas kod baharu daripada OpenBot di desktop anda.",
  "mobile.appLock.lock.signedOut": "Terlalu banyak PIN salah. OpenBot telah melog keluar anda pada telefon ini.",
  "mobile.appLock.lock.delete": "Padam digit",
  "mobile.appLock.lock.progress": { other: "{count} daripada 4 digit dimasukkan" },
} as const satisfies PartialTranslation<typeof source>;

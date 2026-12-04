import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/update";

export const messages = {
  "error.update.unsupported": "Kemas kini tersedia dalam binaan desktop yang dipasang.",
  "error.update.notReady": "Kemas kini belum sedia untuk dipasang.",
  "error.update.restartFailed": "OpenBot tidak dapat dimulakan semula untuk memasang kemas kini.",
  "error.update.downloadStalled": "Muat turun kemas kini berhenti bertindak balas. Cuba lagi.",
  "error.update.installFailed": "Tidak dapat memasang kemas kini. Keluar dan buka semula OpenBot, kemudian cuba lagi.",
  "error.update.notInstalled": "Mula semula yang terakhir tidak memasang kemas kini. Mulakan semula untuk mencuba lagi.",
  "error.update.notInstalledAgain":
    "Kemas kini tidak dipasang sekali lagi. Mulakan semula untuk membuka halaman muat turun, dan pasang OpenBot dari sana.",
  "error.update.needsAdministrator":
    "OpenBot tidak dapat memasang kemas kini secara bersendirian, kerana macOS meminta kata laluan pentadbir untuk menggantikan OpenBot. Klik Mulakan Semula pada komputer ini, kemudian masukkan kata laluan.",
  "error.update.downloadFailed": "Tidak dapat memuat turun kemas kini. Cuba lagi.",
  "error.update.signatureNotConfirmed":
    "OpenBot tidak dapat mengesahkan kemas kini. Cuba lagi. Jika ralat ini berterusan, muat turun OpenBot daripada openbot.run/download.",
  "error.update.checkFailed": "Tidak dapat menyemak kemas kini. Cuba lagi.",
  "error.update.checkStalled": "Semakan kemas kini berhenti bertindak balas. Cuba lagi.",
  "error.update.checkOffline": "Tidak dapat menghubungi perkhidmatan kemas kini. Semak sambungan internet anda, kemudian cuba lagi.",
  "error.update.checkUnavailable":
    "Perkhidmatan kemas kini tidak menjawab. OpenBot akan mencuba lagi secara automatik dalam beberapa minit.",
  "error.update.checkNoRelease":
    "Tiada kemas kini yang diterbitkan ditemui untuk platform ini. OpenBot akan mencuba lagi secara automatik dalam beberapa minit.",
  "error.update.managedByNix": "Nix memasang kemas kini untuk salinan OpenBot ini. Kemas kininya dengan Nix.",
  "error.update.managedByHost":
    "Kemas kini pada Mac ini dipasang oleh hos. Kemas kini kekal sedia sehingga penyelenggaraan hos dijalankan.",
  "error.update.siblingSession":
    "Satu lagi sesi OpenBot masih berjalan daripada aplikasi ini. Hentikan OpenBot dalam setiap akaun pengguna macOS yang lain dahulu, kemudian pasang kemas kini semula.",
  "error.update.siblingSessionSameAccount":
    "Satu lagi proses OpenBot masih berjalan dalam akaun pengguna ini. Keluarkannya, kemudian pasang kemas kini semula.",
  "error.update.siblingCheckFailed": "Tidak dapat mengesahkan sesi OpenBot yang lain. Cuba lagi sebelum memasang.",
  "error.update.readOnlyLocation":
    "OpenBot tidak dapat memasang kemas kini dari lokasi ini. Keluar dari OpenBot. Dalam Finder, seret OpenBot ke dalam folder Aplikasi (jika sudah ada di sana, seret keluar dan masuk semula). Kemudian buka OpenBot dan pasang kemas kini semula.",
  "error.update.appImageMissing":
    "OpenBot tidak dapat memasang kemas kini kerana fail AppImage-nya telah dialihkan, dinamakan semula atau digantikan. Keluar dari OpenBot, kemudian buka fail AppImage semula.",
  "error.update.appImageReadOnly":
    "OpenBot tidak dapat memasang kemas kini dalam folder fail AppImage-nya. Keluar dari OpenBot, alihkan fail AppImage ke folder dalam folder utama anda, kemudian bukanya dan pasang kemas kini semula.",
  "error.update.remoteDisabled": "Kemas kini daripada pentadbir pelayan dimatikan pada komputer ini.",
  "error.update.restartStarted": "OpenBot sudah memulakan semula untuk memasang kemas kini.",
  "error.update.alreadyRestarting": "OpenBot sudah memulakan semula.",
} as const satisfies PartialTranslation<typeof source>;

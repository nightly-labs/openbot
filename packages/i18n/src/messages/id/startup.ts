import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/startup";

export const messages = {
  "startup.failedTitle": "OpenBot tidak dapat dimulai",
  "startup.failedBody":
    "{message}\n\nData lokal Anda tidak direset atau ditimpa. Lihat panduan pemecahan masalah untuk langkah pemulihan.",
  "startup.damagedDataBody":
    "Data OpenBot di komputer ini rusak, dan OpenBot tidak dapat membukanya. Data lokal Anda tidak diatur ulang atau ditimpa.\n\nJangan hapus folder data OpenBot. Buat salinannya sebelum mencoba lagi. Jika OpenBot tidak terbuka setelah beberapa kali percobaan, OpenBot menampilkan jendela pemulihan. Di sana Anda dapat mengekspor diagnostik dan mengirim filenya bersama laporan Anda.",
  "startup.archiveChangedTitle": "File OpenBot telah diubah",
  "startup.archiveChangedBody":
    "Program lain mengubah file OpenBot app.asar. OpenBot berjalan sekarang, tetapi tidak akan terbuka setelah Anda keluar.\n\nUntuk memperbaiki OpenBot, instal ulang. Data lokal Anda tetap ada.",
  "startup.archiveChangedDownload": "Unduh OpenBot",
  "startup.filesDamagedBody":
    "Beberapa file OpenBot rusak atau hilang.\n\nUntuk memperbaiki OpenBot, instal ulang. Data lokal Anda tetap ada.",
  "startup.newerDataUpdatingTitle": "Memperbarui OpenBot",
  "startup.newerDataUpdatingBody":
    "Versi OpenBot yang lebih baru menyimpan data Anda. OpenBot menginstal versi terbaru, lalu terbuka lagi.\n\nData lokal Anda tidak direset atau ditimpa.",
  "startup.newerDataTitle": "Instal OpenBot terbaru",
  "startup.newerDataBody":
    "Versi OpenBot yang lebih baru menyimpan data Anda, dan versi ini ({version}) tidak dapat membukanya. Instal versi terbaru untuk membuka data Anda.\n\nData lokal Anda tidak direset atau ditimpa.",
  "startup.newerDataDownload": "Unduh OpenBot",
  "startup.newerDataGuide": "Buka panduan",
  "startup.newerDataQuit": "Keluar",
  "startup.newerDataLoopTitle": "OpenBot terbaru tidak terbuka",
  "startup.newerDataLoopBody":
    "Versi OpenBot yang lebih baru menyimpan data Anda, dan versi ini ({version}) tidak dapat membukanya. OpenBot {loopVersion} berhenti sebelum terbuka beberapa kali berturut-turut, jadi tidak diinstal lagi.\n\nInstal versi yang lebih baru dari {loopVersion} jika sudah tersedia. Untuk mendapatkan bantuan, buka panduan.\n\nData lokal Anda tidak direset atau ditimpa.",
  "startup.newerDataReleases": "Tampilkan rilis",
  "startup.recoveryWindowTitle": "Pemulihan OpenBot",
  "startup.recoveryTitle": "OpenBot tidak terbuka",
  "startup.recoveryBody": {
    other:
      "OpenBot {version} berhenti sebelum terbuka, {count} kali berturut-turut. Data lokal Anda tidak direset atau ditimpa.",
  },
  "startup.recoveryHint":
    "Coba lagi, atau instal versi terakhir yang dapat terbuka. Untuk mendapatkan bantuan, ekspor diagnostik dan kirim file tersebut bersama laporan Anda.",
  "startup.recoveryHintLatest":
    "OpenBot tidak menemukan versi sebelumnya yang dapat membuka data Anda. Coba lagi, atau instal versi terbaru. Untuk mendapatkan bantuan, ekspor diagnostik dan kirim file tersebut bersama laporan Anda.",
  "startup.recoveryHintDamagedData":
    "Data OpenBot di komputer ini rusak. Versi OpenBot lain tidak dapat membukanya. Jangan hapus folder data: buka lalu buat salinannya. Kemudian ekspor diagnostik dan kirim filenya bersama laporan Anda.",
  "startup.recoveryRetry": "Coba lagi",
  "startup.recoveryPreviousVersion": "Unduh versi sebelumnya",
  "startup.recoveryLatestVersion": "Unduh versi terbaru",
  "startup.recoveryExportDiagnostics": "Ekspor diagnostik",
  "startup.recoveryOpenDataFolder": "Buka folder data",
  "startup.recoveryQuit": "Keluar",
  "startup.recoveryDiagnosticsSaved": "File diagnostik tersimpan.",
  "startup.recoveryActionFailed": "OpenBot tidak dapat melakukan tindakan ini.",
  "startup.databaseCheckTitle": "Memeriksa database",
  "startup.databaseCheckBody":
    "OpenBot memeriksa data Anda sebelum terbuka. Dengan database yang besar, proses ini dapat memakan waktu beberapa menit.",
} as const satisfies PartialTranslation<typeof source>;

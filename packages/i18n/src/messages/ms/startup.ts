import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/startup";

export const messages = {
  "startup.failedTitle": "OpenBot tidak dapat dimulakan",
  "startup.failedBody":
    "{message}\n\nData tempatan anda tidak ditetapkan semula atau ditulis ganti. Lihat panduan penyelesaian masalah untuk langkah pemulihan.",
  "startup.archiveChangedTitle": "Fail OpenBot telah diubah",
  "startup.archiveChangedBody":
    "Program lain telah mengubah fail OpenBot app.asar. OpenBot berjalan sekarang, tetapi tidak akan dibuka selepas anda keluar.\n\nUntuk membaiki OpenBot, pasang semula. Data tempatan anda kekal.",
  "startup.archiveChangedDownload": "Muat turun OpenBot",
  "startup.filesDamagedBody":
    "Sesetengah fail OpenBot rosak atau hilang.\n\nUntuk membaiki OpenBot, pasang semula. Data tempatan anda kekal.",
  "startup.newerDataUpdatingTitle": "Mengemas kini OpenBot",
  "startup.newerDataUpdatingBody":
    "Versi OpenBot yang lebih baharu telah menyimpan data anda. OpenBot sedang memasang versi terkini dan akan dibuka semula.\n\nData tempatan anda tidak ditetapkan semula atau ditulis ganti.",
  "startup.newerDataTitle": "Pasang OpenBot terkini",
  "startup.newerDataBody":
    "Versi OpenBot yang lebih baharu telah menyimpan data anda, dan versi ini ({version}) tidak dapat membukanya. Pasang versi terkini untuk membuka data anda.\n\nData tempatan anda tidak ditetapkan semula atau ditulis ganti.",
  "startup.newerDataDownload": "Muat turun OpenBot",
  "startup.newerDataGuide": "Buka panduan",
  "startup.newerDataQuit": "Keluar",
  "startup.newerDataLoopTitle": "OpenBot terkini tidak dibuka",
  "startup.newerDataLoopBody":
    "Versi OpenBot yang lebih baharu telah menyimpan data anda, dan versi ini ({version}) tidak dapat membukanya. OpenBot {loopVersion} berhenti sebelum dibuka beberapa kali berturut-turut, jadi ia tidak dipasang lagi.\n\nPasang versi yang lebih baharu daripada {loopVersion} apabila tersedia. Untuk bantuan, buka panduan.\n\nData tempatan anda tidak ditetapkan semula atau ditulis ganti.",
  "startup.newerDataReleases": "Tunjukkan keluaran",
  "startup.recoveryWindowTitle": "Pemulihan OpenBot",
  "startup.recoveryTitle": "OpenBot tidak dibuka",
  "startup.recoveryBody": {
    other:
      "OpenBot {version} berhenti sebelum dibuka, {count} kali berturut-turut. Data tempatan anda tidak ditetapkan semula atau ditulis ganti.",
  },
  "startup.recoveryHint":
    "Cuba lagi, atau pasang versi terakhir yang berjaya dibuka. Untuk bantuan, eksport diagnostik dan sertakan fail tersebut bersama laporan anda.",
  "startup.recoveryHintLatest":
    "OpenBot tidak menemui versi terdahulu yang boleh membuka data anda. Cuba lagi, atau pasang versi terkini. Untuk bantuan, eksport diagnostik dan sertakan fail tersebut bersama laporan anda.",
  "startup.recoveryRetry": "Cuba lagi",
  "startup.recoveryPreviousVersion": "Muat turun versi terdahulu",
  "startup.recoveryLatestVersion": "Muat turun versi terkini",
  "startup.recoveryExportDiagnostics": "Eksport diagnostik",
  "startup.recoveryOpenDataFolder": "Buka folder data",
  "startup.recoveryQuit": "Keluar",
  "startup.recoveryDiagnosticsSaved": "Fail diagnostik telah disimpan.",
  "startup.recoveryActionFailed": "OpenBot tidak dapat melakukan tindakan ini.",
} as const satisfies PartialTranslation<typeof source>;

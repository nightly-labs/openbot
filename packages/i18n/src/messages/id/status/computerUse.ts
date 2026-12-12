import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/computerUse";

export const messages = {
  "status.computerUse.driverNotStarted": "Driver Kontrol Komputer tidak dimulai. {reason}",
  "status.computerUse.driverStoppedBeforeAnswer": "Driver Kontrol Komputer berhenti sebelum sempat menjawab.",
  "status.computerUse.driverNoAnswer": "Driver Kontrol Komputer tidak menjawab. {reason}",
  "status.computerUse.driverStopped": "Driver Kontrol Komputer berhenti.",
  "status.computerUse.unsupported": "Kontrol Komputer tersedia di macOS, Windows, dan Linux.",
  "status.computerUse.driverMissing": "Build OpenBot ini tidak menyertakan driver Kontrol Komputer.",
  "status.computerUse.inputRefused":
    "Di desktop ini, OpenBot tidak dapat mengetik atau mengeklik di aplikasi lain. Untuk tugas di situs web, minta agen menggunakan browser OpenBot.",
  "status.computerUse.progressActing": "Menggunakan aplikasi di komputer ini…",
  "status.computerUse.progressDeciding": "Menentukan langkah berikutnya di aplikasi…",
} as const satisfies PartialTranslation<typeof source>;

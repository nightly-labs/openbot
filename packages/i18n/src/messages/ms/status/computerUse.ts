import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/computerUse";

export const messages = {
  "status.computerUse.driverNotStarted": "Pemacu Kawalan Komputer tidak bermula. {reason}",
  "status.computerUse.driverStoppedBeforeAnswer": "Pemacu Kawalan Komputer berhenti sebelum ia sempat menjawab.",
  "status.computerUse.driverNoAnswer": "Pemacu Kawalan Komputer tidak menjawab. {reason}",
  "status.computerUse.driverStopped": "Pemacu Kawalan Komputer berhenti.",
  "status.computerUse.unsupported": "Kawalan Komputer tersedia pada macOS, Windows dan Linux.",
  "status.computerUse.driverMissing": "Binaan OpenBot ini tidak membawa pemacu Kawalan Komputer.",
  "status.computerUse.inputRefused":
    "Pada desktop ini, OpenBot tidak dapat menaip atau mengklik dalam aplikasi lain. Untuk tugas di laman web, minta ejen menggunakan pelayar OpenBot.",
  "status.computerUse.progressActing": "Menggunakan aplikasi pada komputer ini…",
  "status.computerUse.progressDeciding": "Menentukan langkah seterusnya dalam aplikasi…",
} as const satisfies PartialTranslation<typeof source>;

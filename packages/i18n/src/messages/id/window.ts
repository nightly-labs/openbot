import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/window";

export const messages = {
  "window.localHostTitle": "Host Lokal OpenBot",
  "window.localClientTitle": "Klien Lokal OpenBot",
  "window.computerUsePermissionTitle": "Aktifkan Kontrol Komputer",
  "window.rendererStoppedTitle": "OpenBot berhenti bekerja",
  "window.rendererStoppedBody": "Jendela berhenti beberapa kali. Chat Anda tersimpan, dan agen Anda tetap bekerja.",
  "window.rendererStoppedReload": "Muat ulang",
} as const satisfies PartialTranslation<typeof source>;

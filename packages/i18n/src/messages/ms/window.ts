import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/window";

export const messages = {
  "window.localHostTitle": "Hos Tempatan OpenBot",
  "window.localClientTitle": "Klien Tempatan OpenBot",
  "window.computerUsePermissionTitle": "Hidupkan Kawalan Komputer",
  "window.rendererStoppedTitle": "OpenBot berhenti berfungsi",
  "window.rendererStoppedBody": "Tetingkap berhenti beberapa kali. Sembang anda disimpan, dan ejen anda terus bekerja.",
  "window.rendererStoppedReload": "Muat semula",
} as const satisfies PartialTranslation<typeof source>;

import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/site";

export const messages = {
  "status.site.protectedTitle": "Chroniona strona",
  "status.site.passwordPrompt": "Ta strona wymaga hasła.",
  "status.site.passwordLabel": "Hasło strony",
  "status.site.open": "Otwórz",
  "status.site.wrongPassword": "Hasło jest nieprawidłowe.",
  "status.site.unsupported": "Ta przeglądarka nie może otworzyć tej strony.",
  "status.site.showPassword": "Pokaż hasło",
  "status.site.hidePassword": "Ukryj hasło",
  "status.site.encryptedNote": "Ta strona jest zaszyfrowana. Otworzy ją tylko hasło.",
  "status.site.publishDashboard": "Opublikować najnowszą wersję „{title}” dla każdej osoby z linkiem?",
  "status.site.publishLockedDashboard": "Opublikować najnowszą wersję „{title}” z hasłem?",
  "status.site.stopDashboard": "Zakończyć publikację „{title}”?",
  "status.site.deleteDashboard": "Usunąć „{title}” dla wszystkich członków? Tej czynności nie można cofnąć.",
} as const satisfies PartialTranslation<typeof source>;

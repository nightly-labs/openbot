import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/site";

export const messages = {
  "status.site.protectedTitle": "Geschützte Seite",
  "status.site.passwordPrompt": "Diese Seite braucht ein Passwort.",
  "status.site.passwordLabel": "Seitenpasswort",
  "status.site.open": "Öffnen",
  "status.site.wrongPassword": "Das Passwort ist nicht korrekt.",
  "status.site.unsupported": "Dieser Browser kann diese Seite nicht öffnen.",
  "status.site.showPassword": "Passwort anzeigen",
  "status.site.hidePassword": "Passwort verbergen",
  "status.site.encryptedNote": "Diese Seite ist verschlüsselt. Nur das Passwort kann sie öffnen.",
  "status.site.publishDashboard": "Die neueste Version von „{title}“ für alle mit dem Link veröffentlichen?",
  "status.site.publishLockedDashboard": "Die neueste Version von „{title}“ mit Passwort veröffentlichen?",
  "status.site.stopDashboard": "Veröffentlichung von „{title}“ beenden?",
  "status.site.deleteDashboard": "„{title}“ für alle Mitglieder löschen? Dies kann nicht rückgängig gemacht werden.",
} as const satisfies PartialTranslation<typeof source>;

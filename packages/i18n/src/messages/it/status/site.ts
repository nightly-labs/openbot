import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/site";

export const messages = {
  "status.site.protectedTitle": "Pagina protetta",
  "status.site.passwordPrompt": "Questa pagina richiede una password.",
  "status.site.passwordLabel": "Password della pagina",
  "status.site.open": "Apri",
  "status.site.wrongPassword": "La password non è corretta.",
  "status.site.unsupported": "Questo browser non può aprire questa pagina.",
  "status.site.showPassword": "Mostra la password",
  "status.site.hidePassword": "Nascondi la password",
  "status.site.encryptedNote": "Questa pagina è cifrata. Solo la password può aprirla.",
  "status.site.publishDashboard": "Pubblicare la versione più recente di “{title}” per chiunque abbia il link?",
  "status.site.publishLockedDashboard": "Pubblicare la versione più recente di “{title}” con una password?",
  "status.site.stopDashboard": "Interrompere la pubblicazione di “{title}”?",
  "status.site.deleteDashboard": "Eliminare “{title}” per tutti i membri? Non puoi annullare questa azione.",
} as const satisfies PartialTranslation<typeof source>;

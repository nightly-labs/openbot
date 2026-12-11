import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/site";

export const messages = {
  "status.site.protectedTitle": "Beveiligde pagina",
  "status.site.passwordPrompt": "Deze pagina heeft een wachtwoord nodig.",
  "status.site.passwordLabel": "Paginawachtwoord",
  "status.site.open": "Openen",
  "status.site.wrongPassword": "Het wachtwoord is niet juist.",
  "status.site.unsupported": "Deze browser kan deze pagina niet openen.",
  "status.site.showPassword": "Wachtwoord tonen",
  "status.site.hidePassword": "Wachtwoord verbergen",
  "status.site.encryptedNote": "Deze pagina is versleuteld. Alleen het wachtwoord kan haar openen.",
  "status.site.publishDashboard": "De nieuwste versie van ‘{title}’ publiceren voor iedereen met de link?",
  "status.site.publishLockedDashboard": "De nieuwste versie van ‘{title}’ publiceren met een wachtwoord?",
  "status.site.stopDashboard": "Publicatie van ‘{title}’ stoppen?",
  "status.site.deleteDashboard": "‘{title}’ voor alle leden verwijderen? Je kunt dit niet ongedaan maken.",
} as const satisfies PartialTranslation<typeof source>;

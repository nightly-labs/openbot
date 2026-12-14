import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/site";

export const messages = {
  "status.site.protectedTitle": "Page protégée",
  "status.site.passwordPrompt": "Cette page nécessite un mot de passe.",
  "status.site.passwordLabel": "Mot de passe de la page",
  "status.site.open": "Ouvrir",
  "status.site.wrongPassword": "Le mot de passe est incorrect.",
  "status.site.unsupported": "Ce navigateur ne peut pas ouvrir cette page.",
  "status.site.showPassword": "Afficher le mot de passe",
  "status.site.hidePassword": "Masquer le mot de passe",
  "status.site.encryptedNote": "Cette page est chiffrée. Seul le mot de passe peut l’ouvrir.",
  "status.site.publishDashboard": "Publier la dernière version de « {title} » pour toute personne disposant du lien ?",
  "status.site.publishLockedDashboard": "Publier la dernière version de « {title} » avec un mot de passe ?",
  "status.site.stopDashboard": "Arrêter la publication de « {title} » ?",
  "status.site.deleteDashboard": "Supprimer « {title} » pour tous les membres ? Cette action est irréversible.",
} as const satisfies PartialTranslation<typeof source>;

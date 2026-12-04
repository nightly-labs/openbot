import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/dashboard";

export const messages = {
  "dashboard.page.title": "Tableau de bord",
  "dashboard.page.openWindow": "Ouvrir dans une nouvelle fenêtre",
  "dashboard.page.empty": "Demandez à un agent d’ajouter un graphique, un nombre ou une note au tableau de bord.",
  "dashboard.card.options": "Options de {title}",
  "dashboard.card.move": "Déplacer {title}",
  "dashboard.card.resize": "Redimensionner {title}",
  "dashboard.card.askUpdate": "Demander à {agent} de mettre à jour",
  "dashboard.card.remove": "Retirer",
  "dashboard.card.chartUnavailable": "Le graphique ne peut pas être affiché.",
  "dashboard.card.autoUpdate": "Se met à jour automatiquement",
  "dashboard.card.autoUpdateFailed": "La dernière mise à jour automatique a échoué",
  "dashboard.card.source": "{agent} · « {request} »",
  "dashboard.size.small": "Petite",
  "dashboard.size.wide": "Large",
  "dashboard.size.tall": "Haute",
  "dashboard.size.large": "Grande",
  "dashboard.size.largeTall": "Grande, haute",
  "dashboard.size.full": "Pleine largeur",
  "dashboard.size.largeExtraTall": "Grande, très haute",
  "dashboard.size.fullTall": "Pleine largeur, haute",
  "dashboard.size.fullExtraTall": "Pleine largeur, très haute",
  "dashboard.error.change": "La modification du tableau de bord n’a pas été enregistrée.",
  "dashboard.error.askUpdate": "La demande de mise à jour n’a pas été envoyée.",
  "dashboard.error.tryAgain": "Réessayez.",
  "dashboard.askUpdate.prompt":
    "Mets à jour la carte du tableau de bord « {title} » (ID {id}) avec des données actuelles.",
} as const satisfies PartialTranslation<typeof source>;

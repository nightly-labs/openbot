import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/menu";

export const messages = {
  "menu.stopAllAgents": "Arrêter tous les agents",
  "menu.checkForUpdates": "Rechercher des mises à jour…",
  "menu.preferences": "Réglages…",
  "menu.actualSize": "Taille réelle",
  "menu.zoomIn": "Zoom avant",
  "menu.zoomOut": "Zoom arrière",
  "menu.closeDeveloperTools": "Fermer les outils de développement",
  "menu.copyLink": "Copier le lien",
  "menu.copyImage": "Copier l’image",
  "menu.quit": "Quitter OpenBot",
  "menu.quitConfirmTitle": "Quitter OpenBot ?",
  "menu.quitConfirmBody": "Les agents et les routines s’arrêtent jusqu’à la prochaine ouverture d’OpenBot.",
  "menu.quitConfirm": "Quitter",
  "menu.quitHint": "Maintenez ⌘Q ou appuyez deux fois pour quitter",
  "menu.closeWorkingTitle": { one: "{count} agent travaille encore", other: "{count} agents travaillent encore" },
  "menu.closeWorkingBody":
    "Si vous quittez OpenBot, les agents s’arrêtent. Laissez-le tourner pour qu’ils terminent. Pour revoir la fenêtre, ouvrez OpenBot.",
  "menu.closeKeepRunning": "Continuer",
  "menu.closeChoiceTitle": "Laisser OpenBot ouvert après la fermeture de la fenêtre ?",
  "menu.closeChoiceBody":
    "Les agents, les routines et l’accès à distance continuent alors, et l’icône OpenBot dans la zone de notification rouvre la fenêtre. Si vous quittez, ils s’arrêtent jusqu’à ce que vous rouvriez OpenBot. Vous pourrez changer ce choix dans Réglages > Comportement de l’application.",
  "menu.trayOpen": "Ouvrir OpenBot",
  "menu.trayQuit": "Quitter OpenBot",
  "menu.trayTooltip": "OpenBot",
  "menu.hideDynamicIsland": "Masquer Dynamic Island",
  "menu.undo": "Annuler",
  "menu.redo": "Rétablir",
  "menu.cut": "Couper",
  "menu.copy": "Copier",
  "menu.paste": "Coller",
  "menu.pasteAndMatchStyle": "Coller et adapter le style",
  "menu.delete": "Supprimer",
  "menu.selectAll": "Tout sélectionner",
} as const satisfies PartialTranslation<typeof source>;

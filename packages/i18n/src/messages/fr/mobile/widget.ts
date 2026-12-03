import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/widget";

export const messages = {
  "mobile.widget.needsYou.title": "Vous attend",
  "mobile.widget.needsYou.inline": "Vous attend : {number}",
  "mobile.widget.needsYou.clear": "Rien en attente",
  "mobile.widget.needsYou.clearDetail": "Aucun agent ne vous attend.",
  "mobile.widget.state.approval": "Approbation",
  "mobile.widget.state.question": "Question",
  "mobile.widget.state.takeover": "Navigateur",
  "mobile.widget.state.working": "En cours",
  "mobile.widget.state.idle": "Inactif",
  "mobile.widget.updated": "Mis à jour à {time}",
  "mobile.widget.agents.title": "Agents",
  "mobile.widget.agents.empty": "Aucun agent pour l’instant. Ajoutez un agent dans OpenBot.",
  "mobile.widget.agents.first": "Premier agent épinglé",
  "mobile.widget.agents.waiting": "Vous attend : {names}",
  "mobile.widget.chats.title": "Discussions récentes",
  "mobile.widget.chats.noReply": "Pas encore de réponse.",
  "mobile.widget.routines.title": "Routines",
  "mobile.widget.routines.next": "Prochaine routine",
  "mobile.widget.routines.empty": "Aucune routine prévue.",
  "mobile.widget.routines.failed": "Dernière exécution échouée : {name}",
  "mobile.widget.locked.title": "OpenBot est verrouillé",
  "mobile.widget.locked.detail": "Ouvrez OpenBot et déverrouillez-le pour voir vos agents.",
  "mobile.widget.signedOut.title": "Connectez-vous à OpenBot",
  "mobile.widget.signedOut.detail": "Connectez-vous pour voir vos agents ici.",
} as const satisfies PartialTranslation<typeof source>;

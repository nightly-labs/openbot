import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/host";

export const messages = {
  "status.host.sessionRecovery":
    "OpenBot ne peut pas lire la session enregistrée. Le trousseau de clés d’origine est peut-être verrouillé ou manquant. Rétablissez son accès et redémarrez le serveur avant de vous reconnecter ou de réinitialiser le coffre-fort.",
  "status.host.registered": "Cet OpenBot est enregistré pour l’accès WebRTC.",
  "status.host.keyRotated": "Clé du serveur changée. Les appareils associés restent associés.",
  "status.host.identityUpdated": "Identité du serveur mise à jour.",
  "status.host.starting": "Démarrage de l’hôte WebRTC…",
  "status.host.ready": "Cet OpenBot est prêt pour les connexions WebRTC.",
  "status.host.readyEmailSubject": "Votre serveur OpenBot est prêt",
  "status.host.readyEmailTitle": "Votre serveur est prêt",
  "status.host.readyEmailInstructions":
    "Connectez-vous à OpenBot avec cette adresse e-mail. Sélectionnez ensuite {name} dans votre liste de serveurs.",
  "status.host.readyEmailOpen": "Accéder à OpenBot",
  "status.host.readyEmailHelp": "Besoin d’aide ? Répondez à cet e-mail.",
  "status.host.readyEmailFooter": "Vous avez reçu cet e-mail car vous avez commandé un serveur personnalisé.",
  "status.host.signalLost": "Les autres appareils ne peuvent pas joindre cet OpenBot pour le moment. Il se reconnecte.",
  "status.host.stopping": "Passage de cet OpenBot en mode privé…",
  "status.host.private": "Cet OpenBot est privé.",
  "status.host.removed": "Cet OpenBot a été retiré de votre compte. Publiez-le à nouveau pour le partager.",
} as const satisfies PartialTranslation<typeof source>;

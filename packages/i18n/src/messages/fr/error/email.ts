import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/email";

export const messages = {
  "error.email.serverTooOld":
    "Ce serveur ne prend pas en charge l’e-mail. Mettez à jour OpenBot sur l’ordinateur qui l’exécute.",
  "error.email.tooLargeToSend": "Cet e-mail est trop volumineux pour être envoyé à ce client.",
  "error.email.auth": "Le serveur de messagerie n’accepte pas ce nom d’utilisateur et ce mot de passe.",
  "error.email.appPassword":
    "Ce fournisseur exige un mot de passe d’application, pas votre mot de passe habituel. Créez un mot de passe d’application dans les réglages de votre compte et utilisez-le ici.",
  "error.email.oauthOnly":
    "Ce fournisseur accepte uniquement sa propre connexion, pas un mot de passe. OpenBot ne peut pas encore s’y connecter.",
  "error.email.network":
    "OpenBot ne peut pas se connecter au serveur de messagerie. Vérifiez le nom du serveur, le port et la connexion internet.",
  "error.email.tls":
    "Le serveur de messagerie n’a pas fourni de connexion sécurisée valide. Vérifiez le nom du serveur et le réglage de sécurité.",
  "error.email.timeout": "Le serveur de messagerie n’a pas répondu à temps. Réessayez.",
  "error.email.server": "Le serveur de messagerie a refusé la demande. Réessayez plus tard.",
  "error.email.senderRefused":
    "Le serveur de messagerie n’autorise pas cette boîte aux lettres à envoyer depuis cette adresse. Choisissez une autre adresse De.",
  "error.email.recipientRefused":
    "Le serveur de messagerie a refusé un destinataire. Vérifiez les adresses À, Cc et Cci.",
  "error.email.messageRefused":
    "Le serveur de messagerie a refusé cet e-mail et ne l’a pas envoyé. Modifiez l’e-mail ou demandez la raison à votre fournisseur de messagerie.",
  "error.email.busy":
    "Le serveur de messagerie ne peut pas accepter cet e-mail pour le moment, il n’a donc pas été envoyé. Réessayez plus tard.",
  "error.email.maybeSent":
    "Le serveur de messagerie n’a pas confirmé cet e-mail, il est donc peut-être déjà envoyé. Demandez à un destinataire avant de le renvoyer.",
  "error.email.keywords": "Ce serveur de messagerie ne peut pas conserver d’étiquettes sur les messages.",
  "error.email.duplicate": "Cet élément existe déjà.",
  "error.email.limit":
    "Ce serveur a atteint le nombre maximal de boîtes aux lettres. Supprimez-en une avant d'en ajouter une autre.",
  "error.email.missing": "Cet élément n’existe plus. Rechargez les e-mails.",
  "error.email.tooLarge": "Les fichiers sont trop volumineux. Envoyez moins de fichiers ou des fichiers plus petits.",
  "error.email.filesGone": "Les fichiers joints ne sont plus sur le serveur. Retirez-les, puis joignez-les à nouveau.",
  "error.email.secretStorage": "OpenBot ne peut pas enregistrer le mot de passe de messagerie sur cet ordinateur.",
  "error.email.saveFailed": "OpenBot ne peut pas enregistrer les réglages e-mail sur cet ordinateur.",
  "error.email.noReply": "Le modèle n’a pas rédigé de réponse. Réessayez.",
} as const satisfies PartialTranslation<typeof source>;

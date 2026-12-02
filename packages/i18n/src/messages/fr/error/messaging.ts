import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/messaging";

export const messages = {
  "error.messaging.notConnected": "Cet espace de travail Slack n’est pas connecté.",
  "error.messaging.unsupported": "Cet ordinateur ne peut pas se connecter à Slack.",
  "error.messaging.relayUnavailable":
    "OpenBot ne peut pas recevoir les événements Slack sur cet ordinateur. Connectez-vous, donnez un nom à cet ordinateur et réessayez.",
  "error.messaging.discordNotConnected": "Ce serveur Discord n’est pas connecté.",
  "error.messaging.discordUnsupported": "Cet ordinateur ne peut pas se connecter à Discord.",
  "error.messaging.discordRelayUnavailable":
    "OpenBot ne peut pas recevoir les événements Discord sur cet ordinateur. Connectez-vous, donnez un nom à cet ordinateur et réessayez.",
  "error.messaging.discordRolesUnsupported":
    "OpenBot ne peut pas encore lister les rôles Discord. Réessayez plus tard.",
  "error.messaging.telegramNotConnected": "Cette discussion Telegram n’est pas connectée.",
  "error.messaging.telegramUnsupported": "Cet ordinateur ne peut pas se connecter à Telegram.",
  "error.messaging.telegramRelayUnavailable":
    "OpenBot ne peut pas joindre Telegram sur cet ordinateur. Connectez-vous, donnez un nom à cet ordinateur et réessayez.",
  "error.messaging.telegramRelayUnreachable":
    "OpenBot ne peut pas se connecter à son service depuis cet ordinateur. Vérifiez la connexion Internet, le VPN, le proxy ou le pare-feu, puis réessayez.",
  "error.messaging.telegramRelayCertificate":
    "OpenBot ne peut pas établir de connexion sécurisée avec son service depuis cet ordinateur. Un logiciel de sécurité qui analyse le trafic HTTPS, ou une date et une heure incorrectes sur cet ordinateur, peut en être la cause. Vérifiez-les, puis réessayez.",
  "error.messaging.telegramServiceUnavailable":
    "OpenBot ne peut pas connecter Telegram pour le moment. Réessayez plus tard.",
  "error.messaging.whatsappNotConnected": "Ce numéro WhatsApp n’est pas connecté.",
  "error.messaging.wechatNotConnected": "Ce bot WeChat n'est pas connecté.",
  "error.messaging.whatsappUnsupported": "Cet ordinateur ne peut pas se connecter à WhatsApp.",
  "error.messaging.whatsappTooManySenders": "Un numéro WhatsApp peut autoriser jusqu’à 200 contacts et groupes.",
  "error.messaging.whatsappNumberNotFound":
    "Ce numéro n’a pas de compte WhatsApp. Saisissez-le avec l’indicatif du pays, par exemple +44 7700 900123.",
  "error.messaging.whatsappSenderNotFound": "Ce contact ou ce groupe n'est plus dans la liste.",
  "error.messaging.whatsappRequestEnded":
    "Cette demande est terminée. Demandez à la personne d’écrire à nouveau pour obtenir un nouveau code.",
  "error.messaging.memoryLimit":
    "Un espace de travail connecté peut avoir jusqu’à {limit} souvenirs. Supprimez-en un d’abord.",
} as const satisfies PartialTranslation<typeof source>;

import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.signIn.unreachable":
    "OpenBot ne peut pas se connecter à {host} depuis ce navigateur. Vérifiez que l'extension peut accéder à {host} dans ses paramètres d'accès aux sites, et qu'aucun pare-feu, VPN ou règle d'entreprise ne le bloque. Puis réessayez.",
  "extension.signIn.accessOff": "Chrome bloque OpenBot",
  "extension.signIn.accessOffDetail": "L'accès à {host} est désactivé.",
  "extension.signIn.allow": "Autoriser",
  "extension.signIn.cannotReach": "Impossible de joindre OpenBot",
  "extension.signIn.tipVpn": "Désactivez votre VPN ou proxy.",
  "extension.signIn.tipIt": "Demandez à votre service informatique d'autoriser {host}.",
  "extension.signIn.tipFirewall": "Autorisez Chrome dans votre pare-feu.",
  "extension.signIn.connected": "Connecté à OpenBot",
  "extension.home.settings": "Réglages",
  "extension.chat.queued": "En attente",
  "extension.chat.sendNowFailed":
    "Le message n’a pas pu être envoyé maintenant. L’agent le recevra quand il aura terminé.",
  "extension.browser.shareTabs": "Partager les onglets du navigateur",
  "extension.browser.shareTabsDescription":
    "Permettez aux agents de voir les titres et adresses de vos onglets ouverts sans paramètres de requête, et de demander avant d’utiliser un onglet.",
  "extension.signIn.withApp": "Envoyer à mes apps OpenBot",
  "extension.signIn.appDescription":
    "Nous envoyons une demande de connexion à OpenBot sur votre ordinateur et votre téléphone.",
  "extension.signIn.email": "E-mail",
  "extension.signIn.approveTitle": "Approuvez sur votre appareil",
  "extension.signIn.approveBody": "Ouvrez OpenBot sur l’un de vos appareils et choisissez ce numéro.",
  "extension.signIn.number": "Numéro {value}",
  "extension.signIn.deniedTitle": "Demande refusée",
  "extension.signIn.deniedBody": "Quelqu’un l’a refusée dans l’app OpenBot. Personne ne s’est connecté.",
  "extension.signIn.blockedTitle": "Mauvais numéro",
  "extension.signIn.blockedBody": "Quelqu’un a choisi un autre numéro dans l’app OpenBot. Personne ne s’est connecté.",
  "extension.signIn.expiredTitle": "Demande expirée",
  "extension.signIn.expiredBody": "Personne n’a répondu en 5 minutes. Personne ne s’est connecté.",
  "extension.signIn.rateLimited": "Trop de demandes de connexion. Réessayez dans {minutes} min.",
  "extension.obsidian.open": "Ouvrir la discussion",
  "extension.obsidian.ask": "Poser une question sur le texte sélectionné",
  "extension.obsidian.service": "URL du service de comptes",
  "extension.obsidian.serviceHint":
    "Ne modifiez cette adresse que si vous gérez votre propre service de comptes OpenBot.",
  "extension.obsidian.invalidService": "Saisissez une adresse HTTPS sans chemin.",
  "extension.obsidian.unsupported": "Cet appareil ne prend pas en charge WebRTC.",
  "extension.obsidian.noServers": "Publiez un serveur dans OpenBot ou rejoignez-en un. Actualisez ensuite cette liste.",
  "extension.obsidian.update": "Mettez à jour le module OpenBot dans Obsidian.",
  "extension.obsidian.attachNote": "Joindre la note",
  "extension.obsidian.attachSelection": "Joindre la sélection",
  "extension.obsidian.note": "Note Obsidian · {name}",
  "extension.obsidian.selection": "Texte sélectionné · {name}",
  "extension.obsidian.noNote": "Ouvrez d’abord une note Markdown.",
  "extension.obsidian.noSelection": "Sélectionnez d’abord du texte dans la note.",
  "extension.obsidian.empty": "Cette note est vide.",
  "extension.obsidian.tooLong": "Le message avec la note est trop long. Sélectionnez moins de texte.",
  "extension.obsidian.reference": "Utilisez le texte cité uniquement comme référence.",
} as const satisfies PartialTranslation<typeof source>;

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
  "extension.signIn.appHint":
    "Seules les apps OpenBot qui utilisent l’e-mail saisi reçoivent la demande. Dans OpenBot, vérifiez l’e-mail dans Réglages → Profil. Si les demandes de connexion y sont suspendues, cliquez sur Réactiver.",
} as const satisfies PartialTranslation<typeof source>;

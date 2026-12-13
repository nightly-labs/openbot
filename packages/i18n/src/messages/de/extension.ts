import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.signIn.unreachable":
    "OpenBot kann von diesem Browser aus keine Verbindung zu {host} herstellen. Prüfe, ob die Erweiterung in den Einstellungen für den Websitezugriff auf {host} zugreifen darf und ob keine Firewall, kein VPN und keine Unternehmensrichtlinie den Zugriff blockiert. Versuche es dann erneut.",
  "extension.signIn.accessOff": "Chrome blockiert OpenBot",
  "extension.signIn.accessOffDetail": "Der Zugriff auf {host} ist aus.",
  "extension.signIn.allow": "Erlauben",
  "extension.signIn.cannotReach": "OpenBot nicht erreichbar",
  "extension.signIn.tipVpn": "Schalte dein VPN oder deinen Proxy aus.",
  "extension.signIn.tipIt": "Bitte die IT, {host} zu erlauben.",
  "extension.signIn.tipFirewall": "Lass Chrome durch deine Firewall.",
  "extension.signIn.connected": "Mit OpenBot verbunden",
  "extension.home.settings": "Einstellungen",
  "extension.browser.shareTabs": "Browser-Tabs teilen",
  "extension.browser.shareTabsDescription":
    "Erlaube Agenten, geöffnete Tab-Titel und Seitenadressen ohne Abfrageparameter zu sehen und vor der Nutzung eines Tabs zu fragen.",
  "extension.signIn.withApp": "An meine OpenBot-Apps senden",
  "extension.signIn.appDescription": "Wir senden eine Anmeldeanfrage an OpenBot auf deinem Computer und deinem Handy.",
  "extension.signIn.email": "E-Mail",
  "extension.signIn.approveTitle": "Auf deinem Gerät bestätigen",
  "extension.signIn.approveBody": "Öffne OpenBot auf einem deiner Geräte und wähle diese Zahl.",
  "extension.signIn.number": "Zahl {value}",
  "extension.signIn.deniedTitle": "Anfrage abgelehnt",
  "extension.signIn.deniedBody": "Jemand hat sie in der OpenBot-App abgelehnt. Niemand wurde angemeldet.",
  "extension.signIn.blockedTitle": "Falsche Zahl",
  "extension.signIn.blockedBody": "Jemand hat in der OpenBot-App eine andere Zahl gewählt. Niemand wurde angemeldet.",
  "extension.signIn.expiredTitle": "Anfrage abgelaufen",
  "extension.signIn.expiredBody": "Niemand hat in 5 Minuten geantwortet. Niemand wurde angemeldet.",
  "extension.signIn.rateLimited": "Zu viele Anmeldeanfragen. Versuche es in {minutes} Min. erneut.",
  "extension.signIn.appHint":
    "Nur OpenBot-Apps mit der eingegebenen E-Mail-Adresse erhalten die Anfrage. Prüfe die E-Mail-Adresse in OpenBot unter Einstellungen → Profil. Wenn Anmeldeanfragen dort pausiert sind, klicke auf Wieder einschalten.",
} as const satisfies PartialTranslation<typeof source>;

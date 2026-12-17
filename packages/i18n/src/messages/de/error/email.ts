import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/email";

export const messages = {
  "error.email.serverTooOld":
    "Dieser Server unterstützt E-Mail nicht. Aktualisiere OpenBot auf dem Computer, auf dem er läuft.",
  "error.email.tooLargeToSend": "Diese E-Mail ist zu groß, um sie an diesen Client zu senden.",
  "error.email.auth": "Der Mailserver akzeptiert diesen Benutzernamen und dieses Passwort nicht.",
  "error.email.appPassword":
    "Dieser Anbieter braucht ein App-Passwort, nicht dein normales Passwort. Erstelle ein App-Passwort in deinen Kontoeinstellungen und verwende es hier.",
  "error.email.oauthOnly":
    "Dieser Anbieter akzeptiert nur seine eigene Anmeldung, kein Passwort. OpenBot kann sich noch nicht damit verbinden.",
  "error.email.network":
    "OpenBot kann keine Verbindung zum Mailserver herstellen. Prüfe den Servernamen, den Port und die Internetverbindung.",
  "error.email.tls":
    "Der Mailserver hat keine gültige sichere Verbindung geliefert. Prüfe den Servernamen und die Sicherheitseinstellung.",
  "error.email.timeout": "Der Mailserver hat nicht rechtzeitig geantwortet. Versuche es erneut.",
  "error.email.server": "Der Mailserver hat die Anfrage abgelehnt. Versuche es später erneut.",
  "error.email.senderRefused":
    "Der Mailserver erlaubt diesem Postfach nicht, von dieser Adresse zu senden. Wähle eine andere Von-Adresse.",
  "error.email.recipientRefused":
    "Der Mailserver hat einen Empfänger abgelehnt. Prüfe die Adressen bei An, Cc und Bcc.",
  "error.email.messageRefused":
    "Der Mailserver hat diese E-Mail abgelehnt und nicht gesendet. Ändere die E-Mail oder frage deinen E-Mail-Anbieter nach dem Grund.",
  "error.email.busy":
    "Der Mailserver kann diese E-Mail gerade nicht annehmen, daher wurde sie nicht gesendet. Versuche es später erneut.",
  "error.email.maybeSent":
    "Der Mailserver hat diese E-Mail nicht bestätigt, daher wurde sie vielleicht schon gesendet. Frage einen Empfänger, bevor du sie erneut sendest.",
  "error.email.keywords": "Dieser Mailserver kann keine Tags an Nachrichten speichern.",
  "error.email.duplicate": "Das gibt es bereits.",
  "error.email.limit":
    "Dieser Server hat die maximale Anzahl an Postfächern. Entferne eines, bevor du ein weiteres hinzufügst.",
  "error.email.missing": "Das gibt es nicht mehr. Lade die E-Mails neu.",
  "error.email.tooLarge": "Die Dateien sind zu groß. Sende weniger oder kleinere Dateien.",
  "error.email.filesGone":
    "Die angehängten Dateien sind nicht mehr auf dem Server. Entferne sie und hänge sie erneut an.",
  "error.email.secretStorage": "OpenBot kann das Mail-Passwort auf diesem Computer nicht speichern.",
  "error.email.saveFailed": "OpenBot kann die E-Mail-Einstellungen auf diesem Computer nicht speichern.",
  "error.email.noReply": "Das Modell hat keine Antwort geschrieben. Versuche es erneut.",
} as const satisfies PartialTranslation<typeof source>;

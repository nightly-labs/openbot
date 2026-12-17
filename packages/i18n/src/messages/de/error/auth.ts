import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/auth";

export const messages = {
  "error.auth.serviceUnavailable":
    "OpenBot konnte den Kontodienst nicht erreichen. Prüfe, ob die API läuft, und versuche es erneut.",
  "error.auth.sessionTimeout":
    "OpenBot hat nicht rechtzeitig geantwortet. Prüfe deine Internetverbindung und versuche es dann erneut.",
  "error.auth.networkBlocked":
    "Eine Firewall oder ein Proxy in diesem Netzwerk hat den Zugriff von OpenBot auf {host} blockiert. Bitte deinen Netzwerkadministrator, {host} zu erlauben, und versuche es erneut.",
  "error.auth.signInFirst": "Melde dich zuerst bei OpenBot an.",
  "error.auth.signInRequired": "Eine Anmeldung ist erforderlich.",
  "error.auth.chatColorUnavailable": "Der Kontodienst unterstützt noch keine Chatfarben. Versuche es später erneut.",
  "error.auth.accountChangedDuringRegister":
    "Das angemeldete Konto wurde während der Registrierung dieses Servers geändert.",
  "error.auth.hostCredentialUnavailable":
    "Die Zugangsdaten des entfernten Hosts sind nicht verfügbar. Registriere den Host erneut.",
  "error.auth.codeNotVerified": "Der Anmeldecode konnte nicht überprüft werden.",
  "error.auth.serviceError": "Der Kontodienst hat einen Fehler zurückgegeben.",
  "error.auth.serviceUnreachable":
    "OpenBot konnte den Kontodienst nicht erreichen. Prüfe deine Verbindung und versuche es erneut.",
  "error.auth.serviceTimeout": "Der Kontodienst hat nicht rechtzeitig geantwortet. Versuche es erneut.",
  "error.auth.serviceStatus": "Der Kontodienst hat einen Fehler zurückgegeben ({status}). Versuche es später erneut.",
  "error.auth.invalidHostedServer": "Der Kontodienst hat einen ungültigen gehosteten Server zurückgegeben.",
  "error.auth.invalidServerClaim": "Der Kontodienst hat einen ungültigen Server-Code zurückgegeben.",
  "error.auth.invalidAccountDeletion": "Der Kontodienst hat einen ungültigen Status der Kontolöschung zurückgegeben.",
  "error.auth.codeNotSent": "OpenBot konnte den Anmeldecode nicht senden.",
  "error.auth.emailUndeliverable":
    "E-Mails an diese Adresse kommen nicht an. Prüfe die Adresse oder verwende eine andere E-Mail-Adresse.",
  "error.auth.hostedServerSessionProtected":
    "Die Sitzung dieses Servers kann nicht getrennt werden. Um den Server zu löschen, öffne Abrechnung.",
  "error.auth.deliveryTimeout":
    "OpenBot konnte die Zustellung nicht rechtzeitig bestätigen. Der Code kann noch eintreffen. Prüfe die Zustellung, bevor du ihn erneut sendest.",
  "error.auth.deliveryInterrupted":
    "Die Verbindung wurde beendet, bevor OpenBot die Zustellung bestätigt hat. Prüfe die Zustellung, um keinen weiteren Code zu senden.",
  "error.auth.deliveryUnknown":
    "OpenBot konnte nicht bestätigen, ob der Anmeldecode gesendet wurde. Prüfe die Zustellung, bevor du ihn erneut sendest.",
} as const satisfies PartialTranslation<typeof source>;

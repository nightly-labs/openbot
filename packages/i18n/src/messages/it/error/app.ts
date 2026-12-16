import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/app";

export const messages = {
  "error.app.externalLinkProtocol": "Solo i link HTTP(S) possono aprirsi nel browser esterno.",
  "error.app.notificationsUnsupported": "Le notifiche desktop non sono supportate da questo sistema.",
  "error.app.notificationSettingsMissing": "Questo sistema non ha una pagina di impostazioni delle notifiche.",
  "error.app.notReady": "OpenBot non è ancora pronto.",
  "error.app.macSecureStorageUnavailable": "L’archivio sicuro di macOS non è disponibile.",
  "error.app.secretStorageUnavailable": "L’archivio dei segreti del sistema non è disponibile.",
  "error.app.remoteIdentityUnavailable": "L’identità dell’host remoto non è disponibile.",
  "error.app.iceServersMissing": "Signal remoto non ha ancora fornito i server ICE.",
  "error.app.finishLocalTest": "Prima di cambiare schermo, termina il test locale.",
  "error.app.windowBlockedBySecuritySoftware":
    "Probabilmente un software di sicurezza su questo computer ha fermato la finestra di OpenBot. Nel tuo software di sicurezza, ad esempio Kaspersky, aggiungi OpenBot.exe come applicazione attendibile. Poi avvia di nuovo OpenBot.",
} as const satisfies PartialTranslation<typeof source>;

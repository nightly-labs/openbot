import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/remote";

export const messages = {
  "status.remote.setupMacOnly": "La configurazione dei permessi è disponibile solo su macOS.",
  "status.remote.setupInstallHost": "Installa il componente host del desktop remoto e poi ricontrolla.",
  "status.remote.setupUpdateRuntime": "Aggiorna il runtime del desktop remoto per verificare i permessi di macOS.",
  "status.remote.setupCheckFailed":
    "Sunshine non è riuscito a completare il controllo dei permessi. Controlla la sessione dell’host, poi riprova.",
  "status.remote.setupServiceFailed":
    "Il servizio del desktop remoto non è riuscito ad avviarsi. Controlla che questo utente macOS abbia una sessione grafica attiva.",
  "status.remote.connectingSunshine": "Collegamento tramite Sunshine…",
  "status.remote.switchingMonitor": "Passaggio al monitor condiviso in corso…",
  "status.remote.controlConnected": "Controllo remoto collegato.",
  "status.remote.controlFailed": "Il controllo remoto è fallito.",
  "status.remote.stagePreferences": "Caricamento delle preferenze locali delle chat: {reason}",
  "status.remote.stageConnection": "Collegamento al desktop: {reason}",
  "status.remote.stageCompatibility": "Verifica della compatibilità del desktop: {reason}",
  "status.remote.stageAgents": "Caricamento degli agenti in corso: {reason}",
  "status.remote.stageReads": "Caricamento dello stato di lettura in corso: {reason}",
  "status.remote.suspendedDetail": "Aggiorna OpenBot Mobile o l’app desktop prima di connetterti.\n{detail}",
  "status.remote.cooldownDetail":
    "Collegamento fallito dopo {limit} tentativi. Prossimo tentativo tra {minutes}:{seconds}.\n{detail}",
  "status.remote.cooldown": "Collegamento fallito dopo {limit} tentativi. Prossimo tentativo tra {minutes}:{seconds}.",
  "status.remote.connectionLostDetail": {
    one: "Collegamento interrotto. Riprovo tra {count} s.\n{detail}",
    other: "Collegamento interrotto. Riprovo tra {count} s.\n{detail}",
  },
  "status.remote.connectionLost": {
    one: "Collegamento interrotto. Riprovo tra {count} s.",
    other: "Collegamento interrotto. Riprovo tra {count} s.",
  },
  "status.remote.attemptFailedDetail": {
    one: "Il tentativo di collegamento è fallito. Riprovo tra {count} s.\n{detail}",
    other: "Il tentativo di collegamento è fallito. Riprovo tra {count} s.\n{detail}",
  },
  "status.remote.attemptFailed": {
    one: "Il tentativo di collegamento è fallito. Riprovo tra {count} s.",
    other: "Il tentativo di collegamento è fallito. Riprovo tra {count} s.",
  },
  "status.remote.reconnectingDetail": {
    one: "Nuovo collegamento {attempt}/{count}\n{detail}",
    other: "Nuovo collegamento {attempt}/{count}\n{detail}",
  },
  "status.remote.reconnecting": {
    one: "Nuovo collegamento {attempt}/{count}",
    other: "Nuovo collegamento {attempt}/{count}",
  },
  "status.remote.messageCut":
    "[{size} MB di questo messaggio non sono mostrati su questo dispositivo. Aprilo sul computer che esegue il server per leggerlo tutto.]",
} as const satisfies PartialTranslation<typeof source>;

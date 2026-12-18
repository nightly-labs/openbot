import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/email";

export const messages = {
  "error.email.serverTooOld": "Questo server non supporta Email. Aggiorna OpenBot sul computer che lo esegue.",
  "error.email.tooLargeToSend": "Questa email è troppo grande per essere inviata a questo client.",
  "error.email.auth": "Il server di posta non accetta questo nome utente e questa password.",
  "error.email.appPassword":
    "Questo provider richiede una password per le app, non la tua password normale. Crea una password per le app nelle impostazioni dell'account e usala qui.",
  "error.email.oauthOnly":
    "Questo provider accetta solo il proprio accesso, non una password. OpenBot non può ancora collegarsi.",
  "error.email.network":
    "OpenBot non riesce a collegarsi al server di posta. Controlla il nome del server, la porta e la connessione a internet.",
  "error.email.tls":
    "Il server di posta non ha fornito una connessione sicura valida. Controlla il nome del server e l'impostazione di sicurezza.",
  "error.email.timeout": "Il server di posta non ha risposto in tempo. Riprova.",
  "error.email.server": "Il server di posta ha rifiutato la richiesta. Riprova più tardi.",
  "error.email.senderRefused":
    "Il server di posta non consente a questa casella di inviare da questo indirizzo. Scegli un altro indirizzo Da.",
  "error.email.recipientRefused":
    "Il server di posta ha rifiutato un destinatario. Controlla gli indirizzi in A, Cc e Ccn.",
  "error.email.messageRefused":
    "Il server di posta ha rifiutato questa email e non l’ha inviata. Modifica l’email o chiedi il motivo al tuo provider di posta.",
  "error.email.busy":
    "Il server di posta non può accettare questa email ora, quindi non è stata inviata. Riprova più tardi.",
  "error.email.maybeSent":
    "Il server di posta non ha confermato questa email, quindi potrebbe essere già stata inviata. Chiedi a un destinatario prima di inviarla di nuovo.",
  "error.email.keywords": "Questo server di posta non può salvare i tag sui messaggi.",
  "error.email.duplicate": "Esiste già.",
  "error.email.limit":
    "Questo server ha raggiunto il numero massimo di caselle di posta. Rimuovine una prima di aggiungerne un'altra.",
  "error.email.missing": "Non esiste più. Ricarica la posta.",
  "error.email.tooLarge": "I file sono troppo grandi. Invia meno file o file più piccoli.",
  "error.email.filesGone": "I file allegati non sono più sul server. Rimuovili e allegali di nuovo.",
  "error.email.secretStorage": "OpenBot non può salvare la password della posta su questo computer.",
  "error.email.saveFailed": "OpenBot non può salvare le impostazioni email su questo computer.",
  "error.email.noReply": "Il modello non ha scritto una risposta. Riprova.",
} as const satisfies PartialTranslation<typeof source>;

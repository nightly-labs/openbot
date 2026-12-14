import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/kind";

export const messages = {
  "error.kind.network": "Connessione non riuscita. Controlla la connessione e riprova.",
  "error.kind.timeout":
    "La richiesta ha richiesto troppo tempo. Controlla se l’azione è stata completata prima di riprovare.",
  "error.kind.storage":
    "Lo spazio di archiviazione non è sufficiente. Libera spazio sul computer su cui è in esecuzione OpenBot, poi riprova.",
  "error.kind.filePermission":
    "OpenBot non ha l’autorizzazione per completare questa azione. Verifica i permessi del file o della cartella e riprova.",
  "error.kind.notFound":
    "Impossibile trovare un file o una cartella necessari. Ripristinali o scegline un altro, poi riprova.",
  "error.kind.readOnly": "La cartella è in sola lettura. Scegline una in cui puoi scrivere e riprova.",
  "error.kind.conflict": "Esiste già un elemento con questo nome. Scegli un nome diverso e riprova.",
  "error.kind.auth": "Autenticazione fallita. Verifica il tuo account o la connessione al server e riprova.",
  "error.kind.permission": "Non hai il permesso di completare questa azione. Chiedi l’accesso al proprietario.",
  "error.kind.rateLimit": "Troppe richieste. Aspetta un attimo e riprova.",
  "error.kind.service": "Il servizio non è raggiungibile. Aspetta un attimo e riprova.",
  "error.kind.clock":
    "La connessione sicura non è riuscita perché la data o l’ora del computer su cui gira OpenBot è probabilmente sbagliata. Correggi data e ora, poi riprova.",
  "error.kind.interrupted":
    "La connessione si è chiusa prima che la risposta fosse terminata. Invia di nuovo il messaggio.",
} as const satisfies PartialTranslation<typeof source>;

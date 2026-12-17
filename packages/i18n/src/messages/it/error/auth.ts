import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/auth";

export const messages = {
  "error.auth.serviceUnavailable":
    "OpenBot non è riuscito a raggiungere il servizio account. Controlla che l’API sia in esecuzione, poi riprova.",
  "error.auth.sessionTimeout": "OpenBot non ha risposto in tempo. Controlla la connessione a internet, poi riprova.",
  "error.auth.networkBlocked":
    "Un firewall o un proxy su questa rete ha impedito a OpenBot di raggiungere {host}. Chiedi all’amministratore di rete di consentire {host}, poi riprova.",
  "error.auth.signInFirst": "Prima accedi a OpenBot.",
  "error.auth.signInRequired": "È necessario accedere.",
  "error.auth.chatColorUnavailable": "Il servizio account non supporta ancora i colori della chat. Riprova più tardi.",
  "error.auth.accountChangedDuringRegister":
    "L’account con cui hai effettuato l’accesso è cambiato durante la registrazione di questo server.",
  "error.auth.hostCredentialUnavailable":
    "Le credenziali dell’host remoto non sono disponibili. Registra di nuovo l’host.",
  "error.auth.codeNotVerified": "Verifica del codice di accesso non riuscita.",
  "error.auth.serviceError": "Il servizio account ha risposto con un errore.",
  "error.auth.serviceUnreachable":
    "OpenBot non è riuscito a raggiungere il servizio account. Controlla la connessione e riprova.",
  "error.auth.serviceTimeout": "Il servizio account non ha risposto entro il tempo previsto. Riprova.",
  "error.auth.serviceStatus": "Errore dal servizio account ({status}). Riprova più tardi.",
  "error.auth.invalidHostedServer": "Il servizio account ha indicato un server ospitato non valido.",
  "error.auth.invalidServerClaim": "Il servizio account ha restituito un codice server non valido.",
  "error.auth.invalidAccountDeletion":
    "Il servizio account ha restituito uno stato di eliminazione dell'account non valido.",
  "error.auth.codeNotSent": "OpenBot non ha potuto inviare il codice di accesso.",
  "error.auth.emailUndeliverable":
    "Le email a questo indirizzo vengono respinte. Controlla l’indirizzo o usa un’altra email.",
  "error.auth.hostedServerSessionProtected":
    "Non puoi disconnettere la sessione di questo server. Per eliminare il server, apri Fatturazione.",
  "error.auth.deliveryTimeout":
    "OpenBot non è riuscito a confermare la consegna in tempo. Il codice potrebbe comunque arrivare; controlla la consegna prima di inviarlo di nuovo.",
  "error.auth.deliveryInterrupted":
    "La connessione è caduta prima che OpenBot potesse confermare la consegna. Verifica la consegna, così eviti di inviare un altro codice.",
  "error.auth.deliveryUnknown":
    "OpenBot non è riuscito a confermare se il codice di accesso è stato inviato. Controlla la consegna prima di inviarlo di nuovo.",
  "error.auth.companySignInFailed": "L'accesso aziendale non è terminato. Riprova.",
  "error.auth.companySignInCancelled": "L'accesso aziendale è stato annullato.",
  "error.auth.companySignInTimeout":
    "L'accesso aziendale ha richiesto troppo tempo. Apri di nuovo la pagina di accesso.",
  "error.auth.companySignInRefused": "L'accesso presso la tua azienda è stato annullato o rifiutato.",
  "error.auth.companySignInDomainMismatch":
    "L'account aziendale ha un'email in un dominio non incluso nella configurazione.",
  "error.auth.companySignInAccountDisabled": "La tua azienda ha disattivato questo account. Chiedi all'amministratore.",
  "error.auth.companySignInOff": "L'accesso aziendale è disattivato per questa email.",
  "error.auth.companySignInEmailMissing": "Il tuo account aziendale non ha fornito un indirizzo email verificato.",
  "error.auth.companySignInUnavailable": "Questo OpenBot non può aprire un browser per l'accesso aziendale.",
  "error.auth.companySignInProviderRejected": "Il provider non ha accettato l'ID client o il secret.",
  "error.auth.companySignInTokenInvalid": "Il provider ha restituito un accesso che OpenBot non può verificare.",
  "error.auth.companySignInProviderUnreachable": "Il provider dell'accesso aziendale non ha risposto.",
  "error.auth.companySignInDomainTaken": "Uno di questi domini accede già tramite un altro server.",
  "error.auth.companySignInNoServer": "Avvia questo server prima di configurare l'accesso aziendale.",
} as const satisfies PartialTranslation<typeof source>;

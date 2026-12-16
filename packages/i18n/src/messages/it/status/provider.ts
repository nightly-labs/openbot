import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/provider";

export const messages = {
  "status.provider.downloadStopped": "Il download si è fermato. Riprova.",
  "status.provider.downloadFailed": "Il download è fallito. Riprova.",
  "status.provider.updateWaiting": "L'aggiornamento parte quando finisce il turno in corso.",
  "status.provider.confirmContinue": "Prosegui",
  "status.provider.confirmCancel": "Annulla",
  "status.provider.retryUnreachable":
    "{provider} non riesce a connettersi al suo server. Tentativo {attempt} di {maxAttempts}.",
  "status.provider.retryServerError":
    "Il server di {provider} è occupato o ha un errore. Tentativo {attempt} di {maxAttempts}.",
  "status.provider.retryUnreachableAgain": "{provider} non riesce a connettersi al suo server e riprova.",
  "status.provider.retryServerErrorAgain": "Il server di {provider} è occupato o ha un errore. {provider} riprova.",
  "status.provider.retryEmptyAnswer":
    "Il modello ha inviato a {provider} una risposta vuota. Tentativo {attempt} di {maxAttempts}.",
  "status.provider.retryEmptyAnswerAgain": "Il modello ha inviato a {provider} una risposta vuota. {provider} riprova.",
  "status.provider.modelRetryUnreachable":
    "{provider} non riesce a connettersi al fornitore del modello. Riprova: tentativo {attempt}.",
  "status.provider.modelRetryServerError":
    "Il fornitore del modello è occupato o ha un errore. {provider} riprova: tentativo {attempt}.",
  "status.provider.modelRetryOutOfMemory":
    "Il server del modello ha esaurito la memoria per questa chat. {provider} riprova: tentativo {attempt}. Una nuova chat richiede meno memoria.",
  "status.provider.modelRetryRateLimited":
    "Il fornitore del modello limita il numero di richieste. {provider} riprova: tentativo {attempt}.",
  "status.provider.endpointRetryNotFound":
    'OpenBot non trova {host}, l\'indirizzo di "{provider}". Riprova: tentativo {attempt}.',
  "status.provider.endpointRetryRefused":
    '"{provider}" su {host} non accetta la connessione. OpenBot riprova: tentativo {attempt}.',
  "status.provider.endpointRetryCertificate":
    'Il certificato di sicurezza di "{provider}" su {host} non è attendibile. OpenBot riprova: tentativo {attempt}.',
  "status.provider.endpointRetryUnreachable":
    'OpenBot non riesce a connettersi a "{provider}" su {host}. Riprova: tentativo {attempt}.',
  "status.provider.modelRetryRecovered": "Il fornitore del modello risponde di nuovo.",
  "status.provider.modelAttemptRetried": "Il modello si è fermato prima di finire. {provider} ha riprovato.",
  "status.provider.retryRecovered": "{provider} riceve di nuovo risposte dal suo server.",
  "status.provider.claudeFastModeNeedsUsageCredits":
    "Claude ha risposto alla velocità standard. Con un abbonamento Claude, la modalità veloce usa i crediti di utilizzo. Attivali nel tuo account Claude.",
  "status.provider.claudeFastModeNotOnPlan":
    "Claude ha risposto alla velocità standard. Il tuo piano Claude non include la modalità veloce.",
  "status.provider.claudeFastModeNotFirstParty":
    "Claude ha risposto alla velocità standard. La modalità veloce funziona solo con una chiave API Anthropic o un abbonamento Claude, non con Bedrock, Vertex, Foundry o un gateway.",
  "status.provider.claudeFastModeModelNotAllowed":
    "Claude ha risposto alla velocità standard. Questo modello non può usare la modalità veloce sul tuo account.",
  "status.provider.claudeFastModeTurnedOff":
    "Claude ha risposto alla velocità standard. La modalità veloce è disattivata nelle impostazioni di Claude Code o dalla tua organizzazione.",
  "status.provider.claudeFastModeUnavailable":
    "Claude ha risposto alla velocità standard. Claude Code non ha potuto usare la modalità veloce per questo turno.",
  "status.provider.claudeOwnApiKey":
    "Claude Code è impostato per usare una chiave API di Anthropic. Anthropic addebita ogni richiesta sul credito API della chiave, non sul tuo piano Claude. Per usare il tuo piano, rimuovi la chiave dalle impostazioni di Claude Code o dalle variabili d'ambiente, poi riavvia OpenBot.",
  "status.provider.accountRemovesAfterTurn":
    "OpenBot rimuove questo account quando finiscono i turni in corso. I suoi agenti usano poi altri account.",
} as const satisfies PartialTranslation<typeof source>;

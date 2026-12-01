import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/voice";

export const messages = {
  "error.voice.downloadFailed": "Impossibile scaricare il modello vocale. Riprova.",
  "error.voice.downloadStopped": "Il download del modello vocale è stato interrotto.",
  "error.voice.removeBusy": "Attendi la fine della trascrizione vocale, poi rimuovi il modello.",
  "error.voice.removeFailed": "Impossibile rimuovere il modello vocale. Riprova.",
  "error.voice.runtimeUnavailable": "La trascrizione vocale locale non è disponibile su questa piattaforma.",
  "error.voice.modelUnavailable": "Il modello vocale non è disponibile.",
  "error.voice.transcriptionTimedOut": "La trascrizione vocale è scaduta.",
  "error.voice.prepareRequired":
    "La trascrizione vocale locale non è disponibile. Esegui `bun run voice:prepare` e riavvia OpenBot.",
  "error.voice.transcriptionFailed": "OpenBot non è riuscito a trascrivere questa registrazione.",
  "error.voice.videoModelMissing":
    "Nessun modello di riconoscimento vocale per le registrazioni è configurato in Impostazioni → Voce.",
  "error.voice.videoModelMissingServer":
    "Su questo server non è configurato nessun modello di riconoscimento vocale. Un proprietario o un amministratore può configurare un modello nelle impostazioni del server, in Riconoscimento vocale.",
  "error.voice.cloud.keyRequired": "Aggiungi la tua chiave API di {provider} in Impostazioni → Voce.",
  "error.voice.cloud.keyRejected":
    "{provider} non ha accettato la chiave API. Controlla la chiave in Impostazioni → Voce.",
  "error.voice.cloud.quotaExceeded": "La tua quota di {provider} è esaurita.",
  "error.voice.cloud.rateLimited": "{provider} è occupato. Riprova tra poco.",
  "error.voice.cloud.termsRequired": "Accetta i termini di ElevenLabs nel tuo account ElevenLabs, poi riprova.",
  "error.voice.cloud.streamEnded": "Lo stream della dettatura è terminato. Registra di nuovo.",
  "error.voice.cloud.tooLong": "La registrazione è troppo lunga.",
  "error.voice.cloud.keySaveFailed": "Impossibile salvare la chiave API di {provider}.",
  "error.voice.speech.runtimeUnavailable": "La sintesi vocale locale non è disponibile su questa piattaforma.",
  "error.voice.speech.modelRequired": "Scarica il modello di sintesi vocale in Impostazioni → Voce.",
  "error.voice.speech.timedOut": "La lettura ad alta voce della risposta è scaduta.",
  "error.voice.speech.failed": "OpenBot non è riuscito a leggere la risposta ad alta voce.",
  "error.voice.speech.providerRefused": "{provider} ha rifiutato di creare l’audio: {reason}",
  "error.voice.recordingNotKept": "OpenBot non è riuscito a conservare la registrazione vocale.",
  "error.voice.live.timedOut": "La voce dal vivo di Codex non si è avviata in tempo. Riprova.",
  "error.voice.live.failed": "La voce dal vivo si è interrotta: {reason}",
  "error.voice.live.disconnected": "La voce dal vivo si è disconnessa.",
  "error.voice.live.connectionLost":
    "La voce dal vivo ha perso la connessione. Riattiva il microfono per avviarla di nuovo.",
  "error.voice.live.startFailed":
    "Non è stato possibile avviare la voce dal vivo. Riprova più tardi, oppure disattiva la voce dal vivo in Impostazioni per parlare a voce. Motivo: {reason}",
  "error.voice.live.hostFailed":
    "Codex sul server non è riuscito ad avviare la voce dal vivo. Chiedi al proprietario di aggiornare Codex su quel computer e di accedere con ChatGPT, poi riprova.",
  "error.voice.live.signIn": "Accedi a Codex con il tuo account ChatGPT per usare la voce dal vivo.",
  "error.voice.live.chooseAccount":
    "Questo account ChatGPT non può usare la voce dal vivo. In Impostazioni → Voce, scegli un account il cui piano include la voce.",
  "error.voice.live.unavailable":
    "OpenAI non è riuscita ad avviare la voce dal vivo. Il problema è di OpenAI. Riprova più tardi.",
  "error.voice.live.refused":
    "OpenAI ha rifiutato di avviare la voce dal vivo. Riprova più tardi, oppure disattiva la voce dal vivo in Impostazioni per parlare a voce.",
  "error.voice.live.off": "La voce dal vivo di Codex è disattivata. Attivala in Impostazioni → Voce.",
  "error.voice.server.modelUnsupported":
    "{host} non può trascrivere con {model}. In Impostazioni → Voce, scegli un altro modello di dettatura per il server vocale.",
  "error.voice.server.speechModelUnsupported":
    "{host} non può leggere ad alta voce le risposte con {model}. In Impostazioni → Voce, scegli un altro modello per le risposte vocali del server vocale.",
  "error.voice.server.noModels": "{host} non ha modelli per la dettatura o le risposte vocali. Controlla l’indirizzo.",
} as const satisfies PartialTranslation<typeof source>;

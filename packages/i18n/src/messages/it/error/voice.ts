import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/voice";

export const messages = {
  "error.voice.downloadFailed": "Il download del modello vocale non è riuscito. Riprova.",
  "error.voice.downloadUnreachable":
    "OpenBot non è riuscito a connettersi a huggingface.co per scaricare il modello vocale. Controlla la connessione a Internet e le impostazioni del proxy, poi riprova.",
  "error.voice.downloadDiskSpace":
    "Non c'è abbastanza spazio libero su disco per il modello vocale. Libera spazio, poi riprova.",
  "error.voice.downloadDamaged": "Il download del modello vocale è danneggiato. Riprova.",
  "error.voice.downloadUnavailable": "huggingface.co non può inviare il modello vocale ora. Riprova più tardi.",
  "error.voice.downloadStopped": "Il download del modello vocale si è fermato.",
  "error.voice.removeBusy": "Attendi la fine della trascrizione vocale, poi rimuovi il modello.",
  "error.voice.removeFailed": "Impossibile rimuovere il modello vocale. Riprova.",
  "error.voice.runtimeUnavailable": "Su questa piattaforma non è disponibile la trascrizione vocale in locale.",
  "error.voice.modelUnavailable": "Il modello vocale non è raggiungibile.",
  "error.voice.transcriptionTimedOut": "Tempo scaduto per la trascrizione vocale.",
  "error.voice.prepareRequired":
    "La trascrizione vocale in locale non è disponibile. Lancia `bun run voice:prepare` e riavvia OpenBot.",
  "error.voice.runtimeLoadFailed":
    "Non è stato possibile avviare la trascrizione vocale in locale. Aggiorna OpenBot, oppure scegli un modello di dettatura cloud o un server vocale in Impostazioni → Voce.",
  "error.voice.transcriptionFailed": "La trascrizione di questa registrazione non è riuscita.",
  "error.voice.notUnderstood":
    "OpenBot non ha capito questa registrazione. Parla di nuovo oppure controlla la lingua e il modello di riconoscimento vocale in Impostazioni → Voce.",
  "error.voice.videoModelMissing":
    "Nessun modello di riconoscimento vocale per le registrazioni è configurato in Impostazioni → Voce.",
  "error.voice.videoModelMissingServer":
    "Su questo server non è configurato nessun modello di riconoscimento vocale. Un proprietario o un amministratore può configurare un modello nelle impostazioni del server, in Riconoscimento vocale.",
  "error.voice.cloud.keyRequired": "Aggiungi la tua chiave API di {provider} in Impostazioni → Voce.",
  "error.voice.cloud.keyRejected":
    "La chiave API è stata rifiutata da {provider}. Verifica la chiave in Impostazioni → Voce.",
  "error.voice.cloud.quotaExceeded": "La tua quota di {provider} è esaurita.",
  "error.voice.cloud.rateLimited": "{provider} è occupato. Riprova tra poco.",
  "error.voice.cloud.termsRequired": "Accetta i termini di ElevenLabs dal tuo account ElevenLabs e poi riprova.",
  "error.voice.cloud.streamEnded": "Lo stream di dettatura è terminato. Registra di nuovo.",
  "error.voice.cloud.tooLong": "La registrazione supera la durata consentita.",
  "error.voice.cloud.keySaveFailed": "Impossibile salvare la chiave API di {provider}.",
  "error.voice.speech.runtimeUnavailable": "La sintesi vocale locale non è disponibile su questa piattaforma.",
  "error.voice.speech.modelRequired": "Scarica il modello di sintesi vocale in Impostazioni → Voce.",
  "error.voice.speech.timedOut": "La lettura ad alta voce della risposta è scaduta.",
  "error.voice.speech.failed": "OpenBot non è riuscito a leggere la risposta ad alta voce.",
  "error.voice.speech.providerFailed": "{provider} non ha inviato l'audio. Riprova.",
  "error.voice.speech.providerRefused": "{provider} ha rifiutato di creare l’audio: {reason}",
  "error.voice.speech.providerUnreachable": "Impossibile connettersi a {provider}. Controlla la connessione.",
  "error.voice.recordingNotKept": "OpenBot non è riuscito a conservare la registrazione vocale.",
  "error.voice.live.timedOut": "La voce dal vivo di Codex non si è avviata in tempo. Riprova.",
  "error.voice.live.failed": "La voce dal vivo si è interrotta: {reason}",
  "error.voice.live.disconnected": "La voce dal vivo si è disconnessa.",
  "error.voice.live.connectionLost":
    "La voce dal vivo ha perso la connessione. Riattiva il microfono per avviarla di nuovo.",
  "error.voice.live.startFailed":
    "Non è stato possibile avviare la voce dal vivo. Riprova più tardi, oppure disattiva la voce dal vivo in Impostazioni per parlare a voce. Motivo: {reason}",
  "error.voice.live.hostFailed":
    "Il server non è riuscito ad avviare la voce dal vivo. Se usa una versione precedente di OpenBot, chiedi al proprietario di aggiornare OpenBot su quel computer, poi riprova. Oppure disattiva la voce dal vivo in Impostazioni per parlare a voce.",
  "error.voice.live.signIn": "Accedi a Codex con il tuo account ChatGPT per usare la voce dal vivo.",
  "error.voice.live.chooseAccount":
    "Questo account ChatGPT non può usare la voce dal vivo. In Impostazioni → Voce, scegli un account il cui piano include la voce.",
  "error.voice.live.unavailable":
    "OpenAI non è riuscita ad avviare la voce dal vivo. Il problema è di OpenAI. Riprova più tardi.",
  "error.voice.live.refused":
    "OpenAI ha rifiutato di avviare la voce dal vivo. Riprova più tardi, oppure disattiva la voce dal vivo in Impostazioni per parlare a voce.",
  "error.voice.live.off": "La voce dal vivo di Codex è disattivata. Attivala in Impostazioni → Voce.",
  "error.voice.geminiLive.off": "La voce dal vivo di Gemini è disattivata. Attivala in Impostazioni → Voce.",
  "error.voice.geminiLive.serverKeyRequired":
    "Questo server non ha una chiave API di Gemini. Il proprietario o un amministratore la aggiunge in Impostazioni server → Predefiniti degli agenti.",
  "error.voice.geminiLive.serverKeyRejected":
    "Google non ha accettato la chiave API di Gemini di questo server. Il proprietario o un amministratore la cambia in Impostazioni server → Predefiniti degli agenti.",
  "error.voice.geminiLive.unavailable": "Questa chiave API di Gemini non può usare Gemini 4 Live.",
  "error.voice.geminiLive.failed": "Non è stato possibile avviare la voce dal vivo di Gemini: {reason}",
  "error.voice.geminiLive.badAnswer": "Google ha inviato una risposta che OpenBot non riesce a leggere. Riprova.",
  "error.voice.geminiLive.connectionLost":
    "La voce dal vivo di Gemini ha perso la connessione. Riattiva il microfono per avviarla di nuovo.",
  "error.voice.server.routeOff": "Il server vocale non è configurato per questo. Controlla Impostazioni → Voce.",
  "error.voice.server.keyRefused": "{host} ha rifiutato la chiave API.",
  "error.voice.server.invalidAnswer": "{host} non ha inviato una risposta compatibile con OpenAI.",
  "error.voice.server.invalidAudio":
    "{host} ha inviato audio che OpenBot non può riprodurre. Usa un server che invia WAV.",
  "error.voice.server.tooLarge": "La risposta di {host} è troppo grande.",
  "error.voice.server.modelUnsupported":
    "{host} non può trascrivere con {model}. In Impostazioni → Voce, scegli un altro modello di dettatura per il server vocale.",
} as const satisfies PartialTranslation<typeof source>;

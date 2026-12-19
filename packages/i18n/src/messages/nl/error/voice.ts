import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/voice";

export const messages = {
  "error.voice.downloadFailed": "Kan het spraakmodel niet downloaden. Probeer het opnieuw.",
  "error.voice.downloadUnreachable":
    "OpenBot kan geen verbinding maken met huggingface.co om het spraakmodel te downloaden. Controleer de internetverbinding en de proxyinstellingen en probeer het opnieuw.",
  "error.voice.downloadDiskSpace":
    "Er is niet genoeg vrije schijfruimte voor het spraakmodel. Maak ruimte vrij en probeer het opnieuw.",
  "error.voice.downloadDamaged": "De download van het spraakmodel is beschadigd. Probeer het opnieuw.",
  "error.voice.downloadUnavailable": "huggingface.co kan het spraakmodel nu niet sturen. Probeer het later opnieuw.",
  "error.voice.downloadStopped": "De download van het spraakmodel is gestopt.",
  "error.voice.removeBusy": "Wacht tot de spraaktranscriptie klaar is en verwijder dan het model.",
  "error.voice.removeFailed": "Kan het spraakmodel niet verwijderen. Probeer het opnieuw.",
  "error.voice.runtimeUnavailable": "Lokale spraaktranscriptie is niet beschikbaar op dit platform.",
  "error.voice.modelUnavailable": "Het spraakmodel is niet beschikbaar.",
  "error.voice.transcriptionTimedOut": "De spraaktranscriptie duurde te lang.",
  "error.voice.prepareRequired":
    "Lokale spraaktranscriptie is niet beschikbaar. Voer `bun run voice:prepare` uit en start OpenBot opnieuw.",
  "error.voice.runtimeLoadFailed":
    "Lokale spraaktranscriptie kon niet starten. Werk OpenBot bij, of kies een clouddicteermodel of een spraakserver in Instellingen → Spraak.",
  "error.voice.transcriptionFailed": "OpenBot kon deze opname niet transcriberen.",
  "error.voice.notUnderstood":
    "OpenBot kon deze opname niet verstaan. Spreek opnieuw of controleer in Instellingen → Spraak de taal en het spraakherkenningsmodel.",
  "error.voice.videoModelMissing": "Er is geen spraakherkenningsmodel voor opnamen ingesteld in Instellingen → Spraak.",
  "error.voice.videoModelMissingServer":
    "Er is geen spraakherkenningsmodel ingesteld op deze server. Een eigenaar of beheerder kan een model instellen in de serverinstellingen, bij Spraakherkenning.",
  "error.voice.videoModelLiveOnly":
    "ElevenLabs werkt alleen voor live dicteren en kan dus geen video’s uitschrijven. Kies in Instellingen → Spraak → Spraakherkenning een model op deze computer, of een Groq-model met je Groq-API-sleutel.",
  "error.voice.videoModelLiveOnlyServer":
    "Deze server gebruikt ElevenLabs voor spraakherkenning. ElevenLabs werkt alleen voor live dicteren en kan dus geen video’s uitschrijven. Een eigenaar of beheerder kan een model kiezen in de serverinstellingen, bij Spraakherkenning.",
  "error.voice.cloud.keyRequired": "Voeg je {provider}-API-sleutel toe in Instellingen → Spraak.",
  "error.voice.cloud.keyRejected":
    "{provider} heeft de API-sleutel niet geaccepteerd. Controleer de sleutel in Instellingen → Spraak.",
  "error.voice.cloud.quotaExceeded": "Je {provider}-tegoed is op.",
  "error.voice.cloud.rateLimited": "{provider} is bezet. Probeer het zo opnieuw.",
  "error.voice.cloud.termsRequired":
    "Accepteer de voorwaarden van ElevenLabs in je ElevenLabs-account en probeer het opnieuw.",
  "error.voice.cloud.streamEnded": "De dicteerstream is beëindigd. Neem opnieuw op.",
  "error.voice.cloud.tooLong": "De opname is te lang.",
  "error.voice.cloud.keySaveFailed": "Kan de {provider}-API-sleutel niet opslaan.",
  "error.voice.speech.runtimeUnavailable": "Lokale spraakuitvoer is niet beschikbaar op dit platform.",
  "error.voice.speech.modelRequired": "Download het spraakuitvoermodel in Instellingen → Spraak.",
  "error.voice.speech.timedOut": "Het voorlezen van het antwoord duurde te lang.",
  "error.voice.speech.failed": "OpenBot kon het antwoord niet voorlezen.",
  "error.voice.speech.providerRefused": "{provider} weigerde de audio te maken: {reason}",
  "error.voice.recordingNotKept": "OpenBot kon de spraakopname niet bewaren.",
  "error.voice.live.timedOut": "Codex live spraak is niet op tijd gestart. Probeer het opnieuw.",
  "error.voice.live.failed": "Live spraak is gestopt: {reason}",
  "error.voice.live.disconnected": "Live spraak is verbroken.",
  "error.voice.live.connectionLost":
    "Live spraak heeft de verbinding verloren. Zet de microfoon weer aan om opnieuw te starten.",
  "error.voice.live.startFailed":
    "Live spraak kon niet starten. Probeer het later opnieuw, of zet live spraak uit in Instellingen om met je stem te praten. Reden: {reason}",
  "error.voice.live.hostFailed":
    "De server kon live spraak niet starten. Als de server een oudere versie van OpenBot gebruikt, vraag de eigenaar dan om OpenBot op die computer bij te werken en probeer het opnieuw. Of zet live spraak uit in Instellingen om met je stem te praten.",
  "error.voice.live.signIn": "Meld je met je ChatGPT-account aan bij Codex om live spraak te gebruiken.",
  "error.voice.live.chooseAccount":
    "Dit ChatGPT-account kan geen live spraak gebruiken. Kies in Instellingen → Spraak een account waarvan het abonnement spraak bevat.",
  "error.voice.live.unavailable":
    "OpenAI kon live spraak niet starten. Het probleem ligt bij OpenAI. Probeer het later opnieuw.",
  "error.voice.live.refused":
    "OpenAI weigerde live spraak te starten. Probeer het later opnieuw, of zet live spraak uit in Instellingen om met je stem te praten.",
  "error.voice.live.off": "Codex live spraak staat uit. Zet het aan in Instellingen → Spraak.",
  "error.voice.geminiLive.off": "Gemini live spraak staat uit. Zet het aan in Instellingen → Spraak.",
  "error.voice.geminiLive.serverKeyRequired":
    "Deze server heeft geen Gemini API-sleutel. De eigenaar of een beheerder voegt die toe in Serverinstellingen → Standaarden voor agents.",
  "error.voice.geminiLive.serverKeyRejected":
    "Google heeft de Gemini API-sleutel van deze server niet geaccepteerd. De eigenaar of een beheerder wijzigt die in Serverinstellingen → Standaarden voor agents.",
  "error.voice.geminiLive.unavailable": "Deze Gemini API-sleutel kan Gemini 4 Live niet gebruiken.",
  "error.voice.geminiLive.failed": "Gemini live spraak kon niet starten: {reason}",
  "error.voice.geminiLive.badAnswer": "Google stuurde een antwoord dat OpenBot niet kan lezen. Probeer het opnieuw.",
  "error.voice.geminiLive.connectionLost":
    "Gemini live spraak heeft de verbinding verloren. Zet de microfoon weer aan om opnieuw te starten.",
  "error.voice.server.modelUnsupported":
    "{host} kan niet transcriberen met {model}. Kies in Instellingen een ander dicteermodel voor de spraakserver.",
} as const satisfies PartialTranslation<typeof source>;

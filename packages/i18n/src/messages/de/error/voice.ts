import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/voice";

export const messages = {
  "error.voice.downloadFailed": "Das Sprachmodell konnte nicht heruntergeladen werden. Versuche es erneut.",
  "error.voice.downloadUnreachable":
    "OpenBot konnte keine Verbindung zu huggingface.co herstellen, um das Sprachmodell herunterzuladen. Prüfe die Internetverbindung und die Proxy-Einstellungen und versuche es dann erneut.",
  "error.voice.downloadDiskSpace":
    "Für das Sprachmodell ist nicht genug freier Speicherplatz vorhanden. Gib Speicherplatz frei und versuche es dann erneut.",
  "error.voice.downloadDamaged": "Der Download des Sprachmodells ist beschädigt. Versuche es erneut.",
  "error.voice.downloadUnavailable":
    "huggingface.co kann das Sprachmodell gerade nicht senden. Versuche es später erneut.",
  "error.voice.downloadStopped": "Der Download des Sprachmodells wurde gestoppt.",
  "error.voice.removeBusy": "Warte, bis die Sprachtranskription endet, und entferne das Modell dann.",
  "error.voice.removeFailed": "Das Sprachmodell konnte nicht entfernt werden. Versuche es erneut.",
  "error.voice.runtimeUnavailable": "Lokale Sprachtranskription ist auf dieser Plattform nicht verfügbar.",
  "error.voice.modelUnavailable": "Das Sprachmodell ist nicht verfügbar.",
  "error.voice.transcriptionTimedOut": "Die Zeit für die Sprachtranskription ist abgelaufen.",
  "error.voice.prepareRequired":
    "Lokale Sprachtranskription ist nicht verfügbar. Führe `bun run voice:prepare` aus und starte OpenBot neu.",
  "error.voice.runtimeLoadFailed":
    "Die lokale Sprachtranskription konnte nicht starten. Aktualisiere OpenBot oder wähle unter Einstellungen → Diktat ein Cloud-Diktiermodell oder einen Sprachserver.",
  "error.voice.transcriptionFailed": "OpenBot konnte diese Aufnahme nicht transkribieren.",
  "error.voice.notUnderstood":
    "OpenBot konnte diese Aufnahme nicht verstehen. Sprich noch einmal oder prüfe unter Einstellungen → Diktat die Sprache und das Spracherkennungsmodell.",
  "error.voice.videoModelMissing":
    "Unter Einstellungen → Diktat ist kein Spracherkennungsmodell für Aufnahmen eingerichtet.",
  "error.voice.videoModelMissingServer":
    "Auf diesem Server ist kein Spracherkennungsmodell eingerichtet. Ein Owner oder Admin kann in den Servereinstellungen unter Spracherkennung ein Modell einrichten.",
  "error.voice.videoModelLiveOnly":
    "ElevenLabs funktioniert nur beim Live-Diktat und kann deshalb keine Videos transkribieren. Wähle unter Einstellungen → Diktat → Spracherkennung ein Modell auf diesem Computer oder ein Groq-Modell mit deinem Groq-API-Schlüssel.",
  "error.voice.videoModelLiveOnlyServer":
    "Dieser Server nutzt ElevenLabs für die Spracherkennung. ElevenLabs funktioniert nur beim Live-Diktat und kann deshalb keine Videos transkribieren. Ein Owner oder Admin kann in den Servereinstellungen unter Spracherkennung ein Modell wählen.",
  "error.voice.cloud.keyRequired": "Füge deinen {provider}-API-Schlüssel unter Einstellungen → Diktat hinzu.",
  "error.voice.cloud.keyRejected":
    "{provider} hat den API-Schlüssel nicht akzeptiert. Prüfe den Schlüssel unter Einstellungen → Diktat.",
  "error.voice.cloud.quotaExceeded": "Dein {provider}-Kontingent ist aufgebraucht.",
  "error.voice.cloud.rateLimited": "{provider} ist ausgelastet. Versuche es gleich noch einmal.",
  "error.voice.cloud.termsRequired":
    "Akzeptiere die Bedingungen von ElevenLabs in deinem ElevenLabs-Konto und versuche es dann erneut.",
  "error.voice.cloud.streamEnded": "Die Diktat-Übertragung wurde beendet. Nimm erneut auf.",
  "error.voice.cloud.tooLong": "Die Aufnahme ist zu lang.",
  "error.voice.cloud.keySaveFailed": "Der {provider}-API-Schlüssel konnte nicht gespeichert werden.",
  "error.voice.speech.runtimeUnavailable": "Lokale Sprachausgabe ist auf dieser Plattform nicht verfügbar.",
  "error.voice.speech.modelRequired": "Lade das Sprachausgabemodell unter Einstellungen → Diktat herunter.",
  "error.voice.speech.timedOut": "Das Vorlesen der Antwort hat zu lange gedauert.",
  "error.voice.speech.failed": "OpenBot konnte die Antwort nicht vorlesen.",
  "error.voice.speech.providerRefused": "{provider} hat die Audioausgabe abgelehnt: {reason}",
  "error.voice.recordingNotKept": "OpenBot konnte die Sprachaufnahme nicht speichern.",
  "error.voice.live.timedOut": "Codex-Live-Sprache ist nicht rechtzeitig gestartet. Versuche es erneut.",
  "error.voice.live.failed": "Live-Sprache wurde beendet: {reason}",
  "error.voice.live.disconnected": "Live-Sprache wurde getrennt.",
  "error.voice.live.connectionLost":
    "Live-Sprache hat die Verbindung verloren. Hebe die Stummschaltung des Mikrofons auf, um sie neu zu starten.",
  "error.voice.live.startFailed":
    "Live-Sprache konnte nicht starten. Versuche es später erneut, oder schalte die Live-Sprache in den Einstellungen aus, um per Sprache zu sprechen. Grund: {reason}",
  "error.voice.live.hostFailed":
    "Der Server konnte Live-Sprache nicht starten. Wenn er eine ältere OpenBot-Version nutzt, bitte den Eigentümer, OpenBot auf diesem Computer zu aktualisieren, und versuche es dann noch einmal. Oder schalte die Live-Sprache in den Einstellungen aus, um per Sprache zu sprechen.",
  "error.voice.live.signIn": "Melde dich mit deinem ChatGPT-Konto bei Codex an, um Live-Sprache zu nutzen.",
  "error.voice.live.chooseAccount":
    "Dieses ChatGPT-Konto kann Live-Sprache nicht nutzen. Wähle in Einstellungen → Sprache ein Konto, dessen Abo Sprache enthält.",
  "error.voice.live.unavailable":
    "OpenAI konnte die Live-Sprache nicht starten. Das Problem liegt bei OpenAI. Versuche es später erneut.",
  "error.voice.live.refused":
    "OpenAI hat den Start der Live-Sprache abgelehnt. Versuche es später erneut, oder schalte die Live-Sprache in den Einstellungen aus, um per Sprache zu sprechen.",
  "error.voice.live.off": "Codex-Live-Sprache ist aus. Schalte sie unter Einstellungen → Diktat ein.",
  "error.voice.geminiLive.off": "Gemini-Live-Sprache ist aus. Schalte sie unter Einstellungen → Diktat ein.",
  "error.voice.geminiLive.serverKeyRequired":
    "Dieser Server hat keinen Gemini-API-Schlüssel. Der Eigentümer oder ein Admin fügt ihn unter Servereinstellungen → Standardwerte für Agenten hinzu.",
  "error.voice.geminiLive.serverKeyRejected":
    "Google hat den Gemini-API-Schlüssel dieses Servers nicht akzeptiert. Der Eigentümer oder ein Admin ändert ihn unter Servereinstellungen → Standardwerte für Agenten.",
  "error.voice.geminiLive.unavailable": "Dieser Gemini-API-Schlüssel kann Gemini 4 Live nicht nutzen.",
  "error.voice.geminiLive.failed": "Gemini-Live-Sprache konnte nicht starten: {reason}",
  "error.voice.geminiLive.badAnswer":
    "Google hat eine Antwort gesendet, die OpenBot nicht lesen kann. Versuche es erneut.",
  "error.voice.geminiLive.connectionLost":
    "Gemini-Live-Sprache hat die Verbindung verloren. Hebe die Stummschaltung des Mikrofons auf, um sie neu zu starten.",
  "error.voice.server.modelUnsupported":
    "{host} kann mit {model} nicht transkribieren. Wähle in den Einstellungen ein anderes Diktatmodell für den Sprachserver.",
} as const satisfies PartialTranslation<typeof source>;

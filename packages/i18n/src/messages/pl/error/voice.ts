import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/voice";

export const messages = {
  "error.voice.downloadFailed": "Nie udało się pobrać modelu głosowego. Spróbuj ponownie.",
  "error.voice.downloadUnreachable":
    "OpenBot nie może połączyć się z huggingface.co, aby pobrać model głosowy. Sprawdź połączenie z internetem i ustawienia proxy, a potem spróbuj ponownie.",
  "error.voice.downloadDiskSpace":
    "Za mało wolnego miejsca na dysku dla modelu głosowego. Zwolnij miejsce, a potem spróbuj ponownie.",
  "error.voice.downloadDamaged": "Pobrany model głosowy jest uszkodzony. Spróbuj ponownie.",
  "error.voice.downloadUnavailable": "huggingface.co nie może teraz wysłać modelu głosowego. Spróbuj ponownie później.",
  "error.voice.downloadStopped": "Pobieranie modelu głosowego zostało zatrzymane.",
  "error.voice.removeBusy": "Poczekaj na koniec transkrypcji głosu, a potem usuń model.",
  "error.voice.removeFailed": "Nie udało się usunąć modelu głosowego. Spróbuj ponownie.",
  "error.voice.runtimeUnavailable": "Lokalna transkrypcja głosu nie jest dostępna na tej platformie.",
  "error.voice.modelUnavailable": "Model głosowy jest niedostępny.",
  "error.voice.transcriptionTimedOut": "Przekroczono limit czasu transkrypcji głosu.",
  "error.voice.prepareRequired":
    "Lokalna transkrypcja głosu jest niedostępna. Uruchom `bun run voice:prepare` i uruchom ponownie OpenBot.",
  "error.voice.runtimeLoadFailed":
    "Nie udało się uruchomić lokalnej transkrypcji głosu. Zaktualizuj OpenBot albo wybierz model dyktowania w chmurze lub serwer głosowy w sekcji Ustawienia → Głos.",
  "error.voice.transcriptionFailed": "Nie udało się przetranskrybować tego nagrania.",
  "error.voice.notUnderstood":
    "Nie udało się zrozumieć tego nagrania. Powiedz to jeszcze raz albo sprawdź język i model rozpoznawania mowy w sekcji Ustawienia → Głos.",
  "error.voice.videoModelMissing":
    "W sekcji Ustawienia → Głos nie skonfigurowano modelu rozpoznawania mowy dla nagrań.",
  "error.voice.videoModelMissingServer":
    "Na tym serwerze nie skonfigurowano modelu rozpoznawania mowy. Właściciel lub administrator może skonfigurować model w ustawieniach serwera, w sekcji Rozpoznawanie mowy.",
  "error.voice.videoModelLiveOnly":
    "ElevenLabs działa tylko przy dyktowaniu na żywo, więc nie może transkrybować filmów. W sekcji Ustawienia → Głos → Rozpoznawanie mowy wybierz model na tym komputerze lub model Groq z twoim kluczem API Groq.",
  "error.voice.videoModelLiveOnlyServer":
    "Ten serwer używa ElevenLabs do rozpoznawania mowy. ElevenLabs działa tylko przy dyktowaniu na żywo, więc nie może transkrybować filmów. Właściciel lub administrator może wybrać model w ustawieniach serwera, w sekcji Rozpoznawanie mowy.",
  "error.voice.cloud.keyRequired": "Dodaj klucz API {provider} w sekcji Ustawienia → Głos.",
  "error.voice.cloud.keyRejected": "{provider} nie zaakceptował klucza API. Sprawdź klucz w sekcji Ustawienia → Głos.",
  "error.voice.cloud.quotaExceeded": "Limit {provider} został wyczerpany.",
  "error.voice.cloud.rateLimited": "{provider} jest zajęty. Spróbuj ponownie za chwilę.",
  "error.voice.cloud.termsRequired": "Zaakceptuj warunki ElevenLabs na swoim koncie ElevenLabs i spróbuj ponownie.",
  "error.voice.cloud.streamEnded": "Przesyłanie dyktowania zostało przerwane. Nagraj ponownie.",
  "error.voice.cloud.tooLong": "Nagranie jest za długie.",
  "error.voice.cloud.keySaveFailed": "Nie udało się zapisać klucza API {provider}.",
  "error.voice.speech.runtimeUnavailable": "Lokalna synteza mowy nie jest dostępna na tej platformie.",
  "error.voice.speech.modelRequired": "Pobierz model syntezy mowy w Ustawienia → Głos.",
  "error.voice.speech.timedOut": "Czytanie odpowiedzi na głos trwało zbyt długo.",
  "error.voice.speech.failed": "OpenBot nie mógł przeczytać odpowiedzi na głos.",
  "error.voice.speech.providerRefused": "{provider} odmówił utworzenia dźwięku: {reason}",
  "error.voice.recordingNotKept": "OpenBot nie mógł zachować nagrania głosowego.",
  "error.voice.live.timedOut": "Głos na żywo Codex nie uruchomił się na czas. Spróbuj ponownie.",
  "error.voice.live.failed": "Głos na żywo zatrzymał się: {reason}",
  "error.voice.live.disconnected": "Głos na żywo został rozłączony.",
  "error.voice.live.connectionLost":
    "Głos na żywo utracił połączenie. Wyłącz wyciszenie mikrofonu, aby uruchomić go ponownie.",
  "error.voice.live.startFailed":
    "Nie udało się uruchomić głosu na żywo. Spróbuj ponownie później albo wyłącz głos na żywo w Ustawieniach, aby rozmawiać głosem. Powód: {reason}",
  "error.voice.live.hostFailed":
    "Serwer nie mógł uruchomić głosu na żywo. Jeśli działa na starszej wersji OpenBot, poproś właściciela, aby zaktualizował OpenBot na tym komputerze, a potem spróbuj ponownie. Albo wyłącz głos na żywo w Ustawieniach, aby rozmawiać głosem.",
  "error.voice.live.signIn": "Zaloguj się do Codex kontem ChatGPT, aby używać głosu na żywo.",
  "error.voice.live.chooseAccount":
    "To konto ChatGPT nie może używać głosu na żywo. W Ustawienia → Głos wybierz konto, którego plan obejmuje głos.",
  "error.voice.live.unavailable":
    "OpenAI nie mogło uruchomić głosu na żywo. Problem leży po stronie OpenAI. Spróbuj ponownie później.",
  "error.voice.live.refused":
    "OpenAI odmówiło uruchomienia głosu na żywo. Spróbuj ponownie później albo wyłącz głos na żywo w Ustawieniach, aby rozmawiać głosem.",
  "error.voice.live.off": "Głos na żywo Codex jest wyłączony. Włącz go w Ustawienia → Głos.",
  "error.voice.geminiLive.off": "Głos na żywo Gemini jest wyłączony. Włącz go w Ustawienia → Głos.",
  "error.voice.geminiLive.serverKeyRequired":
    "Ten serwer nie ma klucza API Gemini. Właściciel lub administrator dodaje go w Ustawienia serwera → Ustawienia domyślne agentów.",
  "error.voice.geminiLive.serverKeyRejected":
    "Google nie zaakceptował klucza API Gemini tego serwera. Właściciel lub administrator zmienia go w Ustawienia serwera → Ustawienia domyślne agentów.",
  "error.voice.geminiLive.unavailable": "Ten klucz API Gemini nie może używać Gemini 4 Live.",
  "error.voice.geminiLive.failed": "Nie udało się uruchomić głosu na żywo Gemini: {reason}",
  "error.voice.geminiLive.badAnswer": "Google wysłał odpowiedź, której OpenBot nie może odczytać. Spróbuj ponownie.",
  "error.voice.geminiLive.connectionLost":
    "Głos na żywo Gemini utracił połączenie. Wyłącz wyciszenie mikrofonu, aby uruchomić go ponownie.",
  "error.voice.server.modelUnsupported":
    "{host} nie może transkrybować za pomocą {model}. W Ustawienia → Głos wybierz inny model dyktowania dla serwera głosowego.",
} as const satisfies PartialTranslation<typeof source>;

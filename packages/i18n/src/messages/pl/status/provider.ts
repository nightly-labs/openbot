import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/provider";

export const messages = {
  "status.provider.downloadStopped": "Pobieranie zatrzymane. Spróbuj ponownie.",
  "status.provider.downloadFailed": "Pobieranie nie powiodło się. Spróbuj ponownie.",
  "status.provider.updateWaiting": "Aktualizacja zacznie się po zakończeniu bieżącej tury.",
  "status.provider.confirmContinue": "Kontynuuj",
  "status.provider.confirmCancel": "Anuluj",
  "status.provider.retryUnreachable":
    "{provider} nie może połączyć się ze swoim serwerem. Ponowienie {attempt} z {maxAttempts}.",
  "status.provider.retryServerError":
    "Serwer {provider} jest zajęty lub zwrócił błąd. Ponowienie {attempt} z {maxAttempts}.",
  "status.provider.retryUnreachableAgain": "{provider} nie może połączyć się ze swoim serwerem i ponawia próbę.",
  "status.provider.retryServerErrorAgain": "Serwer {provider} jest zajęty lub zwrócił błąd. {provider} ponawia próbę.",
  "status.provider.retryEmptyAnswer":
    "Model wysłał do {provider} pustą odpowiedź. Ponowienie {attempt} z {maxAttempts}.",
  "status.provider.retryEmptyAnswerAgain": "Model wysłał do {provider} pustą odpowiedź. {provider} ponawia próbę.",
  "status.provider.modelRetryUnreachable":
    "{provider} nie może połączyć się z dostawcą modelu. Ponawia próbę: próba {attempt}.",
  "status.provider.modelRetryServerError":
    "Dostawca modelu jest zajęty lub zwrócił błąd. {provider} ponawia próbę: próba {attempt}.",
  "status.provider.modelRetryOutOfMemory":
    "Serwerowi modelu zabrakło pamięci na ten czat. {provider} ponawia próbę: próba {attempt}. Nowy czat potrzebuje mniej pamięci.",
  "status.provider.modelRetryRateLimited":
    "Dostawca modelu ogranicza liczbę żądań. {provider} ponawia próbę: próba {attempt}.",
  "status.provider.endpointRetryNotFound":
    "OpenBot nie może znaleźć {host}, adresu „{provider}”. Ponawia próbę: próba {attempt}.",
  "status.provider.endpointRetryRefused":
    "„{provider}” pod adresem {host} nie przyjmuje połączenia. OpenBot ponawia próbę: próba {attempt}.",
  "status.provider.endpointRetryCertificate":
    "Certyfikat bezpieczeństwa „{provider}” pod adresem {host} nie jest zaufany. OpenBot ponawia próbę: próba {attempt}.",
  "status.provider.endpointRetryUnreachable":
    "OpenBot nie może połączyć się z „{provider}” pod adresem {host}. Ponawia próbę: próba {attempt}.",
  "status.provider.modelRetryRecovered": "Dostawca modelu znowu odpowiada.",
  "status.provider.modelAttemptRetried": "Model zatrzymał się przed końcem. {provider} spróbował ponownie.",
  "status.provider.retryRecovered": "{provider} znów otrzymuje odpowiedzi ze swojego serwera.",
  "status.provider.claudeFastModeNeedsUsageCredits":
    "Claude odpowiedział ze standardową szybkością. Z subskrypcją Claude tryb szybki korzysta ze środków na użycie. Włącz je na koncie Claude.",
  "status.provider.claudeFastModeNotOnPlan":
    "Claude odpowiedział ze standardową szybkością. Twój plan Claude nie obejmuje trybu szybkiego.",
  "status.provider.claudeFastModeNotFirstParty":
    "Claude odpowiedział ze standardową szybkością. Tryb szybki działa tylko z kluczem API Anthropic lub subskrypcją Claude, nie z Bedrock, Vertex, Foundry ani bramą.",
  "status.provider.claudeFastModeModelNotAllowed":
    "Claude odpowiedział ze standardową szybkością. Ten model nie może używać trybu szybkiego na Twoim koncie.",
  "status.provider.claudeFastModeTurnedOff":
    "Claude odpowiedział ze standardową szybkością. Tryb szybki jest wyłączony w ustawieniach Claude Code lub przez Twoją organizację.",
  "status.provider.claudeFastModeUnavailable":
    "Claude odpowiedział ze standardową szybkością. Claude Code nie mógł użyć trybu szybkiego w tej turze.",
  "status.provider.claudeOwnApiKey":
    "Claude Code jest ustawiony tak, aby używać klucza API Anthropic. Anthropic nalicza każde żądanie z kredytu API klucza, a nie z Twojego planu Claude. Aby używać planu, usuń klucz z ustawień Claude Code lub ze zmiennych środowiskowych, a następnie uruchom ponownie OpenBot.",
  "status.provider.accountRemovesAfterTurn":
    "OpenBot usunie to konto, gdy skończą się trwające tury. Jego agenci użyją wtedy innych kont.",
} as const satisfies PartialTranslation<typeof source>;

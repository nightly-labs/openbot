import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/host";

export const messages = {
  "status.host.sessionRecovery":
    "OpenBot nie może odczytać zapisanej sesji. Pierwotny zbiór kluczy może być zablokowany lub niedostępny. Przywróć do niego dostęp i uruchom serwer ponownie przed ponownym logowaniem lub zresetowaniem sejfu.",
  "status.host.registered": "Zarejestrowano ten OpenBot do dostępu przez WebRTC.",
  "status.host.keyRotated": "Zmieniono klucz serwera. Sparowane urządzenia pozostają sparowane.",
  "status.host.identityUpdated": "Zaktualizowano tożsamość serwera.",
  "status.host.starting": "Uruchamianie hosta WebRTC…",
  "status.host.ready": "Ten OpenBot jest gotowy na połączenia WebRTC.",
  "status.host.readyEmailSubject": "Twój serwer OpenBot jest gotowy",
  "status.host.readyEmailTitle": "Twój serwer jest gotowy",
  "status.host.readyEmailInstructions":
    "Zaloguj się do OpenBot za pomocą tego adresu e-mail. Następnie wybierz {name} z listy serwerów.",
  "status.host.readyEmailOpen": "Przejdź do OpenBot",
  "status.host.readyEmailHelp": "Potrzebujesz pomocy? Odpowiedz na tę wiadomość.",
  "status.host.readyEmailFooter": "Otrzymujesz tę wiadomość w związku z zamówieniem serwera o własnej konfiguracji.",
  "status.host.signalLost": "Inne urządzenia nie mogą teraz połączyć się z tym OpenBotem. Łączy się ponownie.",
  "status.host.stopping": "Ustawianie tego serwera OpenBot jako prywatnego…",
  "status.host.private": "Ten OpenBot jest prywatny.",
  "status.host.removed": "Ten OpenBot został usunięty z Twojego konta. Opublikuj go ponownie, aby go udostępnić.",
} as const satisfies PartialTranslation<typeof source>;

import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/email";

export const messages = {
  "error.email.serverTooOld": "Ten serwer nie obsługuje poczty. Zaktualizuj OpenBot na komputerze, na którym działa.",
  "error.email.tooLargeToSend": "Ten e-mail jest za duży, aby wysłać go do tego klienta.",
  "error.email.auth": "Serwer poczty nie akceptuje tej nazwy użytkownika i hasła.",
  "error.email.appPassword":
    "Ten dostawca wymaga hasła aplikacji, a nie zwykłego hasła. Utwórz hasło aplikacji w ustawieniach konta i użyj go tutaj.",
  "error.email.oauthOnly":
    "Ten dostawca akceptuje tylko własne logowanie, a nie hasło. OpenBot nie może się z nim jeszcze połączyć.",
  "error.email.network":
    "OpenBot nie może połączyć się z serwerem poczty. Sprawdź nazwę serwera, port i połączenie z internetem.",
  "error.email.tls":
    "Serwer poczty nie zapewnił prawidłowego bezpiecznego połączenia. Sprawdź nazwę serwera i ustawienie zabezpieczeń.",
  "error.email.timeout": "Serwer poczty nie odpowiedział na czas. Spróbuj ponownie.",
  "error.email.server": "Serwer poczty odrzucił żądanie. Spróbuj ponownie później.",
  "error.email.senderRefused":
    "Serwer poczty nie pozwala tej skrzynce wysyłać z tego adresu. Wybierz inny adres w polu Od.",
  "error.email.recipientRefused": "Serwer poczty odrzucił jednego z odbiorców. Sprawdź adresy w polach Do, DW i UDW.",
  "error.email.messageRefused":
    "Serwer poczty odrzucił tę wiadomość i jej nie wysłał. Zmień wiadomość albo zapytaj dostawcę poczty o powód.",
  "error.email.busy":
    "Serwer poczty nie może teraz przyjąć tej wiadomości, więc nie została wysłana. Spróbuj ponownie później.",
  "error.email.maybeSent":
    "Serwer poczty nie potwierdził tej wiadomości, więc mogła już zostać wysłana. Zapytaj odbiorcę, zanim wyślesz ją ponownie.",
  "error.email.keywords": "Ten serwer poczty nie może przechowywać tagów wiadomości.",
  "error.email.duplicate": "To już istnieje.",
  "error.email.limit": "Ten serwer ma maksymalną liczbę skrzynek. Usuń jedną, zanim dodasz kolejną.",
  "error.email.missing": "To już nie istnieje. Wczytaj pocztę ponownie.",
  "error.email.tooLarge": "Pliki są za duże. Wyślij mniej plików lub mniejsze pliki.",
  "error.email.filesGone": "Załączonych plików nie ma już na serwerze. Usuń je i załącz ponownie.",
  "error.email.secretStorage": "OpenBot nie może zapisać hasła poczty na tym komputerze.",
  "error.email.saveFailed": "OpenBot nie może zapisać ustawień poczty na tym komputerze.",
  "error.email.noReply": "Model nie napisał odpowiedzi. Spróbuj ponownie.",
} as const satisfies PartialTranslation<typeof source>;

import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.home.settings": "Ustawienia",
  "extension.chat.queued": "W kolejce",
  "extension.chat.sendNowFailed": "Nie udało się teraz wysłać wiadomości. Agent otrzyma ją, gdy skończy.",
  "extension.browser.shareTabs": "Udostępniaj karty przeglądarki",
  "extension.browser.shareTabsDescription":
    "Pozwól agentom widzieć tytuły otwartych kart i adresy stron bez parametrów zapytania oraz pytać przed użyciem karty.",
  "extension.signIn.withApp": "Wyślij do moich aplikacji OpenBot",
  "extension.signIn.appDescription": "Wyślemy prośbę o logowanie do OpenBot na Twoim komputerze i telefonie.",
  "extension.signIn.email": "E-mail",
  "extension.signIn.approveTitle": "Zatwierdź na urządzeniu",
  "extension.signIn.approveBody": "Otwórz OpenBot na jednym ze swoich urządzeń i wybierz tę liczbę.",
  "extension.signIn.number": "Liczba {value}",
  "extension.signIn.deniedTitle": "Prośba odrzucona",
  "extension.signIn.deniedBody": "Ktoś odrzucił ją w aplikacji OpenBot. Nikt się nie zalogował.",
  "extension.signIn.blockedTitle": "Zła liczba",
  "extension.signIn.blockedBody": "Ktoś wybrał inną liczbę w aplikacji OpenBot. Nikt się nie zalogował.",
  "extension.signIn.expiredTitle": "Prośba wygasła",
  "extension.signIn.expiredBody": "Nikt nie odpowiedział w ciągu 5 minut. Nikt się nie zalogował.",
  "extension.signIn.rateLimited": "Za dużo próśb o logowanie. Spróbuj ponownie za {minutes} min.",
} as const satisfies PartialTranslation<typeof source>;

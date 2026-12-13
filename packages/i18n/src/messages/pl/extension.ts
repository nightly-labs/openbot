import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.signIn.unreachable":
    "OpenBot nie może połączyć się z {host} z tej przeglądarki. Sprawdź, czy rozszerzenie ma dostęp do {host} w ustawieniach dostępu do witryn i czy nie blokuje go zapora, VPN ani zasady firmy. Potem spróbuj ponownie.",
  "extension.signIn.accessOff": "Chrome blokuje OpenBot",
  "extension.signIn.accessOffDetail": "Dostęp do {host} jest wyłączony.",
  "extension.signIn.allow": "Zezwól",
  "extension.signIn.cannotReach": "Nie można połączyć się z OpenBot",
  "extension.signIn.tipVpn": "Wyłącz VPN lub proxy.",
  "extension.signIn.tipIt": "Poproś dział IT o zezwolenie na {host}.",
  "extension.signIn.tipFirewall": "Przepuść Chrome przez zaporę.",
  "extension.signIn.connected": "Połączono z OpenBot",
  "extension.home.settings": "Ustawienia",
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
  "extension.signIn.appHint":
    "Prośbę dostają tylko aplikacje OpenBot z wpisanym adresem e-mail. W OpenBot sprawdź adres w Ustawienia → Profil. Jeśli prośby o logowanie są tam wstrzymane, kliknij Włącz ponownie.",
} as const satisfies PartialTranslation<typeof source>;

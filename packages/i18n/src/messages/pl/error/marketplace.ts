import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/marketplace";

export const messages = {
  "error.marketplace.timezoneInvalid": "Lokalna strefa czasowa jest nieprawidłowa.",
  "error.marketplace.installedAgentMissing": "Zainstalowany agent już nie istnieje.",
  "error.marketplace.differentListing": "Ten lokalny agent został zainstalowany z innego agenta z Marketplace.",
  "error.marketplace.marketplaceAvatarInvalid": "Awatar agenta z Marketplace jest nieprawidłowy.",
  "error.marketplace.shareCardInvalid": "Karta udostępniania jest nieprawidłowa.",
  "error.marketplace.cannotPublish": "Tego agenta nie można opublikować.",
  "error.marketplace.templateName": {
    one: "Nadaj temu agentowi nazwę o długości od 1 do {count} znaku.",
    few: "Nadaj temu agentowi nazwę o długości od 1 do {count} znaków.",
    many: "Nadaj temu agentowi nazwę o długości od 1 do {count} znaków.",
    other: "Nadaj temu agentowi nazwę o długości od 1 do {count} znaku.",
  },
  "error.marketplace.templateRole": {
    one: "Rola jest dłuższa niż {count} znak. Skróć ją.",
    few: "Rola jest dłuższa niż {count} znaki. Skróć ją.",
    many: "Rola jest dłuższa niż {count} znaków. Skróć ją.",
    other: "Rola jest dłuższa niż {count} znaku. Skróć ją.",
  },
  "error.marketplace.templateNoInstructions": "Dodaj instrukcje do tego agenta przed publikacją.",
  "error.marketplace.templateInstructions": {
    one: "Instrukcje są dłuższe niż {count} znak. Skróć je.",
    few: "Instrukcje są dłuższe niż {count} znaki. Skróć je.",
    many: "Instrukcje są dłuższe niż {count} znaków. Skróć je.",
    other: "Instrukcje są dłuższe niż {count} znaku. Skróć je.",
  },
  "error.marketplace.templateAvatar":
    "Awatar tego agenta jest nieprawidłowy. Wybierz go ponownie w ustawieniach agenta.",
  "error.marketplace.templateSkills": {
    one: "Agent może opublikować maksymalnie {count} umiejętność. Usuń część z nich.",
    few: "Agent może opublikować maksymalnie {count} umiejętności. Usuń część z nich.",
    many: "Agent może opublikować maksymalnie {count} umiejętności. Usuń część z nich.",
    other: "Agent może opublikować maksymalnie {count} umiejętności. Usuń część z nich.",
  },
  "error.marketplace.templateLocalSkills": {
    one: "Agent może opublikować maksymalnie {count} lokalną umiejętność. Usuń część z nich.",
    few: "Agent może opublikować maksymalnie {count} lokalne umiejętności. Usuń część z nich.",
    many: "Agent może opublikować maksymalnie {count} lokalnych umiejętności. Usuń część z nich.",
    other: "Agent może opublikować maksymalnie {count} lokalnej umiejętności. Usuń część z nich.",
  },
  "error.marketplace.templateSkill": "Nie można opublikować umiejętności „{name}”. Sprawdź jej nazwę i plik SKILL.md.",
  "error.marketplace.templateRoutines": {
    one: "Agent może opublikować maksymalnie {count} rutynę. Usuń część z nich.",
    few: "Agent może opublikować maksymalnie {count} rutyny. Usuń część z nich.",
    many: "Agent może opublikować maksymalnie {count} rutyn. Usuń część z nich.",
    other: "Agent może opublikować maksymalnie {count} rutyny. Usuń część z nich.",
  },
  "error.marketplace.templateRoutine": {
    one: "Rutyna „{name}” wymaga nazwy o długości do {count} znaku i instrukcji.",
    few: "Rutyna „{name}” wymaga nazwy o długości do {count} znaków i instrukcji.",
    many: "Rutyna „{name}” wymaga nazwy o długości do {count} znaków i instrukcji.",
    other: "Rutyna „{name}” wymaga nazwy o długości do {count} znaku i instrukcji.",
  },
  "error.marketplace.templateRoutineNoName": "bez nazwy",
  "error.marketplace.templateTooLarge":
    "Ten agent jest za duży, aby go opublikować. Skróć jego instrukcje, umiejętności lub rutyny.",
  "error.marketplace.linkInvalid": "Link do agenta jest nieprawidłowy.",
  "error.marketplace.changedSinceOpened":
    "Ten agent zmienił się po otwarciu. Otwórz link ponownie, aby przejrzeć nową wersję.",
  "error.marketplace.avatarInvalid": "Awatar agenta jest nieprawidłowy.",
  "error.marketplace.secretInName": "Przed publikacją usuń sekret lub adres e-mail z nazwy.",
  "error.marketplace.secretInTitle": "Przed publikacją usuń sekret lub adres e-mail z tytułu.",
  "error.marketplace.secretInInstructions": "Przed publikacją usuń sekret lub adres e-mail z instrukcji.",
  "error.marketplace.secretInRoutine": "Przed publikacją usuń sekret lub adres e-mail z rutyny „{name}”.",
  "error.marketplace.secretInSkill": "Przed publikacją usuń sekret lub adres e-mail z umiejętności „{name}”.",
  "error.marketplace.savedSecretInName":
    "Słowo w nazwie jest hasłem lub innym sekretem, który przechowuje OpenBot, albo go zawiera. Zmień to słowo lub ten sekret, a potem opublikuj ponownie.",
  "error.marketplace.savedSecretInTitle":
    "Słowo w tytule jest hasłem lub innym sekretem, który przechowuje OpenBot, albo go zawiera. Zmień to słowo lub ten sekret, a potem opublikuj ponownie.",
  "error.marketplace.savedSecretInInstructions":
    "Słowo w instrukcjach jest hasłem lub innym sekretem, który przechowuje OpenBot, albo go zawiera. Zmień to słowo lub ten sekret, a potem opublikuj ponownie.",
  "error.marketplace.savedSecretInRoutine":
    "Słowo w rutynie „{name}” jest hasłem lub innym sekretem, który przechowuje OpenBot, albo go zawiera. Zmień to słowo lub ten sekret, a potem opublikuj ponownie.",
  "error.marketplace.savedSecretInSkill":
    "Słowo w umiejętności „{name}” jest hasłem lub innym sekretem, który przechowuje OpenBot, albo go zawiera. Zmień to słowo lub ten sekret, a potem opublikuj ponownie.",
  "error.marketplace.submissionInvalid": "Sprawdź pola zgłoszenia i spróbuj ponownie.",
  "error.marketplace.submissionPrivate": "Przed wysłaniem usuń poufne dane i adresy e-mail.",
  "error.marketplace.submissionConflict": "Odśwież zgłoszenia przed wprowadzeniem kolejnej zmiany.",
  "error.marketplace.submissionVersion": "Podaj wersję wyższą niż opublikowana.",
  "error.marketplace.listingLimit":
    "Możesz zgłosić do 5 pozycji każdego typu. Otwórz wcześniejsze zgłoszenie, aby wysłać nową wersję.",
  "error.marketplace.submissionLimit": "Osiągnięto limit zgłoszeń. Spróbuj ponownie później.",
  "error.marketplace.submissionUnavailable": "Usługa weryfikacji jest niedostępna. Spróbuj ponownie później.",
  "error.marketplace.catalogLoadFailed": "Nie udało się wczytać Marketplace. Spróbuj ponownie.",
  "error.marketplace.templateUnreadable":
    "Nie udało się odczytać tego udostępnionego agenta. Właściciel mógł go usunąć.",
} as const satisfies PartialTranslation<typeof source>;

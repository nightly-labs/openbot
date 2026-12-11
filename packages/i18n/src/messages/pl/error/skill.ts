import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/skill";

export const messages = {
  "error.skill.symlinks": "Pakiety umiejętności nie mogą zawierać dowiązań symbolicznych.",
  "error.skill.expandedTooLarge": "Rozpakowana umiejętność musi mieć mniej niż 10 MB.",
  "error.skill.irregularEntry": "Pakiety umiejętności mogą zawierać tylko zwykłe pliki i foldery.",
  "error.skill.packageTooLarge": "Pakiet umiejętności musi mieć mniej niż 10 MB.",
  "error.skill.missingSkillFile": "Pakiet umiejętności musi zawierać plik SKILL.md w katalogu głównym.",
  "error.skill.frontmatterMissing": "SKILL.md musi zaczynać się od nagłówka YAML (frontmatter).",
  "error.skill.metadataInvalid": "Metadane SKILL.md są nieprawidłowe.",
  "error.skill.nameAndDescriptionRequired": "SKILL.md wymaga prawidłowej nazwy i opisu.",
  "error.skill.zipInvalid": "Wybrany plik ZIP jest nieprawidłowy.",
  "error.skill.fileCountInvalid": "Pakiet umiejętności ma nieprawidłową liczbę plików.",
  "error.skill.slugInvalid": "Z nazwy umiejętności nie można utworzyć prawidłowego identyfikatora.",
  "error.skill.tooManyFiles": "Maksymalna liczba plików w umiejętności: {limit}.",
  "error.skill.unsafeFile": "Pakiet umiejętności zawiera niebezpieczny plik: {name}",
  "error.skill.markdownTooLarge": "SKILL.md jest większy niż 256 KB.",
  "error.skill.markdownUnreadable": "Nie udało się odczytać pliku SKILL.md.",
  "error.skill.frontmatterInvalid": "Nagłówek frontmatter w SKILL.md nie jest prawidłowym YAML.",
  "error.skill.descriptionLength": "SKILL.md wymaga opisu o długości od 1 do {limit} znaków.",
  "error.skill.nameMismatch": "SKILL.md wymaga „name: {slug}”, zgodnie z nazwą folderu.",
  "error.skill.draftExpired": "Wybrany pakiet umiejętności wygasł. Wybierz go ponownie.",
  "error.skill.localHasNoVersion": "Lokalna umiejętność nie ma opublikowanej wersji.",
  "error.skill.publishLocalFirst": "Opublikuj lokalne umiejętności osobno, zanim opublikujesz tego agenta.",
  "error.skill.bundleMismatch": "Pobrana umiejętność nie pasuje do podpisanego wpisu w katalogu.",
  "error.skill.metadataMismatch": "Metadane pobranej umiejętności nie pasują do katalogu.",
  "error.skill.folderTaken": "Inna zainstalowana umiejętność używa tej nazwy folderu.",
  "error.skill.replaceModified": "Ta umiejętność ma lokalne zmiany. Potwierdź zastąpienie, aby kontynuować.",
  "error.skill.removeModified": "Ta umiejętność ma lokalne zmiany. Potwierdź usunięcie, aby je skasować.",
  "error.skill.notFound": "Nie znaleziono umiejętności.",
  "error.skill.disableModified":
    "Ta umiejętność ma lokalne zmiany. Zapisz lub uzgodnij obie kopie dostawców, zanim ją wyłączysz.",
  "error.skill.disableDifferentChanges":
    "Ta umiejętność została zmieniona na dwa różne sposoby. Poproś agenta, aby zostawił tylko jedną wersję, a potem ponownie wyłącz umiejętność.",
  "error.skill.disableNeedsRepair": "Tę umiejętność trzeba naprawić, zanim będzie można ją wyłączyć.",
  "error.skill.enableNeedsRepair": "Tę umiejętność trzeba naprawić, zanim będzie można ją włączyć.",
  "error.skill.providerFolderOccupied":
    "Folder dostawcy tej umiejętności jest zajęty. Przenieś lub uzgodnij jego pliki, zanim ją włączysz.",
  "error.skill.chooseLocalAgent": "Najpierw wybierz lokalnego agenta.",
  "error.skill.localLibraryUnavailable": "Lokalna biblioteka umiejętności jest niedostępna.",
  "error.skill.lockInvalid": "Wpis zainstalowanej umiejętności jest nieprawidłowy. Pozostawiono go bez zmian.",
  "error.skill.installPathSymlink": "Ścieżki instalacji umiejętności nie mogą zawierać dowiązań symbolicznych.",
  "error.skill.duplicateSlug": "Dwie umiejętności mają nazwę „{slug}”. Zmień nazwę jednej z nich przed publikacją.",
  "error.skill.publishNeedsRepair": "{name} ma lokalne zmiany lub wymaga naprawy przed publikacją.",
  "error.skill.publishUntracked":
    "{name} zainstalowano przed śledzeniem dokładnych wersji. Zaktualizuj lub napraw tę umiejętność przed publikacją.",
  "error.skill.tooManySkills": "Agent może mieć maksymalnie {limit} umiejętności.",
  "error.skill.ownSkillExists":
    "Ten agent ma już własną umiejętność o nazwie {slug}. Poproś agenta o zmianę nazwy lub usunięcie tej umiejętności, a potem dodaj tę umiejętność ponownie.",
  "error.skill.managedSlug":
    "OpenBot daje każdemu agentowi własną umiejętność {slug}. Nadaj tej umiejętności inną nazwę.",
  "error.skill.templateMarkdownTooLarge": "{name}: SKILL.md jest większy niż 64 KB. Skróć go przed publikacją.",
  "error.skill.localNoRevisions": "Lokalna umiejętność nie ma opublikowanych wersji.",
  "error.skill.localNotFound": "Ta lokalna umiejętność nie istnieje. Sprawdź jej ID na liście lokalnych umiejętności.",
  "error.skill.localRevisionNotFound":
    "Ta lokalna umiejętność nie ma wersji {revision}. Jej najnowsza wersja to {latest}.",
  "error.skill.localRevisionAhead":
    "Wersja {revision} tej umiejętności jeszcze nie istnieje. Jej najnowsza wersja to {latest}. Ustaw expectedRevision na {latest}.",
  "error.skill.localRevisionChanged":
    "Ta umiejętność zmieniła się po wersji {revision}. Jej najnowsza wersja to {latest}. Przeczytaj ją, zanim ją poprawisz.",
  "error.skill.localNameTaken": "Lokalna umiejętność o tej nazwie już istnieje. Zamiast tego ją zmień.",
  "error.skill.localNameClash":
    "Ta nazwa i lokalna umiejętność „{name}” dają tę samą wartość „{slug}”. Aby zmienić tę umiejętność, popraw ją. Aby dodać nową umiejętność, zmień litery łacińskie lub cyfry w tej nazwie.",
  "error.skill.localKeepName": "Nie zmieniaj nazwy umiejętności podczas jej poprawiania.",
  "error.skill.localRelativeFolder": "Użyj względnego folderu umiejętności w bieżącym obszarze roboczym agenta.",
  "error.skill.localSourceOutside": "Źródło umiejętności musi być w obszarze roboczym agenta.",
  "error.skill.localSourceNotFolder": "Źródło umiejętności musi być folderem.",
  "error.skill.localMissingSkillFile": "Folder umiejętności wymaga pliku SKILL.md w katalogu głównym.",
  "error.skill.pathSymlink": "Ścieżki umiejętności nie mogą zawierać dowiązań symbolicznych.",
  "error.skill.folderNotRead": "{provider} nie czyta folderu {folder}. Skopiuj ten folder do {target}.",
  "error.skill.githubLinkInvalid": "Wklej link do repozytorium lub folderu w GitHub.",
  "error.skill.githubNotFound": "OpenBot nie może otworzyć {repository}. Repozytorium jest prywatne albo nie istnieje.",
  "error.skill.githubNoSkills": "W {folder} nie ma pliku SKILL.md.",
  "error.skill.githubUnavailable": "OpenBot nie może teraz odczytać GitHub. Spróbuj ponownie później.",
  "error.skill.githubRateLimited":
    "GitHub ogranicza, jak często OpenBot może go odczytać bez konta. Spróbuj ponownie za godzinę.",
  "error.skill.githubTooLarge": "OpenBot nie może odczytać wszystkich plików {repository}. Repozytorium jest za duże.",
  "error.skill.githubHostTooOld": "Zaktualizuj ten serwer, aby dodawać umiejętności z GitHub.",
  "error.skill.publishGithub": "{name} pochodzi z GitHub. Możesz publikować tylko umiejętności, które utworzysz.",
} as const satisfies PartialTranslation<typeof source>;

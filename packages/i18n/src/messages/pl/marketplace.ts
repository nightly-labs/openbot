import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/marketplace";

export const messages = {
  "marketplace.category.coding": "Programowanie",
  "marketplace.category.design": "Projektowanie",
  "marketplace.category.dataAnalytics": "Dane i analityka",
  "marketplace.category.documents": "Dokumenty",
  "marketplace.category.productivity": "Produktywność",
  "marketplace.category.research": "Badania",
  "marketplace.category.automation": "Automatyzacja",
  "marketplace.category.other": "Inne",
  "marketplace.loadFailed": "Nie udało się wczytać Marketplace.",
  "marketplace.loading.skills": "Wczytywanie umiejętności",
  "marketplace.loading.agents": "Wczytywanie agentów",
  "marketplace.noMatch.skills": "Żadna umiejętność nie pasuje do wyszukiwania.",
  "marketplace.noMatch.agents": "Żaden agent nie pasuje do wyszukiwania.",
  "marketplace.loadMore": "Wczytaj więcej",
  "marketplace.version": "Wersja {version}",
  "marketplace.title": "Marketplace",
  "marketplace.kinds": "Typy zawartości Marketplace",
  "marketplace.tab.agents": "Agenci",
  "marketplace.tab.skills": "Umiejętności",
  "marketplace.description.apps": "Połącz narzędzia i usługi, z którymi pracują Twoi agenci.",
  "marketplace.description.agents": "Gotowi agenci z własnymi instrukcjami i umiejętnościami.",
  "marketplace.description.skills": "Instrukcje, które uczą agenta zadania lub narzędzia.",
  "marketplace.plugins.missing": "Tej wtyczki nie ma w katalogu OpenBot.",
  "marketplace.agents.loadingDetail": "Wczytywanie szczegółów agenta…",
  "marketplace.agents.skills": "Umiejętności",
  "marketplace.agents.routines": "Rutyny",
  "marketplace.agents.routineInactive": "Nieaktywna",
  "marketplace.agents.by": "autor: {name}",
  "marketplace.agents.routineCount": {
    one: "{count} rutyna",
    few: "{count} rutyny",
    many: "{count} rutyn",
    other: "{count} rutyny",
  },
  "marketplace.agents.yours": "Twoi agenci",
  "marketplace.agents.all": "Wszyscy agenci",
  "marketplace.agents.missing": "Tego agenta nie ma w Marketplace.",
  "marketplace.agents.trust.reviewed":
    "Utworzony przez innego użytkownika OpenBot. OpenBot sprawdził go przed publikacją.",
  "marketplace.agents.trust.reviewedBeforeAdd":
    "Utworzony przez innego użytkownika OpenBot. OpenBot sprawdził go przed publikacją. Po dodaniu może działać w Twoim imieniu.",
  "marketplace.agents.trust.pending": "Udostępniony przez autora, zanim OpenBot go sprawdził.",
  "marketplace.agents.trust.pendingBeforeAdd":
    "Udostępniony przez autora, zanim OpenBot go sprawdził. Po dodaniu może działać w Twoim imieniu.",
  "marketplace.agents.source.pending": "Jeszcze niesprawdzony",
  "marketplace.skill.loading": "Wczytywanie umiejętności",
  "marketplace.try.readFailed": "OpenBot nie mógł odczytać umiejętności tego agenta. Spróbuj ponownie.",
  "marketplace.try.enable": "Włącz tę umiejętność w ustawieniach agenta, aby ją wypróbować.",
  "marketplace.try.repair": "Napraw tę umiejętność w ustawieniach agenta, aby ją wypróbować.",
  "marketplace.try.update": "Zaktualizuj tę umiejętność, aby wypróbować tę wersję.",
  "marketplace.try.composerUnavailable": "Pole wiadomości agenta jest niedostępne.",
  "marketplace.open": "Otwórz: {name}",
  "marketplace.tab.apps": "Aplikacje",
  "marketplace.crumbs.label": "Lokalizacja",
  "marketplace.search.label": "Szukaj w Marketplace",
  "marketplace.search.placeholder": "Szukaj",
  "marketplace.installs": {
    one: "{installs} instalacja",
    few: "{installs} instalacje",
    many: "{installs} instalacji",
    other: "{installs} instalacji",
  },
  "marketplace.filter.clear": "Wyczyść filtry",
  "marketplace.noMatch.apps": "Żadna aplikacja nie pasuje do wyszukiwania.",
  "marketplace.noMatch.filters": "Nic nie pasuje do filtrów.",
  "marketplace.noMatch.showAgents": {
    one: "Pokaż {count} agenta",
    few: "Pokaż {count} agentów",
    many: "Pokaż {count} agentów",
    other: "Pokaż {count} agenta",
  },
  "marketplace.noMatch.showApps": {
    one: "Pokaż {count} aplikację",
    few: "Pokaż {count} aplikacje",
    many: "Pokaż {count} aplikacji",
    other: "Pokaż {count} aplikacji",
  },
  "marketplace.noMatch.showSkills": {
    one: "Pokaż {count} umiejętność",
    few: "Pokaż {count} umiejętności",
    many: "Pokaż {count} umiejętności",
    other: "Pokaż {count} umiejętności",
  },
  "marketplace.empty.agents": "W Marketplace nie ma jeszcze agentów.",
  "marketplace.empty.apps": "W Marketplace nie ma jeszcze aplikacji.",
  "marketplace.empty.skills": "W Marketplace nie ma jeszcze umiejętności.",
  "marketplace.properties.creator": "Twórca",
  "marketplace.properties.category": "Kategoria",
  "marketplace.properties.version": "Wersja",
  "marketplace.properties.updated": "Zaktualizowano",
  "marketplace.properties.installs": "Instalacje",
  "marketplace.agent.add": "Dodaj",
  "marketplace.agent.addNamed": "Dodaj: {name}",
  "marketplace.agent.addAgent": "Dodaj agenta",
  "marketplace.agent.added": "Dodano",
  "marketplace.agent.updateAvailable": "Dostępna aktualizacja",
  "marketplace.agent.update": "Zaktualizuj",
  "marketplace.agent.openChat": "Otwórz czat",
  "marketplace.app.connect": "Połącz",
  "marketplace.app.reconnect": "Połącz ponownie",
  "marketplace.app.connectNamed": "Połącz: {name}",
  "marketplace.app.reconnectNamed": "Połącz ponownie: {name}",
  "marketplace.app.connected": "Połączono",
  "marketplace.app.attention": "Wymaga uwagi",
  "marketplace.app.partialTitle": "{name} nie jest kompletny",
  "marketplace.app.partialDescription":
    "Niektóre aplikacje lub umiejętności nie są zainstalowane. Ponowne połączenie je zainstaluje.",
  "marketplace.app.pausedTitle": "{name} jest wyłączona",
  "marketplace.app.pausedDescription": "Agenci nie dostają narzędzi {name}. Ponowne połączenie ją włączy.",
  "marketplace.app.notConnected": "Nie połączono",
  "marketplace.app.paused": "Wstrzymano",
  "marketplace.app.custom": "Serwer MCP",
  "marketplace.app.githubTagline": "Repozytoria, zgłoszenia i pull requesty",
  "marketplace.app.onePasswordTagline": "Loguj się do witryn danymi logowania, które udostępniasz",
  "marketplace.app.slackTagline": "Wzmianki i wiadomości bezpośrednie w Slacku",
  "marketplace.app.discordTagline": "Wzmianki i wiadomości bezpośrednie na Discordzie",
  "marketplace.app.telegramTagline": "Grupy i czaty prywatne w Telegramie",
  "marketplace.app.whatsappTagline": "Własny czat i dozwolone osoby w WhatsApp",
  "marketplace.app.bitwardenTagline": "Loguj się do witryn danymi logowania z udostępnionego folderu",
  "marketplace.app.protonPassTagline": "Loguj się do witryn danymi logowania z udostępnionego sejfu",
  "marketplace.xApp.title": "X",
  "marketplace.xApp.tagline": "Odpowiedz na wpis na X, oznaczając @openbot_, a agent wykona pracę",
  "marketplace.xApp.description":
    "X dodaje do tego serwera jednego agenta, który też nazywa się X. Na X odpowiedz na dowolny wpis i oznacz @openbot_, pisząc, czego chcesz: streszczenia, tłumaczenia, szkicu odpowiedzi, zapisania notatki lub ustawienia przypomnienia. Rozszerzenie OpenBot dla Chrome odczytuje wpis i wysyła go do agenta X, a X publikuje Twoją odpowiedź jak zwykle. Odpowiedź czeka na czacie X w OpenBot. Agent X nigdy nie publikuje wpisów, nie daje polubień, nikogo nie obserwuje i nie wysyła wiadomości na X.",
  "marketplace.xApp.developer": "OpenBot",
  "marketplace.xApp.notSetUp": "Nieskonfigurowany",
  "marketplace.xApp.setUp": "Skonfiguruj",
  "marketplace.xApp.howTitle": "Jak to działa",
  "marketplace.xApp.howReplyTitle": "Odpowiedz na X.",
  "marketplace.xApp.howReply":
    "Odpowiedz na dowolny wpis i oznacz @openbot_, pisząc, czego chcesz, na przykład „@openbot_ streść to”.",
  "marketplace.xApp.howSendTitle": "Rozszerzenie go wysyła.",
  "marketplace.xApp.howSend":
    "OpenBot dla Chrome odczytuje wpis i wpisy nad nim, a potem wysyła je do agenta X. X publikuje Twoją odpowiedź jak zwykle.",
  "marketplace.xApp.howWorkTitle": "X wykonuje pracę.",
  "marketplace.xApp.howWork": "Odpowiedź czeka na czacie X w OpenBot. Na X nie pojawia się nic od OpenBot.",
  "marketplace.xApp.agentTitle": "Agent",
  "marketplace.xApp.agentDescription": "X odpowiada na każdy wpis wysłany z X na własnym czacie.",
  "marketplace.xApp.extensionTitle": "W Chrome",
  "marketplace.xApp.extensionDescription": "X działa tylko przez rozszerzenie OpenBot dla Chrome.",
  "marketplace.xApp.extensionName": "OpenBot dla Chrome",
  "marketplace.xApp.extensionNote":
    "Otwórz jego panel boczny i zaloguj się do tego serwera. Odczytuje wpis tylko wtedy, gdy odpowiadasz z @openbot_.",
  "marketplace.xApp.getExtension": "Pobierz rozszerzenie",
  "marketplace.xApp.stepExtension": "Rozszerzenie",
  "marketplace.xApp.stepAgent": "Agent",
  "marketplace.xApp.next": "Dalej",
  "marketplace.xApp.extensionStepTitle": "Dodaj OpenBot do Chrome",
  "marketplace.xApp.extensionStepDescription":
    "Rozszerzenie odczytuje wpis na X, gdy odpowiadasz z @openbot_, i wysyła go do tego serwera.",
  "marketplace.xApp.extensionStepStore": "Otwórz stronę OpenBot w Chrome Web Store",
  "marketplace.xApp.extensionStepAdd": "Kliknij „Dodaj do Chrome”",
  "marketplace.xApp.extensionStepSignIn": "Otwórz panel boczny OpenBot i zaloguj się do tego serwera",
  "marketplace.xApp.agentStepTitle": "Dodaj agenta X",
  "marketplace.xApp.agentStepDescription": "X otrzymuje wpisy wysłane z X. OpenBot doda go do tego serwera.",
  "marketplace.xApp.agentDoesReceive": "Otrzymuje każdy wpis, na który odpowiesz na X z @openbot_",
  "marketplace.xApp.agentDoesWork":
    "Streszcza, tłumaczy, szkicuje odpowiedzi, zapisuje notatki i ustawia przypomnienia",
  "marketplace.xApp.agentDoesNoPost": "Nigdy nie publikuje na X: odpowiedź czeka na jego czacie",
  "marketplace.xApp.addAgent": "Dodaj agenta",
  "marketplace.xApp.doneTitle": "X jest gotowy",
  "marketplace.xApp.doneDescription": "Odpowiedz na wpis na X i oznacz @openbot_. Odpowiedź czeka na czacie X.",
  "marketplace.app.onePasswordCategory": "Zarządzanie logowaniem i danymi uwierzytelniającymi",
  "marketplace.app.yourApps": "Twoje aplikacje",
  "marketplace.app.off": "Wyłączona",
  "marketplace.app.addCustom": "Dodaj własną",
  "marketplace.app.server": "Serwer",
  "marketplace.app.command": "Polecenie",
  "marketplace.app.address": "Adres",
  "marketplace.app.disconnect.title": "Odłącz {name}",
  "marketplace.app.disconnect.description":
    "Usuń aplikację {name} i jej umiejętności z tego komputera. Możesz później połączyć ją ponownie.",
  "marketplace.app.disconnect.action": "Rozłącz",
  "marketplace.app.remove.title": "Usuń serwer",
  "marketplace.app.remove.description":
    "Twoi agenci nie będą już mogli używać tego serwera. Jego ustawienia zostaną usunięte.",
  "marketplace.app.remove.action": "Usuń",
  "marketplace.app.remove.confirmTitle": "Usunąć: {name}?",
  "marketplace.app.remove.keep": "Zachowaj",
  "marketplace.app.replace.title": "Zastąpić {server}?",
  "marketplace.app.replace.description":
    "Masz już serwer o nazwie {server}, ale to nie jest {name}. Zastąpić go aplikacją {name}? Jego adres i zapisane klucze zostaną usunięte.",
  "marketplace.app.replace.action": "Zastąp",
  "marketplace.app.connection": "Połączenie",
  "marketplace.app.access.use": "Może używać",
  "marketplace.app.access.noAgents": "Brak agentów",
  "marketplace.app.access.agentsOf": "Agenci, którzy mogą używać {name}",
  "marketplace.app.access.chooseAgents": "{name}: {summary}. Wybierz agentów",
  "marketplace.app.access.level": "Dostęp roli {role} do {name}",
  "marketplace.app.setup.account": "Zaloguj się w przeglądarce na konto {name}.",
  "marketplace.app.setup.key": "Wymaga klucza API z konta {name}.",
  "marketplace.app.setup.keySaved": "{field} – zapisano na: {host}.",
  "marketplace.app.account.removeDescription": "OpenBot usunie dane logowania tego konta – miejsce: {host}.",
  "marketplace.app.setup.desktop": "Działa w aplikacji desktopowej {name} pod adresem {address}.",
  "marketplace.app.setup.desktopConnected": "Połączono z {address}.",
  "marketplace.app.setup.open": "Nie wymaga logowania ani klucza.",
  "marketplace.app.blocked.update":
    "{host} ma starszą wersję OpenBot, która nie może łączyć aplikacji. Zaktualizuj OpenBot na {host} albo poproś właściciela o aktualizację.",
  "marketplace.app.blocked.member":
    "Tylko właściciel lub administrator {host} może tam łączyć aplikacje. Poproś jednego z nich o połączenie {name} albo o aktualizację OpenBot na {host}, aby członkowie mogli łączyć aplikacje.",
  "marketplace.app.blocked.mac": "{name} działa tylko na Macu, na którym działa OpenBot.",
  "marketplace.app.connectAgain": "Połącz ponownie",
  "marketplace.app.automation.askOnInstall": "Poproś macOS o dostęp przy instalacji",
  "marketplace.app.automation.title": "Dostęp do aplikacji Apple",
  "marketplace.app.automation.description":
    "macOS pokazuje jedno pytanie dla każdej aplikacji. Zamknięta aplikacja otwiera się na chwilę, a potem się zamyka.",
  "marketplace.app.automation.request": "Poproś o dostęp",
  "marketplace.app.automation.allowed": "OpenBot może teraz sterować wszystkimi aplikacjami Apple.",
  "marketplace.app.automation.refused":
    "macOS nie dał dostępu do: {apps}. Zezwól OpenBot w Ustawienia systemowe › Prywatność i ochrona › Automatyzacja.",
  "marketplace.app.automation.failed": "OpenBot nie mógł zapytać macOS o: {apps}. Spróbuj ponownie.",
  "marketplace.app.automation.app.calendar": "Kalendarz",
  "marketplace.app.automation.app.contacts": "Kontakty",
  "marketplace.app.automation.app.mail": "Mail",
  "marketplace.app.automation.app.notes": "Notatki",
  "marketplace.app.automation.app.reminders": "Przypomnienia",
  "marketplace.app.automation.app.messages": "Wiadomości",
  "marketplace.app.automation.app.safari": "Safari",
  "marketplace.app.signInTitle": "Zaloguj się ponownie do {name}",
  "marketplace.app.signInDescription":
    "Aplikacja {name} odrzuciła zapisane logowanie. Agenci nie mogą jej używać, dopóki nie zalogujesz się ponownie.",
  "marketplace.plugin.aave.tagline": "Dane i transakcje Aave",
  "marketplace.plugin.aave.description":
    "Aave pozwala przeglądać aktywne rynki Aave V3 i V4, sprawdzać pozycje portfela i zarządzanie DAO, symulować operacje pożyczkowe oraz przygotowywać transakcje bez powierzania środków. Każda transakcja jest zwracana bez podpisu: wtyczka odczytuje rynki i zapisuje wywołanie, a portfel pozostaje u użytkownika.",
  "marketplace.plugin.aave.app":
    "Aktywne rynki V3 i V4, pozycje portfela, zarządzanie DAO i przygotowane transakcje przez jeden serwer MCP.",
  "marketplace.plugin.aave.prompt.stablecoinYield": "Gdzie w Aave mogę teraz najwięcej zarobić na stablecoinach?",
  "marketplace.plugin.aave.prompt.usdcRates": "Co teraz płaci więcej za USDC: Aave V3 czy V4 na Ethereum?",
  "marketplace.plugin.aave.prompt.healthFactor":
    "Jaki jest współczynnik zdrowia 0x0a42b2f3a0d54157dbd7cc346335a4f1909fc02c i jak daleko jest do likwidacji?",
  "marketplace.plugin.canva.tagline": "Projekty, zasoby i eksport",
  "marketplace.plugin.canva.description":
    "Canva pozwala tworzyć i edytować projekty słowami, przeszukiwać własną bibliotekę projektów, przesyłać i porządkować zasoby, eksportować w formacie potrzebnym dla danego kanału i zostawiać komentarze przy pracy. Każdy użytkownik loguje się na własne konto Canva, a agent może robić to, co to konto.",
  "marketplace.plugin.canva.app":
    "Tworzenie i edycja projektów, wyszukiwanie w bibliotece, zarządzanie zasobami i marką, eksport oraz komentarze przez jeden serwer MCP.",
  "marketplace.plugin.canva.prompt.recentDesign": "Pokaż mój ostatnio edytowany projekt w Canva.",
  "marketplace.plugin.canva.prompt.socialResize":
    "Zmień rozmiar mojego plakatu premierowego dla Instagrama i wyeksportuj oba jako PNG.",
  "marketplace.plugin.canva.prompt.deckFromNotes":
    "Zamień te informacje o wydaniu w sześcioslajdową prezentację w Canva.",
  "marketplace.plugin.linear.tagline": "Zgłoszenia i porządkowanie projektów",
  "marketplace.plugin.linear.description":
    "Linear pozwala agentom wyświetlać przypisane zgłoszenia, porządkować backlog, aktualizować statusy i tworzyć szkice nowych zgłoszeń w obszarze roboczym zalogowanego konta. Każdy użytkownik loguje się na własne konto Linear przez przeglądarkę.",
  "marketplace.plugin.linear.app":
    "Wyszukiwanie zgłoszeń, porządkowanie, aktualizacje statusów i tworzenie zgłoszeń przez serwer MCP Linear z logowaniem w przeglądarce.",
  "marketplace.plugin.linear.prompt.myWeek": "Co mam przypisane w tym tygodniu?",
  "marketplace.plugin.linear.prompt.backlog":
    "Uporządkuj backlog: co jest nieaktualne, zablokowane lub nie ma właściciela?",
  "marketplace.plugin.linear.prompt.newIssue":
    "Utwórz zgłoszenie dotyczące awarii w kolejce synchronizacji z krokami odtworzenia.",
  "marketplace.plugin.notion.tagline": "Dokumenty i baza wiedzy",
  "marketplace.plugin.notion.description":
    "Notion pozwala agentom czytać i zapisywać strony, przeszukiwać obszar roboczy oraz trzymać notatki ze spotkań i specyfikacje tam, gdzie zespół już pracuje. Każdy użytkownik loguje się na własne konto Notion przez przeglądarkę.",
  "marketplace.plugin.notion.app":
    "Wyszukiwanie, czytanie i zapisywanie stron oraz nawigacja po obszarze roboczym przez serwer MCP Notion z logowaniem w przeglądarce.",
  "marketplace.plugin.notion.prompt.findSpec": "Znajdź aktualną specyfikację premiery i podsumuj otwarte pytania.",
  "marketplace.plugin.notion.prompt.meetingNotes":
    "Zamień te punkty w uporządkowaną notatkę ze spotkania w przestrzeni mojego zespołu.",
  "marketplace.plugin.notion.prompt.updateDoc": "Zaktualizuj dokument wdrożeniowy o nową listę kontrolną wydania.",
  "marketplace.plugin.cobrain.tagline": "Wspólna pamięć dla twoich agentów AI",
  "marketplace.plugin.cobrain.description":
    "Cobrain to pamięć w Markdownie, którą może czytać i zapisywać każda podłączona AI. Agenci przed pracą wczytują kontekst klienta lub projektu, przeszukują wcześniejsze notatki i decyzje oraz zapisują to, czego się nauczą, aby następna rozmowa zaczynała się tam, gdzie skończyła się poprzednia. Każdy użytkownik loguje się na własne konto Cobrain.",
  "marketplace.plugin.cobrain.app":
    "Czytanie, wyszukiwanie i zapisywanie notatek w twoim mózgu Cobrain przez jeden serwer MCP.",
  "marketplace.plugin.cobrain.prompt.startSession": "Wczytaj mój kontekst Cobrain dla tego projektu, zanim zaczniemy.",
  "marketplace.plugin.cobrain.prompt.searchDecision":
    "Wyszukaj w moich notatkach Cobrain, co ustaliliśmy w sprawie cen.",
  "marketplace.plugin.cobrain.prompt.saveNote": "Zapisz w Cobrain notatkę o tym, co dziś zrobiliśmy i co zostało.",
  "marketplace.plugin.honcho.tagline": "Twoja pamięć we wszystkich narzędziach AI",
  "marketplace.plugin.honcho.description":
    "Honcho od Plastic Labs daje agentom długotrwałą pamięć o tobie, którą mogą dzielić inne połączone narzędzia AI. Agenci zapisują to, czego się dowiedzą, a Honcho wyciąga z tego wnioski i buduje model twoich preferencji, celów i sposobu pracy. Agenci zadają mu pytania, zanim zaczną. Agenci OpenBot mają też własną pamięć; Honcho to pamięć, która idzie za tobą do innych narzędzi. Wiadomości zapisane przez agentów trafiają na twoje konto Honcho.",
  "marketplace.plugin.honcho.app":
    "Zapisywanie i odpytywanie długotrwałej pamięci w przestrzeniach roboczych Honcho przez jeden serwer MCP.",
  "marketplace.plugin.honcho.prompt.recall": "Zanim zaczniemy, zapytaj Honcho, co wie o tym, jak lubię pracować.",
  "marketplace.plugin.honcho.prompt.save": "Zapisz w Honcho decyzje z tego wątku.",
  "marketplace.plugin.honcho.prompt.preferences": "Co Honcho mówi o moim stylu pisania? Użyj tego w tym szkicu.",
  "marketplace.plugin.honcho.hint.apiKey": "Utwórz klucz na app.honcho.dev.",
  "marketplace.plugin.hindsight.tagline": "Pamięć, która uczy się z czasem",
  "marketplace.plugin.hindsight.description":
    "Hindsight od Vectorize daje agentom długotrwałą pamięć w Hindsight Cloud. Agenci zapamiętują fakty i zdarzenia, przywołują je według znaczenia, czasu i obiektu oraz analizują je, aby tworzyć modele mentalne. Wspomnienia są przechowywane w bankach, a agenci mogą utworzyć bank dla każdego projektu lub osoby. Agenci OpenBot mają też własną pamięć; Hindsight to pamięć, którą mogą dzielić inne połączone narzędzia AI. To, co agenci zapamiętają, trafia na twoje konto Hindsight Cloud.",
  "marketplace.plugin.hindsight.app":
    "Zapamiętywanie, przywoływanie i analiza wspomnień w bankach Hindsight Cloud przez jeden serwer MCP.",
  "marketplace.plugin.hindsight.prompt.recall": "Zanim zaczniemy, przywołaj z Hindsight, co wiemy o tym projekcie.",
  "marketplace.plugin.hindsight.prompt.retain": "Zapamiętaj w Hindsight decyzje i otwarte pytania z tego wątku.",
  "marketplace.plugin.hindsight.prompt.reflect":
    "Przeanalizuj moje wspomnienia w Hindsight: jakie wzorce widzisz w mojej pracy z ostatniego miesiąca?",
  "marketplace.plugin.hindsight.hint.apiKey": "Utwórz klucz na stronie Connect w Hindsight Cloud.",
  "marketplace.plugin.figma.tagline": "Projekty i prototypy",
  "marketplace.plugin.figma.description":
    "Figma pozwala agentom czytać pliki projektów, sprawdzać komponenty, style i zmienne oraz przekazywać specyfikacje produkcyjne inżynierom. Łączy się z serwerem MCP w aplikacji desktopowej Figma na tym komputerze. Serwer może tylko czytać projekty; obsługa zapisu jest w przygotowaniu.",
  "marketplace.plugin.figma.app":
    "Kontekst projektu, metadane, zmienne i zrzuty ekranu przez serwer MCP w aplikacji desktopowej Figma. Na razie tylko do odczytu.",
  "marketplace.plugin.figma.prompt.handoff": "Przekaż plik procesu płatności: wypisz ekrany, komponenty i style.",
  "marketplace.plugin.figma.prompt.audit": "Sprawdź ten plik pod kątem niespójnych odstępów i kolorów.",
  "marketplace.plugin.figma.prompt.assets": "Wyeksportuj ikony marketingowe w 2x do pakietu aplikacji.",
  "marketplace.plugin.paper.tagline": "Płótno projektowe oparte na HTML i CSS",
  "marketplace.plugin.paper.description":
    "Paper pozwala agentom czytać i zapisywać plik projektu otwarty w Paper Desktop: sprawdzać plansze, zaznaczenia, obliczone style, JSX i tokeny oraz tworzyć lub zmieniać ramki, tekst i style. Zainstaluj Paper Desktop, otwórz go raz i otwórz plik przed rozpoczęciem. OpenBot uruchamia Paper CLI instalowane przez Paper Desktop. Paper nie wymaga klucza. Narzędzia zapisu zmieniają otwarty plik, więc sprawdź każdy zapis, zanim go zatwierdzisz.",
  "marketplace.plugin.paper.app":
    "Czyta i zapisuje otwarty plik Paper Desktop przez lokalny serwer MCP przekazywany przez Paper CLI. Wymaga Paper Desktop z otwartym plikiem.",
  "marketplace.plugin.paper.prompt.implement":
    "Zaimplementuj zaznaczoną ramkę Paper w tym kodzie zgodnie z naszymi konwencjami.",
  "marketplace.plugin.paper.prompt.codeToDesign":
    "Użyj stylów z tego repozytorium i zaprojektuj stronę ustawień w Paper.",
  "marketplace.plugin.paper.prompt.tokens":
    "Wypisz tokeny projektu z otwartego pliku Paper i porównaj je z naszym motywem.",
  "marketplace.plugin.higgsfield.tagline": "Obrazy, wideo i audio z AI",
  "marketplace.plugin.higgsfield.description":
    "Higgsfield pozwala agentom generować obrazy, wideo, postacie i audio modelami Higgsfield, takimi jak Seedance, Kling, Veo i MiniMax Hailuo, sprawdzać saldo kredytów i przeglądać Asset Library. Wyniki są zapisywane w Assets Higgsfield użytkownika. Każdy użytkownik loguje się do własnego konta Higgsfield w przeglądarce. Każde generowanie zużywa kredyty tego konta według standardowych stawek, także w planie bez limitu.",
  "marketplace.plugin.higgsfield.app":
    "Generowanie obrazów, wideo i audio, postacie, kredyty i zasoby przez serwer MCP Higgsfield z logowaniem w przeglądarce.",
  "marketplace.plugin.higgsfield.prompt.credits": "Ile mam kredytów w Higgsfield?",
  "marketplace.plugin.higgsfield.prompt.productShot":
    "Zrób w Higgsfield zdjęcie produktowe ceramicznego kubka na drewnianym stole.",
  "marketplace.plugin.higgsfield.prompt.clip": "Zrób w Higgsfield 5-sekundowe wideo fal o zachodzie słońca.",
  "marketplace.plugin.sunra.tagline": "Obrazy, wideo, audio i 3D z AI",
  "marketplace.plugin.sunra.description":
    "Sunra pozwala agentom tworzyć obrazy, wideo, audio i modele 3D modelami takimi jak GPT Image, Nano Banana, Seedream, FLUX, Seedance, Kling i Veo, sprawdzać saldo kredytów i pobierać wyniki. Wyniki trafiają do projektu na koncie Sunra użytkownika. Każdy użytkownik loguje się do własnego konta Sunra w przeglądarce. Sunra najpierw podaje koszt każdego generowania, a kredyty tego konta zużywa dopiero po potwierdzeniu.",
  "marketplace.plugin.sunra.app":
    "Generowanie obrazów, wideo, audio i 3D, kredyty i wyniki przez serwer MCP Sunra z logowaniem w przeglądarce.",
  "marketplace.plugin.sunra.prompt.balance": "Ile mam kredytów w Sunra?",
  "marketplace.plugin.sunra.prompt.poster": "Zrób w Sunra plakat nocnego targu w deszczu, w formacie pionowym.",
  "marketplace.plugin.sunra.prompt.clip":
    "Zrób w Sunra 5-sekundowe wideo papierowej łódki na rzece. Najpierw podaj mi koszt.",
  "marketplace.plugin.elevenlabs.tagline": "Mowa, głosy i agenci głosowi",
  "marketplace.plugin.elevenlabs.description":
    "ElevenLabs pozwala agentom zamieniać tekst na mowę, pracować z głosami oraz tworzyć, testować i przeglądać agentów głosowych ElevenLabs i ich rozmowy. Wygenerowane audio wraca jako krótko ważny link do pobrania. Każdy użytkownik loguje się do własnego konta ElevenLabs w przeglądarce, a każde generowanie zużywa kredyty tego konta.",
  "marketplace.plugin.elevenlabs.app":
    "Zamiana tekstu na mowę, głosy i zarządzanie agentami głosowymi przez serwer MCP ElevenLabs z logowaniem w przeglądarce.",
  "marketplace.plugin.elevenlabs.prompt.speech":
    "Przeczytaj ten akapit spokojnym głosem ElevenLabs i daj mi plik audio.",
  "marketplace.plugin.elevenlabs.prompt.agents":
    "Wypisz moich agentów głosowych ElevenLabs i głos, którego używa każdy z nich.",
  "marketplace.plugin.elevenlabs.prompt.conversations":
    "Podsumuj ostatnie dziesięć rozmów mojego agenta głosowego wsparcia.",
  "marketplace.plugin.appleApps.tagline": "Mail, Kalendarz i więcej na Twoim Macu",
  "marketplace.plugin.appleApps.description":
    "Apple apps pozwala agentom korzystać z aplikacji Mail, Kalendarz, Kontakty, Przypomnienia, Notatki, Wiadomości i Safari na tym Macu. Działa tylko w macOS. OpenBot uruchamia mcp-icloud, serwer społeczności, którego nie tworzy Apple ani OpenBot. Serwer steruje aplikacjami przez AppleScript na tym komputerze i nie wymaga konta ani klucza. Podczas instalacji OpenBot może od razu poprosić macOS o dostęp do wszystkich tych aplikacji, z jednym pytaniem dla każdej. Jeśli tego nie zrobisz, macOS zapyta, gdy agent po raz pierwszy użyje aplikacji. Aby zmienić to później, otwórz Ustawienia systemowe › Prywatność i ochrona › Automatyzacja. Agenci mogą wysyłać e-maile i wiadomości iMessage oraz zmieniać lub usuwać wydarzenia, kontakty i przypomnienia, więc sprawdź każdy zapis, zanim go zatwierdzisz. To, co odczytują narzędzia, na przykład treść e-maili, trafia do dostawcy modelu agenta.",
  "marketplace.plugin.appleApps.app":
    "Mail, Kalendarz, Kontakty, Przypomnienia, Notatki, Wiadomości i Safari przez lokalny serwer mcp-icloud. Wymaga macOS i dostępu w Automatyzacji.",
  "marketplace.plugin.appleApps.prompt.unread": "Podsumuj moje dzisiejsze nieprzeczytane e-maile w Apple Mail.",
  "marketplace.plugin.appleApps.prompt.today": "Co mam w Kalendarzu Apple dziś i jutro?",
  "marketplace.plugin.appleApps.prompt.schedule":
    "Znajdź najnowszy e-mail o spotkaniu projektowym i dodaj to spotkanie do mojego kalendarza.",
  "marketplace.plugin.sentry.tagline": "Błędy i analiza awarii",
  "marketplace.plugin.sentry.description":
    "Sentry pozwala agentom przeszukiwać ostatnie błędy, sprawdzać ślady stosu i dotknięte wydania oraz podsumowywać, co się zepsuło po wdrożeniu. Każdy użytkownik loguje się na własne konto Sentry przez przeglądarkę.",
  "marketplace.plugin.sentry.app":
    "Wyszukiwanie błędów, sprawdzanie zgłoszeń i kondycja wydań przez serwer MCP Sentry z logowaniem w przeglądarce.",
  "marketplace.plugin.sentry.prompt.newErrors": "Jakie nowe błędy pojawiły się od wczorajszego wdrożenia?",
  "marketplace.plugin.sentry.prompt.topCrash":
    "Wyjaśnij najczęstszą awarię w projekcie mobilnym i jej prawdopodobną przyczynę.",
  "marketplace.plugin.sentry.prompt.releaseHealth": "Jaka jest kondycja bieżącego wydania w porównaniu z poprzednim?",
  "marketplace.plugin.gitlab.tagline": "Zgłoszenia, merge requesty i pipeline'y",
  "marketplace.plugin.gitlab.description":
    "GitLab pozwala agentom wyszukiwać projekty, czytać i tworzyć zgłoszenia, przeglądać i aktualizować merge requesty, czytać pliki i commity w repozytorium oraz sprawdzać pipeline'y i zadania CI na GitLab.com. Każdy użytkownik loguje się na własne konto GitLab przez przeglądarkę. Agenci mają te same uprawnienia co użytkownik: mogą wypychać commity, zmieniać zgłoszenia i merge requesty oraz je scalać. Dla GitLaba na własnym serwerze dodaj w ustawieniach serwerów MCP serwer z adresem GitLaba i końcówką /api/v4/mcp, a potem zaloguj się tam.",
  "marketplace.plugin.gitlab.app":
    "Projekty, zgłoszenia, merge requesty, repozytoria i pipeline'y CI przez serwer MCP GitLaba z logowaniem w przeglądarce.",
  "marketplace.plugin.gitlab.prompt.reviewQueue": "Które merge requesty czekają na mój przegląd?",
  "marketplace.plugin.gitlab.prompt.failedPipeline": "Dlaczego ostatni pipeline na domyślnej gałęzi się nie powiódł?",
  "marketplace.plugin.gitlab.prompt.newIssue":
    "Utwórz zgłoszenie dotyczące awarii w kolejce synchronizacji z krokami odtworzenia.",
  "marketplace.plugin.vercel.tagline": "Wdrożenia, logi budowania i projekty",
  "marketplace.plugin.vercel.description":
    "Vercel pozwala agentom wyświetlać projekty i ostatnie wdrożenia, czytać logi budowania i działania oraz ustalać, dlaczego budowanie się nie powiodło. Każdy użytkownik loguje się na własne konto Vercel przez przeglądarkę i wybiera zespoły, których mogą używać agenci. W tych zespołach agenci mają takie same uprawnienia jak konto użytkownika. Mogą też zmieniać zmienne środowiskowe, domeny, rekordy DNS i wdrożenia oraz kupować domeny.",
  "marketplace.plugin.vercel.app":
    "Projekty, wdrożenia, logi budowania i logi działania przez serwer MCP Vercel z logowaniem w przeglądarce.",
  "marketplace.plugin.vercel.prompt.failedBuild": "Dlaczego ostatnie wdrożenie produkcyjne się nie powiodło?",
  "marketplace.plugin.vercel.prompt.recentDeployments": "Wypisz dzisiejsze wdrożenia i ich status.",
  "marketplace.plugin.vercel.prompt.runtimeErrors": "Które ścieżki miały błędy działania w ostatniej godzinie?",
  "marketplace.plugin.cloudflare.tagline": "Workers, DNS, magazyn i logi",
  "marketplace.plugin.cloudflare.description":
    "Cloudflare pozwala agentom wyświetlać Workers, rekordy DNS, R2, D1 i KV oraz zarządzać nimi przez API Cloudflare, odpytywać logi Workers i przeszukiwać dokumentację Cloudflare. Każdy użytkownik loguje się na własne konto Cloudflare przez przeglądarkę. Na stronie zgody Cloudflare wybierz Read only: przy domyślnej opcji Minimal agenci nie widzą Workers, logów ani rekordów DNS. Z uprawnieniami do zapisu agenci mogą wdrażać i usuwać Workers, zmieniać rekordy DNS i zmieniać inne ustawienia konta.",
  "marketplace.plugin.cloudflare.app":
    "Workers, DNS, magazyn i logi przez serwer MCP API Cloudflare z logowaniem w przeglądarce.",
  "marketplace.plugin.cloudflare.prompt.workers": "Które Workers są wdrożone na moim koncie Cloudflare?",
  "marketplace.plugin.cloudflare.prompt.errors": "Które Cloudflare Workers zapisały błędy w ostatniej godzinie?",
  "marketplace.plugin.cloudflare.prompt.dns": "Wyświetl rekordy DNS każdej strefy na moim koncie Cloudflare.",
  "marketplace.plugin.supabase.tagline": "Bazy danych, logi i edge functions",
  "marketplace.plugin.supabase.description":
    "Supabase pozwala agentom wyświetlać projekty, uruchamiać SQL, czytać schematy tabel i logi, sprawdzać zalecenia advisors dotyczące bezpieczeństwa i wydajności, zarządzać edge functions i gałęziami oraz przeszukiwać dokumentację Supabase. Każdy użytkownik loguje się na własne konto Supabase przez przeglądarkę i wybiera organizację. Agenci mają pełny dostęp: mogą uruchamiać SQL, który zmienia lub usuwa dane, stosować migracje, wdrażać edge functions oraz tworzyć i wstrzymywać projekty.",
  "marketplace.plugin.supabase.app":
    "Bazy danych, logi i edge functions przez serwer MCP Supabase z logowaniem w przeglądarce.",
  "marketplace.plugin.supabase.prompt.projects": "Jakie projekty są w mojej organizacji Supabase?",
  "marketplace.plugin.supabase.prompt.tables": "Wyświetl tabele i kolumny mojej bazy danych Supabase.",
  "marketplace.plugin.supabase.prompt.errors": "Jakie błędy zapisał mój projekt Supabase w ostatniej godzinie?",
  "marketplace.plugin.context7.tagline": "Aktualna dokumentacja bibliotek",
  "marketplace.plugin.context7.description":
    "Context7 pobiera aktualną dokumentację i opisy API bibliotek oraz frameworków, więc odpowiedzi dotyczą wersji, której projekt faktycznie używa. Nie wymaga konta ani klucza.",
  "marketplace.plugin.context7.app":
    "Wyszukiwanie aktualnej dokumentacji bibliotek przez serwer MCP Context7 bez logowania.",
  "marketplace.plugin.context7.prompt.apiCheck": "Jakie jest aktualne API list wirtualizowanych w tym frameworku?",
  "marketplace.plugin.context7.prompt.migrate": "Co zmieniło się między v2 a v3 tego routera?",
  "marketplace.plugin.context7.prompt.example": "Pokaż aktualny przykład przesyłania plików z uwierzytelnianiem.",
  "marketplace.plugin.stripe.tagline": "Płatności i przegląd rozliczeń",
  "marketplace.plugin.stripe.description":
    "Stripe pozwala agentom wyszukiwać płatności, klientów i faktury oraz tworzyć szkice linków płatności na koncie dostępnym dla zalogowanego użytkownika. Każdy użytkownik loguje się na własne konto Stripe przez przeglądarkę.",
  "marketplace.plugin.stripe.app":
    "Wyszukiwanie płatności, klientów i faktur przez serwer MCP Stripe z logowaniem w przeglądarce.",
  "marketplace.plugin.stripe.prompt.payment": "Znajdź tę płatność i wyjaśnij, dlaczego się nie powiodła.",
  "marketplace.plugin.stripe.prompt.customer": "Podsumuj faktury tego klienta i saldo do zapłaty.",
  "marketplace.plugin.stripe.prompt.link": "Utwórz szkic linku płatności dla planu Pro za 49 miesięcznie.",
  "marketplace.plugin.revenuecat.tagline": "Subskrypcje, produkty i paywalle",
  "marketplace.plugin.revenuecat.description":
    "RevenueCat pozwala agentom czytać i zmieniać konfigurację subskrypcji w aplikacji: aplikacje, produkty, uprawnienia (entitlements), oferty, pakiety, paywalle i eksperymenty. Agenci mogą też wyszukiwać klientów i ich zakupy oraz czytać wykresy i metryki. Tajny klucz API RevenueCat trafia do jednego nagłówka Authorization. Klucz daje dostęp do jednego projektu. Z kluczem tylko do odczytu agenci mogą tylko czytać. Z kluczem do zapisu agenci mogą wysyłać produkty do weryfikacji w App Store, przyznawać klientom uprawnienia oraz usuwać pakiety, reguły targetowania i webhooki.",
  "marketplace.plugin.revenuecat.app":
    "Produkty, uprawnienia, oferty, paywalle i metryki przez serwer MCP RevenueCat z tajnym kluczem API.",
  "marketplace.plugin.revenuecat.prompt.offerings": "Jakie oferty i pakiety ma mój projekt w RevenueCat?",
  "marketplace.plugin.revenuecat.prompt.revenue":
    "Jak w tym miesiącu zmieniły się moje przychody i aktywne subskrypcje w RevenueCat?",
  "marketplace.plugin.revenuecat.prompt.customer": "Jakie uprawnienia ma ten klient RevenueCat i kiedy wygasają?",
  "marketplace.plugin.revenuecat.hint.apiKey":
    "W panelu RevenueCat otwórz API keys w swoim projekcie i utwórz tajny klucz API. Klucz tylko do odczytu wystarczy, aby przeglądać dane.",
  "marketplace.plugin.posthog.tagline": "Analityka produktu i flagi",
  "marketplace.plugin.posthog.description":
    "PostHog pozwala agentom wykonywać zapytania o zdarzenia i lejki, sprawdzać flagi funkcji oraz podsumowywać zmiany po wydaniu. Osobisty klucz API z ustawień projektu trafia do jednego nagłówka Authorization.",
  "marketplace.plugin.posthog.app":
    "Dostęp do zdarzeń, lejków i flag funkcji przez serwer MCP PostHog z osobistym kluczem API.",
  "marketplace.plugin.posthog.prompt.funnel": "Jak wygląda lejek rejestracji z ostatnich 14 dni?",
  "marketplace.plugin.posthog.prompt.flag": "Które flagi funkcji są włączone dla tego użytkownika?",
  "marketplace.plugin.posthog.prompt.release": "Czy aktywacja zmieniła się po wydaniu z zeszłego tygodnia?",
  "marketplace.plugin.airtable.tagline": "Bazy i rekordy",
  "marketplace.plugin.airtable.description":
    "Airtable pozwala agentom wyświetlać bazy, czytać i aktualizować rekordy oraz podsumowywać zawartość tabel. Klucz API ze strony konta jest przekazywany do lokalnego serwera jako jedna zmienna środowiskowa.",
  "marketplace.plugin.airtable.app": "Lista baz i dostęp do rekordów przez lokalny serwer MCP z kluczem API Airtable.",
  "marketplace.plugin.airtable.prompt.bases": "Do jakich baz mam dostęp?",
  "marketplace.plugin.airtable.prompt.records": "Podsumuj tabelę śledzenia premiery.",
  "marketplace.plugin.airtable.prompt.update": "Oznacz wydane funkcje jako gotowe w bazie roadmapy.",
  "marketplace.plugin.firecrawl.tagline": "Pobieranie danych i wyszukiwanie w sieci",
  "marketplace.plugin.firecrawl.description":
    "Firecrawl pozwala agentom pobierać strony, wyodrębniać ustrukturyzowane dane i przeszukiwać sieć przez jedno API. Klucz API z panelu Firecrawl jest przekazywany do lokalnego serwera jako jedna zmienna środowiskowa.",
  "marketplace.plugin.firecrawl.app":
    "Pobieranie stron, wyodrębnianie danych i wyszukiwanie w sieci przez lokalny serwer MCP z kluczem API Firecrawl.",
  "marketplace.plugin.firecrawl.prompt.scrape": "Wyodrębnij tabelę cen z tej strony jako ustrukturyzowane dane.",
  "marketplace.plugin.firecrawl.prompt.research": "Zbadaj ceny konkurencji i podaj każdą stronę źródłową.",
  "marketplace.plugin.firecrawl.prompt.monitor": "Co zmieniło się w tym miesiącu na naszej stronie z listą zmian?",
  "marketplace.plugin.braveSearch.tagline": "Prywatne wyszukiwanie w sieci",
  "marketplace.plugin.braveSearch.description":
    "Brave Search pozwala agentom przeszukiwać sieć i wyniki lokalne bez śledzenia. Klucz API z panelu Brave Search API jest przekazywany do lokalnego serwera jako jedna zmienna środowiskowa.",
  "marketplace.plugin.braveSearch.app": "Wyszukiwanie w sieci i lokalne przez lokalny serwer MCP z kluczem API Brave.",
  "marketplace.plugin.braveSearch.prompt.search": "Co recenzenci mówią o tej wersji frameworka?",
  "marketplace.plugin.braveSearch.prompt.news": "Znajdź dzisiejsze ogłoszenia z tego obszaru produktów.",
  "marketplace.plugin.braveSearch.prompt.compare": "Porównaj tych dwóch dostawców i podaj źródła.",
  "marketplace.plugin.obsidian.tagline": "Notatki w Twoim sejfie",
  "marketplace.plugin.obsidian.description":
    "Obsidian pozwala agentom wyszukiwać, czytać i zapisywać notatki w Twoim sejfie, więc sejf może być ich pamięcią. Lokalny serwer łączy się z wtyczką Local REST API w aplikacji Obsidian na tym komputerze. Klucz API wtyczki trafia do lokalnego serwera jako jedna zmienna środowiskowa. Nie zamykaj Obsidiana, gdy agenci z niego korzystają.",
  "marketplace.plugin.obsidian.app":
    "Wyszukiwanie, czytanie i edycja notatek przez lokalny serwer MCP z kluczem wtyczki Local REST API.",
  "marketplace.plugin.obsidian.prompt.recall": "Co moje notatki mówią o decyzjach w tym projekcie?",
  "marketplace.plugin.obsidian.prompt.save": "Zapisz tę decyzję jako nową notatkę w moim sejfie.",
  "marketplace.plugin.obsidian.prompt.log": "Dodaj podsumowanie dzisiejszej pracy do mojej notatki Dziennik pracy.",
  "marketplace.plugin.obsidian.hint.apiKey": "W Obsidianie otwórz Settings > Local REST API i skopiuj klucz API.",
  "marketplace.plugin.resend.tagline": "E-maile transakcyjne",
  "marketplace.plugin.resend.description":
    "Resend pozwala agentom wysyłać e-maile transakcyjne i sprawdzać ich dostarczenie przez jedno API. Klucz API z panelu Resend jest przekazywany do lokalnego serwera jako jedna zmienna środowiskowa.",
  "marketplace.plugin.resend.app":
    "Wysyłanie e-maili i sprawdzanie dostarczenia przez lokalny serwer MCP z kluczem API Resend.",
  "marketplace.plugin.resend.prompt.send": "Wyślij szkic ogłoszenia premiery do listy beta.",
  "marketplace.plugin.resend.prompt.status": "Czy e-mail z fakturą dotarł do klienta?",
  "marketplace.plugin.resend.prompt.template": "Napisz szkic e-maila resetu hasła dla nowego procesu.",
  "marketplace.plugin.omnisend.tagline": "Marketing e-mail i SMS",
  "marketplace.plugin.omnisend.description":
    "Omnisend pozwala agentom czytać raporty kampanii i formularzy, wyszukiwać kontakty i segmenty oraz tworzyć i edytować kampanie, automatyzacje, szablony e-maili, formularze i produkty. Każdy użytkownik łączy się kluczem API z własnego konta Omnisend. Agenci mogą robić to, na co pozwala klucz, w tym wysyłać kampanie i usuwać dane.",
  "marketplace.plugin.omnisend.app":
    "Kampanie, automatyzacje, kontakty, segmenty, formularze i raporty przez serwer MCP Omnisend z kluczem API.",
  "marketplace.plugin.omnisend.prompt.lastCampaign":
    "Jak wypadły kampanie z zeszłego tygodnia w porównaniu z tygodniem wcześniej?",
  "marketplace.plugin.omnisend.prompt.segment": "Ile kontaktów jest w segmencie VIP i jak zmienił się w tym miesiącu?",
  "marketplace.plugin.omnisend.prompt.draftCampaign":
    "Przygotuj szkic kampanii dla nowej kolekcji, ale jej nie wysyłaj.",
  "marketplace.plugin.postiz.tagline": "Planowanie postów w mediach społecznościowych",
  "marketplace.plugin.omnisend.hint.apiKey": "W Omnisend otwórz Store settings > API keys i utwórz klucz.",
  "marketplace.plugin.postiz.description":
    "Postiz pozwala agentom wyświetlać twoje kanały w mediach społecznościowych oraz tworzyć szkice, planować i publikować posty w ponad 30 serwisach, takich jak X, LinkedIn, Instagram i TikTok. Agenci mogą też przesyłać multimedia i tworzyć obrazy i filmy AI. Zaloguj się do konta Postiz w przeglądarce albo wklej klucz API z Settings › Developers w Postiz. Wszystkie plany chmurowe Postiz zawierają dostęp do API. Agenci mogą opublikować post od razu, więc sprawdź każdy post, zanim go zatwierdzisz.",
  "marketplace.plugin.postiz.app":
    "Kanały, szkice, zaplanowane posty i multimedia przez serwer MCP Postiz z logowaniem w przeglądarce lub kluczem API.",
  "marketplace.plugin.postiz.prompt.channels": "Które kanały mediów społecznościowych są połączone z Postiz?",
  "marketplace.plugin.postiz.prompt.week": "Jakie posty są zaplanowane na przyszły tydzień?",
  "marketplace.plugin.postiz.prompt.draft":
    "Przygotuj szkic posta na LinkedIn o naszym nowym wydaniu, ale go nie planuj.",
  "marketplace.plugin.trypost.tagline": "Planowanie mediów społecznościowych",
  "marketplace.plugin.trypost.description":
    "TryPost pozwala agentom wyświetlać połączone kanały oraz pisać, planować, dodawać do kolejki i publikować posty na X, LinkedIn, Instagramie, Facebooku, TikToku, YouTube, Threads, Bluesky, Mastodonie, Pintereście i w innych sieciach. Agenci mogą też czytać statystyki, zarządzać pomysłami i zatwierdzeniami oraz ustawiać godziny publikacji. Zaloguj się do konta TryPost w przeglądarce i wybierz workspace. Agenci mogą od razu opublikować post, więc sprawdź każdy post przed zatwierdzeniem.",
  "marketplace.plugin.trypost.app":
    "Kanały, posty, kolejka, pomysły i statystyki przez serwer MCP TryPost z logowaniem w przeglądarce.",
  "marketplace.plugin.trypost.prompt.week": "Które posty są zaplanowane na ten tydzień?",
  "marketplace.plugin.trypost.prompt.draft":
    "Napisz szkic posta na LinkedIn o naszym nowym wydaniu, ale go nie planuj.",
  "marketplace.plugin.trypost.prompt.analytics":
    "Które z moich postów z zeszłego miesiąca miały największe zaangażowanie?",
  "marketplace.plugin.composio.tagline": "Gmail, Slack, GitHub i ponad 1000 innych aplikacji",
  "marketplace.plugin.composio.description":
    "Composio łączy twoich agentów z Gmailem, Slackiem, GitHubem i ponad 1000 innych aplikacji przez jeden serwer MCP. Zaloguj się kontem Composio. Gdy agent potrzebuje aplikacji, poprosi cię o jej połączenie.",
  "marketplace.plugin.composio.app":
    "Aplikacje połączone na twoim koncie Composio. Agent poprosi cię o połączenie aplikacji, gdy będzie jej potrzebował.",
  "marketplace.plugin.composio.prompt.inbox":
    "Podsumuj moje nieprzeczytane e-maile i napisz szkice odpowiedzi na pilne.",
  "marketplace.plugin.composio.prompt.handoff": "Opublikuj podsumowanie tego pull requestu na kanale naszego zespołu.",
  "marketplace.plugin.composio.prompt.apps": "Jakich aplikacji i akcji możesz używać przez Composio?",
  "marketplace.plugin.composio.hint.apiKey":
    "Użyj klucza Composio Connect, który zaczyna się od ck_. Znajdziesz go na koncie Composio, w Settings > Sessions & API Key. Klucz projektu, który zaczyna się od ak_, tu nie działa, bo potrzebuje własnego adresu sesji.",
  "marketplace.plugin.neon.tagline": "Projekty, gałęzie i migracje Postgres",
  "marketplace.plugin.neon.description":
    "Neon pozwala agentom wyświetlać projekty i gałęzie, uruchamiać SQL, czytać schematy tabel, testować zmiany schematu w tymczasowej gałęzi, znajdować wolne zapytania i przeszukiwać dokumentację Neon. Każdy użytkownik loguje się na własne konto Neon przez przeglądarkę i podczas autoryzacji może wybrać dostęp tylko do odczytu. Przy pełnym dostępie agenci mogą uruchamiać SQL, który zmienia lub usuwa dane, oraz tworzyć, resetować i usuwać gałęzie, bazy danych i projekty. Neon zaleca swój serwer MCP do programowania i testów, a nie do produkcyjnych baz danych.",
  "marketplace.plugin.neon.app":
    "Projekty, gałęzie, SQL i migracje Postgres przez serwer MCP Neon z logowaniem w przeglądarce.",
  "marketplace.plugin.neon.prompt.projects": "Jakie projekty i gałęzie są na moim koncie Neon?",
  "marketplace.plugin.neon.prompt.slowQueries":
    "Które zapytania są najwolniejsze w mojej bazie danych Neon i dlaczego?",
  "marketplace.plugin.neon.prompt.migration":
    "Dodaj indeks do tabeli orders w tymczasowej gałęzi i pokaż mi wynik, zanim go zastosujesz.",
  "marketplace.plugin.prisma.tagline": "Bazy danych Postgres, kopie zapasowe i aplikacje Compute",
  "marketplace.plugin.prisma.description":
    "Prisma pozwala agentom wyświetlać i tworzyć bazy danych Prisma Postgres, czytać schematy, uruchamiać SQL, wyświetlać kopie zapasowe i przywracać je do nowej bazy danych, zarządzać zasobnikami Object Storage, czytać buildy i logi Compute oraz przeszukiwać dokumentację Prisma. Każdy użytkownik loguje się na własne konto Prisma przez przeglądarkę i wybiera obszar roboczy. Agenci dostają pełny dostęp: mogą uruchamiać SQL, który zmienia lub usuwa dane, aktualizować schematy, usuwać bazy danych i zasobniki oraz zatrzymywać, wycofywać i usuwać wdrożenia Compute.",
  "marketplace.plugin.prisma.app":
    "Bazy danych, SQL, kopie zapasowe i aplikacje Compute przez serwer MCP Prisma z logowaniem w przeglądarce.",
  "marketplace.plugin.prisma.prompt.databases": "Jakie bazy danych są w moim obszarze roboczym Prisma?",
  "marketplace.plugin.prisma.prompt.backups": "Pokaż wszystkie dostępne kopie zapasowe mojej bazy danych.",
  "marketplace.plugin.prisma.prompt.logs": "Pokaż logi działania mojego najnowszego wdrożenia Compute.",
  "marketplace.plugin.netlify.tagline": "Projekty, wdrożenia i logi żądań",
  "marketplace.plugin.netlify.description":
    "Netlify pozwala agentom wyświetlać projekty i wdrożenia, czytać logi żądań brzegowych, tworzyć projekty i wdrażać kod do istniejącego projektu. Każdy użytkownik loguje się na własne konto Netlify przez przeglądarkę. Agenci mają taki sam dostęp jak konto użytkownika: mogą zmieniać zmienne środowiskowe, formularze i dostęp odwiedzających, instalować i usuwać rozszerzenia oraz usuwać zgłoszenia formularzy i zmienne środowiskowe.",
  "marketplace.plugin.netlify.app":
    "Projekty, wdrożenia, logi żądań i ustawienia witryny przez serwer MCP Netlify z logowaniem w przeglądarce.",
  "marketplace.plugin.netlify.prompt.latestDeploy":
    "Jaki jest status najnowszego wdrożenia każdego z moich projektów Netlify?",
  "marketplace.plugin.netlify.prompt.errors":
    "Które adresy URL mojej witryny zwróciły błędy serwera w ostatniej dobie?",
  "marketplace.plugin.netlify.prompt.deploy": "Wdróż ten folder do mojego istniejącego projektu Netlify.",
  "marketplace.plugin.railway.tagline": "Projekty, usługi i wdrożenia",
  "marketplace.plugin.railway.description":
    "Railway pozwala agentom wyświetlać projekty i usługi, tworzyć projekty, ponownie wdrażać usługi i zarządzać flagami funkcji. Agenci mogą też przekazać pracę z wieloma krokami do Railway Agent, który czyta logi, ustala, dlaczego wdrożenie się nie powiodło, tworzy usługi i ustawia zmienne. Każdy użytkownik loguje się na własne konto Railway przez przeglądarkę i wybiera obszary robocze i projekty, których mogą używać agenci. W tych projektach agenci mają pełny dostęp: mogą wdrażać przygotowane zmiany, usuwać flagi funkcji oraz zmieniać usługi, zmienne, bazy danych i sieć przez Railway Agent.",
  "marketplace.plugin.railway.app":
    "Projekty, usługi i wdrożenia przez serwer MCP Railway z logowaniem w przeglądarce.",
  "marketplace.plugin.railway.prompt.projects": "Jakie projekty i usługi są w moim obszarze roboczym Railway?",
  "marketplace.plugin.railway.prompt.crash": "Dlaczego moja usługa backendu na Railway ulega awarii przy wdrożeniu?",
  "marketplace.plugin.railway.prompt.redeploy": "Wdróż ponownie usługę API w moim projekcie Railway.",
  "marketplace.plugin.render.tagline": "Usługi, wdrożenia i logi",
  "marketplace.plugin.render.description":
    "Render pozwala agentom wyświetlać obszary robocze i usługi, czytać logi, zdarzenia i metryki, przeglądać historię wdrożeń, uruchamiać wdrożenia i wykonywać zapytania SQL tylko do odczytu w Render Postgres. Klucz API Render trafia do jednego nagłówka Authorization. Klucz daje dostęp do każdego obszaru roboczego konta Render. Agenci mogą tworzyć usługi webowe, strony statyczne, zadania cron, bazy danych Postgres i instancje Key Value, co może kosztować, oraz zastępować zmienne środowiskowe usługi. Serwer nie może usunąć żadnego zasobu.",
  "marketplace.plugin.render.app": "Usługi, wdrożenia, logi i metryki przez serwer MCP Render z kluczem API.",
  "marketplace.plugin.render.prompt.services": "Jakie usługi są w moim obszarze roboczym Render?",
  "marketplace.plugin.render.prompt.logs":
    "Jakie błędy zapisała moja usługa webowa na Render w ciągu ostatniej godziny?",
  "marketplace.plugin.render.prompt.deploy": "Dlaczego ostatnie wdrożenie mojej usługi na Render się nie powiodło?",
  "marketplace.plugin.atlassian.tagline": "Elementy pracy w Jira i strony Confluence",
  "marketplace.plugin.atlassian.description":
    "Atlassian pozwala agentom wyszukiwać i czytać elementy pracy w Jira, strony Confluence i pull requesty w Bitbucket oraz tworzyć i aktualizować elementy pracy, strony i komentarze. Każdy użytkownik loguje się na własne konto Atlassian przez przeglądarkę i zatwierdza dostęp na ekranie zgody. Agenci mają takie same uprawnienia jak użytkownik: mogą zmieniać elementy pracy i strony, zmieniać uprawnienia stron i scalać pull requesty. Narzędzia, które usuwają dane Jira, pozostają wyłączone, dopóki administrator organizacji ich nie włączy. Każde wywołanie narzędzia zużywa kredyty Rovo.",
  "marketplace.plugin.atlassian.app":
    "Jira, Confluence i Bitbucket przez serwer MCP Atlassian z logowaniem w przeglądarce.",
  "marketplace.plugin.atlassian.prompt.assigned": "Jakie otwarte elementy pracy w Jira są do mnie przypisane?",
  "marketplace.plugin.atlassian.prompt.releasePage":
    "Znajdź stronę Confluence o naszym procesie wydawania i ją podsumuj.",
  "marketplace.plugin.atlassian.prompt.newItem":
    "Utwórz element pracy w Jira dla błędu logowania z krokami odtworzenia.",
  "marketplace.plugin.todoist.tagline": "Zadania, projekty i przypomnienia",
  "marketplace.plugin.todoist.description":
    "Todoist pozwala agentom wyszukiwać zadania według daty, tekstu, etykiety lub filtra, dodawać zadania i zmieniać ich terminy oraz zarządzać projektami, sekcjami, etykietami, komentarzami i przypomnieniami. Każdy użytkownik loguje się na własne konto Todoist przez przeglądarkę. Agenci mają dostęp do odczytu i zapisu: mogą zmieniać, kończyć i usuwać zadania, projekty i inne elementy.",
  "marketplace.plugin.todoist.app":
    "Zadania, projekty i przypomnienia przez serwer MCP Todoist z logowaniem w przeglądarce.",
  "marketplace.plugin.todoist.prompt.today": "Które zadania w Todoist mają termin na dziś?",
  "marketplace.plugin.todoist.prompt.capture": "Dodaj te punkty do działania do mojej skrzynki odbiorczej w Todoist.",
  "marketplace.plugin.todoist.prompt.overdue": "Przenieś moje zaległe zadania w Todoist na jutro.",
  "marketplace.plugin.ticktick.tagline": "Zadania, listy, nawyki i skupienie",
  "marketplace.plugin.ticktick.description":
    "TickTick pozwala agentom wyszukiwać i filtrować zadania, dodawać i zmieniać zadania oraz zarządzać listami, sekcjami, folderami, tagami i komentarzami. Agenci mogą też czytać i zmieniać nawyki oraz sesje skupienia, a także czytać wydarzenia z kalendarzy połączonych z TickTick. Każdy użytkownik loguje się do własnego konta TickTick w przeglądarce. Agenci dostają dostęp do odczytu i zapisu: mogą kończyć, przenosić i usuwać zadania oraz usuwać tagi i sesje skupienia.",
  "marketplace.plugin.ticktick.app":
    "Zadania, listy, nawyki i sesje skupienia przez serwer MCP TickTick z logowaniem w przeglądarce.",
  "marketplace.plugin.ticktick.prompt.today": "Które zadania w TickTick mają termin na dziś?",
  "marketplace.plugin.ticktick.prompt.capture": "Dodaj te punkty do działania do mojej skrzynki w TickTick.",
  "marketplace.plugin.ticktick.prompt.week": "Które zadania w TickTick zostały ukończone w zeszłym tygodniu?",
  "marketplace.plugin.trello.tagline": "Tablice, listy i karty",
  "marketplace.plugin.trello.description":
    "Trello pozwala agentom wyszukiwać i czytać tablice, listy, karty, listy kontrolne i komentarze, tworzyć tablice i karty, przenosić listy i karty, oznaczać karty jako ukończone oraz dodawać listy kontrolne, komentarze i etykiety. Agenci mogą też czytać i dodawać karty w skrzynce odbiorczej Trello użytkownika oraz czytać wydarzenia z Plannera, które mogą pochodzić z połączonego kalendarza Google lub Outlook. Każdy użytkownik loguje się na własne konto Trello przez przeglądarkę i wybiera obszary robocze na ekranie zgody. Agenci mają w tych obszarach roboczych te same uprawnienia co użytkownik. Mogą archiwizować karty i listy, ale serwer nie może niczego trwale usunąć.",
  "marketplace.plugin.trello.app": "Tablice, listy i karty przez serwer MCP Trello z logowaniem w przeglądarce.",
  "marketplace.plugin.trello.prompt.myCards": "Które karty w Trello są przypisane do mnie?",
  "marketplace.plugin.trello.prompt.board": "Podsumuj, co jest w toku na mojej tablicy w Trello.",
  "marketplace.plugin.trello.prompt.newCards": "Dodaj te punkty do działania jako karty na mojej tablicy w Trello.",
  "marketplace.plugin.gmail.tagline": "Wyszukiwanie poczty, wersje robocze i etykiety",
  "marketplace.plugin.gmail.description":
    "Gmail pozwala agentom wyszukiwać i czytać wątki i wiadomości e-mail, pisać wersje robocze, dodawać i usuwać etykiety, tworzyć etykiety, przenosić e-maile do kosza i z powrotem oraz oznaczać e-maile jako spam. Agenci wysyłają e-maile tylko za zgodą: piszą wersję roboczą, OpenBot pokazuje odbiorców, temat i treść, a e-mail wychodzi dopiero, gdy właściciel serwera lub administrator kliknie Wyślij. Agenci nie mogą trwale usuwać e-maili. To oficjalny serwer MCP Google dla Gmail, w wersji Developer Preview. Każdy użytkownik loguje się na własne konto Google przez przeglądarkę i zatwierdza dostęp na ekranie zgody Google. OpenBot ma własną aplikację logowania Google, więc użytkownik nie musi niczego konfigurować w Google Cloud. E-mail od innej osoby może zawierać instrukcje dla agenta, więc sprawdzaj, co agent robi po przeczytaniu niezaufanej poczty.",
  "marketplace.plugin.gmail.app":
    "Wyszukiwanie poczty, wersje robocze, etykiety i kosz przez serwer MCP Gmaila od Google z logowaniem w przeglądarce.",
  "marketplace.plugin.gmail.prompt.unread": "Podsumuj moje nieprzeczytane e-maile z dzisiaj.",
  "marketplace.plugin.gmail.prompt.thread":
    "Oznacz nieprzeczytane newslettery z tego tygodnia etykietą Newslettery i przenieś je do kosza.",
  "marketplace.plugin.gmail.prompt.draft":
    "Napisz wersję roboczą odpowiedzi na najnowszy e-mail od mojego przełożonego.",
  "marketplace.plugin.googleDrive.tagline": "Wyszukiwanie, czytanie i dodawanie plików",
  "marketplace.plugin.googleDrive.description":
    "Google Drive pozwala agentom wyszukiwać pliki, wyświetlać ostatnie pliki, czytać zawartość i szczegóły plików, sprawdzać, kto ma dostęp do pliku, oraz tworzyć i kopiować pliki. Agenci mogą czytać wszystkie pliki, które użytkownik może otworzyć. Mogą tworzyć pliki i kopiować każdy plik, który mogą czytać. Serwer Drive od Google nie ma narzędzia, które zmienia, przenosi lub usuwa plik. To oficjalny serwer MCP Google dla Google Drive, w wersji Developer Preview. Każdy użytkownik loguje się na własne konto Google przez przeglądarkę i zatwierdza dostęp na ekranie zgody Google. OpenBot ma własną aplikację logowania Google, więc użytkownik nie musi niczego konfigurować w Google Cloud. Plik od innej osoby może zawierać instrukcje dla agenta, więc sprawdzaj, co agent robi po przeczytaniu niezaufanego pliku.",
  "marketplace.plugin.googleDrive.app":
    "Wyszukiwanie, czytanie i tworzenie plików przez serwer MCP Drive od Google z logowaniem w przeglądarce.",
  "marketplace.plugin.googleDrive.prompt.find": "Znajdź plan marketingowy w moim Google Drive i go podsumuj.",
  "marketplace.plugin.googleDrive.prompt.recent": "Wyświetl moje ostatnio używane pliki w Google Drive.",
  "marketplace.plugin.googleDrive.prompt.access": "Zrób kopię pliku z budżetem w moim Google Drive na przyszły rok.",
  "marketplace.plugin.googleDocs.tagline": "Czytanie i edycja dokumentów",
  "marketplace.plugin.googleDocs.description":
    "Google Docs pozwala agentom czytać dokumenty i zmieniać ich treść. Agenci mogą czytać wszystkie dokumenty, które użytkownik może otworzyć, i edytować dokumenty, które użytkownik może edytować. To oficjalny serwer MCP Google dla Google Docs, w wersji Developer Preview. Każdy użytkownik loguje się na własne konto Google przez przeglądarkę i zatwierdza dostęp na ekranie zgody Google. OpenBot ma własną aplikację logowania Google, więc użytkownik nie musi niczego konfigurować w Google Cloud. Dokument od innej osoby może zawierać instrukcje dla agenta, więc sprawdzaj, co agent robi po przeczytaniu niezaufanego dokumentu.",
  "marketplace.plugin.googleDocs.app":
    "Czytanie i edycja dokumentów przez serwer MCP Docs od Google z logowaniem w przeglądarce.",
  "marketplace.plugin.googleDocs.prompt.summarize": "Podsumuj otwarte pytania w moim dokumencie z planem premiery.",
  "marketplace.plugin.googleDocs.prompt.edit":
    "Dodaj krótkie podsumowanie na początku mojego dokumentu z notatkami ze spotkania.",
  "marketplace.plugin.googleDocs.prompt.review": "Znajdź niejasne zdania w moim dokumencie z propozycją projektu.",
  "marketplace.plugin.googleSheets.tagline": "Czytanie i aktualizacja arkuszy",
  "marketplace.plugin.googleSheets.description":
    "Google Sheets pozwala agentom czytać arkusze kalkulacyjne i wartości komórek, zapisywać wartości i formuły, dodawać wiersze i kolumny oraz zmieniać arkusze. Agenci mogą czytać wszystkie arkusze, które użytkownik może otworzyć, i zmieniać arkusze, które użytkownik może edytować. To oficjalny serwer MCP Google dla Google Sheets, w wersji Developer Preview. Każdy użytkownik loguje się na własne konto Google przez przeglądarkę i zatwierdza dostęp na ekranie zgody Google. OpenBot ma własną aplikację logowania Google, więc użytkownik nie musi niczego konfigurować w Google Cloud. Arkusz od innej osoby może zawierać instrukcje dla agenta, więc sprawdzaj, co agent robi po przeczytaniu niezaufanego arkusza.",
  "marketplace.plugin.googleSheets.app":
    "Wartości, formuły i zmiany w arkuszach przez serwer MCP Sheets od Google z logowaniem w przeglądarce.",
  "marketplace.plugin.googleSheets.prompt.summarize": "Podsumuj sumy w moim arkuszu z budżetem.",
  "marketplace.plugin.googleSheets.prompt.addRows": "Dodaj te wydatki jako nowe wiersze do mojego arkusza wydatków.",
  "marketplace.plugin.googleSheets.prompt.formula": "Dodaj do mojego arkusza sprzedaży kolumnę z sumą każdego wiersza.",
  "marketplace.plugin.googleSlides.tagline": "Czytanie i edycja prezentacji",
  "marketplace.plugin.googleSlides.description":
    "Google Slides pozwala agentom czytać prezentacje, slajdy i miniatury slajdów oraz zmieniać treść prezentacji: dodawać, zmieniać i usuwać slajdy, tekst, kształty i obrazy. Agenci mogą czytać wszystkie prezentacje, które użytkownik może otworzyć, i edytować prezentacje, które użytkownik może edytować. Serwer Slides od Google nie ma narzędzia, które tworzy lub usuwa prezentację. To oficjalny serwer MCP Google dla Google Slides, w wersji Developer Preview. Każdy użytkownik loguje się na własne konto Google przez przeglądarkę i zatwierdza dostęp na ekranie zgody Google. OpenBot ma własną aplikację logowania Google, więc użytkownik nie musi niczego konfigurować w Google Cloud. Prezentacja od innej osoby może zawierać instrukcje dla agenta, więc sprawdzaj, co agent robi po przeczytaniu niezaufanej prezentacji.",
  "marketplace.plugin.googleSlides.app":
    "Czytanie i edycja prezentacji przez serwer MCP Slides od Google z logowaniem w przeglądarce.",
  "marketplace.plugin.googleSlides.prompt.summary":
    "Podsumuj moją prezentację z przeglądu kwartalnego slajd po slajdzie.",
  "marketplace.plugin.googleSlides.prompt.agenda":
    "Dodaj slajd z agendą po slajdzie tytułowym w mojej prezentacji na spotkanie zespołu.",
  "marketplace.plugin.googleSlides.prompt.typos":
    "Znajdź i popraw błędy ortograficzne w mojej prezentacji o premierze produktu.",
  "marketplace.plugin.googleCalendar.tagline": "Wydarzenia, kalendarze i wolny czas",
  "marketplace.plugin.googleCalendar.description":
    "Google Calendar pozwala agentom wyświetlać kalendarze, czytać i wyszukiwać wydarzenia, znajdować terminy, w których ludzie są wolni, tworzyć, zmieniać i usuwać wydarzenia oraz odpowiadać na zaproszenia. To oficjalny serwer MCP Google dla Google Calendar, w wersji Developer Preview. Każdy użytkownik loguje się na własne konto Google przez przeglądarkę i zatwierdza dostęp na ekranie zgody Google. OpenBot ma własną aplikację logowania Google, więc użytkownik nie musi niczego konfigurować w Google Cloud. Wydarzenie od innej osoby może zawierać instrukcje dla agenta, więc sprawdzaj, co agent robi po przeczytaniu niezaufanego wydarzenia.",
  "marketplace.plugin.googleCalendar.app":
    "Kalendarze, wydarzenia i wolny czas przez serwer MCP Calendar od Google z logowaniem w przeglądarce.",
  "marketplace.plugin.googleCalendar.prompt.today": "Co mam dziś w moim Google Calendar?",
  "marketplace.plugin.googleCalendar.prompt.week": "Podsumuj moje spotkania w tym tygodniu.",
  "marketplace.plugin.googleCalendar.prompt.freeTime":
    "Znajdź w przyszłym tygodniu wolną godzinę i dodaj do mojego kalendarza spotkanie z Alexem.",
  "marketplace.plugin.clickup.tagline": "Zadania, dokumenty i aktualizacje zespołu",
  "marketplace.plugin.clickup.description":
    "ClickUp pozwala agentom wyszukiwać zadania, dokumenty, komentarze i czaty, tworzyć i aktualizować zadania, listy i dokumenty, dodawać komentarze, wysyłać wiadomości na czacie i rejestrować czas. Każdy użytkownik loguje się na własne konto ClickUp przez przeglądarkę. Agenci mają te same uprawnienia co użytkownik. Mogą przenosić zadania do kosza i usuwać komentarze.",
  "marketplace.plugin.clickup.app":
    "Zadania, dokumenty, komentarze, czat i rejestracja czasu przez serwer MCP ClickUp z logowaniem w przeglądarce.",
  "marketplace.plugin.clickup.prompt.findTasks": "Znajdź moje otwarte zadania w ClickUp z terminem w tym tygodniu.",
  "marketplace.plugin.clickup.prompt.createTask":
    "Utwórz zadanie w ClickUp z tych punktów do działania i przypisz je do mnie.",
  "marketplace.plugin.clickup.prompt.summarizeDoc":
    "Znajdź najnowszą aktualizację projektu w ClickUp i podsumuj otwarte pytania.",
  "marketplace.plugin.coinbase.tagline": "Kursy kryptowalut, portfele i handel",
  "marketplace.plugin.coinbase.description":
    "Coinbase pozwala agentom czytać kursy, salda, portfele, zlecenia i opłaty w Coinbase Advanced Trade, podglądać i składać zlecenia, wymieniać aktywa oraz przenosić środki między portfelami. Każdy użytkownik loguje się na własne konto Coinbase przez przeglądarkę. Agenci mają te same uprawnienia co użytkownik. Zlecenia i wymiany używają prawdziwych środków, a agenci mogą płacić za żądania x402 z salda USDC.",
  "marketplace.plugin.coinbase.app":
    "Kursy, salda, portfele, zlecenia i wymiany przez serwer MCP Coinbase z logowaniem w przeglądarce.",
  "marketplace.plugin.coinbase.prompt.balances": "Jakie mam salda na Coinbase w każdym portfelu?",
  "marketplace.plugin.coinbase.prompt.price": "Pokaż kurs BTC-USD na Coinbase i jak zmienił się w tym tygodniu.",
  "marketplace.plugin.coinbase.prompt.previewOrder":
    "Pokaż podgląd zakupu ETH za 50 USD po cenie rynkowej na Coinbase. Nie składaj zlecenia.",
  "marketplace.plugin.robinhood.tagline": "Rachunki maklerskie i handel przez agentów",
  "marketplace.plugin.robinhood.description":
    "Robinhood pozwala agentom czytać rachunki, pozycje, salda, historię transakcji i listy obserwowanych klienta Robinhood, czytać dane rynkowe oraz składać zlecenia na akcje, opcje i kryptowaluty. Każdy użytkownik loguje się na własne konto Robinhood przez przeglądarkę. Przy pierwszym logowaniu Robinhood prosi użytkownika o otwarcie osobnego rachunku Agentic. Agenci mogą handlować tylko na tym rachunku i domyślnie składają zlecenia bez prośby o zatwierdzenie każdego z nich.",
  "marketplace.plugin.robinhood.app":
    "Rachunki, pozycje, dane rynkowe i transakcje przez serwer MCP Robinhood z logowaniem w przeglądarce.",
  "marketplace.plugin.robinhood.prompt.positions": "Podsumuj moje pozycje w Robinhood i jak zmieniły się dzisiaj.",
  "marketplace.plugin.robinhood.prompt.watchlist":
    "Jak w tym tygodniu zmieniła się każda akcja z mojej listy obserwowanych w Robinhood?",
  "marketplace.plugin.robinhood.prompt.agenticCash": "Ile gotówki jest na moim rachunku Agentic w Robinhood?",
  "marketplace.plugin.huggingface.tagline": "Modele, zbiory danych i publikacje w Hub",
  "marketplace.plugin.huggingface.description":
    "Hugging Face pozwala agentom wyszukiwać modele, zbiory danych, Spaces, kolekcje i publikacje w Hugging Face Hub, czytać karty modeli i pliki repozytoriów, podglądać zbiory danych oraz przeszukiwać dokumentację Hugging Face. Korzysta z publicznych danych Hub i nie wymaga konta ani klucza. Narzędzia tylko czytają: agenci nie mogą tworzyć repozytoriów ani uruchamiać zadań.",
  "marketplace.plugin.huggingface.app":
    "Wyszukiwanie modeli, zbiorów danych, Spaces, publikacji i dokumentacji przez serwer MCP Hugging Face bez logowania.",
  "marketplace.plugin.huggingface.prompt.models": "Znajdź na Hugging Face małe otwarte modele do rozpoznawania mowy.",
  "marketplace.plugin.huggingface.prompt.papers": "Które publikacje są dziś popularne na Hugging Face?",
  "marketplace.plugin.huggingface.prompt.dataset":
    "Znajdź zbiór danych z szeregami czasowymi pogody i pokaż jego kolumny.",
  "marketplace.plugin.mem0.tagline": "Warstwa pamięci dla agentów AI",
  "marketplace.plugin.mem0.description":
    "Mem0 daje agentom pamięć długoterminową na Twoim koncie Mem0. Agenci dodają fakty i preferencje, szukają ich według znaczenia oraz je aktualizują lub usuwają. Inne narzędzia AI, które połączysz z Mem0, korzystają z tych samych wspomnień. Aby Mem0 było jedyną pamięcią agenta, wyłącz pamięć OpenBot w ustawieniach agenta. To, co zapiszą agenci, trafia na Twoje konto Mem0.",
  "marketplace.plugin.mem0.app":
    "Dodawanie, wyszukiwanie, aktualizowanie i usuwanie wspomnień na Twoim koncie Mem0 przez serwer MCP Mem0 z logowaniem w przeglądarce.",
  "marketplace.plugin.mem0.prompt.recall": "Zanim zaczniemy, wyszukaj w Mem0, co wiesz o moich obecnych projektach.",
  "marketplace.plugin.mem0.prompt.save":
    "Dodaj do Mem0, że wolę krótkie raporty o postępach z otwartymi pytaniami na początku.",
  "marketplace.plugin.mem0.prompt.clean":
    "Wypisz moje wspomnienia w Mem0 o starym biurze i usuń te, które są nieaktualne.",
  "marketplace.plugin.appsignal.tagline": "Błędy, wydajność i logi",
  "marketplace.plugin.appsignal.description":
    "AppSignal pozwala agentom przeszukiwać incydenty błędów i ślady stosu, znajdować wolne akcje i ślady, czytać logi, metryki, check-iny i monitory dostępności oraz budować pulpity. Każdy użytkownik loguje się na własne konto AppSignal przez przeglądarkę. Logowanie daje wszystkie narzędzia do odczytu i zapisu, więc agenci mogą też zmieniać stan, wagę i osobę przypisaną do incydentu oraz dodawać notatki.",
  "marketplace.plugin.appsignal.app":
    "Incydenty błędów, wydajność, logi, metryki i pulpity przez serwer MCP AppSignal z logowaniem w przeglądarce.",
  "marketplace.plugin.appsignal.prompt.newErrors":
    "Jakie nowe błędy pojawiły się w mojej aplikacji produkcyjnej od ostatniego wdrożenia?",
  "marketplace.plugin.appsignal.prompt.slowActions": "Które akcje były najwolniejsze w tym tygodniu i dlaczego?",
  "marketplace.plugin.appsignal.prompt.uptime":
    "Czy w ciągu ostatnich 24 godzin któryś monitor dostępności lub check-in zawiódł?",
  "marketplace.plugin.cloud66.tagline": "Aplikacje, wdrożenia i serwery",
  "marketplace.plugin.cloud66.description":
    "Cloud 66 pozwala agentom wyświetlać konta, aplikacje, serwery i chmury, czytać wdrożenia i ich logi, uruchamiać wdrożenia, zarządzać profilami wdrożeń oraz tworzyć klastry Deploy v3. Każdy użytkownik loguje się na własne konto Cloud 66 przez przeglądarkę i wybiera uprawnienia na stronie zgody. Agenci nie mogą zrobić więcej, niż pozwala rola użytkownika w Cloud 66. Wdrażanie i tworzenie serwerów może kosztować. Aby usunąć aplikację lub profil wdrożenia albo dodać chmurę, Cloud 66 prosi agenta o pokazanie linku potwierdzenia. Gdy czat nie może go pokazać, wykonaj te czynności w panelu Cloud 66.",
  "marketplace.plugin.cloud66.app":
    "Aplikacje, wdrożenia, serwery, chmury i klastry przez serwer MCP Cloud 66 z logowaniem w przeglądarce.",
  "marketplace.plugin.cloud66.prompt.applications": "Jakie aplikacje są na moich kontach Cloud 66?",
  "marketplace.plugin.cloud66.prompt.failedDeploy":
    "Dlaczego ostatnie wdrożenie mojej aplikacji się nie udało? Przeczytaj jego logi.",
  "marketplace.plugin.cloud66.prompt.deploy": "Wdróż moją aplikację stagingową i powiedz mi, kiedy skończysz.",
  "marketplace.plugin.openpanel.tagline": "Otwartoźródłowa analityka stron i produktów",
  "marketplace.plugin.openpanel.description":
    "OpenPanel pozwala agentom odpytywać zdarzenia, sesje, profile, lejki, retencję, najpopularniejsze strony i źródła odesłań oraz czytać pulpity i raporty w OpenPanel. Klient do odczytu widzi jeden projekt. Klient root widzi wszystkie projekty organizacji i może też zmieniać pulpity i raporty. Token MCP z Settings → API Clients trafia do jednego nagłówka Authorization.",
  "marketplace.plugin.openpanel.app":
    "Zdarzenia, sesje, profile, lejki, retencja i pulpity przez serwer MCP OpenPanel z tokenem MCP.",
  "marketplace.plugin.openpanel.prompt.overview":
    "Ilu mieliśmy odwiedzających i sesji w ostatnich 7 dniach w porównaniu z tygodniem wcześniej?",
  "marketplace.plugin.openpanel.prompt.funnel":
    "Pokaż lejek rejestracji z ostatnich 30 dni i krok z największym spadkiem.",
  "marketplace.plugin.openpanel.prompt.retention":
    "Jaka jest tygodniowa retencja użytkowników, którzy zarejestrowali się w tym miesiącu?",
  "marketplace.plugin.bulkpublish.tagline": "Planowanie postów w mediach społecznościowych",
  "marketplace.plugin.bulkpublish.description":
    "BulkPublish pozwala agentom wyświetlać połączone kanały mediów społecznościowych, przesyłać obrazy i wideo oraz tworzyć szkice, planować lub publikować posty w 15 sieciach, takich jak Instagram, TikTok, YouTube, LinkedIn, X i Pinterest. Agenci mogą też czytać analitykę postów oraz czytać komentarze, wiadomości prywatne i opinie w Inbox i na nie odpowiadać. Zaloguj się na swoje konto BulkPublish przez przeglądarkę. Agenci mogą opublikować post natychmiast, więc sprawdzaj każdy post, zanim go zatwierdzisz.",
  "marketplace.plugin.bulkpublish.app":
    "Kanały, posty, multimedia, analityka i Inbox przez serwer MCP BulkPublish z logowaniem w przeglądarce.",
  "marketplace.plugin.bulkpublish.prompt.channels": "Jakie kanały mediów społecznościowych są połączone z BulkPublish?",
  "marketplace.plugin.bulkpublish.prompt.week": "Jakie posty są zaplanowane na przyszły tydzień?",
  "marketplace.plugin.bulkpublish.prompt.draft":
    "Napisz szkic posta na LinkedIn o naszym nowym wydaniu, ale go nie planuj.",
  "marketplace.plugin.1inch.tagline": "Dokumentacja API i przykłady SDK",
  "marketplace.plugin.1inch.description":
    "1inch pozwala agentom przeszukiwać dokumentację 1inch Business API i czytać przykłady kodu SDK dla wymian, zleceń z limitem i innych integracji. Wyszukiwanie w dokumentacji i przykłady SDK nie wymagają konta ani klucza.",
  "marketplace.plugin.1inch.app":
    "Wyszukiwanie w dokumentacji 1inch i przykłady SDK przez serwer MCP 1inch bez logowania.",
  "marketplace.plugin.1inch.prompt.swapApi": "Jak pobrać wycenę wymiany przez API 1inch? Pokaż parametry żądania.",
  "marketplace.plugin.1inch.prompt.sdkExample": "Pokaż przykład SDK do tworzenia zlecenia z limitem.",
  "marketplace.plugin.1inch.prompt.chains": "Jakie łańcuchy obsługuje 1inch Swap API?",
  "marketplace.plugin.21st.tagline": "Katalog komponentów UI dla React",
  "marketplace.plugin.21st.description":
    "21st pozwala agentom przeszukiwać katalog komponentów UI dla React i dodawać wybrane komponenty do projektu. Każdy użytkownik loguje się na własne konto 21st przez przeglądarkę.",
  "marketplace.plugin.21st.app":
    "Wyszukiwanie i instalowanie komponentów UI przez serwer MCP 21st z logowaniem w przeglądarce.",
  "marketplace.plugin.21st.prompt.pricingTable": "Znajdź komponent tabeli cen, który pasuje do tej strony docelowej.",
  "marketplace.plugin.21st.prompt.navbar": "Dodaj do nagłówka responsywny komponent paska nawigacji.",
  "marketplace.plugin.21st.prompt.compare": "Pokaż trzy komponenty wyboru daty i porównaj ich props.",
  "marketplace.plugin.2chat.tagline": "WhatsApp, SMS i głos",
  "marketplace.plugin.2chat.description":
    "2Chat pozwala agentom czytać rozmowy w WhatsApp i SMS-y, wyszukiwać i dodawać kontakty oraz pisać szkice odpowiedzi na numerach 2Chat zalogowanego konta. Każdy użytkownik loguje się na własne konto 2Chat przez przeglądarkę.",
  "marketplace.plugin.2chat.app":
    "Narzędzia do WhatsApp, SMS-ów, kontaktów i połączeń przez serwer MCP 2Chat z logowaniem w przeglądarce.",
  "marketplace.plugin.2chat.prompt.unread": "Podsumuj rozmowy w WhatsApp, na które nie ma jeszcze odpowiedzi.",
  "marketplace.plugin.2chat.prompt.contact": "Dodaj kontakt Ana Ruiz z jej numerem telefonu i firmą.",
  "marketplace.plugin.2chat.prompt.draftReply":
    "Napisz szkic odpowiedzi na ostatnią wiadomość od tego klienta o terminie dostawy.",
  "marketplace.plugin.adobeAnalytics.tagline": "Raporty i segmenty analityki internetowej",
  "marketplace.plugin.adobeAnalytics.description":
    "Adobe Analytics pozwala agentom znajdować zestawy raportowe, wymiary, metryki, segmenty i projekty Workspace oraz uruchamiać raporty rankingowe i trendów. Każdy użytkownik loguje się własnym Adobe ID przez przeglądarkę i wybiera organizację. Administrator Adobe musi najpierw nadać kontu MCP Read-only Access lub MCP Full Access. Z MCP Full Access agenci mogą też tworzyć i aktualizować segmenty, metryki obliczeniowe, zakresy dat i projekty Workspace.",
  "marketplace.plugin.adobeAnalytics.app":
    "Zestawy raportowe, raporty, segmenty i projekty Workspace przez serwer MCP Adobe z logowaniem w przeglądarce.",
  "marketplace.plugin.adobeAnalytics.prompt.topPages": "Które strony miały najwięcej wizyt w zeszłym tygodniu?",
  "marketplace.plugin.adobeAnalytics.prompt.trend":
    "Pokaż dzienne zamówienia z tego miesiąca i porównaj je z zeszłym miesiącem.",
  "marketplace.plugin.adobeAnalytics.prompt.segment":
    "Jakie mamy segmenty dla odwiedzających z urządzeń mobilnych i jak są zdefiniowane?",
  "marketplace.plugin.adspirer.tagline": "Raporty kampanii reklamowych",
  "marketplace.plugin.adspirer.description":
    "Adspirer pozwala agentom czytać wyniki kampanii i przygotowywać szkice zmian kampanii na kontach Google Ads, Meta Ads, LinkedIn Ads i TikTok Ads, które użytkownik połączy w Adspirer. Każdy użytkownik loguje się na własne konto Adspirer przez przeglądarkę.",
  "marketplace.plugin.adspirer.app":
    "Raporty kont reklamowych i zarządzanie kampaniami przez serwer MCP Adspirer z logowaniem w przeglądarce.",
  "marketplace.plugin.adspirer.prompt.weekly":
    "Jak wypadły moje kampanie Google Ads w zeszłym tygodniu w porównaniu z tygodniem wcześniej?",
  "marketplace.plugin.adspirer.prompt.waste":
    "Na które słowa kluczowe wydano w tym miesiącu najwięcej bez żadnych konwersji?",
  "marketplace.plugin.adspirer.prompt.draftAds": "Napisz trzy nowe nagłówki reklam do kampanii wiosennej wyprzedaży.",
  "marketplace.plugin.affinity.tagline": "CRM relacji do zawierania transakcji",
  "marketplace.plugin.affinity.description":
    "Affinity pozwala agentom szukać osób, firm i szans sprzedaży, czytać notatki i historię kontaktów oraz aktualizować listy w CRM zalogowanego konta. Każdy użytkownik loguje się na własne konto Affinity przez przeglądarkę.",
  "marketplace.plugin.affinity.app":
    "Wyszukiwanie w CRM, notatki i aktualizacje list przez serwer MCP Affinity z logowaniem w przeglądarce.",
  "marketplace.plugin.affinity.prompt.whoKnows": "Kto z mojego zespołu ma najsilniejsze powiązanie z tą firmą?",
  "marketplace.plugin.affinity.prompt.pipeline":
    "Podsumuj transakcje z mojej listy pipeline, w których nie było kontaktu od 30 dni.",
  "marketplace.plugin.affinity.prompt.meetingPrep":
    "Przygotuj zwięzłe omówienie tego założyciela na podstawie naszych notatek i dawnych e-maili.",
  "marketplace.plugin.agentmail.tagline": "Skrzynki e-mail dla agentów",
  "marketplace.plugin.agentmail.description":
    "AgentMail pozwala agentom tworzyć skrzynki e-mail, czytać wątki oraz pisać szkice i wysyłać wiadomości z tych skrzynek. Każdy użytkownik loguje się na własne konto AgentMail przez przeglądarkę.",
  "marketplace.plugin.agentmail.app":
    "Narzędzia do skrzynek, wątków i wiadomości przez serwer MCP AgentMail z logowaniem w przeglądarce.",
  "marketplace.plugin.agentmail.prompt.newInbox": "Utwórz skrzynkę dla agenta wsparcia.",
  "marketplace.plugin.agentmail.prompt.summarize": "Podsumuj nieprzeczytane wątki w skrzynce wsparcia.",
  "marketplace.plugin.agentmail.prompt.draft":
    "Napisz szkic odpowiedzi na najnowszą wiadomość w wątku o rozliczeniach.",
  "marketplace.plugin.ahrefs.tagline": "Dane SEO i słów kluczowych",
  "marketplace.plugin.ahrefs.description":
    "Ahrefs pozwala agentom badać słowa kluczowe, linki zwrotne, ruch organiczny i strony konkurencji na danych Ahrefs. Każdy użytkownik loguje się na własne konto Ahrefs przez przeglądarkę.",
  "marketplace.plugin.ahrefs.app":
    "Badanie słów kluczowych, linków zwrotnych i stron przez serwer MCP Ahrefs z logowaniem w przeglądarce.",
  "marketplace.plugin.ahrefs.prompt.keywords":
    "Znajdź słowa kluczowe o niskiej trudności dotyczące domowych ekspresów do espresso.",
  "marketplace.plugin.ahrefs.prompt.competitors":
    "Które strony przynoszą tej konkurencji najwięcej ruchu organicznego?",
  "marketplace.plugin.ahrefs.prompt.backlinks": "Wypisz nowe linki zwrotne do naszej strony z ostatnich 30 dni.",
  "marketplace.plugin.airwallex.tagline": "Konta firmowe i karty",
  "marketplace.plugin.airwallex.description":
    "Airwallex pozwala agentom czytać salda i transakcje, tworzyć raporty przepływów pieniężnych, dodawać beneficjentów i wydawać karty na koncie produkcyjnym zalogowanego użytkownika. Każdy użytkownik loguje się na własne konto Airwallex przez przeglądarkę.",
  "marketplace.plugin.airwallex.app":
    "Salda, transakcje, raporty, beneficjenci i karty przez serwer MCP Airwallex z logowaniem w przeglądarce.",
  "marketplace.plugin.airwallex.prompt.balances": "Jakie mam dziś salda w każdej walucie?",
  "marketplace.plugin.airwallex.prompt.cashflow": "Zrób raport przepływów pieniężnych za zeszły miesiąc.",
  "marketplace.plugin.airwallex.prompt.cardSpend": "Które karty miały w tym kwartale największe wydatki?",
  "marketplace.plugin.akiflow.tagline": "Zadania i planowanie kalendarza",
  "marketplace.plugin.akiflow.description":
    "Akiflow pozwala agentom czytać i dodawać zadania, planować dzień oraz sprawdzać wydarzenia w kalendarzu zalogowanego konta. Każdy użytkownik loguje się na własne konto Akiflow przez przeglądarkę.",
  "marketplace.plugin.akiflow.app":
    "Narzędzia do zadań, kalendarza i planowania przez serwer MCP Akiflow z logowaniem w przeglądarce.",
  "marketplace.plugin.akiflow.prompt.today": "Co mam w planie na dziś?",
  "marketplace.plugin.akiflow.prompt.addTask": "Dodaj zadanie: przejrzeć szkic umowy w piątek rano.",
  "marketplace.plugin.akiflow.prompt.freeTime": "Kiedy w tym tygodniu mam dwie wolne godziny na pracę w skupieniu?",
  "marketplace.plugin.aleph.tagline": "Dane finansowe dla FP&A",
  "marketplace.plugin.aleph.description":
    "Aleph pozwala agentom odpytywać dane finansowe, raporty i modele w obszarze roboczym Aleph zalogowanego użytkownika. Każdy użytkownik loguje się na własne konto Aleph przez przeglądarkę.",
  "marketplace.plugin.aleph.app":
    "Zapytania o dane finansowe i raporty przez serwer MCP Aleph z logowaniem w przeglądarce.",
  "marketplace.plugin.aleph.prompt.variance": "Wyjaśnij odchylenie między budżetem a wykonaniem w zeszłym kwartale.",
  "marketplace.plugin.aleph.prompt.burn":
    "Jakie jest nasze miesięczne tempo spalania gotówki w ostatnich sześciu miesiącach?",
  "marketplace.plugin.aleph.prompt.boardSummary":
    "Napisz szkic podsumowania trendów przychodów i marży do materiałów dla zarządu.",
  "marketplace.plugin.algolia.tagline": "Zarządzanie indeksami wyszukiwania",
  "marketplace.plugin.algolia.description":
    "Algolia pozwala agentom przeszukiwać indeksy, czytać i aktualizować ustawienia indeksów oraz sprawdzać analitykę wyszukiwania w aplikacjach, do których zalogowany użytkownik ma dostęp. Każdy użytkownik loguje się na własne konto Algolia przez przeglądarkę.",
  "marketplace.plugin.algolia.app":
    "Wyszukiwanie w indeksach, ustawienia i analityka przez serwer MCP Algolia z logowaniem w przeglądarce.",
  "marketplace.plugin.algolia.prompt.noResults": "Jakie zapytania w zeszłym tygodniu nie zwróciły wyników?",
  "marketplace.plugin.algolia.prompt.settings": "Pokaż atrybuty wyszukiwalne i ustawienia rankingu indeksu products.",
  "marketplace.plugin.algolia.prompt.testQuery": "Wyszukaj w indeksie products 'running shoes' i wyjaśnij ranking.",
  "marketplace.plugin.allo.tagline": "Telefon i SMS dla firm",
  "marketplace.plugin.allo.description":
    "Allo pozwala agentom czytać transkrypcje połączeń i SMS-y, wyszukiwać i aktualizować kontakty oraz pisać szkice SMS-ów w zalogowanym obszarze roboczym. Każdy użytkownik loguje się na własne konto Allo przez przeglądarkę.",
  "marketplace.plugin.allo.app":
    "Narzędzia do połączeń, SMS-ów i kontaktów przez serwer MCP Allo z logowaniem w przeglądarce.",
  "marketplace.plugin.allo.prompt.missed": "Jakich połączeń dziś nie odebrałem i czego chcieli dzwoniący?",
  "marketplace.plugin.allo.prompt.transcript": "Podsumuj moją ostatnią rozmowę z tym klientem.",
  "marketplace.plugin.allo.prompt.contact": "Zaktualizuj kontakt Toma Beckera o nazwę jego nowej firmy.",
  "marketplace.plugin.alphavantage.tagline": "Dane o akcjach i rynkach",
  "marketplace.plugin.alphavantage.description":
    "Alpha Vantage pozwala agentom sprawdzać ceny akcji, fundamenty firm, kursy forex i kryptowalut, wskaźniki ekonomiczne i wskaźniki techniczne. Każdy użytkownik loguje się na własne konto Alpha Vantage przez przeglądarkę.",
  "marketplace.plugin.alphavantage.app":
    "Ceny rynkowe, fundamenty i wskaźniki przez serwer MCP Alpha Vantage z logowaniem w przeglądarce.",
  "marketplace.plugin.alphavantage.prompt.quote": "Jaka jest ostatnia cena MSFT i dzienna zmiana?",
  "marketplace.plugin.alphavantage.prompt.earnings": "Porównaj wyniki z ostatnich czterech kwartałów dla AAPL i GOOGL.",
  "marketplace.plugin.alphavantage.prompt.rsi": "Pokaż 14-dniowy RSI dla NVDA z ostatniego miesiąca.",
  "marketplace.plugin.amplemarket.tagline": "Prospecting i wzbogacanie danych sprzedażowych",
  "marketplace.plugin.amplemarket.description":
    "Amplemarket pozwala agentom znajdować i badać leady, wzbogacać dane firm i kontaktów, sprawdzać aktywność wysyłek oraz dodawać leady do list na zalogowanym koncie. Każdy użytkownik loguje się na własne konto Amplemarket przez przeglądarkę.",
  "marketplace.plugin.amplemarket.app":
    "Wyszukiwanie leadów, wzbogacanie i dane o wysyłkach przez serwer MCP Amplemarket z logowaniem w przeglądarce.",
  "marketplace.plugin.amplemarket.prompt.findLeads":
    "Znajdź szefów finansów w firmach logistycznych w Niemczech z 200 do 1000 pracowników.",
  "marketplace.plugin.amplemarket.prompt.account":
    "Zbadaj tę firmę: stos technologiczny, ostatnie zatrudnienia i finansowanie.",
  "marketplace.plugin.amplemarket.prompt.touchpoints": "Jakie były nasze dotychczasowe kontakty z tym adresem e-mail?",
  "marketplace.plugin.amplitude.tagline": "Analityka produktowa",
  "marketplace.plugin.amplitude.description":
    "Amplitude pozwala agentom odpytywać zdarzenia, wykresy, pulpity i eksperymenty w projektach, do których zalogowany użytkownik ma dostęp. Każdy użytkownik loguje się na własne konto Amplitude przez przeglądarkę.",
  "marketplace.plugin.amplitude.app":
    "Zapytania i wykresy analityki produktowej przez serwer MCP Amplitude z logowaniem w przeglądarce.",
  "marketplace.plugin.amplitude.prompt.retention":
    "Jak zmieniła się retencja w pierwszym tygodniu po ostatnim wydaniu?",
  "marketplace.plugin.amplitude.prompt.funnel": "Gdzie użytkownicy odpadają w lejku rejestracji?",
  "marketplace.plugin.amplitude.prompt.experiment": "Podsumuj wyniki trwającego eksperymentu z kasą.",
  "marketplace.plugin.ando.tagline": "Czat zespołowy z agentami",
  "marketplace.plugin.ando.description":
    "Ando pozwala agentom dołączać do obszaru roboczego jako członkowie, czytać kanały i wątki oraz publikować wiadomości. Każdy użytkownik loguje się na własne konto Ando przez przeglądarkę.",
  "marketplace.plugin.ando.app":
    "Narzędzia do kanałów, wątków i wiadomości przez serwer MCP Ando z logowaniem w przeglądarce.",
  "marketplace.plugin.ando.prompt.catchUp": "Podsumuj, co dziś działo się na kanale produktowym.",
  "marketplace.plugin.ando.prompt.mentions": "W których wątkach jestem wspomniany i nadal czekam z odpowiedzią?",
  "marketplace.plugin.ando.prompt.draftUpdate": "Napisz szkic aktualizacji statusu do wątku o premierze.",
  "marketplace.plugin.apify.tagline": "Web scraping i automatyzacja",
  "marketplace.plugin.apify.description":
    "Apify pozwala agentom przeszukiwać Apify Store, uruchamiać Actory, które zbierają i wyodrębniają dane z sieci, oraz czytać wyniki. Każdy użytkownik loguje się na własne konto Apify przez przeglądarkę.",
  "marketplace.plugin.apify.app":
    "Wyszukiwanie Actorów, uruchomienia i wyniki zbiorów danych przez serwer MCP Apify z logowaniem w przeglądarce.",
  "marketplace.plugin.apify.prompt.findActor": "Znajdź Actora, który wyodrębnia opinie z Map Google.",
  "marketplace.plugin.apify.prompt.scrape": "Zbierz nazwy i ceny produktów z tej strony kategorii.",
  "marketplace.plugin.apify.prompt.lastRun": "Pokaż wyniki mojego ostatniego uruchomienia Actora.",
  "marketplace.plugin.apollo.tagline": "Kontakty B2B i prospecting",
  "marketplace.plugin.apollo.description":
    "Apollo pozwala agentom szukać kontaktów i firm B2B, wzbogacać rekordy oraz sprawdzać sekwencje na zalogowanym koncie. Każdy użytkownik loguje się na własne konto Apollo przez przeglądarkę.",
  "marketplace.plugin.apollo.app":
    "Wyszukiwanie kontaktów, wzbogacanie i sekwencje przez serwer MCP Apollo z logowaniem w przeglądarce.",
  "marketplace.plugin.apollo.prompt.findContacts": "Znajdź wiceprezesów ds. inżynierii w firmach fintech w Londynie.",
  "marketplace.plugin.apollo.prompt.enrich": "Wzbogać tę listę firm o wielkość, branżę i lokalizację.",
  "marketplace.plugin.apollo.prompt.sequences":
    "Które z moich sekwencji miały w tym miesiącu najlepszy wskaźnik odpowiedzi?",
  "marketplace.plugin.artie.tagline": "Potoki danych w czasie rzeczywistym",
  "marketplace.plugin.artie.description":
    "Artie pozwala agentom tworzyć, sprawdzać i zarządzać potokami replikacji baz danych w czasie rzeczywistym na zalogowanym koncie. Każdy użytkownik loguje się na własne konto Artie przez przeglądarkę.",
  "marketplace.plugin.artie.app":
    "Konfiguracja, stan i zarządzanie potokami przez serwer MCP Artie z logowaniem w przeglądarce.",
  "marketplace.plugin.artie.prompt.status": "Które z moich potoków mają teraz błędy lub opóźnienia?",
  "marketplace.plugin.artie.prompt.tables": "Wypisz tabele, które potok Postgres replikuje do Snowflake.",
  "marketplace.plugin.artie.prompt.newPipeline": "Pomóż mi skonfigurować potok z naszej bazy MySQL do BigQuery.",
  "marketplace.plugin.atlan.tagline": "Katalog danych i pochodzenie danych",
  "marketplace.plugin.atlan.description":
    "Atlan pozwala agentom przeszukiwać zasoby danych, czytać pochodzenie danych i właścicieli oraz aktualizować metadane zasobów z uprawnieniami zalogowanego użytkownika. Każdy użytkownik loguje się na własne konto Atlan przez przeglądarkę.",
  "marketplace.plugin.atlan.app":
    "Wyszukiwanie zasobów, pochodzenie danych i metadane przez serwer MCP Atlan z logowaniem w przeglądarce.",
  "marketplace.plugin.atlan.prompt.findTable": "Która tabela zawiera zatwierdzone dane o przychodach?",
  "marketplace.plugin.atlan.prompt.lineage":
    "Pokaż pochodzenie danych wyższego rzędu dla miesięcznego pulpitu odejść klientów.",
  "marketplace.plugin.atlan.prompt.owner": "Kto jest właścicielem tabeli orders i które pulpity z niej korzystają?",
  "marketplace.plugin.attio.tagline": "Rekordy CRM i transakcje",
  "marketplace.plugin.attio.description":
    "Attio pozwala agentom szukać rekordów, aktualizować transakcje, zapisywać notatki i tworzyć zadania w obszarze roboczym zalogowanego konta. Każdy użytkownik loguje się na własne konto Attio przez przeglądarkę.",
  "marketplace.plugin.attio.app":
    "Wyszukiwanie rekordów, aktualizacje transakcji, notatki i zadania przez serwer MCP Attio z logowaniem w przeglądarce.",
  "marketplace.plugin.attio.prompt.staleDeals":
    "Które otwarte transakcje nie miały żadnej aktywności w ostatnich dwóch tygodniach?",
  "marketplace.plugin.attio.prompt.logNote": "Zapisz w transakcji Acme notatkę z ustaleniami z dzisiejszej rozmowy.",
  "marketplace.plugin.attio.prompt.followUp": "Utwórz zadanie: skontaktować się z tym kontaktem w przyszły wtorek.",
  "marketplace.plugin.awsKnowledge.tagline": "Wyszukiwanie w dokumentacji AWS",
  "marketplace.plugin.awsKnowledge.description":
    "AWS Knowledge pozwala agentom przeszukiwać i czytać aktualną dokumentację AWS oraz sprawdzać, które usługi i funkcje są dostępne w każdym regionie AWS. Nie wymaga konta ani klucza.",
  "marketplace.plugin.awsKnowledge.app":
    "Wyszukiwanie w dokumentacji AWS i dostępność regionalna przez serwer MCP AWS Knowledge bez logowania.",
  "marketplace.plugin.awsKnowledge.prompt.region": "Czy Amazon Bedrock jest dostępny w eu-central-1?",
  "marketplace.plugin.awsKnowledge.prompt.bestPractice":
    "Co dokumentacja AWS zaleca w sprawie kontroli dostępu do bucketów S3?",
  "marketplace.plugin.awsKnowledge.prompt.limits": "Jakie są domyślne limity współbieżności Lambda i jak je podnieść?",
  "marketplace.plugin.base44.tagline": "Kreator aplikacji AI",
  "marketplace.plugin.base44.description":
    "Base44 pozwala agentom tworzyć projekty Base44 i nimi zarządzać, edytować kod aplikacji w jej piaskownicy oraz wywoływać API platformy Base44. Każdy użytkownik loguje się na własne konto Base44 przez przeglądarkę.",
  "marketplace.plugin.base44.app":
    "Narzędzia do projektów, kodu aplikacji i platformy przez serwer MCP Base44 z logowaniem w przeglądarce.",
  "marketplace.plugin.base44.prompt.listApps":
    "Wypisz moje aplikacje Base44 i kiedy każda z nich była ostatnio zmieniana.",
  "marketplace.plugin.base44.prompt.newApp": "Utwórz aplikację Base44 do rezerwacji sal konferencyjnych.",
  "marketplace.plugin.base44.prompt.fix": "Napraw walidację formularza na stronie rejestracji w mojej aplikacji.",
  "marketplace.plugin.basecamp.tagline": "Projekty, zadania i wiadomości",
  "marketplace.plugin.basecamp.description":
    "Basecamp pozwala agentom czytać projekty i wątki wiadomości, dodawać zadania i publikować aktualizacje w ramach dostępu, który zalogowany użytkownik już ma. Każdy użytkownik loguje się na własne konto Basecamp przez przeglądarkę.",
  "marketplace.plugin.basecamp.app":
    "Narzędzia do projektów, zadań i wiadomości przez serwer MCP Basecamp z logowaniem w przeglądarce.",
  "marketplace.plugin.basecamp.prompt.catchUp": "Wprowadź mnie w bieżący tydzień projektu przebudowy strony.",
  "marketplace.plugin.basecamp.prompt.overdue": "Które przypisane mi zadania są po terminie?",
  "marketplace.plugin.basecamp.prompt.addTodo": "Dodaj zadanie: przejrzeć listę kontrolną premiery do czwartku.",
  "marketplace.plugin.beehiiv.tagline": "Posty newslettera i subskrybenci",
  "marketplace.plugin.beehiiv.description":
    "beehiiv pozwala agentom czytać posty, subskrybentów i dane o wynikach oraz pisać szkice postów w publikacjach zalogowanego konta. Każdy użytkownik loguje się na własne konto beehiiv przez przeglądarkę.",
  "marketplace.plugin.beehiiv.app":
    "Narzędzia do postów, subskrybentów i analityki przez serwer MCP beehiiv z logowaniem w przeglądarce.",
  "marketplace.plugin.beehiiv.prompt.topPosts":
    "Który z moich ostatnich dziesięciu postów miał najlepsze wskaźniki otwarć i kliknięć?",
  "marketplace.plugin.beehiiv.prompt.growth":
    "Jak zmieniła się liczba moich subskrybentów w tym miesiącu i z jakich źródeł?",
  "marketplace.plugin.beehiiv.prompt.draftPost": "Napisz szkic posta ogłaszającego nasz nowy cennik.",
  "marketplace.plugin.betterstack.tagline": "Dostępność, logi i incydenty",
  "marketplace.plugin.betterstack.description":
    "Better Stack pozwala agentom sprawdzać monitory i incydenty, odpytywać logi i metryki oraz czytać grafiki dyżurów w zalogowanym zespole. Każdy użytkownik loguje się na własne konto Better Stack przez przeglądarkę.",
  "marketplace.plugin.betterstack.app":
    "Narzędzia do monitorów, incydentów i logów przez serwer MCP Better Stack z logowaniem w przeglądarce.",
  "marketplace.plugin.betterstack.prompt.incidents": "Które incydenty są otwarte i co je spowodowało?",
  "marketplace.plugin.betterstack.prompt.errors": "Znajdź najczęstsze błędy w logach API z ostatniej godziny.",
  "marketplace.plugin.betterstack.prompt.onCall": "Kto ma dyżur w ten weekend?",
  "marketplace.plugin.bird.tagline": "API do e-maili, SMS-ów i WhatsApp",
  "marketplace.plugin.bird.description":
    "Bird pozwala agentom wysyłać e-maile, SMS-y i wiadomości WhatsApp, weryfikować domeny, zarządzać numerami i sprawdzać dostarczanie wiadomości w obszarze roboczym zalogowanego konta. Każdy użytkownik loguje się na własne konto Bird przez przeglądarkę.",
  "marketplace.plugin.bird.app":
    "Narzędzia do wiadomości, domen, numerów i dostarczania przez serwer MCP Bird z logowaniem w przeglądarce.",
  "marketplace.plugin.bird.prompt.delivery":
    "Dlaczego ostatni e-mail z resetem hasła na ten adres nie został dostarczony?",
  "marketplace.plugin.bird.prompt.domain": "Sprawdź rekordy DNS naszej domeny nadawczej i powiedz, czego brakuje.",
  "marketplace.plugin.bird.prompt.testSms": "Wyślij testowy SMS z nowym szablonem na mój numer.",
  "marketplace.plugin.blotato.tagline": "Publikowanie w mediach społecznościowych",
  "marketplace.plugin.blotato.description":
    "Blotato pozwala agentom pisać szkice, planować i publikować posty na kontach społecznościowych, które użytkownik połączy w Blotato. Każdy użytkownik loguje się na własne konto Blotato przez przeglądarkę.",
  "marketplace.plugin.blotato.app":
    "Szkice, planowanie i publikowanie postów przez serwer MCP Blotato z logowaniem w przeglądarce.",
  "marketplace.plugin.blotato.prompt.draftThread": "Napisz szkic posta na LinkedIn na podstawie tego artykułu z bloga.",
  "marketplace.plugin.blotato.prompt.schedule": "Zaplanuj ten post na wtorek o 9:00 na moim koncie X.",
  "marketplace.plugin.blotato.prompt.queue": "Jakie posty są zaplanowane na ten tydzień?",
  "marketplace.plugin.brex.tagline": "Wydatki, karty i rachunki",
  "marketplace.plugin.brex.description":
    "Brex pozwala agentom wyszukiwać wydatki, użytkowników, karty, transakcje bankowe i rachunki na koncie zalogowanego użytkownika. Każdy użytkownik loguje się na własne konto Brex przez przeglądarkę.",
  "marketplace.plugin.brex.app":
    "Wyszukiwanie wydatków, kart, transakcji i rachunków przez serwer MCP Brex z logowaniem w przeglądarce.",
  "marketplace.plugin.brex.prompt.missingReceipts": "Do których moich wydatków z tego miesiąca brakuje paragonów?",
  "marketplace.plugin.brex.prompt.teamSpend": "Podsumuj wydatki kartami według zespołów za zeszły kwartał.",
  "marketplace.plugin.brex.prompt.bills": "Które rachunki mają termin w ciągu najbliższych dwóch tygodni?",
  "marketplace.plugin.brightdata.tagline": "Wyszukiwanie w sieci i scraping",
  "marketplace.plugin.brightdata.description":
    "Bright Data pozwala agentom przeszukiwać sieć, czytać strony jako Markdown i zbierać uporządkowane dane z publicznych witryn przez infrastrukturę omijania blokad i przeglądarek Bright Data. Każdy użytkownik loguje się na własne konto Bright Data przez przeglądarkę, a żądania zużywają limit tego konta.",
  "marketplace.plugin.brightdata.app":
    "Wyszukiwanie w sieci, scraping stron i uporządkowane dane z sieci przez serwer MCP Bright Data z logowaniem w przeglądarce.",
  "marketplace.plugin.brightdata.prompt.search": "Wyszukaj w sieci najnowsze opinie o tym produkcie i je podsumuj.",
  "marketplace.plugin.brightdata.prompt.scrape": "Przeczytaj tę stronę jako Markdown i wypisz ceny, które pokazuje.",
  "marketplace.plugin.brightdata.prompt.compare":
    "Zbierz publiczne strony z cennikami tych trzech konkurentów i porównaj plany.",
  "marketplace.plugin.browserless.tagline": "Przeglądarki w chmurze dla agentów",
  "marketplace.plugin.browserless.description":
    "Browserless pozwala agentom otwierać strony w hostowanej przeglądarce, czytać ich zawartość, robić zrzuty ekranu i tworzyć PDF-y, także na stronach, które wymagają JavaScriptu. Każdy użytkownik loguje się na własne konto Browserless przez przeglądarkę.",
  "marketplace.plugin.browserless.app":
    "Sesje hostowanej przeglądarki, zawartość stron, zrzuty ekranu i PDF-y przez serwer MCP Browserless z logowaniem w przeglądarce.",
  "marketplace.plugin.browserless.prompt.readPage": "Otwórz tę stronę w przeglądarce i podaj mi jej główny tekst.",
  "marketplace.plugin.browserless.prompt.screenshot": "Zrób zrzut ekranu całej strony z naszym cennikiem.",
  "marketplace.plugin.browserless.prompt.pdf": "Zrób PDF z tego artykułu.",
  "marketplace.plugin.buffer.tagline": "Planowanie postów w mediach społecznościowych",
  "marketplace.plugin.buffer.description":
    "Buffer pozwala agentom czytać połączone kanały, kolejkę postów, szkice i pomysły, czytać analitykę postów oraz pisać szkice, planować i edytować posty. Każdy użytkownik loguje się na własne konto Buffer przez przeglądarkę.",
  "marketplace.plugin.buffer.app":
    "Kanały, kolejka, szkice, pomysły i analityka postów przez serwer MCP Buffer z logowaniem w przeglądarce.",
  "marketplace.plugin.buffer.prompt.queue": "Co mam w kolejce Buffer na ten tydzień?",
  "marketplace.plugin.buffer.prompt.draft":
    "Napisz szkic posta na LinkedIn o naszym nowym wydaniu i zapisz go jako szkic w Buffer.",
  "marketplace.plugin.buffer.prompt.analytics":
    "Które z moich postów z zeszłego miesiąca miały największe zaangażowanie?",
  "marketplace.plugin.buildkite.tagline": "Potoki CI i buildy",
  "marketplace.plugin.buildkite.description":
    "Buildkite pozwala agentom czytać potoki, buildy, zadania, logi i wyniki testów oraz sprawdzać, dlaczego build się nie udał, w organizacjach zalogowanego konta. Każdy użytkownik loguje się na własne konto Buildkite przez przeglądarkę.",
  "marketplace.plugin.buildkite.app":
    "Potoki, buildy, logi zadań i wyniki testów przez serwer MCP Buildkite z logowaniem w przeglądarce.",
  "marketplace.plugin.buildkite.prompt.failedBuild": "Dlaczego ostatni build na main się nie udał?",
  "marketplace.plugin.buildkite.prompt.flaky": "Które testy najczęściej zawodziły w buildach z ostatniego tygodnia?",
  "marketplace.plugin.buildkite.prompt.status": "Pokaż status otwartych buildów dla tej gałęzi.",
  "marketplace.plugin.calendly.tagline": "Planowanie spotkań i dostępność",
  "marketplace.plugin.calendly.description":
    "Calendly pozwala agentom sprawdzać dostępność, wyszukiwać zaplanowane wydarzenia i zaproszonych oraz zarządzać typami wydarzeń i linkami do rezerwacji. Każdy użytkownik loguje się na własne konto Calendly przez przeglądarkę.",
  "marketplace.plugin.calendly.app":
    "Dostępność, zaplanowane wydarzenia i linki do rezerwacji przez serwer MCP Calendly z logowaniem w przeglądarce.",
  "marketplace.plugin.calendly.prompt.week": "Jakie spotkania w Calendly mam w tym tygodniu?",
  "marketplace.plugin.calendly.prompt.availability": "Kiedy w czwartek mam wolne 30 minut na spotkanie?",
  "marketplace.plugin.calendly.prompt.link": "Podaj mi link do rezerwacji dla mojego typu wydarzenia: rozmowa wstępna.",
  "marketplace.plugin.cartesia.tagline": "Mowa i głosy",
  "marketplace.plugin.cartesia.description":
    "Cartesia pozwala agentom zamieniać tekst na mowę, transkrybować nagrania oraz wyświetlać, klonować i lokalizować głosy. Każdy użytkownik loguje się na własne konto Cartesia przez przeglądarkę, a każde generowanie zużywa kredyty tego konta.",
  "marketplace.plugin.cartesia.app":
    "Zamiana tekstu na mowę, transkrypcja i zarządzanie głosami przez serwer MCP Cartesia z logowaniem w przeglądarce.",
  "marketplace.plugin.cartesia.prompt.speech":
    "Przeczytaj ten akapit na głos ciepłym głosem Cartesia i daj mi nagranie.",
  "marketplace.plugin.cartesia.prompt.voices": "Wypisz głosy Cartesia, które mówią po niemiecku.",
  "marketplace.plugin.cartesia.prompt.transcribe": "Zrób transkrypcję tego pliku audio.",
  "marketplace.plugin.circleback.tagline": "Notatki i transkrypcje ze spotkań",
  "marketplace.plugin.circleback.description":
    "Circleback pozwala agentom przeszukiwać spotkania, czytać notatki, transkrypcje i zadania do wykonania oraz wyszukiwać osoby i firmy, które w nich występują. Każdy użytkownik loguje się na własne konto Circleback przez przeglądarkę.",
  "marketplace.plugin.circleback.app":
    "Spotkania, notatki, transkrypcje i zadania do wykonania przez serwer MCP Circleback z logowaniem w przeglądarce.",
  "marketplace.plugin.circleback.prompt.lastMeeting":
    "Podsumuj moje ostatnie spotkanie z Acme i jego zadania do wykonania.",
  "marketplace.plugin.circleback.prompt.mentions":
    "Znajdź, gdzie w transkrypcjach spotkań z tego miesiąca pojawił się temat cen.",
  "marketplace.plugin.circleback.prompt.openItems": "Które przypisane mi zadania do wykonania są jeszcze otwarte?",
  "marketplace.plugin.clarify.tagline": "Dane i sygnały przemysłowe",
  "marketplace.plugin.clarify.description":
    "Clarify pozwala agentom czytać sygnały, szeregi czasowe i zdarzenia z danych przemysłowych zalogowanej organizacji Clarify. Każdy użytkownik loguje się na własne konto Clarify przez przeglądarkę.",
  "marketplace.plugin.clarify.app":
    "Sygnały przemysłowe, szeregi czasowe i zdarzenia przez serwer MCP Clarify z logowaniem w przeglądarce.",
  "marketplace.plugin.clarify.prompt.trend":
    "Jak zmieniły się sygnały temperatury w tym zakładzie w ciągu ostatnich 24 godzin?",
  "marketplace.plugin.clarify.prompt.anomalies": "Które sygnały wyszły w tym tygodniu poza swój normalny zakres?",
  "marketplace.plugin.clarify.prompt.find": "Znajdź sygnały, które mierzą ciśnienie w pompie.",
  "marketplace.plugin.clerk.tagline": "Uwierzytelnianie i użytkownicy",
  "marketplace.plugin.clerk.description":
    "Clerk pozwala agentom tworzyć i konfigurować aplikacje Clerk, wyświetlać ustawienia uwierzytelniania, zarządzać użytkownikami i sprawdzać rekordy DNS instancji produkcyjnych. Każdy użytkownik loguje się na własne konto Clerk przez przeglądarkę.",
  "marketplace.plugin.clerk.app":
    "Aplikacje, ustawienia uwierzytelniania i użytkownicy przez serwer MCP Clerk z logowaniem w przeglądarce.",
  "marketplace.plugin.clerk.prompt.apps": "Wypisz moje aplikacje Clerk i ich instancje.",
  "marketplace.plugin.clerk.prompt.signups": "Kto zarejestrował się w tym tygodniu w mojej instancji deweloperskiej?",
  "marketplace.plugin.clerk.prompt.dns": "Jakich rekordów DNS nadal potrzebuje moja instancja produkcyjna?",
  "marketplace.plugin.clickhouse.tagline": "Zapytania ClickHouse Cloud tylko do odczytu",
  "marketplace.plugin.clickhouse.description":
    "ClickHouse Cloud pozwala agentom wyświetlać usługi, bazy danych i tabele, uruchamiać zapytania SELECT tylko do odczytu oraz czytać kopie zapasowe, ClickPipes i koszty. Każdy użytkownik loguje się na własne konto ClickHouse Cloud przez przeglądarkę, a zdalny serwer MCP trzeba włączyć dla każdej usługi.",
  "marketplace.plugin.clickhouse.app":
    "Usługi, schematy, zapytania tylko do odczytu i koszty przez serwer MCP ClickHouse Cloud z logowaniem w przeglądarce.",
  "marketplace.plugin.clickhouse.prompt.tables": "Jakie tabele są w bazie analytics mojej usługi produkcyjnej?",
  "marketplace.plugin.clickhouse.prompt.query": "Ile zdarzeń dziennie zapisaliśmy w zeszłym tygodniu?",
  "marketplace.plugin.clickhouse.prompt.cost": "Ile kosztowała moja organizacja ClickHouse Cloud w zeszłym miesiącu?",
  "marketplace.plugin.close.tagline": "CRM sprzedażowy",
  "marketplace.plugin.close.description":
    "Close pozwala agentom szukać leadów, kontaktów i szans sprzedaży, czytać historię aktywności oraz zapisywać notatki i zadania. Każdy użytkownik loguje się na własne konto Close przez przeglądarkę i przy logowaniu sam wybiera zakres dostępu.",
  "marketplace.plugin.close.app":
    "Leady, kontakty, szanse sprzedaży i aktywności przez serwer MCP Close z logowaniem w przeglądarce.",
  "marketplace.plugin.close.prompt.stale":
    "Które otwarte szanse sprzedaży nie miały żadnej aktywności w ostatnich dwóch tygodniach?",
  "marketplace.plugin.close.prompt.lead": "Podsumuj historię leada Acme.",
  "marketplace.plugin.close.prompt.note": "Zapisz przy tym leadzie notatkę z ustaleniami z dzisiejszej rozmowy.",
  "marketplace.plugin.cloudinary.tagline": "Zasoby graficzne i wideo",
  "marketplace.plugin.cloudinary.description":
    "Cloudinary pozwala agentom wyszukiwać, przesyłać, oznaczać tagami i porządkować obrazy, wideo i pliki oraz tworzyć adresy URL transformacji. Każdy użytkownik loguje się na własne konto Cloudinary przez przeglądarkę.",
  "marketplace.plugin.cloudinary.app":
    "Wyszukiwanie zasobów, przesyłanie, tagowanie i foldery przez serwer MCP Cloudinary z logowaniem w przeglądarce.",
  "marketplace.plugin.cloudinary.prompt.find": "Znajdź na moim koncie Cloudinary zdjęcia produktów z tagiem summer.",
  "marketplace.plugin.cloudinary.prompt.upload": "Prześlij ten obraz do folderu marketing.",
  "marketplace.plugin.cloudinary.prompt.resize":
    "Podaj mi adres URL tego obrazu zmniejszonego do szerokości 800 pikseli.",
  "marketplace.plugin.coda.tagline": "Dokumenty, strony i tabele",
  "marketplace.plugin.coda.description":
    "Coda pozwala agentom czytać i zapisywać dokumenty, strony i tabele w obszarze roboczym zalogowanego konta. Każdy użytkownik loguje się na własne konto Coda przez przeglądarkę.",
  "marketplace.plugin.coda.app": "Dokumenty, strony i tabele przez serwer MCP Coda z logowaniem w przeglądarce.",
  "marketplace.plugin.coda.prompt.summary": "Podsumuj dokument z planem projektu w Coda.",
  "marketplace.plugin.coda.prompt.table": "Które wiersze w tabeli śledzenia premiery są nadal otwarte?",
  "marketplace.plugin.coda.prompt.page":
    "Napisz szkic nowej strony w tym dokumencie z notatkami z dzisiejszego spotkania.",
  "marketplace.plugin.coingecko.tagline": "Dane rynkowe kryptowalut",
  "marketplace.plugin.coingecko.description":
    "CoinGecko pozwala agentom czytać bieżące i historyczne ceny kryptowalut, kapitalizację rynkową, wolumen obrotu i dane tokenów z API CoinGecko. Serwer publiczny nie wymaga konta ani klucza.",
  "marketplace.plugin.coingecko.app": "Ceny kryptowalut i dane rynkowe przez serwer MCP CoinGecko bez logowania.",
  "marketplace.plugin.coingecko.prompt.price": "Jakie są teraz ceny Bitcoina i Ethereum w EUR?",
  "marketplace.plugin.coingecko.prompt.topMovers":
    "Która z 100 największych monet zmieniła się najbardziej w ciągu ostatnich 24 godzin?",
  "marketplace.plugin.coingecko.prompt.history": "Pokaż dzienną cenę zamknięcia Solany z ostatnich 30 dni.",
  "marketplace.plugin.coinmarketcap.tagline": "Dane rynkowe i wiadomości o kryptowalutach",
  "marketplace.plugin.coinmarketcap.description":
    "CoinMarketCap pozwala agentom czytać ceny kryptowalut, dane rynkowe, wskaźniki techniczne, metryki on-chain, nastroje rynku i wiadomości o kryptowalutach z CoinMarketCap. Każdy użytkownik loguje się na własne konto CoinMarketCap przez przeglądarkę lub łączy się kluczem API. Darmowe konto zawiera miesięczne kredyty. Narzędzia tylko czytają dane: nie mogą handlować ani przenosić środków.",
  "marketplace.plugin.coinmarketcap.app":
    "Ceny kryptowalut, dane rynkowe, wskaźniki i wiadomości przez serwer MCP CoinMarketCap z logowaniem w przeglądarce lub kluczem API.",
  "marketplace.plugin.coinmarketcap.prompt.price":
    "Jakie są teraz ceny Bitcoina i Ethereum i jak zmieniły się w ciągu ostatnich 7 dni?",
  "marketplace.plugin.coinmarketcap.prompt.market":
    "Daj mi przegląd rynku: łączna kapitalizacja, dominacja Bitcoina i indeks strachu i chciwości.",
  "marketplace.plugin.coinmarketcap.prompt.rsi": "Pokaż 14-dniowy RSI i MACD dla Solany i powiedz, co sugerują.",
  "marketplace.plugin.convex.tagline": "Wskazówki do konfiguracji aplikacji Convex",
  "marketplace.plugin.convex.description":
    "Convex daje agentom instrukcję Convex do zaczynania nowej aplikacji lub dodawania Convex do istniejącego projektu oraz wskazówki o indeksach, paginacji i skalowaniu. Te narzędzia ze wskazówkami nie wymagają konta ani klucza.",
  "marketplace.plugin.convex.app":
    "Wskazówki do konfiguracji i skalowania aplikacji Convex przez serwer MCP Convex bez logowania.",
  "marketplace.plugin.convex.prompt.newApp": "Zacznij nową aplikację Convex ze wspólną listą zadań i logowaniem.",
  "marketplace.plugin.convex.prompt.addConvex": "Dodaj Convex jako backend tego istniejącego projektu React.",
  "marketplace.plugin.convex.prompt.scaling":
    "Jak zaindeksować i podzielić na strony tabelę wiadomości, która urośnie do milionów wierszy?",
  "marketplace.plugin.craft.tagline": "Notatki, dokumenty i zadania",
  "marketplace.plugin.craft.description":
    "Craft pozwala agentom czytać, przeszukiwać i aktualizować dokumenty i zadania w przestrzeni Craft, którą zatwierdzi użytkownik. Każdy użytkownik loguje się na własne konto Craft przez przeglądarkę.",
  "marketplace.plugin.craft.app":
    "Dokumenty, wyszukiwanie i zadania przez serwer MCP Craft z logowaniem w przeglądarce.",
  "marketplace.plugin.craft.prompt.search": "Znajdź moje notatki w Craft o planie rozwoju na Q3.",
  "marketplace.plugin.craft.prompt.summary": "Podsumuj dzienne notatki z tego tygodnia.",
  "marketplace.plugin.craft.prompt.tasks": "Dodaj te zadania do wykonania jako zadania w Craft.",
  "marketplace.plugin.crustdata.tagline": "Dane o firmach i ludziach",
  "marketplace.plugin.crustdata.description":
    "Crustdata pozwala agentom szukać i wzbogacać dane firm i osób, przeszukiwać oferty pracy oraz śledzić posty w mediach społecznościowych. Każdy użytkownik loguje się na własne konto Crustdata przez przeglądarkę, a każde żądanie zużywa kredyty tego konta.",
  "marketplace.plugin.crustdata.app":
    "Wyszukiwanie i wzbogacanie danych firm i osób, oferty pracy i posty przez serwer MCP Crustdata z logowaniem w przeglądarce.",
  "marketplace.plugin.crustdata.prompt.companies":
    "Znajdź firmy fintech po rundzie Series A w Berlinie, które zatrudniają od 50 do 200 osób.",
  "marketplace.plugin.crustdata.prompt.profile":
    "Daj mi profil tej firmy: liczba pracowników, finansowanie i ostatnie zatrudnienia.",
  "marketplace.plugin.crustdata.prompt.jobs": "Na jakie stanowiska inżynierskie ta firma teraz rekrutuje?",
  "marketplace.plugin.customerio.tagline": "Dane o komunikacji z klientami",
  "marketplace.plugin.customerio.description":
    "Customer.io pozwala agentom czytać osoby, segmenty, kampanie, wysyłki masowe i metryki wiadomości w obszarach roboczych wybranych przez użytkownika. Każdy użytkownik loguje się na własne konto Customer.io przez przeglądarkę, a administrator musi najpierw włączyć MCP dla konta.",
  "marketplace.plugin.customerio.app":
    "Osoby, segmenty, kampanie i metryki wiadomości przez serwer MCP Customer.io z logowaniem w przeglądarce.",
  "marketplace.plugin.customerio.prompt.campaigns": "Jak wypadły moje aktywne kampanie Customer.io w zeszłym miesiącu?",
  "marketplace.plugin.customerio.prompt.segment": "Ile osób jest w segmencie użytkowników próbnych?",
  "marketplace.plugin.customerio.prompt.person": "Pokaż profil i ostatnie wiadomości tego klienta.",
  "marketplace.plugin.dart.tagline": "Zadania i dokumenty projektowe",
  "marketplace.plugin.dart.description":
    "Dart pozwala agentom czytać, tworzyć i aktualizować zadania, projekty i dokumenty w obszarze roboczym zalogowanego konta. Każdy użytkownik loguje się na własne konto Dart przez przeglądarkę.",
  "marketplace.plugin.dart.app": "Zadania, projekty i dokumenty przez serwer MCP Dart z logowaniem w przeglądarce.",
  "marketplace.plugin.dart.prompt.mine": "Jakie zadania w Dart są przypisane do mnie w tym tygodniu?",
  "marketplace.plugin.dart.prompt.create": "Utwórz zadania w Dart dla każdego kroku tego planu.",
  "marketplace.plugin.dart.prompt.doc": "Podsumuj dokument z opisem projektu w Dart.",
  "marketplace.plugin.datadog.tagline": "Monitoring, logi i ślady",
  "marketplace.plugin.datadog.description":
    "Datadog pozwala agentom przeszukiwać logi, metryki, ślady, monitory, pulpity i incydenty w organizacji zalogowanego konta. Każdy użytkownik loguje się na własne konto Datadog w witrynie US1 przez przeglądarkę.",
  "marketplace.plugin.datadog.app":
    "Logi, metryki, ślady, monitory i incydenty przez serwer MCP Datadog z logowaniem w przeglądarce.",
  "marketplace.plugin.datadog.prompt.errors": "Które usługi miały najwięcej błędów w ostatniej godzinie?",
  "marketplace.plugin.datadog.prompt.monitor": "Dlaczego alarmuje monitor opóźnień kasy?",
  "marketplace.plugin.datadog.prompt.incident": "Podsumuj otwarte incydenty i ich status.",
  "marketplace.plugin.datadogEu.tagline": "Monitoring, logi i ślady",
  "marketplace.plugin.datadogEu.description":
    "Datadog EU pozwala agentom przeszukiwać logi, metryki, ślady, monitory, pulpity i incydenty w organizacji zalogowanego konta. Każdy użytkownik loguje się na własne konto Datadog w witrynie EU (datadoghq.eu) przez przeglądarkę.",
  "marketplace.plugin.datadogEu.app":
    "Logi, metryki, ślady, monitory i incydenty przez serwer MCP Datadog EU z logowaniem w przeglądarce.",
  "marketplace.plugin.datadogEu.prompt.errors": "Które usługi miały najwięcej błędów w ostatniej godzinie?",
  "marketplace.plugin.datadogEu.prompt.monitor": "Dlaczego alarmuje monitor opóźnień kasy?",
  "marketplace.plugin.datadogEu.prompt.incident": "Podsumuj otwarte incydenty i ich status.",
  "marketplace.plugin.dataforseo.tagline": "Dane SEO i wyszukiwania",
  "marketplace.plugin.dataforseo.description":
    "DataForSEO pozwala agentom czytać wyniki wyszukiwania, wolumeny słów kluczowych, linki zwrotne, pozycje w rankingach i dane on-page. Każdy użytkownik loguje się na własne konto DataForSEO przez przeglądarkę, a każde żądanie jest płatne z salda tego konta.",
  "marketplace.plugin.dataforseo.app":
    "Wyniki wyszukiwania, słowa kluczowe, linki zwrotne i pozycje w rankingach przez serwer MCP DataForSEO z logowaniem w przeglądarce.",
  "marketplace.plugin.dataforseo.prompt.keywords":
    "Jaki jest miesięczny wolumen wyszukiwań tych słów kluczowych w USA?",
  "marketplace.plugin.dataforseo.prompt.serp": "Kto jest w pierwszej dziesiątce wyników Google dla tego zapytania?",
  "marketplace.plugin.dataforseo.prompt.backlinks": "Podsumuj profil linków zwrotnych tej domeny.",
  "marketplace.plugin.dealroom.tagline": "Dane o startupach i inwestorach",
  "marketplace.plugin.dealroom.description":
    "Dealroom pozwala agentom szukać firm, inwestorów, rund finansowania i założycieli oraz analizować inwestorów i współinwestorów. Każdy użytkownik loguje się na własne konto Dealroom przez przeglądarkę, a dostęp MCP wymaga miejsca Dealroom Premium.",
  "marketplace.plugin.dealroom.app":
    "Firmy, inwestorzy, rundy finansowania i założyciele przez serwer MCP Dealroom z logowaniem w przeglądarce.",
  "marketplace.plugin.dealroom.prompt.rounds":
    "Które europejskie startupy climate tech zebrały w tym kwartale rundę Series A?",
  "marketplace.plugin.dealroom.prompt.investor": "W które firmy ten inwestor zainwestował w ostatnich dwóch latach?",
  "marketplace.plugin.dealroom.prompt.company":
    "Daj mi profil tego startupu: finansowanie, inwestorzy i liczba pracowników.",
  "marketplace.plugin.deepledger.tagline": "Księgowość dla QuickBooks i Xero",
  "marketplace.plugin.deepledger.description":
    "DeepLedger pozwala agentom czytać i księgować transakcje, raporty, należności i zobowiązania w QuickBooks Online, Xero i Bill.com oraz pomagać w uzgadnianiu i zamknięciu miesiąca. Każdy użytkownik loguje się na własne konto DeepLedger przez przeglądarkę.",
  "marketplace.plugin.deepledger.app":
    "Księgowość, raporty i zamknięcie miesiąca przez serwer MCP DeepLedger z logowaniem w przeglądarce.",
  "marketplace.plugin.deepledger.prompt.pnl": "Pokaż rachunek zysków i strat za zeszły miesiąc.",
  "marketplace.plugin.deepledger.prompt.uncategorized": "Które transakcje bankowe nie mają jeszcze kategorii?",
  "marketplace.plugin.deepledger.prompt.receivables": "Które faktury są przeterminowane o ponad 30 dni?",
  "marketplace.plugin.deepwiki.tagline": "Dokumentacja publicznych repozytoriów GitHub",
  "marketplace.plugin.deepwiki.description":
    "DeepWiki pozwala agentom czytać wygenerowaną dokumentację publicznych repozytoriów GitHub i zadawać pytania o ich kod. Nie wymaga konta ani klucza.",
  "marketplace.plugin.deepwiki.app":
    "Dokumentacja repozytoriów i pytania o kod przez serwer MCP DeepWiki bez logowania.",
  "marketplace.plugin.deepwiki.prompt.architecture": "Wyjaśnij architekturę repozytorium facebook/react.",
  "marketplace.plugin.deepwiki.prompt.whereDefined":
    "Gdzie w vercel/next.js jest zaimplementowana pamięć podręczna routera?",
  "marketplace.plugin.deepwiki.prompt.topics": "Wypisz tematy dokumentacji repozytorium tokio-rs/tokio.",
  "marketplace.plugin.dida365.tagline": "Zadania i listy",
  "marketplace.plugin.dida365.description":
    "DIDA (滴答清单) pozwala agentom czytać, dodawać i aktualizować zadania i listy. Każdy użytkownik loguje się na własne konto DIDA przez przeglądarkę.",
  "marketplace.plugin.dida365.app": "Zadania i listy przez serwer MCP DIDA z logowaniem w przeglądarce.",
  "marketplace.plugin.dida365.prompt.today": "Jakie zadania w DIDA mają dziś termin?",
  "marketplace.plugin.dida365.prompt.capture": "Dodaj te zadania do wykonania do mojej skrzynki DIDA Inbox.",
  "marketplace.plugin.dida365.prompt.week": "Jakie zadania w DIDA wykonałem w zeszłym tygodniu?",
  "marketplace.plugin.digitalocean.tagline": "Zasoby i aplikacje w chmurze",
  "marketplace.plugin.digitalocean.description":
    "DigitalOcean pozwala agentom znajdować i uruchamiać narzędzia do App Platform, Droplets, baz danych, Kubernetes, Spaces i sieci przez jeden adres routera. Każdy użytkownik loguje się na własne konto DigitalOcean przez przeglądarkę.",
  "marketplace.plugin.digitalocean.app":
    "Aplikacje, Droplets, bazy danych i inne zasoby w chmurze przez serwer MCP DigitalOcean z logowaniem w przeglądarce.",
  "marketplace.plugin.digitalocean.prompt.droplets": "Wypisz moje Droplets wraz z regionami i rozmiarami.",
  "marketplace.plugin.digitalocean.prompt.deploy":
    "Dlaczego ostatnie wdrożenie mojej aplikacji App Platform się nie udało?",
  "marketplace.plugin.digitalocean.prompt.databases":
    "Jakie zarządzane bazy danych mam i z jakiego planu korzysta każda z nich?",
  "marketplace.plugin.dropbox.tagline": "Pliki i foldery",
  "marketplace.plugin.dropbox.description":
    "Dropbox pozwala agentom wyświetlać, przeszukiwać, czytać i przesyłać pliki i foldery oraz tworzyć linki do udostępniania. Każdy użytkownik loguje się na własne konto Dropbox przez przeglądarkę.",
  "marketplace.plugin.dropbox.app":
    "Wyszukiwanie, czytanie, przesyłanie i udostępnianie plików przez serwer MCP Dropbox z logowaniem w przeglądarce.",
  "marketplace.plugin.dropbox.prompt.find": "Znajdź w moim Dropbox najnowszą wersję raportu za Q3.",
  "marketplace.plugin.dropbox.prompt.summary": "Podsumuj pliki PDF w moim folderze Contracts.",
  "marketplace.plugin.dropbox.prompt.save": "Zapisz ten szkic w moim folderze Drafts w Dropbox.",
  "marketplace.plugin.eden.tagline": "Treści i posty twórców",
  "marketplace.plugin.eden.description":
    "Eden pozwala agentom badać posty w mediach społecznościowych, czytać analitykę z wielu platform oraz pisać szkice i planować posty, które czekają na zatwierdzenie przez użytkownika. Każdy użytkownik loguje się na własne konto Eden przez przeglądarkę.",
  "marketplace.plugin.eden.app":
    "Badanie postów, analityka, szkice i planowanie przez serwer MCP Eden z logowaniem w przeglądarce.",
  "marketplace.plugin.eden.prompt.trends": "Które posty w mojej niszy wypadły w tym tygodniu najlepiej?",
  "marketplace.plugin.eden.prompt.analytics": "Jak moje posty wypadły na różnych platformach w zeszłym miesiącu?",
  "marketplace.plugin.eden.prompt.draft": "Napisz trzy pomysły na posty na podstawie tego artykułu i zapisz je w Eden.",
  "marketplace.plugin.era.tagline": "Finanse osobiste",
  "marketplace.plugin.era.description":
    "Era pozwala agentom czytać konta, transakcje i wnioski z kont bankowych, które użytkownik połączy z Era. Każdy użytkownik loguje się na własne konto Era przez przeglądarkę.",
  "marketplace.plugin.era.app": "Konta, transakcje i wnioski przez serwer MCP Era z logowaniem w przeglądarce.",
  "marketplace.plugin.era.prompt.spending": "Ile wydałem na restauracje w zeszłym miesiącu?",
  "marketplace.plugin.era.prompt.subscriptions": "Za jakie cykliczne subskrypcje płacę?",
  "marketplace.plugin.era.prompt.balances": "Podsumuj salda moich kont.",
  "marketplace.plugin.etoro.tagline": "Portfel i dane rynkowe",
  "marketplace.plugin.etoro.description":
    "eToro pozwala agentom czytać portfel, pozycje i dane rynkowe użytkownika przez eToro Public API oraz wyszukiwać trasy tego API. Każdy użytkownik loguje się na własne konto eToro przez przeglądarkę, a serwer może też wywoływać trasy API, które zmieniają konto, takie jak zlecenia.",
  "marketplace.plugin.etoro.app":
    "Portfel, pozycje i trasy Public API przez serwer MCP eToro z logowaniem w przeglądarce.",
  "marketplace.plugin.etoro.prompt.portfolio": "Podsumuj mój portfel eToro i jak zmienił się dzisiaj.",
  "marketplace.plugin.etoro.prompt.copied": "Których traderów kopiuję i jak im idzie?",
  "marketplace.plugin.etoro.prompt.routes": "Które trasy eToro Public API zwracają dane rynkowe?",
  "marketplace.plugin.evernote.tagline": "Notatki i zeszyty",
  "marketplace.plugin.evernote.description":
    "Evernote pozwala agentom czytać, przeszukiwać i tworzyć notatki. Każdy użytkownik loguje się na własne konto Evernote przez przeglądarkę.",
  "marketplace.plugin.evernote.app":
    "Wyszukiwanie, czytanie i tworzenie notatek przez serwer MCP Evernote z logowaniem w przeglądarce.",
  "marketplace.plugin.evernote.prompt.search": "Znajdź moje notatki w Evernote o remoncie kuchni.",
  "marketplace.plugin.evernote.prompt.summary": "Podsumuj notatki, które zapisałem w zeszłym tygodniu.",
  "marketplace.plugin.evernote.prompt.create": "Utwórz notatkę w Evernote z tymi notatkami ze spotkania.",
  "marketplace.plugin.exa.tagline": "Wyszukiwanie w sieci dla agentów",
  "marketplace.plugin.exa.description":
    "Exa pozwala agentom przeszukiwać sieć i czytać strony jako czysty tekst. Nie wymaga konta ani klucza.",
  "marketplace.plugin.exa.app": "Wyszukiwanie w sieci i czytanie stron przez serwer MCP Exa bez logowania.",
  "marketplace.plugin.exa.prompt.findPapers":
    "Znajdź najnowsze prace o ewaluacji generowania wspomaganego wyszukiwaniem.",
  "marketplace.plugin.exa.prompt.companyResearch": "Znajdź oficjalne strony dokumentacji Stripe Billing API.",
  "marketplace.plugin.exa.prompt.readPage": "Przeczytaj ten wpis na blogu i wypisz jego najważniejsze punkty.",
  "marketplace.plugin.excalidraw.tagline": "Diagramy rysowane odręcznie",
  "marketplace.plugin.excalidraw.description":
    "Excalidraw pozwala agentom rysować w czacie diagramy w stylu odręcznym i eksportować je do excalidraw.com jako link do udostępniania. Nie wymaga konta ani klucza.",
  "marketplace.plugin.excalidraw.app": "Rysowanie i eksport diagramów przez serwer MCP Excalidraw bez logowania.",
  "marketplace.plugin.excalidraw.prompt.architecture":
    "Narysuj diagram aplikacji internetowej z load balancerem, dwoma serwerami API i bazą danych.",
  "marketplace.plugin.excalidraw.prompt.flow":
    "Naszkicuj proces rejestracji od strony docelowej do pierwszego logowania.",
  "marketplace.plugin.excalidraw.prompt.export": "Wyeksportuj ten diagram do Excalidraw i daj mi link.",
  "marketplace.plugin.extend.tagline": "Karty wirtualne i wydatki",
  "marketplace.plugin.extend.description":
    "Extend pozwala agentom wyszukiwać karty wirtualne, transakcje kartowe i paragony na zalogowanym koncie Extend. Każdy użytkownik loguje się na własne konto Extend przez przeglądarkę.",
  "marketplace.plugin.extend.app":
    "Wyszukiwanie kart wirtualnych, transakcji i paragonów przez serwer MCP Extend z logowaniem w przeglądarce.",
  "marketplace.plugin.extend.prompt.cardSpend": "Które karty wirtualne miały w tym miesiącu największe wydatki?",
  "marketplace.plugin.extend.prompt.missingReceipts": "Wypisz transakcje z zeszłego tygodnia bez paragonu.",
  "marketplace.plugin.extend.prompt.cardSummary": "Podsumuj limity i pozostałe saldo moich aktywnych kart wirtualnych.",
  "marketplace.plugin.fal.tagline": "Modele do generowania multimediów",
  "marketplace.plugin.fal.description":
    "fal pozwala agentom znajdować modele generowania obrazów, wideo i dźwięku oraz uruchamiać je na zalogowanym koncie fal. Każdy użytkownik loguje się na własne konto fal przez przeglądarkę.",
  "marketplace.plugin.fal.app":
    "Wyszukiwanie modeli oraz generowanie obrazów, wideo i dźwięku przez serwer MCP fal z logowaniem w przeglądarce.",
  "marketplace.plugin.fal.prompt.findModel": "Które modele fal potrafią zamienić zdjęcie produktu w krótkie wideo?",
  "marketplace.plugin.fal.prompt.generateImage":
    "Wygeneruj kwadratowy obraz latarni morskiej o świcie w stylu płaskiej ilustracji.",
  "marketplace.plugin.fal.prompt.modelInputs": "Jakie dane wejściowe i opcje przyjmuje model obrazów FLUX w fal?",
  "marketplace.plugin.fanvue.tagline": "Wgląd w konto twórcy",
  "marketplace.plugin.fanvue.description":
    "Fanvue pozwala agentom czytać zarobki, subskrybentów, wiadomości i posty na zalogowanym koncie twórcy Fanvue. Każdy użytkownik loguje się na własne konto Fanvue przez przeglądarkę.",
  "marketplace.plugin.fanvue.app":
    "Dostęp do zarobków, subskrybentów, wiadomości i postów przez serwer MCP Fanvue z logowaniem w przeglądarce.",
  "marketplace.plugin.fanvue.prompt.earnings": "Jak moje zarobki w tym miesiącu wypadają na tle zeszłego miesiąca?",
  "marketplace.plugin.fanvue.prompt.unread": "Które wiadomości od subskrybentów nadal czekają na odpowiedź?",
  "marketplace.plugin.fanvue.prompt.draftPost":
    "Napisz szkic podpisu do posta ogłaszającego mój nowy tygodniowy harmonogram.",
  "marketplace.plugin.fastmail.tagline": "Poczta, kalendarz i kontakty",
  "marketplace.plugin.fastmail.description":
    "Fastmail pozwala agentom przeszukiwać i czytać e-maile, sprawdzać kalendarze i wyszukiwać kontakty na zalogowanym koncie Fastmail. Każdy użytkownik loguje się przez przeglądarkę i wybiera, jaki dostęp nadać, także do wysyłania.",
  "marketplace.plugin.fastmail.app":
    "Dostęp do poczty, kalendarza i kontaktów przez serwer MCP Fastmail z logowaniem w przeglądarce.",
  "marketplace.plugin.fastmail.prompt.inboxSummary": "Podsumuj nieprzeczytane e-maile w mojej skrzynce z dzisiaj.",
  "marketplace.plugin.fastmail.prompt.calendar": "Co mam jutro w kalendarzu?",
  "marketplace.plugin.fastmail.prompt.draftReply":
    "Napisz szkic odpowiedzi na najnowszy e-mail od mojego wynajmującego.",
  "marketplace.plugin.fathom.tagline": "Notatki i transkrypcje ze spotkań",
  "marketplace.plugin.fathom.description":
    "Fathom pozwala agentom przeszukiwać nagrane spotkania i czytać ich podsumowania, transkrypcje i zadania do wykonania na zalogowanym koncie Fathom. Każdy użytkownik loguje się na własne konto Fathom przez przeglądarkę.",
  "marketplace.plugin.fathom.app":
    "Wyszukiwanie spotkań, podsumowania, transkrypcje i zadania do wykonania przez serwer MCP Fathom z logowaniem w przeglądarce.",
  "marketplace.plugin.fathom.prompt.lastCall":
    "Podsumuj moją ostatnią rozmowę z klientem i wypisz zadania do wykonania.",
  "marketplace.plugin.fathom.prompt.searchMeetings":
    "Znajdź spotkania z tego miesiąca, na których pojawił się temat cen.",
  "marketplace.plugin.fathom.prompt.followUp":
    "Napisz szkic e-maila z podsumowaniem wczorajszego spotkania z zespołem projektowym.",
  "marketplace.plugin.feishu.tagline": "Dokumenty, wiadomości i grupy",
  "marketplace.plugin.feishu.description":
    "Feishu pozwala agentom czytać i edytować dokumenty w chmurze oraz czytać wiadomości i grupy na zalogowanym koncie Feishu. Każdy użytkownik loguje się na własne konto Feishu przez przeglądarkę.",
  "marketplace.plugin.feishu.app":
    "Dostęp do dokumentów w chmurze, wiadomości i grup przez serwer MCP Feishu z logowaniem w przeglądarce.",
  "marketplace.plugin.feishu.prompt.docSummary": "Podsumuj dokument Feishu o planie premiery w Q3.",
  "marketplace.plugin.feishu.prompt.groupCatchup": "O czym dziś rozmawiała grupa projektowa?",
  "marketplace.plugin.feishu.prompt.draftDoc":
    "Napisz szkic dokumentu Feishu z agendą spotkania zespołu w przyszłym tygodniu.",
  "marketplace.plugin.fellow.tagline": "Notatki i zadania ze spotkań",
  "marketplace.plugin.fellow.description":
    "Fellow pozwala agentom przeszukiwać spotkania i czytać ich podsumowania, transkrypcje i zadania do wykonania w zalogowanym obszarze roboczym Fellow. Administrator obszaru roboczego musi włączyć serwer MCP, a każdy użytkownik loguje się przez przeglądarkę.",
  "marketplace.plugin.fellow.app":
    "Podsumowania spotkań, transkrypcje i zadania do wykonania przez serwer MCP Fellow z logowaniem w przeglądarce.",
  "marketplace.plugin.fellow.prompt.openActions":
    "Które zadania do wykonania z moich spotkań w tym tygodniu są nadal otwarte?",
  "marketplace.plugin.fellow.prompt.meetingSummary": "Podsumuj ostatnie spotkanie przeglądu produktu.",
  "marketplace.plugin.fellow.prompt.prep":
    "Przygotuj punkty do rozmowy na moje następne spotkanie jeden na jeden na podstawie naszych dawnych spotkań.",
  "marketplace.plugin.fireflies.tagline": "Transkrypcje spotkań i wyszukiwanie",
  "marketplace.plugin.fireflies.description":
    "Fireflies.ai pozwala agentom przeszukiwać transkrypcje spotkań i czytać podsumowania oraz zadania do wykonania na zalogowanym koncie Fireflies. Każdy użytkownik loguje się na własne konto Fireflies przez przeglądarkę.",
  "marketplace.plugin.fireflies.app":
    "Wyszukiwanie w transkrypcjach, podsumowania i zadania do wykonania przez serwer MCP Fireflies.ai z logowaniem w przeglądarce.",
  "marketplace.plugin.fireflies.prompt.recentMeetings":
    "Wypisz moje spotkania z tego tygodnia z jednozdaniowym podsumowaniem każdego.",
  "marketplace.plugin.fireflies.prompt.searchTopic": "Znajdź, co padło o terminie odnowienia w moich rozmowach z Acme.",
  "marketplace.plugin.fireflies.prompt.actionItems":
    "Zbierz zadania do wykonania przypisane do mnie na wczorajszych spotkaniach.",
  "marketplace.plugin.floot.tagline": "Tworzenie i edycja aplikacji internetowych",
  "marketplace.plugin.floot.description":
    "Floot pozwala agentom tworzyć, edytować, uruchamiać i publikować aplikacje Floot na zalogowanym koncie Floot. Każdy użytkownik loguje się na własne konto Floot przez przeglądarkę.",
  "marketplace.plugin.floot.app":
    "Tworzenie, edycja, uruchamianie i publikowanie aplikacji przez serwer MCP Floot z logowaniem w przeglądarce.",
  "marketplace.plugin.floot.prompt.newApp": "Zbuduj aplikację Floot, która śledzi tygodniowe cele mojego zespołu.",
  "marketplace.plugin.floot.prompt.listApps": "Wypisz moje aplikacje Floot i kiedy każda była ostatnio zmieniana.",
  "marketplace.plugin.floot.prompt.editApp":
    "Dodaj przełącznik trybu ciemnego do mojej aplikacji do śledzenia nawyków.",
  "marketplace.plugin.folk.tagline": "CRM relacji",
  "marketplace.plugin.folk.description":
    "folk pozwala agentom szukać i aktualizować osoby, firmy, notatki i transakcje w zalogowanym obszarze roboczym folk. Każdy użytkownik loguje się na własne konto folk przez przeglądarkę.",
  "marketplace.plugin.folk.app":
    "Dostęp do osób, firm, notatek i transakcji przez serwer MCP folk z logowaniem w przeglądarce.",
  "marketplace.plugin.folk.prompt.findContact":
    "Znajdź w moim obszarze roboczym folk osoby z Acme i kiedy ostatnio z nimi rozmawiałem.",
  "marketplace.plugin.folk.prompt.addNote": "Dodaj do profilu Jane Doe w folk notatkę o dzisiejszej rozmowie wstępnej.",
  "marketplace.plugin.folk.prompt.staleDeals": "Które transakcje nie miały żadnej aktywności od ponad 30 dni?",
  "marketplace.plugin.freee.tagline": "Księgowość, kadry i faktury",
  "marketplace.plugin.freee.description":
    "freee pozwala agentom czytać i aktualizować dane księgowe, faktury, kadry i płace oraz rejestrację czasu pracy na zalogowanym koncie freee. Każdy użytkownik loguje się na własne konto freee przez przeglądarkę.",
  "marketplace.plugin.freee.app":
    "Dostęp do księgowości, faktur, kadr i rejestracji czasu pracy przez serwer MCP freee z logowaniem w przeglądarce.",
  "marketplace.plugin.freee.prompt.monthlyPl": "Podsumuj przychody i wydatki z tego miesiąca w księgowości freee.",
  "marketplace.plugin.freee.prompt.unpaidInvoices": "Wypisz faktury po terminie płatności.",
  "marketplace.plugin.freee.prompt.draftInvoice": "Przygotuj szkic faktury dla Example Co. za 10 godzin konsultacji.",
  "marketplace.plugin.futu.tagline": "Dane rynkowe i portfel",
  "marketplace.plugin.futu.description":
    "Futu pozwala agentom czytać notowania akcji, dane rynkowe i pozycje w portfelu na zalogowanym koncie Futu. Każdy użytkownik loguje się na własne konto Futu przez przeglądarkę.",
  "marketplace.plugin.futu.app":
    "Dostęp do notowań, danych rynkowych i portfela przez serwer MCP Futu z logowaniem w przeglądarce.",
  "marketplace.plugin.futu.prompt.quote": "Jakie jest ostatnie notowanie i dzienny zakres cen Tencent (00700)?",
  "marketplace.plugin.futu.prompt.positions": "Podsumuj moje obecne pozycje oraz ich zysk i stratę.",
  "marketplace.plugin.futu.prompt.watchlist": "Porównaj 30-dniowe wyniki akcji z mojej listy obserwowanych.",
  "marketplace.plugin.gitbook.tagline": "Przestrzenie dokumentacji",
  "marketplace.plugin.gitbook.description":
    "GitBook pozwala agentom przeszukiwać i czytać strony w przestrzeniach dokumentacji zalogowanej organizacji GitBook. Każdy użytkownik loguje się na własne konto GitBook przez przeglądarkę.",
  "marketplace.plugin.gitbook.app":
    "Wyszukiwanie w dokumentacji i dostęp do stron przez serwer MCP GitBook z logowaniem w przeglądarce.",
  "marketplace.plugin.gitbook.prompt.searchDocs": "Wyszukaj w naszej dokumentacji GitBook, jak rotuje się klucze API.",
  "marketplace.plugin.gitbook.prompt.outdated":
    "Które strony w przestrzeni API reference wspominają stare endpointy v1?",
  "marketplace.plugin.gitbook.prompt.draftPage":
    "Napisz szkic strony „Pierwsze kroki” na podstawie istniejącej dokumentacji instalacji.",
  "marketplace.plugin.godaddy.tagline": "Wyszukiwanie nazw domen",
  "marketplace.plugin.godaddy.description":
    "GoDaddy pozwala agentom sprawdzać, czy nazwy domen są dostępne, i podpowiadać nazwy na podstawie słów kluczowych lub opisu firmy. Czyta tylko publiczne dane o domenach i nie może kupować domen ani zmieniać DNS. Nie wymaga konta ani klucza.",
  "marketplace.plugin.godaddy.app":
    "Sprawdzanie dostępności domen i podpowiedzi nazw przez serwer MCP GoDaddy bez logowania.",
  "marketplace.plugin.godaddy.prompt.availability":
    "Czy northwind-bakery.com jest dostępna? Sprawdź też nazwy .com, .co i .shop.",
  "marketplace.plugin.godaddy.prompt.suggest":
    "Podpowiedz dziesięć krótkich nazw domen dla mobilnego salonu pielęgnacji psów.",
  "marketplace.plugin.godaddy.prompt.compare":
    "Które z tych pięciu nazw są jeszcze dostępne: brightdesk, deskly, workbay, tasknest, plannr?",
  "marketplace.plugin.gojiberry.tagline": "Sygnały leadów B2B",
  "marketplace.plugin.gojiberry.description":
    "Gojiberry pozwala agentom czytać sygnały leadów B2B, wzbogacone dane leadów i wyniki kampanii na zalogowanym koncie Gojiberry. Każdy użytkownik loguje się na własne konto Gojiberry przez przeglądarkę.",
  "marketplace.plugin.gojiberry.app":
    "Dostęp do sygnałów leadów, wzbogacania danych i kampanii przez serwer MCP Gojiberry z logowaniem w przeglądarce.",
  "marketplace.plugin.gojiberry.prompt.newLeads": "Które leady pokazały w tym tygodniu sygnały zakupowe?",
  "marketplace.plugin.gojiberry.prompt.leadProfile": "Podsumuj, co Gojiberry wie o leadach z Acme.",
  "marketplace.plugin.gojiberry.prompt.campaignResults": "Jak moje aktywne kampanie wypadają pod względem odpowiedzi?",
  "marketplace.plugin.grafana.tagline": "Pulpity, metryki i logi",
  "marketplace.plugin.grafana.description":
    "Grafana Cloud pozwala agentom przeszukiwać pulpity, odpytywać metryki i logi oraz czytać alerty i incydenty w zalogowanym stosie Grafana Cloud. Użytkownik potrzebuje roli Cloud MCP User i loguje się przez przeglądarkę.",
  "marketplace.plugin.grafana.app":
    "Dostęp do pulpitów, metryk, logów i alertów przez serwer MCP Grafana Labs z logowaniem w przeglądarce.",
  "marketplace.plugin.grafana.prompt.firingAlerts": "Które alerty teraz się wyzwalają i od kiedy?",
  "marketplace.plugin.grafana.prompt.errorLogs": "Pokaż logi błędów usługi kasy z ostatniej godziny.",
  "marketplace.plugin.grafana.prompt.findDashboard": "Znajdź pulpit opóźnień API i podsumuj ostatnie 24 godziny.",
  "marketplace.plugin.granola.tagline": "Wyszukiwanie w notatkach ze spotkań",
  "marketplace.plugin.granola.description":
    "Granola pozwala agentom przeszukiwać i czytać notatki oraz transkrypcje spotkań na zalogowanym koncie Granola. Każdy użytkownik loguje się na własne konto Granola przez przeglądarkę.",
  "marketplace.plugin.granola.app":
    "Wyszukiwanie w notatkach i transkrypcjach spotkań przez serwer MCP Granola z logowaniem w przeglądarce.",
  "marketplace.plugin.granola.prompt.weekRecap": "Zrób podsumowanie moich spotkań z tego tygodnia i podjętych decyzji.",
  "marketplace.plugin.granola.prompt.findNote":
    "Znajdź moje notatki z rozmowy, na której omawialiśmy plan zatrudnienia.",
  "marketplace.plugin.granola.prompt.followUp":
    "Napisz szkic e-maila z podsumowaniem na podstawie notatek z mojego ostatniego spotkania.",
  "marketplace.plugin.greenhouse.tagline": "Rekrutacja i kandydaci",
  "marketplace.plugin.greenhouse.description":
    "Greenhouse pozwala agentom czytać oferty pracy, kandydatów, aplikacje i opinie z rozmów kwalifikacyjnych na zalogowanym koncie Greenhouse. Każdy użytkownik loguje się na własne konto Greenhouse przez przeglądarkę.",
  "marketplace.plugin.greenhouse.app":
    "Dostęp do ofert pracy, kandydatów, aplikacji i opinii przez serwer MCP Greenhouse z logowaniem w przeglądarce.",
  "marketplace.plugin.greenhouse.prompt.openJobs":
    "Wypisz moje otwarte oferty pracy i ilu aktywnych kandydatów ma każda.",
  "marketplace.plugin.greenhouse.prompt.candidateSummary":
    "Podsumuj opinie z rozmów z ostatnim kandydatem na inżyniera backendu.",
  "marketplace.plugin.greenhouse.prompt.stuck": "Które aplikacje tkwią w tym samym etapie od ponad dwóch tygodni?",
  "marketplace.plugin.guru.tagline": "Wyszukiwanie wiedzy firmowej",
  "marketplace.plugin.guru.description":
    "Guru pozwala agentom przeszukiwać zweryfikowaną wiedzę firmową, odpowiadać na jej podstawie na pytania i pisać szkice nowych kart w zalogowanym obszarze roboczym Guru. Każdy użytkownik loguje się na własne konto Guru przez przeglądarkę.",
  "marketplace.plugin.guru.app":
    "Wyszukiwanie wiedzy, odpowiedzi i szkice kart przez serwer MCP Guru z logowaniem w przeglądarce.",
  "marketplace.plugin.guru.prompt.policy": "Jaka jest nasza polityka wydatków służbowych na podróże według Guru?",
  "marketplace.plugin.guru.prompt.onboarding":
    "Znajdź karty Guru, które nowy agent wsparcia powinien przeczytać najpierw.",
  "marketplace.plugin.guru.prompt.draftCard": "Napisz szkic karty Guru wyjaśniającej, jak zresetować hasło klienta.",
  "marketplace.plugin.harmonic.tagline": "Dane o firmach i inwestorach",
  "marketplace.plugin.harmonic.description":
    "Harmonic pozwala agentom szukać firm, osób i inwestorów oraz czytać ich dane o finansowaniu i liczbie pracowników na zalogowanym koncie Harmonic. Każdy użytkownik loguje się na własne konto Harmonic przez przeglądarkę.",
  "marketplace.plugin.harmonic.app":
    "Wyszukiwanie firm, osób i inwestorów przez serwer MCP Harmonic z logowaniem w przeglądarce.",
  "marketplace.plugin.harmonic.prompt.findStartups":
    "Znajdź europejskie startupy climate na etapie seed, które zebrały środki w ostatnich sześciu miesiącach.",
  "marketplace.plugin.harmonic.prompt.companyProfile":
    "Podsumuj historię finansowania i wzrost liczby pracowników Acme Robotics.",
  "marketplace.plugin.harmonic.prompt.founders": "Kim są założyciele Acme Robotics i gdzie wcześniej pracowali?",
  "marketplace.plugin.helium10.tagline": "Badania dla sprzedawców Amazon",
  "marketplace.plugin.helium10.description":
    "Helium 10 pozwala agentom badać produkty i słowa kluczowe na Amazon oraz czytać dane sprzedawców na zalogowanym koncie Helium 10. Każdy użytkownik loguje się na własne konto Helium 10 przez przeglądarkę.",
  "marketplace.plugin.helium10.app":
    "Dostęp do danych o produktach, słowach kluczowych i sprzedawcach przez serwer MCP Helium 10 z logowaniem w przeglądarce.",
  "marketplace.plugin.helium10.prompt.keywords":
    "Znajdź słowa kluczowe o dużym wolumenie dla butelki na wodę ze stali nierdzewnej na Amazon US.",
  "marketplace.plugin.helium10.prompt.productResearch":
    "Porównaj 10 najlepszych ofert mat do jogi pod względem sprzedaży i opinii.",
  "marketplace.plugin.helium10.prompt.listingDraft":
    "Napisz szkic tytułu produktu i pięciu punktów opisu dla mojej bambusowej deski do krojenia.",
  "marketplace.plugin.helpscout.tagline": "Rozmowy wsparcia i raporty",
  "marketplace.plugin.helpscout.description":
    "Help Scout pozwala agentom przeszukiwać rozmowy wsparcia, pobierać raporty i przeszukiwać artykuły Docs na zalogowanym koncie Help Scout. Dostęp jest tylko do odczytu, a każdy użytkownik loguje się przez przeglądarkę.",
  "marketplace.plugin.helpscout.app":
    "Wyszukiwanie rozmów, raporty i wyszukiwanie w Docs przez serwer MCP Help Scout z logowaniem w przeglądarce.",
  "marketplace.plugin.helpscout.prompt.topIssues": "Jakie były najczęstsze problemy klientów w tym tygodniu?",
  "marketplace.plugin.helpscout.prompt.report": "Pobierz raport czasu odpowiedzi za zeszły miesiąc.",
  "marketplace.plugin.helpscout.prompt.findConversation":
    "Znajdź rozmowy, w których klienci pytali o zwroty za plany roczne.",
  "marketplace.plugin.hevy.tagline": "Dziennik treningów",
  "marketplace.plugin.hevy.description":
    "Hevy pozwala agentom czytać Twoje treningi, rutyny, historię ćwiczeń i pomiary ciała. Agenci mogą też zapisywać lub zmieniać treningi, rutyny i pomiary oraz dodawać własne ćwiczenia i foldery rutyn. Społecznościowy serwer MCP działa na komputerze, na którym działa OpenBot, z kluczem API Twojego konta Hevy. Klucz API wymaga Hevy Pro. Agenci nie mogą usuwać danych w Hevy.",
  "marketplace.plugin.hevy.app":
    "Treningi, rutyny, historia ćwiczeń i pomiary ciała przez lokalny serwer MCP z Twoim kluczem API Hevy.",
  "marketplace.plugin.hevy.prompt.week": "Podsumuj moje treningi z ostatniego tygodnia.",
  "marketplace.plugin.hevy.prompt.progress":
    "Jak zmienił się mój wyciskany sztangi leżąc w ostatnich trzech miesiącach?",
  "marketplace.plugin.hevy.prompt.routine": "Zrób w Hevy trzydniową rutynę push, pull i legs.",
  "marketplace.plugin.hex.tagline": "Projekty danych i analiza",
  "marketplace.plugin.hex.description":
    "Hex pozwala agentom przeszukiwać projekty, czytać ich wyniki i zadawać pytania o dane w zalogowanym obszarze roboczym Hex. Wymaga planu Team lub Enterprise, a każdy użytkownik loguje się przez przeglądarkę.",
  "marketplace.plugin.hex.app":
    "Wyszukiwanie projektów, wyniki i pytania o dane przez serwer MCP Hex z logowaniem w przeglądarce.",
  "marketplace.plugin.hex.prompt.findProject": "Znajdź projekt Hex, który śledzi tygodniowych aktywnych użytkowników.",
  "marketplace.plugin.hex.prompt.question": "Jak zmienił się przychód według regionów w zeszłym kwartale?",
  "marketplace.plugin.hex.prompt.explain":
    "Wyjaśnij, co oblicza projekt analizy odejść klientów i z jakich tabel korzysta.",
  "marketplace.plugin.heyreach.tagline": "Kampanie dotarcia na LinkedIn",
  "marketplace.plugin.heyreach.description":
    "HeyReach pozwala agentom czytać kampanie dotarcia na LinkedIn, listy leadów i rozmowy w zalogowanym obszarze roboczym HeyReach. Każdy użytkownik loguje się na własne konto HeyReach przez przeglądarkę.",
  "marketplace.plugin.heyreach.app":
    "Dostęp do kampanii, list leadów i rozmów przez serwer MCP HeyReach z logowaniem w przeglądarce.",
  "marketplace.plugin.heyreach.prompt.campaignStats":
    "Jak moje aktywne kampanie wypadają pod względem akceptacji i odpowiedzi?",
  "marketplace.plugin.heyreach.prompt.replies": "Wypisz leady, które odpowiedziały w tym tygodniu, i co napisały.",
  "marketplace.plugin.heyreach.prompt.draftMessage":
    "Napisz krótką wiadomość uzupełniającą na LinkedIn dla leada, który zaakceptował zaproszenie, ale nie odpowiedział.",
  "marketplace.plugin.highlevel.tagline": "Obszar roboczy CRM i marketingu",
  "marketplace.plugin.highlevel.description":
    "HighLevel pozwala agentom czytać i aktualizować kontakty, rozmowy, szanse sprzedaży i kalendarze na jednym subkoncie HighLevel. Każdy użytkownik łączy się tokenem Private Integration i identyfikatorem lokalizacji (location ID) swojego subkonta.",
  "marketplace.plugin.highlevel.app":
    "Dostęp do kontaktów, rozmów, szans sprzedaży i kalendarzy przez serwer MCP HighLevel z tokenem Private Integration.",
  "marketplace.plugin.highlevel.prompt.newLeads": "Wypisz kontakty dodane w tym tygodniu.",
  "marketplace.plugin.highlevel.prompt.pipeline": "Podsumuj szanse sprzedaży w moim lejku sprzedażowym według etapów.",
  "marketplace.plugin.highlevel.prompt.appointments": "Jakie spotkania mam jutro w kalendarzu?",
  "marketplace.plugin.hospitable.tagline": "Obsługa wynajmu krótkoterminowego",
  "marketplace.plugin.hospitable.description":
    "Hospitable pozwala agentom czytać obiekty, rezerwacje, kalendarze i transakcje oraz pisać szkice odpowiedzi na wiadomości gości na zalogowanym koncie gospodarza. Każdy użytkownik loguje się na własne konto Hospitable przez przeglądarkę.",
  "marketplace.plugin.hospitable.app":
    "Obiekty, rezerwacje, kalendarze i wiadomości gości przez serwer MCP Hospitable z logowaniem w przeglądarce.",
  "marketplace.plugin.hospitable.prompt.checkIns": "Którzy goście zameldują się w tym tygodniu i w których obiektach?",
  "marketplace.plugin.hospitable.prompt.guestInbox": "Podsumuj wiadomości gości, które nadal czekają na odpowiedź.",
  "marketplace.plugin.hospitable.prompt.draftReply": "Napisz szkic odpowiedzi na najnowsze pytanie gościa o parking.",
  "marketplace.plugin.hostinger.tagline": "Hosting, domeny i DNS",
  "marketplace.plugin.hostinger.description":
    "Hostinger pozwala agentom czytać i zarządzać stronami, domenami, rekordami DNS i instancjami VPS na zalogowanym koncie Hostinger. Każdy użytkownik loguje się na własne konto Hostinger przez przeglądarkę.",
  "marketplace.plugin.hostinger.app":
    "Zarządzanie hostingiem, domenami, DNS i VPS przez serwer MCP Hostinger z logowaniem w przeglądarce.",
  "marketplace.plugin.hostinger.prompt.domains":
    "Wypisz moje domeny i pokaż, które wygasają w ciągu najbliższych 60 dni.",
  "marketplace.plugin.hostinger.prompt.dns": "Pokaż rekordy DNS mojej głównej domeny.",
  "marketplace.plugin.hostinger.prompt.vps": "Jaki jest status i plan każdej z moich instancji VPS?",
  "marketplace.plugin.hubspot.tagline": "Rekordy CRM, transakcje i notatki",
  "marketplace.plugin.hubspot.description":
    "HubSpot pozwala agentom przeszukiwać i czytać kontakty, firmy, transakcje i zgłoszenia oraz tworzyć lub aktualizować rekordy, powiązania, notatki i zadania. Lokalny serwer HubSpot działa z kluczem usługi (service key) z Twojego konta HubSpot. Zakresy klucza określają, co agenci mogą czytać i zmieniać. Serwer nie ma narzędzi do usuwania.",
  "marketplace.plugin.hubspot.app":
    "Wyszukiwanie w CRM, aktualizacje rekordów i powiązań, notatki i zadania przez lokalny serwer MCP HubSpot z kluczem usługi.",
  "marketplace.plugin.hubspot.prompt.deals": "Podsumuj moje otwarte transakcje według etapu i kwoty.",
  "marketplace.plugin.hubspot.prompt.contact": "Co wiemy o kontaktach z tej firmy?",
  "marketplace.plugin.hubspot.prompt.note": "Dodaj w HubSpot do tego kontaktu notatkę o dzisiejszej rozmowie.",
  "marketplace.plugin.ibkr.tagline": "Dane konta maklerskiego",
  "marketplace.plugin.ibkr.description":
    "IBKR pozwala agentom czytać pozycje, salda, zlecenia i dane rynkowe zalogowanego konta Interactive Brokers. Każdy użytkownik loguje się na własne konto Interactive Brokers przez przeglądarkę.",
  "marketplace.plugin.ibkr.app":
    "Pozycje, salda, zlecenia i dane rynkowe przez serwer MCP Interactive Brokers z logowaniem w przeglądarce.",
  "marketplace.plugin.ibkr.prompt.positions": "Podsumuj moje obecne pozycje i ich niezrealizowany zysk i stratę.",
  "marketplace.plugin.ibkr.prompt.balances": "Jakie jest moje saldo gotówkowe i siła nabywcza?",
  "marketplace.plugin.ibkr.prompt.quote": "Pokaż ostatnie notowanie i dzienny zakres cen AAPL.",
  "marketplace.plugin.ifttt.tagline": "Łączenie aplikacji i urządzeń",
  "marketplace.plugin.ifttt.description":
    "IFTTT pozwala agentom uruchamiać akcje w usługach i urządzeniach połączonych z zalogowanym kontem IFTTT, takie jak wiadomość na Slacku czy inteligentne światła, oraz tworzyć aplety. Każdy użytkownik loguje się na własne konto IFTTT przez przeglądarkę.",
  "marketplace.plugin.ifttt.app":
    "Akcje w połączonych usługach i tworzenie apletów przez serwer MCP IFTTT z logowaniem w przeglądarce.",
  "marketplace.plugin.ifttt.prompt.services": "Z których moich połączonych usług możesz korzystać przez IFTTT?",
  "marketplace.plugin.ifttt.prompt.ideas": "Podpowiedz aplety, które zapisują nowe załączniki e-mail w chmurze.",
  "marketplace.plugin.ifttt.prompt.draftApplet": "Skonfiguruj aplet, który włącza światło na ganku o zachodzie słońca.",
  "marketplace.plugin.incidentio.tagline": "Incydenty i dyżury",
  "marketplace.plugin.incidentio.description":
    "incident.io pozwala agentom czytać incydenty, alerty, grafiki dyżurów i wpisy katalogu oraz aktualizować incydenty w zalogowanej organizacji. Administrator musi włączyć serwer MCP w Settings, a każdy użytkownik loguje się przez przeglądarkę.",
  "marketplace.plugin.incidentio.app":
    "Incydenty, alerty, grafiki dyżurów i katalog przez serwer MCP incident.io z logowaniem w przeglądarce.",
  "marketplace.plugin.incidentio.prompt.openIncidents": "Wypisz otwarte incydenty i ich wagę.",
  "marketplace.plugin.incidentio.prompt.onCall": "Kto teraz ma dyżur w zespole platformy?",
  "marketplace.plugin.incidentio.prompt.incidentSummary":
    "Napisz szkic podsumowania wczorajszego incydentu bazy danych do postmortem.",
  "marketplace.plugin.instantly.tagline": "Kampanie zimnych e-maili",
  "marketplace.plugin.instantly.description":
    "Instantly pozwala agentom czytać kampanie, leady i analitykę oraz pisać szkice kampanii i list leadów w zalogowanym obszarze roboczym. Każdy użytkownik loguje się na własne konto Instantly przez przeglądarkę.",
  "marketplace.plugin.instantly.app":
    "Kampanie, leady i analityka przez serwer MCP Instantly z logowaniem w przeglądarce.",
  "marketplace.plugin.instantly.prompt.campaignStats":
    "Porównaj wskaźniki otwarć i odpowiedzi moich aktywnych kampanii.",
  "marketplace.plugin.instantly.prompt.leads": "Które leady odpowiedziały w tym tygodniu i na którą kampanię?",
  "marketplace.plugin.instantly.prompt.draftSequence":
    "Napisz szkic trzyetapowej sekwencji uzupełniającej dla nowej listy leadów SaaS, ale jej nie uruchamiaj.",
  "marketplace.plugin.intercom.tagline": "Rozmowy z obsługi klienta",
  "marketplace.plugin.intercom.description":
    "Intercom pozwala agentom przeszukiwać i czytać rozmowy, zgłoszenia i kontakty w zalogowanym obszarze roboczym. Każdy użytkownik loguje się na własne konto Intercom przez przeglądarkę; ten adres jest dla obszarów roboczych hostowanych w USA.",
  "marketplace.plugin.intercom.app":
    "Wyszukiwanie rozmów, zgłoszeń i kontaktów przez serwer MCP Intercom z logowaniem w przeglądarce.",
  "marketplace.plugin.intercom.prompt.openConversations": "Podsumuj otwarte rozmowy z ostatnich 24 godzin.",
  "marketplace.plugin.intercom.prompt.customer": "Pokaż ostatnie rozmowy i zgłoszenia dla tego adresu e-mail klienta.",
  "marketplace.plugin.intercom.prompt.themes": "Jakie są najczęstsze tematy w rozmowach ze wsparciem z tego tygodnia?",
  "marketplace.plugin.invideo.tagline": "Generowanie wideo przez AI",
  "marketplace.plugin.invideo.description":
    "invideo pozwala agentom generować wideo ze scenariusza lub polecenia na zalogowanym koncie invideo. Każdy użytkownik loguje się na własne konto invideo przez przeglądarkę.",
  "marketplace.plugin.invideo.app":
    "Generowanie wideo ze scenariuszy i poleceń przez serwer MCP invideo z logowaniem w przeglądarce.",
  "marketplace.plugin.invideo.prompt.explainer":
    "Zrób 60-sekundowe wideo wyjaśniające, jak nasza aplikacja synchronizuje pliki.",
  "marketplace.plugin.invideo.prompt.script": "Zamień ten wpis z bloga w krótkie wideo z lektorem.",
  "marketplace.plugin.invideo.prompt.social": "Stwórz 30-sekundowe pionowe wideo ogłaszające naszą wiosenną wyprzedaż.",
  "marketplace.plugin.jobtread.tagline": "Zarządzanie pracami budowlanymi",
  "marketplace.plugin.jobtread.description":
    "JobTread pozwala agentom czytać i aktualizować zlecenia, budżety, dzienniki dzienne, zadania i dokumenty w zalogowanej organizacji JobTread. Każdy użytkownik loguje się na własne konto JobTread przez przeglądarkę.",
  "marketplace.plugin.jobtread.app":
    "Zlecenia, budżety, dzienniki dzienne i zadania przez serwer MCP JobTread z logowaniem w przeglądarce.",
  "marketplace.plugin.jobtread.prompt.activeJobs": "Wypisz moje aktywne zlecenia i ich obecny status.",
  "marketplace.plugin.jobtread.prompt.budget": "Porównaj budżet i rzeczywiste koszty remontu kuchni u Smithów.",
  "marketplace.plugin.jobtread.prompt.dailyLog":
    "Napisz szkic dzisiejszego dziennika dziennego dla zlecenia Main Street na podstawie tych notatek.",
  "marketplace.plugin.kajabi.tagline": "Kursy i biznes twórcy",
  "marketplace.plugin.kajabi.description":
    "Kajabi pozwala agentom czytać produkty, kursy, kontakty i oferty oraz nimi zarządzać na zalogowanej stronie Kajabi. Nie może przyjmować płatności ani wysyłać masowych e-maili.",
  "marketplace.plugin.kajabi.app":
    "Produkty, kursy, kontakty i oferty przez serwer MCP Kajabi z logowaniem w przeglądarce.",
  "marketplace.plugin.kajabi.prompt.products": "Wypisz moje produkty i kursy oraz ilu członków ma każdy z nich.",
  "marketplace.plugin.kajabi.prompt.contacts": "Które kontakty dołączyły w ostatnich 30 dniach?",
  "marketplace.plugin.kajabi.prompt.courseOutline": "Napisz szkic konspektu nowego modułu kursu o cenach.",
  "marketplace.plugin.kensho.tagline": "Dane finansowe S&P Global",
  "marketplace.plugin.kensho.description":
    "Kensho pozwala agentom czytać dane finansowe firm S&P Global, transkrypcje rozmów o wynikach i dane rynkowe przez Kensho LLM-ready API. Wymaga subskrypcji S&P Global lub Kensho, a każdy użytkownik loguje się przez przeglądarkę.",
  "marketplace.plugin.kensho.app":
    "Dane finansowe firm, transkrypcje i dane rynkowe przez serwer MCP Kensho z logowaniem w przeglądarce.",
  "marketplace.plugin.kensho.prompt.financials":
    "Pokaż przychody i marżę operacyjną Microsoftu z ostatnich pięciu lat.",
  "marketplace.plugin.kensho.prompt.transcript": "Podsumuj ostatnią rozmowę o wynikach Nvidii.",
  "marketplace.plugin.kensho.prompt.compare": "Porównaj dług netto trzech największych amerykańskich linii lotniczych.",
  "marketplace.plugin.kit.tagline": "Newslettery e-mail dla twórców",
  "marketplace.plugin.kit.description":
    "Kit pozwala agentom czytać subskrybentów, tagi, segmenty, sekwencje i wysyłki, zarządzać subskrybentami oraz pisać szkice wysyłek na zalogowanym koncie Kit. Nigdy nie wysyła wysyłki masowej i wymaga płatnego planu Kit.",
  "marketplace.plugin.kit.app":
    "Subskrybenci, tagi, sekwencje i szkice wysyłek przez serwer MCP Kit z logowaniem w przeglądarce.",
  "marketplace.plugin.kit.prompt.growth": "Ilu subskrybentów zyskałem w tym miesiącu i z jakich formularzy?",
  "marketplace.plugin.kit.prompt.broadcastStats":
    "Porównaj wskaźniki otwarć i kliknięć moich ostatnich pięciu wysyłek.",
  "marketplace.plugin.kit.prompt.draftBroadcast": "Napisz szkic wysyłki ogłaszającej mój nowy warsztat.",
  "marketplace.plugin.klaviyo.tagline": "Marketing e-mail i SMS",
  "marketplace.plugin.klaviyo.description":
    "Klaviyo pozwala agentom czytać kampanie, przepływy, listy, segmenty, profile i raporty wyników oraz pisać szkice kampanii na zalogowanym koncie Klaviyo. Każdy użytkownik loguje się przez przeglądarkę z rolą Owner, Admin lub Manager.",
  "marketplace.plugin.klaviyo.app":
    "Kampanie, przepływy, segmenty i raporty przez serwer MCP Klaviyo z logowaniem w przeglądarce.",
  "marketplace.plugin.klaviyo.prompt.campaignReport":
    "Które kampanie e-mail miały w zeszłym miesiącu najwyższy przychód?",
  "marketplace.plugin.klaviyo.prompt.flows": "Podsumuj wyniki moich przepływów powitalnych i porzuconego koszyka.",
  "marketplace.plugin.klaviyo.prompt.draftCampaign":
    "Napisz szkic kampanii e-mail dla nowej letniej kolekcji, ale jej nie planuj.",
  "marketplace.plugin.knowify.tagline": "Zarządzanie zleceniami dla wykonawców",
  "marketplace.plugin.knowify.description":
    "Knowify pozwala agentom czytać zlecenia, klientów, wyceny, faktury i wpisy czasu pracy na zalogowanym koncie Knowify. Każdy użytkownik loguje się na własne konto Knowify przez przeglądarkę.",
  "marketplace.plugin.knowify.app":
    "Zlecenia, klienci, wyceny i faktury przez serwer MCP Knowify z logowaniem w przeglądarce.",
  "marketplace.plugin.knowify.prompt.activeJobs":
    "Wypisz moje aktywne zlecenia i jaka część budżetu każdego z nich jest wykorzystana.",
  "marketplace.plugin.knowify.prompt.unpaid": "Które faktury są po terminie i dla których klientów?",
  "marketplace.plugin.knowify.prompt.estimate": "Napisz szkic wyceny remontu łazienki na podstawie tych notatek.",
  "marketplace.plugin.krisp.tagline": "Notatki i transkrypcje ze spotkań",
  "marketplace.plugin.krisp.description":
    "Krisp pozwala agentom przeszukiwać i czytać transkrypcje spotkań, podsumowania, zadania do wykonania i nadchodzące spotkania na zalogowanym koncie Krisp. Każdy użytkownik loguje się na własne konto Krisp przez przeglądarkę.",
  "marketplace.plugin.krisp.app":
    "Transkrypcje spotkań, podsumowania i zadania do wykonania przez serwer MCP Krisp z logowaniem w przeglądarce.",
  "marketplace.plugin.krisp.prompt.actionItems": "Wypisz zadania do wykonania z moich spotkań w tym tygodniu.",
  "marketplace.plugin.krisp.prompt.meetingSummary": "Podsumuj wczorajszą rozmowę z zespołem projektowym.",
  "marketplace.plugin.krisp.prompt.upcoming":
    "Jakie spotkania mam jutro i o czym rozmawialiśmy ostatnio z każdą grupą?",
  "marketplace.plugin.lark.tagline": "Dokumenty i komunikator zespołowy",
  "marketplace.plugin.lark.description":
    "Lark pozwala agentom przeszukiwać, czytać, tworzyć i komentować dokumenty, czytać czaty grupowe i wiadomości oraz znajdować użytkowników w zalogowanym obszarze roboczym Lark. Każdy użytkownik loguje się na własne konto Lark przez przeglądarkę.",
  "marketplace.plugin.lark.app":
    "Dokumenty, czaty grupowe i wyszukiwanie użytkowników przez serwer MCP Lark z logowaniem w przeglądarce.",
  "marketplace.plugin.lark.prompt.findDoc": "Znajdź najnowszy dokument z planem rozwoju produktu i go podsumuj.",
  "marketplace.plugin.lark.prompt.chatSummary": "Podsumuj dzisiejsze wiadomości na czacie grupowym projektu.",
  "marketplace.plugin.lark.prompt.draftDoc": "Utwórz dokument z notatkami ze spotkania na podstawie tych punktów.",
  "marketplace.plugin.launchdarkly.tagline": "Flagi funkcji i eksperymenty",
  "marketplace.plugin.launchdarkly.description":
    "LaunchDarkly pozwala agentom czytać, tworzyć i aktualizować flagi funkcji, segmenty i konfiguracje AI na zalogowanym koncie LaunchDarkly. Każdy użytkownik loguje się przez przeglądarkę; instancje EU i Federal nie są obsługiwane.",
  "marketplace.plugin.launchdarkly.app":
    "Flagi funkcji, segmenty i konfiguracje AI przez serwer MCP LaunchDarkly z logowaniem w przeglądarce.",
  "marketplace.plugin.launchdarkly.prompt.staleFlags":
    "Które flagi funkcji nie zmieniały się od 90 dni i można je bezpiecznie usunąć?",
  "marketplace.plugin.launchdarkly.prompt.flagStatus": "Pokaż reguły targetowania flagi new-checkout na produkcji.",
  "marketplace.plugin.launchdarkly.prompt.newFlag":
    "Utwórz flagę logiczną do wdrożenia trybu ciemnego, wyłączoną we wszystkich środowiskach.",
  "marketplace.plugin.lemlist.tagline": "Kampanie sprzedażowe",
  "marketplace.plugin.lemlist.description":
    "lemlist pozwala agentom czytać kampanie, leady i statystyki kampanii oraz pisać szkice sekwencji i list leadów w zalogowanym zespole. Każdy użytkownik loguje się na własne konto lemlist przez przeglądarkę.",
  "marketplace.plugin.lemlist.app":
    "Kampanie, leady i statystyki przez serwer MCP lemlist z logowaniem w przeglądarce.",
  "marketplace.plugin.lemlist.prompt.campaignStats": "Porównaj wskaźniki odpowiedzi moich aktywnych kampanii.",
  "marketplace.plugin.lemlist.prompt.interested": "Które leady zostały w tym tygodniu oznaczone jako zainteresowane?",
  "marketplace.plugin.lemlist.prompt.draftSequence":
    "Napisz szkic czteroetapowej sekwencji dla założycieli agencji, ale jej nie uruchamiaj.",
  "marketplace.plugin.littlebird.tagline": "Osobista pamięć pracy",
  "marketplace.plugin.littlebird.description":
    "Littlebird pozwala agentom przeszukiwać pamięć Littlebird zalogowanego użytkownika o spotkaniach, decyzjach i dawnej pracy. Wymaga planu Littlebird Power lub wyższego, a każdy użytkownik loguje się przez przeglądarkę.",
  "marketplace.plugin.littlebird.app":
    "Wyszukiwanie spotkań, decyzji i dawnej pracy przez serwer MCP Littlebird z logowaniem w przeglądarce.",
  "marketplace.plugin.littlebird.prompt.decisions": "Co postanowiliśmy w zeszłym tygodniu w sprawie zmiany cen?",
  "marketplace.plugin.littlebird.prompt.recap": "Podsumuj, nad czym wczoraj pracowałem.",
  "marketplace.plugin.littlebird.prompt.context": "Znajdź, o czym rozmawiałem z Anną o planie premiery.",
  "marketplace.plugin.localmcp.tagline": "Aplikacje na Twoim komputerze",
  "marketplace.plugin.localmcp.description":
    "LMCP pozwala agentom korzystać z poczty, kalendarza, plików i innych aplikacji na własnym komputerze Mac lub Windows użytkownika przez przekaźnik LMCP. Użytkownik musi zainstalować aplikację LMCP i włączyć Cloud Data Forwarding, a potem zalogować się przez przeglądarkę.",
  "marketplace.plugin.localmcp.app":
    "Poczta, kalendarz i pliki na komputerze użytkownika przez serwer MCP Colibird z logowaniem w przeglądarce.",
  "marketplace.plugin.localmcp.prompt.calendar": "Co mam jutro w kalendarzu?",
  "marketplace.plugin.localmcp.prompt.unreadMail": "Podsumuj moje nieprzeczytane e-maile z dzisiaj.",
  "marketplace.plugin.localmcp.prompt.draftMail":
    "Napisz szkic odpowiedzi na ostatni e-mail od mojego szefa, ale go nie wysyłaj.",
  "marketplace.plugin.longbridge.tagline": "Brokerage i dane rynkowe",
  "marketplace.plugin.longbridge.description":
    "Longbridge pozwala agentom czytać notowania, dane rynkowe, pozycje i salda zalogowanego konta Longbridge. Każdy użytkownik loguje się na własne konto Longbridge przez przeglądarkę.",
  "marketplace.plugin.longbridge.app":
    "Notowania, dane rynkowe, pozycje i salda przez serwer MCP Longbridge z logowaniem w przeglądarce.",
  "marketplace.plugin.longbridge.prompt.positions": "Podsumuj moje pozycje i ich dzisiejszy zysk i stratę.",
  "marketplace.plugin.longbridge.prompt.quote": "Pokaż ostatnie notowanie i wolumen obrotu TSLA.",
  "marketplace.plugin.longbridge.prompt.watch": "Porównaj zmianę ceny w tym miesiącu dla AAPL, MSFT i NVDA.",
  "marketplace.plugin.lovable.tagline": "Tworzenie aplikacji z poleceń",
  "marketplace.plugin.lovable.description":
    "Lovable pozwala agentom tworzyć projekty, wysyłać żądania budowy, czytać analitykę projektów i publikować projekty w zalogowanym obszarze roboczym Lovable. Każdy użytkownik loguje się na własne konto Lovable przez przeglądarkę.",
  "marketplace.plugin.lovable.app":
    "Tworzenie projektów, żądania budowy i analityka przez serwer MCP Lovable z logowaniem w przeglądarce.",
  "marketplace.plugin.lovable.prompt.projects":
    "Wypisz moje projekty Lovable i kiedy każdy z nich był ostatnio zmieniany.",
  "marketplace.plugin.lovable.prompt.newApp": "Zacznij nowy projekt prostego trackera nawyków ze stroną logowania.",
  "marketplace.plugin.lovable.prompt.change":
    "W projekcie mojej strony docelowej dodaj sekcję cennika z trzema planami.",
  "marketplace.plugin.lusha.tagline": "Dane kontaktów i firm B2B",
  "marketplace.plugin.lusha.description":
    "Lusha pozwala agentom szukać i wzbogacać kontakty oraz firmy danymi B2B z zalogowanego konta Lusha. Wzbogacanie zużywa kredyty Lusha tego konta.",
  "marketplace.plugin.lusha.app":
    "Wyszukiwanie i wzbogacanie kontaktów i firm przez serwer MCP Lusha z logowaniem w przeglądarce.",
  "marketplace.plugin.lusha.prompt.company": "Znajdź wielkość, branżę i lokalizację firmy Acme Robotics.",
  "marketplace.plugin.lusha.prompt.prospects":
    "Znajdź szefów marketingu w firmach programistycznych w Berlinie z 50 do 200 pracownikami.",
  "marketplace.plugin.lusha.prompt.enrich": "Wzbogać tę listę pięciu kontaktów o stanowiska i firmy.",
  "marketplace.plugin.magicpatterns.tagline": "Prototypy UI od AI",
  "marketplace.plugin.magicpatterns.description":
    "Magic Patterns pozwala agentom tworzyć i czytać projekty UI i prototypy na zalogowanym koncie Magic Patterns. Każdy użytkownik loguje się na własne konto Magic Patterns przez przeglądarkę.",
  "marketplace.plugin.magicpatterns.app":
    "Generowanie projektów UI i prototypów przez serwer MCP Magic Patterns z logowaniem w przeglądarce.",
  "marketplace.plugin.magicpatterns.prompt.dashboard":
    "Zaprojektuj stronę ustawień dla aplikacji do zarządzania projektami.",
  "marketplace.plugin.magicpatterns.prompt.iterate": "Uprość projekt onboardingu i zmniejsz liczbę kroków.",
  "marketplace.plugin.magicpatterns.prompt.code":
    "Pobierz kod mojego najnowszego projektu, żebym mógł go dodać do aplikacji.",
  "marketplace.plugin.magnific.tagline": "Narzędzia AI do obrazów i wideo",
  "marketplace.plugin.magnific.description":
    "Magnific pozwala agentom generować, powiększać i edytować obrazy i wideo na zalogowanym koncie Magnific. Wymaga płatnego planu Magnific i zużywa kredyty konta.",
  "marketplace.plugin.magnific.app":
    "Generowanie i powiększanie obrazów i wideo przez serwer MCP Magnific z logowaniem w przeglądarce.",
  "marketplace.plugin.magnific.prompt.heroImage":
    "Wygeneruj obraz hero ze spokojnym miejscem pracy o wschodzie słońca.",
  "marketplace.plugin.magnific.prompt.upscale": "Powiększ to zdjęcie produktu do 4K.",
  "marketplace.plugin.magnific.prompt.variations": "Zrób trzy wariacje stylu tego szkicu logo.",
  "marketplace.plugin.mailerlite.tagline": "Marketing e-mail",
  "marketplace.plugin.mailerlite.description":
    "MailerLite pozwala agentom czytać subskrybentów, grupy, kampanie i automatyzacje oraz pisać szkice kampanii na zalogowanym koncie MailerLite. Każdy użytkownik loguje się na własne konto MailerLite przez przeglądarkę.",
  "marketplace.plugin.mailerlite.app":
    "Subskrybenci, grupy, kampanie i automatyzacje przez serwer MCP MailerLite z logowaniem w przeglądarce.",
  "marketplace.plugin.mailerlite.prompt.campaignStats":
    "Porównaj wskaźniki otwarć i kliknięć moich ostatnich pięciu kampanii.",
  "marketplace.plugin.mailerlite.prompt.groups": "Ilu aktywnych subskrybentów jest w każdej grupie?",
  "marketplace.plugin.mailerlite.prompt.draftCampaign":
    "Napisz szkic newslettera o naszych nowych funkcjach, ale go nie wysyłaj.",
  "marketplace.plugin.make.tagline": "Wizualna automatyzacja przepływów pracy",
  "marketplace.plugin.make.description":
    "Make pozwala agentom wyświetlać, czytać i uruchamiać scenariusze w zalogowanej organizacji Make. Każdy użytkownik loguje się na własne konto Make przez przeglądarkę.",
  "marketplace.plugin.make.app":
    "Wyszukiwanie i uruchamianie scenariuszy przez serwer MCP Make z logowaniem w przeglądarce.",
  "marketplace.plugin.make.prompt.scenarios": "Wypisz moje aktywne scenariusze i te, które zawiodły w tym tygodniu.",
  "marketplace.plugin.make.prompt.explain": "Wyjaśnij krok po kroku, co robi mój scenariusz przyjmowania leadów.",
  "marketplace.plugin.make.prompt.inputs": "Jakich danych wejściowych potrzebuje mój scenariusz raportu tygodniowego?",
  "marketplace.plugin.massive.tagline": "Dane rynkowe akcji i kryptowalut",
  "marketplace.plugin.massive.description":
    "Massive pozwala agentom czytać dane rynkowe akcji, opcji, forex i kryptowalut, takie jak ceny, agregaty i szczegóły firm, na zalogowanym koncie Massive. Każdy użytkownik loguje się na własne konto Massive przez przeglądarkę.",
  "marketplace.plugin.massive.app":
    "Dane rynkowe akcji, opcji, forex i kryptowalut przez serwer MCP Massive z logowaniem w przeglądarce.",
  "marketplace.plugin.massive.prompt.dailyBars": "Pokaż dzienne ceny zamknięcia AAPL z ostatniego miesiąca.",
  "marketplace.plugin.massive.prompt.compare": "Porównaj stopy zwrotu od początku roku dla SPY, QQQ i IWM.",
  "marketplace.plugin.massive.prompt.crypto": "Jaka jest obecna cena i 24-godzinny wolumen Bitcoina?",
  "marketplace.plugin.mem.tagline": "Notatki i kolekcje",
  "marketplace.plugin.mem.description":
    "Mem pozwala agentom przeszukiwać, czytać i tworzyć notatki oraz porządkować je w kolekcjach. Każdy użytkownik loguje się na własne konto Mem przez przeglądarkę.",
  "marketplace.plugin.mem.app":
    "Wyszukiwanie, czytanie i tworzenie notatek oraz kolekcje przez serwer MCP Mem z logowaniem w przeglądarce.",
  "marketplace.plugin.mem.prompt.findNotes": "Znajdź moje notatki o spotkaniu planistycznym na Q3 i je podsumuj.",
  "marketplace.plugin.mem.prompt.newNote": "Utwórz notatkę z zadaniami do wykonania z tej rozmowy.",
  "marketplace.plugin.mem.prompt.collection": "Wypisz notatki z mojej kolekcji Research z ostatniego miesiąca.",
  "marketplace.plugin.mercury.tagline": "Firmowe konta bankowe i transakcje",
  "marketplace.plugin.mercury.description":
    "Mercury pozwala agentom czytać salda kont, transakcje, karty i odbiorców oraz pisać szkice próśb o płatność, które wymagają zatwierdzenia w Mercury. Każdy użytkownik loguje się na własne konto Mercury przez przeglądarkę.",
  "marketplace.plugin.mercury.app":
    "Salda, transakcje, karty i prośby o płatność przez serwer MCP Mercury z logowaniem w przeglądarce.",
  "marketplace.plugin.mercury.prompt.balances": "Jakie są obecne salda moich kont Mercury?",
  "marketplace.plugin.mercury.prompt.spend": "Podsumuj wydatki kartą z zeszłego miesiąca według kategorii.",
  "marketplace.plugin.mercury.prompt.receipts": "Którym transakcjom z tego miesiąca brakuje paragonu lub notatki?",
  "marketplace.plugin.metaAds.tagline": "Kampanie reklamowe na Facebooku i Instagramie",
  "marketplace.plugin.metaAds.description":
    "Meta Ads pozwala agentom czytać wyniki kampanii, zestawów reklam i reklam oraz pisać szkice zmian kampanii na kontach reklamowych, którymi użytkownik może zarządzać. Każdy użytkownik loguje się na własne konto Meta przez przeglądarkę.",
  "marketplace.plugin.metaAds.app":
    "Raporty kampanii i zarządzanie kampaniami przez serwer MCP Meta z logowaniem w przeglądarce.",
  "marketplace.plugin.metaAds.prompt.performance":
    "Jak wypadły moje kampanie w zeszłym tygodniu? Pokaż wydatki, wyniki i koszt wyniku.",
  "marketplace.plugin.metaAds.prompt.underperform": "Które zestawy reklam mają w tym miesiącu najwyższy koszt wyniku?",
  "marketplace.plugin.metaAds.prompt.draftAd":
    "Napisz szkic trzech opcji nagłówka i głównego tekstu do nowej reklamy wiosennej wyprzedaży.",
  "marketplace.plugin.metricool.tagline": "Analityka i planowanie w mediach społecznościowych",
  "marketplace.plugin.metricool.description":
    "Metricool pozwala agentom czytać analitykę mediów społecznościowych i reklam połączonych marek oraz planować posty w kalendarzu treści. Każdy użytkownik loguje się na własne konto Metricool przez przeglądarkę.",
  "marketplace.plugin.metricool.app":
    "Analityka społecznościowa i planowanie postów przez serwer MCP Metricool z logowaniem w przeglądarce.",
  "marketplace.plugin.metricool.prompt.bestPosts":
    "Które z moich postów na Instagramie miały w zeszłym miesiącu największe zaangażowanie?",
  "marketplace.plugin.metricool.prompt.bestTime":
    "Jakie są najlepsze godziny publikowania na LinkedIn dla mojej marki?",
  "marketplace.plugin.metricool.prompt.draftPost":
    "Napisz szkic posta na przyszły wtorek o naszej aktualizacji produktu, ale go nie planuj.",
  "marketplace.plugin.miro.tagline": "Tablice, diagramy i dokumenty",
  "marketplace.plugin.miro.description":
    "Miro pozwala agentom czytać zawartość tablic oraz tworzyć diagramy, dokumenty i tabele na tablicach, do których użytkownik ma dostęp. Każdy użytkownik loguje się na własne konto Miro przez przeglądarkę.",
  "marketplace.plugin.miro.app":
    "Czytanie tablic i tworzenie diagramów przez serwer MCP Miro z logowaniem w przeglądarce.",
  "marketplace.plugin.miro.prompt.summarizeBoard": "Podsumuj karteczki na mojej tablicy retrospektywy.",
  "marketplace.plugin.miro.prompt.flowchart":
    "Utwórz na nowej tablicy schemat blokowy procesu rejestracji użytkownika.",
  "marketplace.plugin.miro.prompt.boardToSpec": "Zamień pomysły z tej tablicy w krótką specyfikację produktu.",
  "marketplace.plugin.mixpanel.tagline": "Analityka produktowa i raporty",
  "marketplace.plugin.mixpanel.description":
    "Mixpanel pozwala agentom odpytywać zdarzenia, lejki, retencję i zapisane raporty w projektach, do których użytkownik ma dostęp. Każdy użytkownik loguje się na własne konto Mixpanel przez przeglądarkę.",
  "marketplace.plugin.mixpanel.app":
    "Zapytania o zdarzenia, lejki i retencję przez serwer MCP Mixpanel z logowaniem w przeglądarce.",
  "marketplace.plugin.mixpanel.prompt.signups": "Ile rejestracji mieliśmy w każdym tygodniu tego kwartału?",
  "marketplace.plugin.mixpanel.prompt.funnel": "Gdzie użytkownicy odpadają w lejku onboardingu?",
  "marketplace.plugin.mixpanel.prompt.retention": "Porównaj 30-dniową retencję użytkowników z ostatnich dwóch wydań.",
  "marketplace.plugin.mobbin.tagline": "Wzorce UI z prawdziwych aplikacji",
  "marketplace.plugin.mobbin.description":
    "Mobbin pozwala agentom przeszukiwać ekrany, przepływy i elementy UI z prawdziwych aplikacji mobilnych i internetowych jako inspirację projektową. Każdy użytkownik loguje się na własne konto Mobbin przez przeglądarkę.",
  "marketplace.plugin.mobbin.app":
    "Wyszukiwanie ekranów, przepływów i elementów UI przez serwer MCP Mobbin z logowaniem w przeglądarce.",
  "marketplace.plugin.mobbin.prompt.onboarding": "Pokaż mi przepływy onboardingu z popularnych aplikacji finansowych.",
  "marketplace.plugin.mobbin.prompt.paywall": "Znajdź przykłady ekranów paywall na iOS.",
  "marketplace.plugin.mobbin.prompt.compare": "Porównaj, jak trzy aplikacje podróżnicze projektują ekran wyszukiwania.",
  "marketplace.plugin.monarch.tagline": "Finanse osobiste i budżety",
  "marketplace.plugin.monarch.description":
    "Monarch pozwala agentom czytać konta, transakcje, budżety i przepływy pieniężne na koncie Monarch użytkownika. Każdy użytkownik loguje się na własne konto Monarch przez przeglądarkę.",
  "marketplace.plugin.monarch.app":
    "Konta, transakcje, budżety i przepływy pieniężne przez serwer MCP Monarch z logowaniem w przeglądarce.",
  "marketplace.plugin.monarch.prompt.spending": "Ile wydałem na jedzenie na mieście w zeszłym miesiącu?",
  "marketplace.plugin.monarch.prompt.budget": "W których kategoriach budżetu przekroczyłem limit w tym miesiącu?",
  "marketplace.plugin.monarch.prompt.cashFlow": "Podsumuj moje przychody i wydatki z ostatnich trzech miesięcy.",
  "marketplace.plugin.monday.tagline": "Tablice, elementy i aktualizacje",
  "marketplace.plugin.monday.description":
    "monday.com pozwala agentom czytać tablice i elementy, tworzyć i aktualizować elementy oraz publikować aktualizacje w obszarach roboczych, do których użytkownik ma dostęp. Administrator konta może najpierw musieć zainstalować aplikację monday MCP.",
  "marketplace.plugin.monday.app":
    "Czytanie tablic i elementów, tworzenie elementów i aktualizacje przez serwer MCP monday.com z logowaniem w przeglądarce.",
  "marketplace.plugin.monday.prompt.myItems": "Jakie elementy są do mnie przypisane i mają termin w tym tygodniu?",
  "marketplace.plugin.monday.prompt.stuck": "Które elementy na tablicy planu rozwoju produktu utknęły?",
  "marketplace.plugin.monday.prompt.newItem":
    "Utwórz na tablicy marketingu element o premierze newslettera z terminem w piątek.",
  "marketplace.plugin.moomoo.tagline": "Notowania rynkowe i konto maklerskie",
  "marketplace.plugin.moomoo.description":
    "moomoo pozwala agentom czytać notowania rynkowe, pozycje i zlecenia oraz składać zlecenia na zalogowanym koncie maklerskim. Zlecenia używają prawdziwych środków.",
  "marketplace.plugin.moomoo.app":
    "Dane rynkowe, pozycje i zlecenia przez serwer MCP moomoo z logowaniem w przeglądarce.",
  "marketplace.plugin.moomoo.prompt.quote": "Jakie jest ostatnie notowanie AAPL i jak zmieniło się dzisiaj?",
  "marketplace.plugin.moomoo.prompt.positions": "Podsumuj moje obecne pozycje i ich niezrealizowany zysk i stratę.",
  "marketplace.plugin.moomoo.prompt.orders": "Wypisz moje otwarte zlecenia i ostatnie realizacje.",
  "marketplace.plugin.mural.tagline": "Płótna, karteczki i diagramy",
  "marketplace.plugin.mural.description":
    "Mural pozwala agentom czytać murale oraz dodawać do nich karteczki, tekst i diagramy w obszarach roboczych, do których użytkownik ma dostęp. Każdy użytkownik loguje się na własne konto Mural przez przeglądarkę.",
  "marketplace.plugin.mural.app":
    "Czytanie muralów i edycja płótna przez serwer MCP Mural z logowaniem w przeglądarce.",
  "marketplace.plugin.mural.prompt.summarize": "Podsumuj pomysły na moim muralu z burzą mózgów.",
  "marketplace.plugin.mural.prompt.cluster": "Pogrupuj karteczki na tym muralu w tematy.",
  "marketplace.plugin.mural.prompt.journey": "Utwórz na nowym muralu mapę ścieżki klienta dla naszej kasy.",
  "marketplace.plugin.navan.tagline": "Dane o podróżach i wydatkach",
  "marketplace.plugin.navan.description":
    "Navan pozwala agentom czytać dane o podróżach i wydatkach, takie jak podsumowania wydatków, transakcje i szczegóły polityki. Każdy użytkownik loguje się na własne konto Navan przez przeglądarkę.",
  "marketplace.plugin.navan.app": "Raporty o podróżach i wydatkach przez serwer MCP Navan z logowaniem w przeglądarce.",
  "marketplace.plugin.navan.prompt.travelSpend": "Ile nasz zespół wydał na podróże w zeszłym kwartale?",
  "marketplace.plugin.navan.prompt.outOfPolicy": "Wypisz wydatki z zeszłego miesiąca niezgodne z polityką.",
  "marketplace.plugin.navan.prompt.topVendors": "Na jakie hotele i linie lotnicze wydaliśmy w tym roku najwięcej?",
  "marketplace.plugin.northbeam.tagline": "Dane atrybucji marketingowej",
  "marketplace.plugin.northbeam.description":
    "Northbeam pozwala agentom czytać przypisany przychód, wydatki i zwrot z wydatków na reklamę w kanałach i kampaniach marketingowych. Każdy użytkownik loguje się na własne konto Northbeam przez przeglądarkę.",
  "marketplace.plugin.northbeam.app":
    "Raporty atrybucji i wyników kanałów przez serwer MCP Northbeam z logowaniem w przeglądarce.",
  "marketplace.plugin.northbeam.prompt.roas": "Jaki był ROAS według kanałów w ostatnich 30 dniach?",
  "marketplace.plugin.northbeam.prompt.campaigns":
    "Które kampanie Meta przyniosły w zeszłym tygodniu największy przypisany przychód?",
  "marketplace.plugin.northbeam.prompt.spendTrend": "Porównaj wydatki i przychód w tym miesiącu z zeszłym miesiącem.",
  "marketplace.plugin.omneky.tagline": "Generowanie kreacji reklamowych przez AI",
  "marketplace.plugin.omneky.description":
    "Omneky pozwala agentom czytać dane marki i generować kreacje reklamowe w postaci obrazów i wideo. Generowanie zużywa kredyty Omneky.",
  "marketplace.plugin.omneky.app":
    "Dane marki i generowanie kreacji reklamowych przez serwer MCP Omneky z logowaniem w przeglądarce.",
  "marketplace.plugin.omneky.prompt.brand": "Podsumuj wytyczne marki zapisane na moim koncie Omneky.",
  "marketplace.plugin.omneky.prompt.imageAds": "Wygeneruj trzy opcje reklam graficznych na naszą letnią wyprzedaż.",
  "marketplace.plugin.omneky.prompt.adCopy": "Napisz szkic nagłówków do reklamy wideo o naszym nowym produkcie.",
  "marketplace.plugin.openart.tagline": "Obrazy i wideo od AI",
  "marketplace.plugin.openart.description":
    "OpenArt pozwala agentom generować i edytować obrazy i wideo za pomocą modeli AI. Generowanie zużywa kredyty OpenArt.",
  "marketplace.plugin.openart.app": "Generowanie obrazów i wideo przez serwer MCP OpenArt z logowaniem w przeglądarce.",
  "marketplace.plugin.openart.prompt.image": "Wygeneruj akwarelową ilustrację latarni morskiej o zachodzie słońca.",
  "marketplace.plugin.openart.prompt.video": "Zrób krótkie wideo, na którym to zdjęcie produktu powoli się obraca.",
  "marketplace.plugin.openart.prompt.variations": "Stwórz trzy wariacje stylu mojego ostatniego obrazu.",
  "marketplace.plugin.opusclip.tagline": "Krótkie klipy z długich filmów",
  "marketplace.plugin.opusclip.description":
    "OpusClip pozwala agentom zamieniać długie filmy w krótkie klipy oraz czytać klipy i projekty na koncie użytkownika. Każdy użytkownik loguje się na własne konto OpusClip przez przeglądarkę.",
  "marketplace.plugin.opusclip.app":
    "Generowanie klipów i dostęp do projektów przez serwer MCP OpusClip z logowaniem w przeglądarce.",
  "marketplace.plugin.opusclip.prompt.clip": "Zrób krótkie klipy z linku do tego odcinka podcastu.",
  "marketplace.plugin.opusclip.prompt.projects": "Wypisz moje ostatnie projekty i ich status.",
  "marketplace.plugin.opusclip.prompt.bestClips":
    "Które klipy z mojego ostatniego projektu mają najwyższy wynik viralowości?",
  "marketplace.plugin.otter.tagline": "Transkrypcje i notatki ze spotkań",
  "marketplace.plugin.otter.description":
    "Otter.ai pozwala agentom przeszukiwać i czytać transkrypcje i podsumowania spotkań na koncie Otter użytkownika. Dostęp jest tylko do odczytu.",
  "marketplace.plugin.otter.app":
    "Wyszukiwanie spotkań i czytanie transkrypcji przez serwer MCP Otter.ai z logowaniem w przeglądarce.",
  "marketplace.plugin.otter.prompt.lastMeeting": "Podsumuj moje ostatnie spotkanie i wypisz zadania do wykonania.",
  "marketplace.plugin.otter.prompt.search": "Znajdź spotkania z tego miesiąca, na których omawiano ceny.",
  "marketplace.plugin.otter.prompt.followUp": "Napisz szkic e-maila z podsumowaniem wczorajszej rozmowy z klientem.",
  "marketplace.plugin.pandadoc.tagline": "Dokumenty, oferty i e-podpisy",
  "marketplace.plugin.pandadoc.description":
    "PandaDoc pozwala agentom wyświetlać dokumenty i szablony, sprawdzać status dokumentów i tworzyć dokumenty z szablonów. Każdy użytkownik loguje się na własne konto PandaDoc przez przeglądarkę.",
  "marketplace.plugin.pandadoc.app":
    "Dostęp do dokumentów i szablonów oraz tworzenie dokumentów przez serwer MCP PandaDoc z logowaniem w przeglądarce.",
  "marketplace.plugin.pandadoc.prompt.status": "Które z moich dokumentów czekają na podpis?",
  "marketplace.plugin.pandadoc.prompt.templates": "Wypisz moje szablony ofert.",
  "marketplace.plugin.pandadoc.prompt.draft": "Utwórz szkic oferty dla Acme Corp z mojego standardowego szablonu.",
  "marketplace.plugin.parallel.tagline": "Wyszukiwanie w sieci i wyodrębnianie treści",
  "marketplace.plugin.parallel.description":
    "Parallel pozwala agentom przeszukiwać sieć, wyodrębniać treść ze stron i odpowiadać na pytania na podstawie aktualnych źródeł z sieci. Wyszukiwanie i wyodrębnianie stron nie wymagają konta ani klucza.",
  "marketplace.plugin.parallel.app":
    "Wyszukiwanie w sieci, wyodrębnianie stron i odpowiedzi oparte na sieci przez serwer MCP Parallel bez logowania.",
  "marketplace.plugin.parallel.prompt.search":
    "Znajdź najnowsze informacje o wydaniu PostgreSQL i podsumuj nowe funkcje.",
  "marketplace.plugin.parallel.prompt.extract": "Wyodrębnij tabelę cen z tej strony.",
  "marketplace.plugin.parallel.prompt.question":
    "Które kraje europejskie wdrożyły dotąd cyfrowy portfel eIDAS 2.0? Podaj źródła.",
  "marketplace.plugin.pennylane.tagline": "Księgowość i faktury",
  "marketplace.plugin.pennylane.description":
    "Pennylane pozwala agentom czytać dane księgowe, takie jak faktury, transakcje i zapisy księgowe. Dostęp jest tylko do odczytu.",
  "marketplace.plugin.pennylane.app":
    "Czytanie faktur, transakcji i zapisów księgowych przez serwer MCP Pennylane z logowaniem w przeglądarce.",
  "marketplace.plugin.pennylane.prompt.unpaid": "Wypisz faktury klientów po terminie płatności.",
  "marketplace.plugin.pennylane.prompt.expenses": "Podsumuj wydatki na dostawców według kategorii za zeszły kwartał.",
  "marketplace.plugin.pennylane.prompt.revenue":
    "Jak przychód w tym miesiącu wypada na tle tego samego miesiąca rok temu?",
  "marketplace.plugin.picsart.tagline": "Narzędzia AI do obrazów, wideo i dźwięku",
  "marketplace.plugin.picsart.description":
    "Picsart pozwala agentom generować i edytować obrazy, wideo i dźwięk za pomocą narzędzi AI, takich jak usuwanie tła i powiększanie. Niektóre narzędzia zużywają kredyty Picsart.",
  "marketplace.plugin.picsart.app":
    "Generowanie i edycja obrazów, wideo i dźwięku przez serwer MCP Picsart z logowaniem w przeglądarce.",
  "marketplace.plugin.picsart.prompt.removeBg": "Usuń tło z tego zdjęcia produktu.",
  "marketplace.plugin.picsart.prompt.upscale": "Powiększ ten obraz dwukrotnie.",
  "marketplace.plugin.picsart.prompt.generate": "Wygeneruj baner na otwarcie kawiarni.",
  "marketplace.plugin.pipedrive.tagline": "CRM sprzedażowy: transakcje i kontakty",
  "marketplace.plugin.pipedrive.description":
    "Pipedrive pozwala agentom przeszukiwać i czytać transakcje, kontakty i aktywności oraz tworzyć i aktualizować rekordy w CRM użytkownika. Każdy użytkownik loguje się na własne konto Pipedrive przez przeglądarkę.",
  "marketplace.plugin.pipedrive.app":
    "Zarządzanie transakcjami, kontaktami i aktywnościami przez serwer MCP Pipedrive z logowaniem w przeglądarce.",
  "marketplace.plugin.pipedrive.prompt.pipeline": "Podsumuj moje otwarte transakcje według etapu i wartości.",
  "marketplace.plugin.pipedrive.prompt.stale":
    "Które transakcje nie miały żadnej aktywności w ostatnich dwóch tygodniach?",
  "marketplace.plugin.pipedrive.prompt.activity":
    "Dodaj aktywność: rozmowa uzupełniająca w sprawie transakcji Acme w przyszły poniedziałek.",
  "marketplace.plugin.planetscale.tagline": "Bazy danych, gałęzie i wgląd w zapytania",
  "marketplace.plugin.planetscale.description":
    "PlanetScale pozwala agentom wyświetlać bazy danych i gałęzie, czytać schematy i wgląd w zapytania oraz uruchamiać zapytania w zakresie, na jaki pozwala administrator organizacji. Każdy użytkownik loguje się na własne konto PlanetScale przez przeglądarkę.",
  "marketplace.plugin.planetscale.app":
    "Dostęp do baz danych, gałęzi, schematów i wglądu w zapytania przez serwer MCP PlanetScale z logowaniem w przeglądarce.",
  "marketplace.plugin.planetscale.prompt.databases": "Wypisz moje bazy danych i ich gałęzie.",
  "marketplace.plugin.planetscale.prompt.slowQueries":
    "Które zapytania były w tym tygodniu najwolniejsze na gałęzi main?",
  "marketplace.plugin.planetscale.prompt.schema": "Pokaż schemat tabeli users na gałęzi main.",
  "marketplace.plugin.planningcenter.tagline": "Osoby, nabożeństwa i grupy w kościele",
  "marketplace.plugin.planningcenter.description":
    "Planning Center pozwala agentom czytać osoby, plany nabożeństw, grupy, zapisy, meldunki, kalendarz i dane o darowiznach w organizacji użytkownika. Każdy użytkownik loguje się na własne konto Planning Center przez przeglądarkę.",
  "marketplace.plugin.planningcenter.app":
    "Osoby, nabożeństwa, grupy i dane o darowiznach przez serwer MCP Planning Center z logowaniem w przeglądarce.",
  "marketplace.plugin.planningcenter.prompt.sunday":
    "Kto jest zaplanowany do posługi w tę niedzielę i kto jeszcze nie potwierdził?",
  "marketplace.plugin.planningcenter.prompt.checkins":
    "Jak zmieniła się frekwencja na meldunkach w ostatnich dwóch miesiącach?",
  "marketplace.plugin.planningcenter.prompt.groups": "Wypisz grupy, które spotykają się w dni powszednie wieczorami.",
  "marketplace.plugin.plaud.tagline": "Nagrania, transkrypcje i podsumowania",
  "marketplace.plugin.plaud.description":
    "Plaud pozwala agentom przeszukiwać nagrania oraz czytać transkrypcje i podsumowania AI z konta Plaud użytkownika. Każdy użytkownik loguje się na własne konto Plaud przez przeglądarkę.",
  "marketplace.plugin.plaud.app":
    "Wyszukiwanie nagrań, transkrypcje i podsumowania przez serwer MCP Plaud z logowaniem w przeglądarce.",
  "marketplace.plugin.plaud.prompt.latest": "Podsumuj moje najnowsze nagranie.",
  "marketplace.plugin.plaud.prompt.search": "Znajdź nagrania z tego tygodnia, w których pada budżet.",
  "marketplace.plugin.plaud.prompt.notes":
    "Napisz szkic notatek ze spotkania z wczorajszego nagrania z decyzjami i zadaniami do wykonania.",
  "marketplace.plugin.postman.tagline": "Kolekcje API i obszary robocze",
  "marketplace.plugin.postman.description":
    "Postman pozwala agentom czytać i aktualizować obszary robocze, kolekcje, środowiska i specyfikacje API na koncie Postman użytkownika. Każdy użytkownik loguje się na własne konto Postman przez przeglądarkę.",
  "marketplace.plugin.postman.app":
    "Dostęp do obszarów roboczych, kolekcji, środowisk i specyfikacji przez serwer MCP Postman z logowaniem w przeglądarce.",
  "marketplace.plugin.postman.prompt.collections": "Wypisz kolekcje w obszarze roboczym mojego zespołu.",
  "marketplace.plugin.postman.prompt.document": "Napisz dokumentację żądań w mojej kolekcji Payments API.",
  "marketplace.plugin.profound.tagline": "Analityka widoczności w wyszukiwaniu AI",
  "marketplace.plugin.profound.description":
    "Profound pozwala agentom czytać, jak marka pojawia się w silnikach odpowiedzi AI, w tym widoczność, cytowania i dane o poleceniach. Każdy użytkownik loguje się na własne konto Profound przez przeglądarkę.",
  "marketplace.plugin.profound.app":
    "Raporty widoczności, cytowań i poleceń przez serwer MCP Profound z logowaniem w przeglądarce.",
  "marketplace.plugin.profound.prompt.visibility":
    "Jak zmieniła się w tym miesiącu widoczność naszej marki w odpowiedziach AI?",
  "marketplace.plugin.profound.prompt.citations":
    "Które domeny są najczęściej cytowane w odpowiedziach o naszej kategorii?",
  "marketplace.plugin.profound.prompt.competitors": "Porównaj naszą widoczność z trzema największymi konkurentami.",
  "marketplace.plugin.public.tagline": "Konta maklerskie i handel",
  "marketplace.plugin.public.description":
    "Public pozwala agentom czytać konta, portfel, historię zleceń i notowania rynkowe klienta Public oraz podglądać i składać zlecenia. Każdy użytkownik loguje się na własne konto Public przez przeglądarkę, a złożone w ten sposób zlecenie jest prawdziwym zleceniem za prawdziwe pieniądze.",
  "marketplace.plugin.public.app":
    "Konta, portfel, dane rynkowe i zlecenia przez serwer MCP Public z logowaniem w przeglądarce.",
  "marketplace.plugin.public.prompt.portfolio": "Podsumuj mój portfel Public i jak zmienił się dzisiaj.",
  "marketplace.plugin.public.prompt.quotes": "Jakie są ostatnie notowania AAPL i MSFT?",
  "marketplace.plugin.public.prompt.orders": "Które z moich zleceń zostały zrealizowane w tym tygodniu?",
  "marketplace.plugin.pylon.tagline": "Zgłoszenia obsługi klienta",
  "marketplace.plugin.pylon.description":
    "Pylon pozwala agentom wyszukiwać i aktualizować zgłoszenia wsparcia, konta i kontakty w obszarze roboczym Pylon zalogowanego użytkownika. Administrator Pylon musi najpierw włączyć dostęp MCP dla obszaru roboczego.",
  "marketplace.plugin.pylon.app":
    "Zgłoszenia wsparcia, konta i kontakty przez serwer MCP Pylon z logowaniem w przeglądarce.",
  "marketplace.plugin.pylon.prompt.waiting": "Które zgłoszenia o wysokim priorytecie nadal czekają na naszą odpowiedź?",
  "marketplace.plugin.pylon.prompt.accountIssues": "Podsumuj otwarte zgłoszenia konta Acme.",
  "marketplace.plugin.pylon.prompt.draftReply": "Napisz szkic odpowiedzi na najnowsze zgłoszenie o błędach logowania.",
  "marketplace.plugin.qonto.tagline": "Bankowość firmowa i karty",
  "marketplace.plugin.qonto.description":
    "Qonto pozwala agentom czytać konta firmowe, salda, karty i transakcje oraz działać na danych Qonto w ramach uprawnień zalogowanego użytkownika. Każdy użytkownik loguje się na własne konto Qonto przez przeglądarkę.",
  "marketplace.plugin.qonto.app": "Konta, karty i transakcje przez serwer MCP Qonto z logowaniem w przeglądarce.",
  "marketplace.plugin.qonto.prompt.balances": "Jakie jest saldo każdego z moich kont Qonto?",
  "marketplace.plugin.qonto.prompt.missingReceipts": "Wypisz transakcje kartą z zeszłego miesiąca bez paragonu.",
  "marketplace.plugin.qonto.prompt.spendCategories": "Podsumuj nasze wydatki w tym kwartale według kategorii.",
  "marketplace.plugin.quo.tagline": "Firmowe rozmowy i SMS-y",
  "marketplace.plugin.quo.description":
    "Quo (dawniej OpenPhone) pozwala agentom czytać rozmowy, SMS-y, transkrypcje rozmów i kontakty w obszarze roboczym Quo zalogowanego użytkownika oraz wysyłać wiadomości. Każdy użytkownik loguje się na własne konto Quo przez przeglądarkę.",
  "marketplace.plugin.quo.app":
    "Rozmowy, wiadomości, transkrypcje i kontakty przez serwer MCP Quo z logowaniem w przeglądarce.",
  "marketplace.plugin.quo.prompt.missedCalls": "Podsumuj połączenia, których wczoraj nie odebrałem.",
  "marketplace.plugin.quo.prompt.lastCall": "Co klient powiedział podczas mojej ostatniej rozmowy z Jordanem?",
  "marketplace.plugin.quo.prompt.draftText": "Napisz szkic SMS-a z odpowiedzią na najnowszą nieprzeczytaną wiadomość.",
  "marketplace.plugin.raindrop.tagline": "Zakładki i zaznaczenia",
  "marketplace.plugin.raindrop.description":
    "Raindrop.io pozwala agentom przeszukiwać, zapisywać i porządkować zakładki, kolekcje, tagi i zaznaczenia zalogowanego użytkownika. Serwer MCP jest w wersji beta i wymaga planu Raindrop.io Pro.",
  "marketplace.plugin.raindrop.app":
    "Zakładki, kolekcje, tagi i zaznaczenia przez serwer MCP Raindrop.io z logowaniem w przeglądarce.",
  "marketplace.plugin.raindrop.prompt.findSaved": "Znajdź moje zapisane artykuły o wydajności TypeScript.",
  "marketplace.plugin.raindrop.prompt.untagged": "Które zakładki w mojej kolekcji Unsorted nie mają tagów?",
  "marketplace.plugin.raindrop.prompt.highlights": "Podsumuj zaznaczenia, które zapisałem w tym miesiącu.",
  "marketplace.plugin.ramp.tagline": "Wydatki, karty i rachunki",
  "marketplace.plugin.ramp.description":
    "Ramp pozwala agentom pracować na danych o wydatkach, takich jak transakcje, karty i rachunki, jako zalogowany użytkownik, w ramach jego uprawnień. Przy logowaniu użytkownik wybiera pełny dostęp lub tylko do odczytu.",
  "marketplace.plugin.ramp.app": "Transakcje, karty i rachunki przez serwer MCP Ramp z logowaniem w przeglądarce.",
  "marketplace.plugin.ramp.prompt.missingReceipts":
    "Którym z moich transakcji kartą z tego miesiąca brakuje paragonów?",
  "marketplace.plugin.ramp.prompt.departmentSpend": "Podsumuj wydatki kartą firmową według działów za zeszły kwartał.",
  "marketplace.plugin.ramp.prompt.bills": "Które rachunki mają termin w ciągu najbliższych dwóch tygodni?",
  "marketplace.plugin.readai.tagline": "Raporty i transkrypcje ze spotkań",
  "marketplace.plugin.readai.description":
    "Read AI pozwala agentom przeszukiwać i czytać raporty ze spotkań, podsumowania, transkrypcje i zadania do wykonania zalogowanego użytkownika. Każdy użytkownik loguje się na własne konto Read AI przez przeglądarkę.",
  "marketplace.plugin.readai.app":
    "Raporty ze spotkań, transkrypcje i zadania do wykonania przez serwer MCP Read AI z logowaniem w przeglądarce.",
  "marketplace.plugin.readai.prompt.yesterday": "Podsumuj moje wczorajsze spotkania.",
  "marketplace.plugin.readai.prompt.actionItems": "Jakie zadania do wykonania zostały mi przypisane w tym tygodniu?",
  "marketplace.plugin.readai.prompt.decision":
    "Co postanowiliśmy o terminie premiery na ostatnim spotkaniu produktowym?",
  "marketplace.plugin.readwise.tagline": "Zaznaczenia i zapisane lektury",
  "marketplace.plugin.readwise.description":
    "Readwise pozwala agentom przeszukiwać zaznaczenia zalogowanego użytkownika i czytać dokumenty zapisane w Readwise Reader. Każdy użytkownik loguje się na własne konto Readwise przez przeglądarkę.",
  "marketplace.plugin.readwise.app":
    "Zaznaczenia i dokumenty Reader przez serwer MCP Readwise z logowaniem w przeglądarce.",
  "marketplace.plugin.readwise.prompt.topicHighlights": "Znajdź moje zaznaczenia o budowaniu nawyków.",
  "marketplace.plugin.readwise.prompt.unread": "Co zapisałem w tym tygodniu w Reader i jeszcze nie przeczytałem?",
  "marketplace.plugin.readwise.prompt.bookSummary": "Podsumuj zaznaczenia z ostatniej książki, którą skończyłem.",
  "marketplace.plugin.refero.tagline": "Wzorce projektowe UI",
  "marketplace.plugin.refero.description":
    "Refero pozwala agentom przeszukiwać bibliotekę ekranów, przepływów i stylów z prawdziwych aplikacji i stron jako inspirację projektową. Wymaga subskrypcji Refero Pro.",
  "marketplace.plugin.refero.app":
    "Wyszukiwanie wzorców projektowych przez serwer MCP Refero z logowaniem w przeglądarce.",
  "marketplace.plugin.refero.prompt.onboarding": "Znajdź ekrany onboardingu z aplikacji fintech.",
  "marketplace.plugin.refero.prompt.pricing":
    "Pokaż mi strony z cennikiem, które mają przełącznik miesięcznie i rocznie.",
  "marketplace.plugin.refero.prompt.emptyStates": "Znajdź projekty pustych stanów dla menedżera zadań.",
  "marketplace.plugin.restream.tagline": "Transmisje na żywo i nagrania",
  "marketplace.plugin.restream.description":
    "Restream pozwala agentom czytać i zarządzać wydarzeniami transmisji, miejscami docelowymi, nagraniami, klipami i analityką transmisji na koncie zalogowanego użytkownika. Każdy użytkownik loguje się na własne konto Restream przez przeglądarkę.",
  "marketplace.plugin.restream.app":
    "Wydarzenia, miejsca docelowe, nagrania i analityka przez serwer MCP Restream z logowaniem w przeglądarce.",
  "marketplace.plugin.restream.prompt.upcoming": "Wypisz moje nadchodzące zaplanowane transmisje.",
  "marketplace.plugin.restream.prompt.viewers":
    "Które z moich miejsc docelowych miały najwięcej widzów podczas ostatniej transmisji?",
  "marketplace.plugin.restream.prompt.recordings": "Znajdź nagrania moich transmisji z zeszłego tygodnia.",
  "marketplace.plugin.riverside.tagline": "Nagrania, klipy i transkrypcje",
  "marketplace.plugin.riverside.description":
    "Riverside pozwala agentom przeszukiwać transkrypcje nagrań, tworzyć klipy i edytować nagrania w studiach zalogowanego użytkownika. Wymaga planu Riverside Grow lub wyższego.",
  "marketplace.plugin.riverside.app":
    "Nagrania, klipy i transkrypcje przez serwer MCP Riverside z logowaniem w przeglądarce.",
  "marketplace.plugin.riverside.prompt.findTopic": "Znajdź, gdzie mój gość mówił o cenach w zeszłotygodniowym odcinku.",
  "marketplace.plugin.riverside.prompt.clipIdeas": "Zaproponuj trzy krótkie klipy z mojego najnowszego nagrania.",
  "marketplace.plugin.riverside.prompt.transcriptSummary": "Podsumuj transkrypcję mojego najnowszego nagrania.",
  "marketplace.plugin.roam.tagline": "Notatki grafowe i strony",
  "marketplace.plugin.roam.description":
    "Roam Research pozwala agentom przeszukiwać, czytać i dodawać bloki i strony w grafach Roam zalogowanego użytkownika. Każdy użytkownik loguje się na własne konto Roam przez przeglądarkę.",
  "marketplace.plugin.roam.app":
    "Wyszukiwanie w grafie, strony i bloki przez serwer MCP Roam Research z logowaniem w przeglądarce.",
  "marketplace.plugin.roam.prompt.dailyNotes": "Co napisałem w tym tygodniu w moich notatkach dziennych?",
  "marketplace.plugin.roam.prompt.backlinks": "Znajdź wszystkie bloki, które prowadzą do [[Project Atlas]].",
  "marketplace.plugin.roam.prompt.addNotes":
    "Dodaj na mojej stronie dziennej blok z dzisiejszymi notatkami ze spotkania.",
  "marketplace.plugin.runpod.tagline": "Pody GPU i serverless",
  "marketplace.plugin.runpod.description":
    "Runpod pozwala agentom wyświetlać i zarządzać podami, punktami końcowymi serverless, szablonami i woluminami sieciowymi na koncie zalogowanego użytkownika. Pody i punkty końcowe, które utworzy agent, zużywają środki konta.",
  "marketplace.plugin.runpod.app":
    "Pody, punkty końcowe serverless, szablony i woluminy przez serwer MCP Runpod z logowaniem w przeglądarce.",
  "marketplace.plugin.runpod.prompt.runningPods": "Wypisz moje działające pody i ich typy GPU.",
  "marketplace.plugin.runpod.prompt.volumes": "Jakie woluminy sieciowe mam i w których centrach danych?",
  "marketplace.plugin.runpod.prompt.templates": "Pokaż szablony, które utworzyłem.",
  "marketplace.plugin.runway.tagline": "Generowanie obrazów i wideo przez AI",
  "marketplace.plugin.runway.description":
    "Runway pozwala agentom generować obrazy i wideo modelami Runway na koncie zalogowanego użytkownika. Każde generowanie zużywa kredyty konta.",
  "marketplace.plugin.runway.app": "Generowanie obrazów i wideo przez serwer MCP Runway z logowaniem w przeglądarce.",
  "marketplace.plugin.runway.prompt.productImage":
    "Wygeneruj kwadratowy obraz produktu: ceramiczny kubek na drewnianym stole.",
  "marketplace.plugin.runway.prompt.shortVideo": "Zrób 5-sekundowe wideo z papierową łódką w deszczu.",
  "marketplace.plugin.runway.prompt.imageToVideo": "Zamień ten obraz w krótkie wideo z powolnym panoramowaniem kamery.",
  "marketplace.plugin.ryze.tagline": "Analityka kampanii reklamowych",
  "marketplace.plugin.ryze.description":
    "Ryze AI pozwala agentom czytać i analizować wyniki kampanii Google Ads i Meta Ads na kontach reklamowych, które zalogowany użytkownik połączy z Ryze AI.",
  "marketplace.plugin.ryze.app":
    "Analityka Google Ads i Meta Ads przez serwer MCP Ryze AI z logowaniem w przeglądarce.",
  "marketplace.plugin.ryze.prompt.costPerConversion":
    "Które kampanie Google Ads miały w zeszłym tygodniu najwyższy koszt konwersji?",
  "marketplace.plugin.ryze.prompt.metaRoas": "Porównaj wydatki i ROAS w Meta Ads z ostatnich 30 dni.",
  "marketplace.plugin.ryze.prompt.lowPerformers": "Które zestawy reklam wypadają na tyle słabo, że warto je przejrzeć?",
  "marketplace.plugin.salesloft.tagline": "Lejek sprzedaży i kadencje",
  "marketplace.plugin.salesloft.description":
    "Salesloft pozwala agentom czytać osoby, konta, kadencje, rozmowy i transakcje w obszarze roboczym Salesloft zalogowanego użytkownika. Każdy użytkownik loguje się na własne konto Salesloft przez przeglądarkę.",
  "marketplace.plugin.salesloft.app":
    "Osoby, konta, kadencje, rozmowy i transakcje przez serwer MCP Salesloft z logowaniem w przeglądarce.",
  "marketplace.plugin.salesloft.prompt.staleDeals":
    "Które z moich transakcji nie miały żadnej aktywności od dwóch tygodni?",
  "marketplace.plugin.salesloft.prompt.callSummary": "Podsumuj moją ostatnią rozmowę z kontem Acme.",
  "marketplace.plugin.salesloft.prompt.replies": "Które osoby z moich kadencji odpowiedziały w tym tygodniu?",
  "marketplace.plugin.sanity.tagline": "Zapytania o treści i dokumenty",
  "marketplace.plugin.sanity.description":
    "Sanity pozwala agentom uruchamiać zapytania GROQ, czytać i edytować dokumenty oraz przeszukiwać dokumentację Sanity w projektach zalogowanego użytkownika. Każdy użytkownik loguje się na własne konto Sanity przez przeglądarkę.",
  "marketplace.plugin.sanity.app":
    "Zapytania GROQ, dokumenty i wyszukiwanie w dokumentacji przez serwer MCP Sanity z logowaniem w przeglądarce.",
  "marketplace.plugin.sanity.prompt.recentPosts":
    "Wypisz wpisy na blogu opublikowane w tym miesiącu w moim zbiorze danych production.",
  "marketplace.plugin.sanity.prompt.groq": "Napisz zapytanie GROQ o wszystkie produkty bez obrazu.",
  "marketplace.plugin.sanity.prompt.draftDoc":
    "Napisz szkic nowego dokumentu artykułu z tytułem „Spring release notes”.",
  "marketplace.plugin.scrapecreators.tagline": "Publiczne dane z mediów społecznościowych",
  "marketplace.plugin.scrapecreators.description":
    "Scrape Creators pozwala agentom czytać publiczne profile, posty i komentarze z platform społecznościowych, takich jak TikTok, Instagram i YouTube. Przy logowaniu użytkownik wpisuje w przeglądarce klucz API Scrape Creators, a każde żądanie zużywa kredyty konta.",
  "marketplace.plugin.scrapecreators.app":
    "Publiczne profile i posty z mediów społecznościowych przez serwer MCP Scrape Creators z logowaniem w przeglądarce.",
  "marketplace.plugin.scrapecreators.prompt.latestPosts": "Pobierz 10 najnowszych postów z konta @nasa na Instagramie.",
  "marketplace.plugin.scrapecreators.prompt.followers": "Porównaj liczbę obserwujących @nike i @adidas na TikToku.",
  "marketplace.plugin.scrapecreators.prompt.channelVideos": "Podsumuj najnowsze filmy na kanale MKBHD w YouTube.",
  "marketplace.plugin.searchatlas.tagline": "Dane SEO, treści i reklam",
  "marketplace.plugin.searchatlas.description":
    "Search Atlas pozwala agentom czytać dane SEO, audytów stron, treści i PPC na koncie Search Atlas zalogowanego użytkownika.",
  "marketplace.plugin.searchatlas.app":
    "Dane SEO, audytów stron, treści i PPC przez serwer MCP Search Atlas z logowaniem w przeglądarce.",
  "marketplace.plugin.searchatlas.prompt.lostRank":
    "Które słowa kluczowe mojej strony straciły w tym tygodniu pozycję?",
  "marketplace.plugin.searchatlas.prompt.audit": "Podsumuj najważniejsze problemy z mojego ostatniego audytu strony.",
  "marketplace.plugin.searchatlas.prompt.outline": "Napisz szkic konspektu wpisu na blogu o lokalnym SEO.",
  "marketplace.plugin.semrush.tagline": "Dane SEO i ruchu",
  "marketplace.plugin.semrush.description":
    "Semrush pozwala agentom czytać dane o słowach kluczowych, domenach, linkach zwrotnych i ruchu na koncie Semrush zalogowanego użytkownika. Żądania zużywają jednostki API tego konta.",
  "marketplace.plugin.semrush.app":
    "Dane o słowach kluczowych, domenach, linkach zwrotnych i ruchu przez serwer MCP Semrush z logowaniem w przeglądarce.",
  "marketplace.plugin.semrush.prompt.competitors": "Które domeny konkurują z notion.so w wynikach organicznych?",
  "marketplace.plugin.semrush.prompt.longTail":
    "Znajdź słowa kluczowe long tail o butach do biegania o niskiej trudności.",
  "marketplace.plugin.semrush.prompt.backlinks": "Porównaj profile linków zwrotnych asana.com i monday.com.",
  "marketplace.plugin.seranking.tagline": "Dane SEO i audyty stron",
  "marketplace.plugin.seranking.description":
    "SE Ranking pozwala agentom czytać dane o słowach kluczowych, linkach zwrotnych, konkurencji i audytach stron na koncie SE Ranking zalogowanego użytkownika.",
  "marketplace.plugin.seranking.app":
    "Dane o słowach kluczowych, linkach zwrotnych, konkurencji i audytach przez serwer MCP SE Ranking z logowaniem w przeglądarce.",
  "marketplace.plugin.seranking.prompt.rankings": "Jak zmieniły się w tym tygodniu moje śledzone słowa kluczowe?",
  "marketplace.plugin.seranking.prompt.competitorKeywords":
    "Na jakie słowa kluczowe pozycjonuje się mój główny konkurent, a ja nie?",
  "marketplace.plugin.seranking.prompt.auditErrors": "Wypisz najpoważniejsze błędy z mojego ostatniego audytu strony.",
  "marketplace.plugin.servicem8.tagline": "Zlecenia serwisu terenowego",
  "marketplace.plugin.servicem8.description":
    "ServiceM8 pozwala agentom wyszukiwać i aktualizować zlecenia, klientów, wyceny i harmonogramy na koncie ServiceM8 zalogowanego użytkownika.",
  "marketplace.plugin.servicem8.app":
    "Zlecenia, klienci, wyceny i harmonogramy przez serwer MCP ServiceM8 z logowaniem w przeglądarce.",
  "marketplace.plugin.servicem8.prompt.tomorrow": "Jakie zlecenia są zaplanowane na jutro?",
  "marketplace.plugin.servicem8.prompt.openQuotes":
    "Wypisz wyceny wysłane w tym miesiącu, które nie zostały jeszcze zaakceptowane.",
  "marketplace.plugin.servicem8.prompt.jobNote":
    "Napisz szkic notatki do zlecenia naprawy hydraulicznej przy 12 King Street.",
  "marketplace.plugin.smartlead.tagline": "Kampanie zimnych e-maili",
  "marketplace.plugin.smartlead.description":
    "Smartlead pozwala agentom czytać i zarządzać kampaniami e-mail, leadami i kontami wysyłkowymi oraz sprawdzać statystyki kampanii i dostarczalność na koncie Smartlead zalogowanego użytkownika.",
  "marketplace.plugin.smartlead.app":
    "Kampanie, leady i dostarczalność przez serwer MCP Smartlead z logowaniem w przeglądarce.",
  "marketplace.plugin.smartlead.prompt.replyRates":
    "Które kampanie miały w zeszłym tygodniu najwyższy wskaźnik odpowiedzi?",
  "marketplace.plugin.smartlead.prompt.warmup": "Które z moich kont e-mail mają problemy z rozgrzewką?",
  "marketplace.plugin.smartlead.prompt.draftSequence":
    "Napisz szkic trzyetapowej sekwencji uzupełniającej dla nowej kampanii, ale jej nie uruchamiaj.",
  "marketplace.plugin.snaptrade.tagline": "Dane portfela maklerskiego",
  "marketplace.plugin.snaptrade.description":
    "SnapTrade pozwala agentom czytać salda, pozycje, zlecenia i aktywność na kontach maklerskich, które zalogowany użytkownik połączy z SnapTrade. Ten serwer jest tylko do odczytu i nie może składać zleceń.",
  "marketplace.plugin.snaptrade.app":
    "Salda, pozycje, zlecenia i aktywność przez serwer MCP SnapTrade z logowaniem w przeglądarce.",
  "marketplace.plugin.snaptrade.prompt.positions":
    "Podsumuj moje pozycje na wszystkich połączonych kontach maklerskich.",
  "marketplace.plugin.snaptrade.prompt.balances": "Ile gotówki jest na każdym z moich kont maklerskich?",
  "marketplace.plugin.snaptrade.prompt.activity": "Jakie dywidendy dostałem w zeszłym miesiącu?",
  "marketplace.plugin.sonarqube.tagline": "Jakość kodu i problemy z bezpieczeństwem",
  "marketplace.plugin.sonarqube.description":
    "SonarQube Cloud pozwala agentom czytać problemy, punkty zapalne bezpieczeństwa, status bramki jakości i metryki projektów w organizacjach zalogowanego użytkownika. Ten adres jest dla regionu EU w SonarQube Cloud.",
  "marketplace.plugin.sonarqube.app":
    "Problemy, punkty zapalne bezpieczeństwa i bramki jakości przez serwer MCP SonarQube Cloud z logowaniem w przeglądarce.",
  "marketplace.plugin.sonarqube.prompt.qualityGate": "Czy bramka jakości przeszła na głównej gałęzi mojego projektu?",
  "marketplace.plugin.sonarqube.prompt.criticalIssues":
    "Wypisz krytyczne problemy w moim projekcie, które są nadal otwarte.",
  "marketplace.plugin.sonarqube.prompt.hotspot":
    "Wyjaśnij najnowszy punkt zapalny bezpieczeństwa w moim projekcie i zaproponuj poprawkę.",
  "marketplace.plugin.spacefast.tagline": "Publikowanie stron jako Spaces",
  "marketplace.plugin.spacefast.description":
    "Spacefast pozwala agentom publikować strony internetowe, raporty i pulpity jako Spaces oraz wyświetlać i aktualizować Spaces zalogowanego użytkownika.",
  "marketplace.plugin.spacefast.app":
    "Publikowanie i aktualizowanie Spaces przez serwer MCP Spacefast z logowaniem w przeglądarce.",
  "marketplace.plugin.spacefast.prompt.publishReport": "Opublikuj ten raport jako Space.",
  "marketplace.plugin.spacefast.prompt.listSpaces": "Wypisz moje Spaces i kiedy każdy był ostatnio aktualizowany.",
  "marketplace.plugin.spacefast.prompt.bakerySite":
    "Zrób jednostronicową stronę dla mojej piekarni i opublikuj ją jako Space.",
  "marketplace.plugin.speko.tagline": "Agenci głosowi AI",
  "marketplace.plugin.speko.description":
    "Speko pozwala agentom tworzyć agentów głosowych AI i nimi zarządzać oraz czytać ich rozmowy, sesje, bazy wiedzy i oceny na koncie Speko zalogowanego użytkownika.",
  "marketplace.plugin.speko.app":
    "Agenci głosowi, rozmowy i bazy wiedzy przez serwer MCP Speko z logowaniem w przeglądarce.",
  "marketplace.plugin.speko.prompt.listAgents": "Wypisz moich agentów głosowych i ich numery telefonów.",
  "marketplace.plugin.speko.prompt.todayCalls": "Podsumuj rozmowy, które dziś obsłużył mój agent wsparcia.",
  "marketplace.plugin.speko.prompt.draftPrompt":
    "Napisz szkic promptu systemowego dla agenta głosowego, który umawia wizyty u dentysty.",
  "marketplace.plugin.square.tagline": "Płatności, zamówienia i katalog",
  "marketplace.plugin.square.description":
    "Square pozwala agentom czytać płatności, zamówienia, pozycje katalogu, klientów i stany magazynowe oraz nimi zarządzać na koncie Square zalogowanego sprzedawcy.",
  "marketplace.plugin.square.app":
    "Płatności, zamówienia, katalog i klienci przez serwer MCP Square z logowaniem w przeglądarce.",
  "marketplace.plugin.square.prompt.sales": "Jaka była moja łączna sprzedaż wczoraj?",
  "marketplace.plugin.square.prompt.lowStock": "Których pozycji katalogu zostało mało w magazynie?",
  "marketplace.plugin.square.prompt.regulars": "Którzy klienci odwiedzili nas w tym miesiącu więcej niż pięć razy?",
  "marketplace.plugin.statsig.tagline": "Bramki funkcji i eksperymenty",
  "marketplace.plugin.statsig.description":
    "Statsig pozwala agentom wyszukiwać bramki funkcji, konfiguracje dynamiczne, eksperymenty i metryki w projekcie Statsig oraz pisać szkice zmian, do których nadal stosują się reguły przeglądu projektu. Każdy użytkownik loguje się na własne konto Statsig przez przeglądarkę.",
  "marketplace.plugin.statsig.app":
    "Wyszukiwanie i edycja bramek funkcji, eksperymentów i metryk przez serwer MCP Statsig z logowaniem w przeglądarce.",
  "marketplace.plugin.statsig.prompt.staleGates":
    "Które bramki funkcji są w pełni wdrożone od ponad miesiąca i można je usunąć?",
  "marketplace.plugin.statsig.prompt.experimentResults": "Podsumuj dotychczasowe wyniki eksperymentu z kasą.",
  "marketplace.plugin.statsig.prompt.gateDraft":
    "Napisz szkic nowej bramki funkcji dla strony wyszukiwania w becie, która obejmuje tylko użytkowników wewnętrznych.",
  "marketplace.plugin.sunsama.tagline": "Planowanie dnia i zadania",
  "marketplace.plugin.sunsama.description":
    "Sunsama pozwala agentom czytać plan dnia, tworzyć i aktualizować zadania i podzadania oraz porządkować je w kanałach. Każdy użytkownik loguje się na własne konto Sunsama przez przeglądarkę.",
  "marketplace.plugin.sunsama.app":
    "Plan dnia, zadania i podzadania przez serwer MCP Sunsama z logowaniem w przeglądarce.",
  "marketplace.plugin.sunsama.prompt.today": "Co mam w planie na dziś i ile czasu jest zaplanowane?",
  "marketplace.plugin.sunsama.prompt.backlog": "Które zadania w moim backlogu nie mają oszacowanego czasu?",
  "marketplace.plugin.sunsama.prompt.addTask":
    "Dodaj na jutro zadanie: przejrzeć budżet kwartalny, z szacunkiem 30 minut.",
  "marketplace.plugin.superhuman.tagline": "E-mail i kalendarz",
  "marketplace.plugin.superhuman.description":
    "Superhuman Mail pozwala agentom przeszukiwać skrzynkę, czytać wątki, pisać szkice odpowiedzi i sprawdzać wydarzenia w kalendarzu na zalogowanym koncie Superhuman. Szkice pojawiają się w Superhuman Mail, żeby użytkownik mógł je przejrzeć.",
  "marketplace.plugin.superhuman.app":
    "Wyszukiwanie w skrzynce, czytanie wątków, szkice odpowiedzi i wyszukiwanie w kalendarzu przez serwer MCP Superhuman z logowaniem w przeglądarce.",
  "marketplace.plugin.superhuman.prompt.inboxSummary":
    "Podsumuj nieprzeczytane e-maile z dzisiejszego ranka, które wymagają odpowiedzi.",
  "marketplace.plugin.superhuman.prompt.findThread": "Znajdź najnowszy wątek z agencją projektową o terminie premiery.",
  "marketplace.plugin.superhuman.prompt.draftReply":
    "Napisz szkic odpowiedzi do Anny z propozycją spotkania w czwartek po południu.",
  "marketplace.plugin.superme.tagline": "Porady od doświadczonych osób",
  "marketplace.plugin.superme.description":
    "SuperMe pozwala agentom zadawać pytania profilom AI, które specjaliści trenują na własnych tekstach i pracy, i dostawać odpowiedzi oparte na ich doświadczeniu. Każdy użytkownik loguje się na własne konto SuperMe przez przeglądarkę.",
  "marketplace.plugin.superme.app":
    "Pytania do profili AI ekspertów przez serwer MCP SuperMe z logowaniem w przeglądarce.",
  "marketplace.plugin.superme.prompt.pricingAdvice":
    "Zapytaj osoby, które prowadziły startupy B2B, jak ustalały pierwsze ceny.",
  "marketplace.plugin.superme.prompt.hiring":
    "Co doświadczeni menedżerowie inżynierii mówią o zatrudnianiu pierwszego inżyniera platformy?",
  "marketplace.plugin.superme.prompt.fundraise":
    "Znajdź osoby, które zebrały rundę seed, i podsumuj ich rady o aktualizacjach dla inwestorów.",
  "marketplace.plugin.supermemory.tagline": "Pamięć między rozmowami",
  "marketplace.plugin.supermemory.description":
    "Supermemory pozwala agentom zapisywać fakty i preferencje oraz przypominać je później w innych rozmowach i narzędziach. Każdy użytkownik loguje się na własne konto Supermemory przez przeglądarkę.",
  "marketplace.plugin.supermemory.app":
    "Zapisywanie i przypominanie pamięci przez serwer MCP Supermemory z logowaniem w przeglądarce.",
  "marketplace.plugin.supermemory.prompt.recall": "Co pamiętasz o moich preferencjach dotyczących przeglądów kodu?",
  "marketplace.plugin.supermemory.prompt.save":
    "Zapamiętaj, że baza stagingowa przenosi się w przyszłym tygodniu do nowego regionu.",
  "marketplace.plugin.supermemory.prompt.project": "Co postanowiliśmy w zeszłym miesiącu o projekcie onboardingu?",
  "marketplace.plugin.svelte.tagline": "Dokumentacja Svelte i SvelteKit",
  "marketplace.plugin.svelte.description":
    "Svelte daje agentom aktualną dokumentację Svelte 5 i SvelteKit, sprawdza komponenty Svelte pod kątem problemów i tworzy linki do Playground. Nie wymaga konta ani klucza.",
  "marketplace.plugin.svelte.app":
    "Dokumentacja Svelte, sprawdzanie komponentów i linki do Playground przez serwer MCP Svelte bez logowania.",
  "marketplace.plugin.svelte.prompt.runes": "Jak przenieść ten komponent ze stores na runes?",
  "marketplace.plugin.svelte.prompt.autofix": "Sprawdź ten komponent Svelte pod kątem problemów i zaproponuj poprawki.",
  "marketplace.plugin.svelte.prompt.load": "Jak wczytać dane po stronie serwera na stronie SvelteKit?",
  "marketplace.plugin.syncro.tagline": "Zgłoszenia i zasoby MSP",
  "marketplace.plugin.syncro.description":
    "Syncro pozwala agentom czytać i aktualizować zgłoszenia, klientów, zasoby i faktury na koncie Syncro PSA i RMM. Każdy użytkownik loguje się na własne konto Syncro przez przeglądarkę.",
  "marketplace.plugin.syncro.app":
    "Dostęp do zgłoszeń, klientów, zasobów i faktur przez serwer MCP Syncro z logowaniem w przeglądarce.",
  "marketplace.plugin.syncro.prompt.openTickets": "Które otwarte zgłoszenia nie miały aktualizacji od trzech dni?",
  "marketplace.plugin.syncro.prompt.customerAssets": "Wypisz zasoby klienta Acme Dental i ich ostatni check-in.",
  "marketplace.plugin.syncro.prompt.ticketNote":
    "Napisz szkic notatki do zgłoszenia o drukarce, która podsumuje dotychczasowe kroki.",
  "marketplace.plugin.tableau.tagline": "Analityka Tableau Cloud",
  "marketplace.plugin.tableau.description":
    "Tableau pozwala agentom znajdować opublikowane źródła danych, odpytywać je oraz czytać skoroszyty, widoki i metryki Pulse w Tableau Cloud z uprawnieniami zalogowanego użytkownika. Każdy użytkownik loguje się na własną witrynę Tableau Cloud przez przeglądarkę.",
  "marketplace.plugin.tableau.app":
    "Zapytania do źródeł danych, wyszukiwanie skoroszytów i widoków oraz metryki Pulse przez serwer MCP Tableau z logowaniem w przeglądarce.",
  "marketplace.plugin.tableau.prompt.salesRegion":
    "Który region miał w zeszłym kwartale najwyższą sprzedaż w źródle danych Superstore?",
  "marketplace.plugin.tableau.prompt.findDashboard":
    "Znajdź pulpity o odejściach klientów i powiedz, kto jest ich właścicielem.",
  "marketplace.plugin.tableau.prompt.metricTrend":
    "Jak zmieniła się metryka tygodniowych aktywnych użytkowników w ostatnim miesiącu?",
  "marketplace.plugin.tavily.tagline": "Wyszukiwanie w sieci dla agentów",
  "marketplace.plugin.tavily.description":
    "Tavily pozwala agentom przeszukiwać sieć, wyodrębniać treść stron oraz crawlować lub mapować witrynę. Każdy użytkownik loguje się na własne konto Tavily przez przeglądarkę, a wyszukiwania zużywają kredyty tego konta.",
  "marketplace.plugin.tavily.app":
    "Wyszukiwanie w sieci, wyodrębnianie stron i crawlowanie witryn przez serwer MCP Tavily z logowaniem w przeglądarce.",
  "marketplace.plugin.tavily.prompt.news":
    "Wyszukaj tegotygodniowe wiadomości o unijnych regulacjach AI i podsumuj je ze źródłami.",
  "marketplace.plugin.tavily.prompt.extract": "Wyodrębnij tabelę cen ze strony z cennikiem dostawcy.",
  "marketplace.plugin.tavily.prompt.siteMap": "Zmapuj witrynę z dokumentacją i wypisz strony o uwierzytelnianiu.",
  "marketplace.plugin.tessie.tagline": "Dane pojazdów Tesla",
  "marketplace.plugin.tessie.description":
    "Tessie pozwala agentom czytać stan pojazdów Tesla użytkownika, taki jak bateria, ładowanie, lokalizacja i historia jazd, oraz wysyłać polecenia do pojazdu, na które pozwala konto. Każdy użytkownik łączy się tokenem dostępu z własnego konta Tessie. Token może sterować pojazdami, więc przekazuj go tylko agentom, którym ufasz.",
  "marketplace.plugin.tessie.app":
    "Stan pojazdu, historia jazd i polecenia pojazdu przez serwer MCP Tessie z tokenem dostępu.",
  "marketplace.plugin.tessie.prompt.battery": "Jaki jest teraz poziom baterii i zasięg mojego auta?",
  "marketplace.plugin.tessie.prompt.drives": "Podsumuj moje jazdy z zeszłego tygodnia, z dystansem i zużytą energią.",
  "marketplace.plugin.tessie.prompt.charging": "Ile naładowałem w domu w tym miesiącu?",
  "marketplace.plugin.tinyfish.tagline": "Wyszukiwanie i przeglądanie sieci",
  "marketplace.plugin.tinyfish.description":
    "TinyFish pozwala agentom przeszukiwać sieć, pobierać strony i uruchamiać agentów przeglądarkowych, którzy nawigują po witrynach i wyodrębniają dane. Każdy użytkownik loguje się na własne konto TinyFish przez przeglądarkę, a uruchomienia przeglądarki i agentów zużywają kredyty tego konta.",
  "marketplace.plugin.tinyfish.app":
    "Wyszukiwanie w sieci, pobieranie stron i agenci przeglądarkowi przez serwer MCP TinyFish z logowaniem w przeglądarce.",
  "marketplace.plugin.tinyfish.prompt.comparePrices":
    "Porównaj ceny tego modelu laptopa w trzech sklepach internetowych.",
  "marketplace.plugin.tinyfish.prompt.extractList":
    "Zbierz nazwy i daty nadchodzących wydarzeń z tej strony konferencji.",
  "marketplace.plugin.tinyfish.prompt.search":
    "Wyszukaj najnowsze opinie o biurkach z regulacją wysokości i je podsumuj.",
  "marketplace.plugin.tradingview.tagline": "Dane rynkowe i analityka",
  "marketplace.plugin.tradingview.description":
    "TradingView pozwala agentom czytać dane rynkowe i analitykę symboli, takie jak ceny i wskaźniki techniczne, na zalogowanym koncie TradingView. Nie składa zleceń.",
  "marketplace.plugin.tradingview.app":
    "Dane rynkowe i analiza techniczna przez serwer MCP TradingView z logowaniem w przeglądarce.",
  "marketplace.plugin.tradingview.prompt.symbolOverview": "Daj mi przegląd ruchu ceny AAPL w ostatnim miesiącu.",
  "marketplace.plugin.tradingview.prompt.indicators":
    "Co pokazują RSI i średnie kroczące dla BTCUSD na wykresie dziennym?",
  "marketplace.plugin.tradingview.prompt.compare": "Porównaj wyniki od początku roku dla S&P 500 i Nasdaq 100.",
  "marketplace.plugin.transcriptapi.tagline": "Transkrypcje z YouTube",
  "marketplace.plugin.transcriptapi.description":
    "TranscriptAPI pozwala agentom pobierać transkrypcje filmów z YouTube oraz przeszukiwać filmy i kanały YouTube. Każdy użytkownik loguje się na własne konto TranscriptAPI przez przeglądarkę, a żądania zużywają kredyty tego konta.",
  "marketplace.plugin.transcriptapi.app":
    "Transkrypcje z YouTube i wyszukiwanie filmów przez serwer MCP TranscriptAPI z logowaniem w przeglądarce.",
  "marketplace.plugin.transcriptapi.prompt.summarizeVideo":
    "Pobierz transkrypcję tego filmu z YouTube i podsumuj najważniejsze punkty.",
  "marketplace.plugin.transcriptapi.prompt.quotes":
    "Znajdź, co prelegent mówi o cenach w tym wystąpieniu, ze znacznikami czasu.",
  "marketplace.plugin.transcriptapi.prompt.channelVideos": "Wypisz najnowsze filmy z tego kanału i ich tematy.",
  "marketplace.plugin.truthifi.tagline": "Wgląd w konta inwestycyjne",
  "marketplace.plugin.truthifi.description":
    "Truthifi pozwala agentom czytać połączone konta inwestycyjne użytkownika, aktywa, opłaty i wyniki. Dostęp jest tylko do odczytu, a każdy użytkownik loguje się na własne konto Truthifi przez przeglądarkę.",
  "marketplace.plugin.truthifi.app":
    "Dane kont inwestycyjnych tylko do odczytu przez serwer MCP Truthifi z logowaniem w przeglądarce.",
  "marketplace.plugin.truthifi.prompt.allocation": "Jaka jest moja obecna alokacja aktywów na wszystkich kontach?",
  "marketplace.plugin.truthifi.prompt.fees": "Które z moich funduszy mają najwyższe opłaty?",
  "marketplace.plugin.truthifi.prompt.performance": "Jak mój portfel wypadł w tym roku w porównaniu z zeszłym?",
  "marketplace.plugin.turso.tagline": "Bazy danych Turso Cloud",
  "marketplace.plugin.turso.description":
    "Turso pozwala agentom wyświetlać bazy danych na koncie Turso Cloud i nimi zarządzać oraz uruchamiać na nich SQL. Każdy użytkownik loguje się na własne konto Turso przez przeglądarkę.",
  "marketplace.plugin.turso.app":
    "Zarządzanie bazami danych i zapytania SQL przez serwer MCP Turso z logowaniem w przeglądarce.",
  "marketplace.plugin.turso.prompt.listDbs": "Wypisz moje bazy danych Turso i regiony, w których działają.",
  "marketplace.plugin.turso.prompt.schema": "Pokaż schemat tabel w bazie app.",
  "marketplace.plugin.turso.prompt.query":
    "Ilu użytkowników zarejestrowało się w ostatnich siedmiu dniach, według tabeli users?",
  "marketplace.plugin.twilioDocs.tagline": "Dokumentacja API Twilio",
  "marketplace.plugin.twilioDocs.description":
    "Twilio Docs pozwala agentom przeszukiwać dokumentację Twilio i czytać pełne schematy parametrów operacji API Twilio, takich jak Messaging, Voice i Verify. Nie wymaga konta ani klucza.",
  "marketplace.plugin.twilioDocs.app": "Dokumentacja Twilio i schematy API przez serwer MCP Twilio bez logowania.",
  "marketplace.plugin.twilioDocs.prompt.sendSms":
    "Jakich parametrów potrzebuje API Twilio, żeby wysłać SMS z callbackiem statusu?",
  "marketplace.plugin.twilioDocs.prompt.verify": "Jak rozpocząć i sprawdzić weryfikację telefonu w Twilio Verify?",
  "marketplace.plugin.twilioDocs.prompt.a2p": "Co muszę zarejestrować, żeby wysyłać wiadomości A2P 10DLC w USA?",
  "marketplace.plugin.typeform.tagline": "Formularze i odpowiedzi",
  "marketplace.plugin.typeform.description":
    "Typeform pozwala agentom tworzyć i edytować formularze oraz czytać i analizować odpowiedzi na zalogowanym koncie. Każdy użytkownik loguje się na własne konto Typeform przez przeglądarkę.",
  "marketplace.plugin.typeform.app":
    "Tworzenie formularzy i analiza odpowiedzi przez serwer MCP Typeform z logowaniem w przeglądarce.",
  "marketplace.plugin.typeform.prompt.summarizeResponses":
    "Podsumuj odpowiedzi z formularza opinii klientów z tego miesiąca.",
  "marketplace.plugin.typeform.prompt.draftForm":
    "Napisz szkic formularza rejestracji na wydarzenie z pięcioma pytaniami.",
  "marketplace.plugin.typeform.prompt.lowScores": "Którzy respondenci dali ocenę poniżej 6 i co napisali?",
  "marketplace.plugin.typefully.tagline": "Szkice postów w mediach społecznościowych",
  "marketplace.plugin.typefully.description":
    "Typefully pozwala agentom pisać i edytować szkice, zarządzać kolejką publikacji i planować posty na kontach społecznościowych zalogowanego użytkownika. Każdy użytkownik loguje się na własne konto Typefully przez przeglądarkę.",
  "marketplace.plugin.typefully.app":
    "Pisanie szkiców, zarządzanie kolejką i planowanie przez serwer MCP Typefully z logowaniem w przeglądarce.",
  "marketplace.plugin.typefully.prompt.threadDraft":
    "Napisz szkic wątku o tym, co wypuściliśmy w tym tygodniu, na podstawie tych informacji o wydaniu.",
  "marketplace.plugin.typefully.prompt.queue": "Jakie posty mam w kolejce na najbliższe siedem dni?",
  "marketplace.plugin.typefully.prompt.rewrite": "Przepisz mój najnowszy szkic, żeby był krótszy i jaśniejszy.",
  "marketplace.plugin.ubersuggest.tagline": "Badanie słów kluczowych SEO",
  "marketplace.plugin.ubersuggest.description":
    "Ubersuggest pozwala agentom czytać pomysły na słowa kluczowe, wolumen wyszukiwań, ruch domen, linki zwrotne i dane audytu strony. Dostęp jest tylko do odczytu, a każdy użytkownik loguje się na własne konto Ubersuggest przez przeglądarkę.",
  "marketplace.plugin.ubersuggest.app":
    "Dane o słowach kluczowych, ruchu, linkach zwrotnych i audytach stron przez serwer MCP NP Digital z logowaniem w przeglądarce.",
  "marketplace.plugin.ubersuggest.prompt.keywords":
    "Znajdź pomysły na słowa kluczowe dla oprogramowania do zarządzania projektami z ich wolumenem wyszukiwań.",
  "marketplace.plugin.ubersuggest.prompt.competitor":
    "Jakie są najpopularniejsze strony domeny konkurenta według szacowanego ruchu?",
  "marketplace.plugin.ubersuggest.prompt.backlinks":
    "Podsumuj linki zwrotne mojej strony i najsilniejsze domeny odsyłające.",
  "marketplace.plugin.upwork.tagline": "Zlecenia dla freelancerów i talenty",
  "marketplace.plugin.upwork.description":
    "Upwork pozwala agentom szukać zleceń i freelancerów, pisać szkice ofert pracy oraz przeglądać propozycje i umowy na zalogowanym koncie Upwork. Każdy użytkownik loguje się na własne konto Upwork przez przeglądarkę.",
  "marketplace.plugin.upwork.app":
    "Wyszukiwanie zleceń i talentów, szkice ofert pracy i przegląd propozycji przez serwer MCP Upwork z logowaniem w przeglądarce.",
  "marketplace.plugin.upwork.prompt.findTalent":
    "Znajdź freelancerów React z dobrymi opiniami i stawką poniżej 80 USD za godzinę.",
  "marketplace.plugin.upwork.prompt.draftJob": "Napisz szkic oferty pracy na dwutygodniowy projekt logo.",
  "marketplace.plugin.upwork.prompt.proposals":
    "Podsumuj propozycje do mojego zlecenia wprowadzania danych i uszereguj je.",
  "marketplace.plugin.videogen.tagline": "Tworzenie wideo przez AI",
  "marketplace.plugin.videogen.description":
    "VideoGen pozwala agentom tworzyć wideo, obrazy, lektorów i muzykę ze scenariusza lub polecenia na zalogowanym koncie VideoGen. Każdy użytkownik loguje się na własne konto VideoGen przez przeglądarkę.",
  "marketplace.plugin.videogen.app":
    "Generowanie wideo, obrazów i lektora przez serwer MCP VideoGen z logowaniem w przeglądarce.",
  "marketplace.plugin.videogen.prompt.explainer":
    "Zrób 60-sekundowe wideo wyjaśniające na podstawie opisu tego produktu.",
  "marketplace.plugin.videogen.prompt.voiceover": "Stwórz lektora do tego scenariusza spokojnym, wyraźnym głosem.",
  "marketplace.plugin.videogen.prompt.socialClip":
    "Zamień ten wpis z bloga w krótkie pionowe wideo do mediów społecznościowych.",
  "marketplace.plugin.vidiq.tagline": "Badania i analityka YouTube",
  "marketplace.plugin.vidiq.description":
    "vidIQ pozwala agentom czytać statystyki kanałów i filmów na YouTube, dane o słowach kluczowych i trendy. Dostęp jest tylko do odczytu, a każdy użytkownik loguje się na własne konto vidIQ przez przeglądarkę.",
  "marketplace.plugin.vidiq.app":
    "Analityka kanałów YouTube i badanie słów kluczowych przez serwer MCP vidIQ z logowaniem w przeglądarce.",
  "marketplace.plugin.vidiq.prompt.topVideos": "Które z moich filmów miały najwięcej wyświetleń w ostatnich 90 dniach?",
  "marketplace.plugin.vidiq.prompt.keywords":
    "Znajdź pomysły na słowa kluczowe dla filmu o domowym espresso wraz z konkurencją.",
  "marketplace.plugin.vidiq.prompt.competitors": "Porównaj wzrost mojego kanału z dwoma podobnymi kanałami.",
  "marketplace.plugin.webflow.tagline": "Strony i treści CMS",
  "marketplace.plugin.webflow.description":
    "Webflow pozwala agentom czytać i aktualizować strony, podstrony i kolekcje CMS w obszarach roboczych Webflow, które zalogowany użytkownik autoryzuje. Każdy użytkownik loguje się na własne konto Webflow przez przeglądarkę.",
  "marketplace.plugin.webflow.app":
    "Zarządzanie stronami, podstronami i CMS przez serwer MCP Webflow z logowaniem w przeglądarce.",
  "marketplace.plugin.webflow.prompt.cmsItems": "Wypisz szkice w kolekcji bloga i kiedy były ostatnio edytowane.",
  "marketplace.plugin.webflow.prompt.seoCheck": "Które podstrony mojej strony nie mają meta opisu?",
  "marketplace.plugin.webflow.prompt.draftPost": "Utwórz w CMS szkic wpisu na blogu na podstawie tych notatek.",
  "marketplace.plugin.wellnessproject.tagline": "Dane o kondycji i zdrowiu",
  "marketplace.plugin.wellnessproject.description":
    "Wellness Project pozwala agentom czytać i zapisywać treningi, odżywianie, sen, miary ciała i dane z urządzeń noszonych na zalogowanym koncie. Każdy użytkownik loguje się na własne konto Wellness Project przez przeglądarkę.",
  "marketplace.plugin.wellnessproject.app":
    "Dane o treningach, odżywianiu, śnie i urządzeniach noszonych przez serwer MCP Wellness Project z logowaniem w przeglądarce.",
  "marketplace.plugin.wellnessproject.prompt.trainingWeek":
    "Porównaj moją objętość treningową w tym tygodniu z zeszłym tygodniem.",
  "marketplace.plugin.wellnessproject.prompt.sleepTrend": "Jak zmienił się mój sen w ostatnim miesiącu?",
  "marketplace.plugin.wellnessproject.prompt.logWorkout":
    "Zapisz dzisiejszy trening: 5 serii po 5 przysiadów po 100 kg.",
  "marketplace.plugin.whop.tagline": "Produkty cyfrowe i członkostwa",
  "marketplace.plugin.whop.description":
    "Whop pozwala agentom czytać i zmieniać dane na żywo na zalogowanym koncie Whop, takie jak produkty, członkostwa i płatności, oraz przeszukiwać dokumentację dla deweloperów Whop. Każdy użytkownik loguje się na własne konto Whop przez przeglądarkę.",
  "marketplace.plugin.whop.app":
    "Dane Whop na żywo i wyszukiwanie w dokumentacji przez serwer MCP Whop z logowaniem w przeglądarce.",
  "marketplace.plugin.whop.prompt.members": "Ile aktywnych członkostw ma każdy z moich produktów?",
  "marketplace.plugin.whop.prompt.revenue": "Podsumuj płatności z ostatnich 30 dni według produktu.",
  "marketplace.plugin.whop.prompt.apiDocs": "Jak zweryfikować webhook Whop w mojej aplikacji? Sprawdź w dokumentacji.",
  "marketplace.plugin.windsor.tagline": "Dane marketingowe z wielu źródeł",
  "marketplace.plugin.windsor.description":
    "Windsor.ai pozwala agentom odpytywać dane marketingowe i analityczne ze źródeł połączonych z kontem Windsor.ai użytkownika, takich jak Google Ads, Meta Ads, GA4 i HubSpot. Każdy użytkownik loguje się na własne konto Windsor.ai przez przeglądarkę.",
  "marketplace.plugin.windsor.app":
    "Zapytania o dane marketingowe i analityczne przez serwer MCP Windsor.ai z logowaniem w przeglądarce.",
  "marketplace.plugin.windsor.prompt.adSpend":
    "Porównaj wydatki na reklamy i konwersje w Google Ads i Meta Ads w zeszłym miesiącu.",
  "marketplace.plugin.windsor.prompt.campaigns": "Które kampanie miały w tym kwartale najwyższy koszt pozyskania?",
  "marketplace.plugin.windsor.prompt.traffic": "Podsumuj sesje GA4 według kanałów z ostatnich 30 dni.",
  "marketplace.plugin.withings.tagline": "Pomiary zdrowotne",
  "marketplace.plugin.withings.description":
    "Withings pozwala agentom czytać dane użytkownika o wadze, składzie ciała, ciśnieniu krwi, śnie i aktywności oraz zapisywać pomiary po zatwierdzeniu przez użytkownika. Wymaga aktywnego członkostwa Withings+, a każdy użytkownik loguje się na własne konto Withings przez przeglądarkę.",
  "marketplace.plugin.withings.app":
    "Dane o wadze, ciśnieniu krwi, śnie i aktywności przez serwer MCP Withings z logowaniem w przeglądarce.",
  "marketplace.plugin.withings.prompt.weightTrend": "Jak zmieniła się moja waga w ostatnich trzech miesiącach?",
  "marketplace.plugin.withings.prompt.bloodPressure":
    "Podsumuj moje pomiary ciśnienia z ostatniego miesiąca dla mojego lekarza.",
  "marketplace.plugin.withings.prompt.sleepSteps": "Czy spałem lepiej w dni, w które przeszedłem ponad 8000 kroków?",
  "marketplace.plugin.wix.tagline": "Strony Wix i dokumentacja dla deweloperów",
  "marketplace.plugin.wix.description":
    "Wix pozwala agentom przeszukiwać dokumentację dla deweloperów Wix, wyświetlać strony na zalogowanym koncie i wywoływać API Wix na wybranej stronie. Każdy użytkownik loguje się na własne konto Wix przez przeglądarkę.",
  "marketplace.plugin.wix.app":
    "Wyszukiwanie w dokumentacji Wix, wyszukiwanie stron i wywołania API strony przez serwer MCP Wix z logowaniem w przeglądarce.",
  "marketplace.plugin.wix.prompt.listSites":
    "Wypisz strony na moim koncie Wix i kiedy każda była ostatnio publikowana.",
  "marketplace.plugin.wix.prompt.apiDocs": "Jak odpytać produkty sklepu przez Wix REST API? Pokaż przykładowe żądanie.",
  "marketplace.plugin.wix.prompt.bookings": "Jakie usługi Bookings oferuje moja strona i ile kosztuje każda z nich?",
  "marketplace.plugin.wordpress.tagline": "Strony i wpisy WordPress.com",
  "marketplace.plugin.wordpress.description":
    "WordPress.com pozwala agentom czytać wpisy, strony, komentarze i ustawienia witryny oraz pisać szkice treści na stronach zalogowanego konta. Każdy użytkownik loguje się na własne konto WordPress.com przez przeglądarkę i wybiera pełny dostęp lub tylko do odczytu.",
  "marketplace.plugin.wordpress.app":
    "Dostęp do stron, wpisów i komentarzy przez serwer MCP WordPress.com z logowaniem w przeglądarce.",
  "marketplace.plugin.wordpress.prompt.recentPosts": "Wypisz moje dziesięć ostatnich wpisów i ich status publikacji.",
  "marketplace.plugin.wordpress.prompt.comments": "Które komentarze na mojej stronie czekają na moderację?",
  "marketplace.plugin.wordpress.prompt.draftPost":
    "Napisz szkic wpisu o naszych wiosennych godzinach otwarcia, ale go nie publikuj.",
  "marketplace.plugin.workable.tagline": "Rekrutacja i HR",
  "marketplace.plugin.workable.description":
    "Workable pozwala agentom wyszukiwać oferty pracy, kandydatów i etapy rekrutacji oraz czytać dane pracowników i urlopów na zalogowanym koncie. Uprawnienia zalogowanego użytkownika w Workable ograniczają to, co agent może zobaczyć i zrobić.",
  "marketplace.plugin.workable.app":
    "Dostęp do ofert pracy, kandydatów i danych HR przez serwer MCP Workable z logowaniem w przeglądarce.",
  "marketplace.plugin.workable.prompt.openJobs":
    "Wypisz nasze otwarte oferty pracy i ilu kandydatów jest na każdym etapie.",
  "marketplace.plugin.workable.prompt.candidateSummary":
    "Podsumuj kandydatów na etapie rozmów do oferty inżyniera backendu.",
  "marketplace.plugin.workable.prompt.timeOff": "Kto z zespołu ma w przyszłym tygodniu urlop?",
  "marketplace.plugin.workos.tagline": "Administracja uwierzytelnianiem i SSO",
  "marketplace.plugin.workos.description":
    "WorkOS pozwala agentom zarządzać organizacjami, użytkownikami, połączeniami SSO i katalogami oraz przeglądać ostatnią aktywność logowania w zalogowanym obszarze roboczym WorkOS. Agent działa z własną rolą użytkownika w panelu i domyślnie używa środowiska sandbox.",
  "marketplace.plugin.workos.app":
    "Zarządzanie organizacjami, użytkownikami, SSO i katalogami przez serwer MCP WorkOS z logowaniem w przeglądarce.",
  "marketplace.plugin.workos.prompt.draftSso":
    "Które połączenia SSO są nadal w wersji roboczej i dla jakich organizacji?",
  "marketplace.plugin.workos.prompt.directorySync": "Które katalogi nie synchronizowały się w ostatnim tygodniu?",
  "marketplace.plugin.workos.prompt.signInActivity": "Pokaż podejrzane próby logowania z ostatnich 24 godzin.",
  "marketplace.plugin.wpvibe.tagline": "Zarządzanie własnym WordPress",
  "marketplace.plugin.wpvibe.description":
    "WPVibe pozwala agentom czytać i edytować wpisy, multimedia, pola SEO, dane WooCommerce i pliki motywu na własnej stronie WordPress, na której działa wtyczka WPVibe. Każdy użytkownik loguje się na swoje konto WPVibe przez przeglądarkę i autoryzuje swoją stronę.",
  "marketplace.plugin.wpvibe.app":
    "Dostęp do treści, multimediów i sklepu WordPress przez serwer MCP WPVibe z logowaniem w przeglądarce.",
  "marketplace.plugin.wpvibe.prompt.seoAudit": "Które opublikowane wpisy nie mają meta opisu?",
  "marketplace.plugin.wpvibe.prompt.draftPage":
    "Napisz szkic strony „O nas” na podstawie tych notatek i zapisz go jako szkic.",
  "marketplace.plugin.wpvibe.prompt.lowStock":
    "Wypisz produkty WooCommerce, których zostało w magazynie mniej niż pięć sztuk.",
  "marketplace.plugin.ynab.tagline": "Budżet i przegląd wydatków",
  "marketplace.plugin.ynab.description":
    "YNAB pozwala agentom czytać budżety, kategorie, konta i transakcje zalogowanego konta, żeby mogli odpowiadać na pytania o wydatki i plany. Każdy użytkownik loguje się na własne konto YNAB przez przeglądarkę.",
  "marketplace.plugin.ynab.app":
    "Wyszukiwanie budżetów, kategorii i transakcji przez serwer MCP YNAB z logowaniem w przeglądarce.",
  "marketplace.plugin.ynab.prompt.overspent": "W których kategoriach przekroczyłem budżet w tym miesiącu?",
  "marketplace.plugin.ynab.prompt.dining": "Ile wydałem na jedzenie na mieście w każdym z ostatnich trzech miesięcy?",
  "marketplace.plugin.ynab.prompt.uncategorized": "Wypisz transakcje z ostatnich dwóch tygodni bez kategorii.",
  "marketplace.plugin.you.tagline": "Wyszukiwanie w sieci i badania",
  "marketplace.plugin.you.description":
    "You.com pozwala agentom przeszukiwać sieć, czytać zawartość stron i prowadzić wieloetapowe badania z cytowanymi źródłami. Każdy użytkownik loguje się na własne konto You.com przez przeglądarkę.",
  "marketplace.plugin.you.app":
    "Wyszukiwanie w sieci, zawartość stron i badania przez serwer MCP You.com z logowaniem w przeglądarce.",
  "marketplace.plugin.you.prompt.news": "Co zmieniło się w tym miesiącu w unijnych regulacjach AI? Podaj źródła.",
  "marketplace.plugin.you.prompt.compare": "Porównaj obecne ceny trzech największych dostawców zarządzanego Postgresa.",
  "marketplace.plugin.you.prompt.readPage": "Przeczytaj ten artykuł i podsumuj jego główne tezy.",
  "marketplace.plugin.zapier.tagline": "Akcje w połączonych aplikacjach",
  "marketplace.plugin.zapier.description":
    "Zapier pozwala agentom uruchamiać akcje w aplikacjach, które zalogowany użytkownik połączył w Zapier, takie jak znalezienie wiersza w arkuszu lub napisanie szkicu e-maila. Każdy użytkownik loguje się na własne konto Zapier przez przeglądarkę i wybiera akcje, z których agent może korzystać.",
  "marketplace.plugin.zapier.app":
    "Akcje w połączonych aplikacjach przez serwer MCP Zapier z logowaniem w przeglądarce.",
  "marketplace.plugin.zapier.prompt.listActions": "Z jakich akcji Zapier możesz teraz dla mnie korzystać?",
  "marketplace.plugin.zapier.prompt.findRow": "Znajdź wiersz zamówienia 1042 w moim arkuszu z zamówieniami.",
  "marketplace.plugin.zapier.prompt.draftEmail":
    "Napisz w Gmailu szkic odpowiedzi na najnowszą wiadomość od zespołu projektowego, ale jej nie wysyłaj.",
  "marketplace.plugin.zoominfo.tagline": "Dane firm i kontaktów B2B",
  "marketplace.plugin.zoominfo.description":
    "ZoomInfo pozwala agentom wyszukiwać firmy i kontakty, wzbogacać rekordy kont i znajdować sygnały zakupowe w danych ZoomInfo. Każdy użytkownik loguje się na własne konto ZoomInfo przez przeglądarkę, a plan i uprawnienia konta ograniczają dostępne dane.",
  "marketplace.plugin.zoominfo.app":
    "Wyszukiwanie i wzbogacanie firm i kontaktów przez serwer MCP ZoomInfo z logowaniem w przeglądarce.",
  "marketplace.plugin.zoominfo.prompt.companyProfile":
    "Daj mi profil Acme Robotics: wielkość, branża i ostatnie finansowanie.",
  "marketplace.plugin.zoominfo.prompt.findContacts":
    "Znajdź szefów IT w firmach logistycznych w Polsce z ponad 500 pracownikami.",
  "marketplace.plugin.zoominfo.prompt.intent":
    "Które konta z mojej listy pokazują zainteresowanie narzędziami do hurtowni danych?",
  "marketplace.plugin.figma.auth.desktopApp": "Aplikacja desktopowa Figma",
  "marketplace.plugin.render.hint.apiKey": "Render Account settings → API keys",
  "marketplace.plugin.posthog.hint.apiKey": "PostHog Project settings → Personal API keys",
  "marketplace.plugin.openpanel.hint.mcpToken":
    "OpenPanel Settings → API Clients: utwórz klienta do odczytu lub root i skopiuj jego token MCP.",
  "marketplace.plugin.airtable.hint.apiKey": "Airtable account page → API",
  "marketplace.plugin.firecrawl.hint.apiKey": "Firecrawl dashboard → API keys",
  "marketplace.plugin.braveSearch.hint.apiKey": "Brave Search API dashboard → API keys",
  "marketplace.plugin.resend.hint.apiKey": "Resend dashboard → API keys",
  "marketplace.plugin.postiz.hint.apiKey": "Postiz Settings › Developers › Your API key",
  "marketplace.plugin.coinmarketcap.hint.apiKey":
    "W CoinMarketCap otwórz API > Dashboard > API Keys i skopiuj swój klucz.",
  "marketplace.plugin.hevy.hint.apiKey": "Na hevy.com otwórz Settings > Developer i utwórz klucz API. Wymaga Hevy Pro.",
  "marketplace.plugin.highlevel.hint.token":
    "W swoim subkoncie HighLevel otwórz Settings > Private Integrations i utwórz token.",
  "marketplace.plugin.highlevel.hint.locationId":
    "W swoim subkoncie HighLevel otwórz Settings > Business Profile i skopiuj Location ID.",
  "marketplace.plugin.hubspot.hint.serviceKey":
    "W HubSpot otwórz Development > Keys > Service keys, utwórz klucz z potrzebnymi zakresami CRM i go skopiuj. Działa też token dostępu prywatnej aplikacji.",
  "marketplace.plugin.tessie.hint.accessToken": "W Tessie otwórz Settings > Developer i utwórz token dostępu.",
  "marketplace.auth.apiKey": "Klucz API",
  "marketplace.auth.personalApiKey": "Osobisty klucz API",
  "marketplace.auth.createKey": "Utwórz klucz",
  "marketplace.auth.mcpToken": "Token MCP",
  "marketplace.auth.getToken": "Pobierz token",
  "marketplace.auth.privateIntegrationToken": "Token Private Integration",
  "marketplace.auth.createToken": "Utwórz token",
  "marketplace.auth.locationId": "ID lokalizacji",
  "marketplace.auth.serviceKey": "Klucz usługi",
  "marketplace.auth.accessToken": "Token dostępu",
  "marketplace.skill.doc": "SKILL.md",
  "marketplace.try.in": "Wypróbuj w: {name}",
  "marketplace.skills.yours": "Twoje umiejętności",
  "marketplace.skills.seeAll": "Pokaż wszystko",
  "marketplace.skills.seeAllName": "Pokaż wszystko: {name}",
  "marketplace.skills.none": "Żaden agent nie ma jeszcze umiejętności.",
  "marketplace.skills.noneHint": "Umiejętność uczy agenta jednego zadania. Dodaj ją poniżej albo utwórz własną.",
  "marketplace.skills.sourceLabel": "Źródło",
  "marketplace.skills.source.all": "Wszystkie",
  "marketplace.skills.source.verified": "Zweryfikowane",
  "marketplace.skills.source.public": "Publiczne",
  "marketplace.skills.source.verifiedLong": "Zweryfikowana przez OpenBot",
  "marketplace.skills.source.publicLong": "Sprawdzona przez OpenBot",
  "marketplace.skills.sortLabel": "Sortuj",
  "marketplace.skills.sortName": "Sortuj: {name}",
  "marketplace.skills.sort.installs": "Najczęściej używane",
  "marketplace.skills.sort.updated": "Ostatnio aktualizowane",
  "marketplace.skills.sort.name": "Nazwa",
  "marketplace.skills.featured": "Polecane",
  "marketplace.skills.all": "Wszystkie umiejętności",
  "marketplace.skills.count": {
    one: "{count} umiejętność",
    few: "{count} umiejętności",
    many: "{count} umiejętności",
    other: "{count} umiejętności",
  },
  "marketplace.skills.searchIn": "Szukaj w: {name}",
  "marketplace.skills.missing": "Tej umiejętności nie ma w Marketplace.",
  "marketplace.skills.state.off": "Wyłączona",
  "marketplace.skills.state.repair": "Wymaga naprawy",
  "marketplace.skills.state.update": "Dostępna aktualizacja",
  "marketplace.skills.state.modified": "Zmieniona przez ciebie",
  "marketplace.skills.stateOn": "{state}: {agents}",
  "marketplace.skills.version": "Wersja {version}",
  "marketplace.skills.origin.local": "Utworzona na tym komputerze",
  "marketplace.skills.origin.workspace": "W folderze tego agenta",
  "marketplace.skills.origin.marketplace": "Z Marketplace · wersja {version}",
  "marketplace.skills.origin.github": "Z GitHub · {repository}",
  "marketplace.skills.github.search": "Szukaj lub wklej link do GitHub",
  "marketplace.skills.github.reading": "Szukanie umiejętności w repozytorium",
  "marketplace.skills.github.trust":
    "OpenBot nie sprawdził umiejętności z GitHub. Przeczytaj umiejętność, zanim ją dodasz.",
  "marketplace.skills.github.source": "GitHub · {repository}, commit {commit}",
  "marketplace.skills.github.open": "GitHub",
  "marketplace.skills.github.openName": "Otwórz {repository} w GitHub",
  "marketplace.skills.status.notAdded": "Niedodana",
  "marketplace.skills.status.on": "Włączona: {agents}",
  "marketplace.skills.agentCount": {
    one: "{count} agent",
    few: "{count} agenci",
    many: "{count} agentów",
    other: "{count} agenta",
  },
  "marketplace.skills.allAgents": "wszyscy agenci",
  "marketplace.skills.agentsTitle": "Agenci · {total}",
  "marketplace.skills.agents.search": "Szukaj agentów",
  "marketplace.skills.agents.searchName": "Szukaj agentów z umiejętnością {name}",
  "marketplace.skills.agents.noMatch": "Żaden agent nie pasuje do „{query}”.",
  "marketplace.skills.agents.removeAll": "Usuń wszystkie",
  "marketplace.skills.agents.removeAllName": {
    one: "Usuń {name} z {count} agenta",
    few: "Usuń {name} ze wszystkich agentów ({count})",
    many: "Usuń {name} ze wszystkich agentów ({count})",
    other: "Usuń {name} ze wszystkich agentów ({count})",
  },
  "marketplace.skills.agent.toggle": "{name} dla: {agent}",
  "marketplace.skills.agent.remove": "Usuń",
  "marketplace.skills.agent.removeName": "Usuń {name} z: {agent}",
  "marketplace.skills.add": "Dodaj",
  "marketplace.skills.addName": "Dodaj {name} do agentów",
  "marketplace.skills.addToAgents": "Dodaj do agentów",
  "marketplace.skills.onOf": "Włączona u {have} z {total}",
  "marketplace.skills.chooseAgents": "{name} jest u: {agents}. Wybierz agentów",
  "marketplace.skills.dialog.list": "Agenci z umiejętnością {name}",
  "marketplace.skills.dialog.search": {
    one: "Szukaj: {count} agent",
    few: "Szukaj wśród agentów: {count}",
    many: "Szukaj wśród agentów: {count}",
    other: "Szukaj wśród agentów: {count}",
  },
  "marketplace.skills.dialog.all": {
    one: "{count} agent",
    few: "Wszyscy agenci: {count}",
    many: "Wszyscy agenci: {count}",
    other: "Wszyscy agenci: {count}",
  },
  "marketplace.skills.dialog.allMatches": {
    one: "{count} wynik",
    few: "Wszystkie wyniki: {count}",
    many: "Wszystkie wyniki: {count}",
    other: "Wszystkie wyniki: {count}",
  },
  "marketplace.skills.dialog.checked": "{checked} z {total}",
  "marketplace.skills.dialog.save": "Zapisz",
  "marketplace.skills.dialog.saveBoth": "Zapisz: dodaj {added}, usuń {removed}",
  "marketplace.skills.dialog.addTo": "Dodaj do: {agents}",
  "marketplace.skills.dialog.removeFrom": "Usuń z: {agents}",
  "marketplace.skills.dialog.full": "Osiągnięto limit umiejętności",
  "marketplace.skills.dialog.unread": "Nie wczytano umiejętności",
  "marketplace.skills.local.gone": "Teraz żaden agent nie ma tej umiejętności.",
  "marketplace.skills.library.deleteTitle": "Usuń z biblioteki",
  "marketplace.skills.library.deleteDescription":
    "Usuwa tę umiejętność z biblioteki umiejętności. Agenci, którzy ją mają, też ją tracą.",
  "marketplace.skills.library.confirmTitle": "Usunąć „{name}”?",
  "marketplace.skills.library.confirmDescription":
    "Umiejętność zostanie usunięta z biblioteki umiejętności. Tego nie można cofnąć.",
  "marketplace.skills.library.confirm": "Usuń umiejętność",
  "marketplace.skills.library.removedFrom": {
    one: "Usunięta z {count} agenta",
    few: "Usunięta z {count} agentów",
    many: "Usunięta z {count} agentów",
    other: "Usunięta z {count} agenta",
  },
  "marketplace.skills.library.unused": "Bez agenta",
  "marketplace.skills.library.selectAll": "Zaznacz wszystko",
  "marketplace.skills.library.deleteCount": {
    one: "Usuń {count}",
    few: "Usuń {count}",
    many: "Usuń {count}",
    other: "Usuń {count}",
  },
  "marketplace.skills.library.select": "Zaznacz {name}",
  "marketplace.skills.library.toDelete": "Umiejętności do usunięcia",
  "marketplace.skills.library.confirmManyTitle": {
    one: "Usunąć {count} umiejętność?",
    few: "Usunąć {count} umiejętności?",
    many: "Usunąć {count} umiejętności?",
    other: "Usunąć {count} umiejętności?",
  },
  "marketplace.skills.library.confirmManyDescription":
    "Żaden agent nie ma tych umiejętności. Zostaną usunięte z biblioteki umiejętności. Tego nie można cofnąć.",
  "marketplace.skills.library.confirmMany": {
    one: "Usuń {count} umiejętność",
    few: "Usuń {count} umiejętności",
    many: "Usuń {count} umiejętności",
    other: "Usuń {count} umiejętności",
  },
  "marketplace.notice.agentAdded": "Dodano: {name}.",
  "marketplace.notice.agentUpdated": "Zaktualizowano: {name}.",
  "marketplace.notice.appConnected": "Połączono: {name}.",
  "marketplace.notice.appDisconnected": "Rozłączono: {name}.",
  "marketplace.notice.serverRemoved": "Usunięto: {name}.",
  "marketplace.notice.skillInstalled": {
    one: "Zainstalowano {name} u {count} agenta.",
    few: "Zainstalowano {name} u {count} agentów.",
    many: "Zainstalowano {name} u {count} agentów.",
    other: "Zainstalowano {name} u {count} agenta.",
  },
  "marketplace.notice.skillRemoved": {
    one: "Usunięto {name} z {count} agenta.",
    few: "Usunięto {name} z {count} agentów.",
    many: "Usunięto {name} z {count} agentów.",
    other: "Usunięto {name} z {count} agenta.",
  },
  "marketplace.error.skillPartial": "{name} nie zmieniła się u tych agentów: {agents}. {reason}",
  "marketplace.error.openLink": "Nie udało się otworzyć linku.",
  "marketplace.error.copyLink": "Nie udało się skopiować linku.",
  "marketplace.error.connectNoServer": "Wybierz lokalny serwer, aby połączyć tę aplikację.",
  "marketplace.error.installNoServer": "Wybierz lokalny serwer, aby zainstalować wtyczkę.",
  "marketplace.error.installNoAgent": "Wybierz agenta, aby zainstalować umiejętności tej wtyczki.",
  "marketplace.error.installLocalOnHost":
    "Zainstaluj {name} na komputerze, na którym działają ci agenci: jej aplikacja uruchamia serwer na tym komputerze.",
  "marketplace.error.installOnHost":
    "Zainstaluj {name} na komputerze, na którym działają ci agenci: jej aplikacja wymaga logowania w przeglądarce.",
  "marketplace.error.appInvalid": "Nie można dodać aplikacji {name}: {reason}",
  "marketplace.error.appNotConnected": "Nie można połączyć aplikacji {name}: {reason}",
  "marketplace.error.uninstallNoServer": "Wybierz lokalny serwer, aby odinstalować wtyczkę.",
  "marketplace.error.uninstallPartial": "Nie udało się usunąć części elementów wtyczki {name}. {failures}",
  "marketplace.error.actionFailed": "Nie udało się wykonać akcji w Marketplace. Spróbuj ponownie.",
  "marketplace.thisAgent": "ten agent",
} as const satisfies PartialTranslation<typeof source>;

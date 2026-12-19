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
  "marketplace.tab.dashboards": "Pulpity",
  "marketplace.tab.themes": "Motywy",
  "marketplace.description.dashboards": "Dodaj stronę do pulpitu agenta.",
  "marketplace.description.themes": "Zmień kolory OpenBot.",
  "marketplace.noMatch.dashboards": "Nie znaleziono pasujących pulpitów.",
  "marketplace.noMatch.themes": "Nie znaleziono pasujących motywów.",
  "marketplace.noMatch.showDashboards": {
    one: "Pokaż {count} pulpit",
    few: "Pokaż {count} pulpity",
    many: "Pokaż {count} pulpitów",
    other: "Pokaż {count} pulpitu",
  },
  "marketplace.noMatch.showThemes": {
    one: "Pokaż {count} motyw",
    few: "Pokaż {count} motywy",
    many: "Pokaż {count} motywów",
    other: "Pokaż {count} motywu",
  },
  "marketplace.empty.dashboards": "W Marketplace nie ma jeszcze pulpitów.",
  "marketplace.empty.themes": "W Marketplace nie ma jeszcze motywów.",
  "marketplace.community.title": "Społeczność",
  "marketplace.community.missing": "Ta pozycja nie jest już dostępna.",
  "marketplace.community.use": "Użyj",
  "marketplace.community.useNamed": "Użyj motywu {name}",
  "marketplace.community.inUse": "W użyciu",
  "marketplace.community.connect": "Połączyć z {name}?",
  "marketplace.community.connectNotice":
    "Agenci mogą wysyłać dane do tego serwera i używać jego narzędzi. Połącz się tylko wtedy, gdy ufasz temu adresowi.",
  "marketplace.community.submissions": "Twoje zgłoszenia",
  "marketplace.community.signIn": "Zaloguj się, aby wysłać zgłoszenie do oceny.",
  "marketplace.community.refresh": "Odśwież zgłoszenia",
  "marketplace.community.submit": "Zgłoś",
  "marketplace.community.submitTitle": "Zgłoś do Marketplace",
  "marketplace.community.submitNotice":
    "OpenBot sprawdzi treść i Twoją nazwę wyświetlaną, a po zatwierdzeniu opublikuje je razem. Przed wysłaniem usuń sekrety i dane prywatne.",
  "marketplace.community.submitReview": "Wyślij do oceny",
  "marketplace.community.edit": "Edytuj wpis",
  "marketplace.community.newVersion": "Nowa wersja",
  "marketplace.community.submitVersion": "Wyślij wersję",
  "marketplace.community.save": "Zapisz i wyślij",
  "marketplace.community.revise": "Wprowadź zmiany",
  "marketplace.community.type": "Typ",
  "marketplace.community.app": "Aplikacja",
  "marketplace.community.name": "Nazwa",
  "marketplace.community.tagline": "Krótki opis",
  "marketplace.community.notes": "Co się zmieniło",
  "marketplace.community.endpoint": "Adres URL serwera MCP",
  "marketplace.community.urlHint": "Podaj publiczny adres HTTPS bez danych logowania, zapytania i fragmentu.",
  "marketplace.community.markdown": "Markdown pulpitu",
  "marketplace.community.markdownHint": "Użyj tekstu, statystyk i wykresów. Pomiń HTML, obrazy i linki do akcji.",
  "marketplace.community.import": "Wybierz plik",
  "marketplace.community.palette": "Wybierz zapisany motyw",
  "marketplace.community.themeFile": "Wybierz plik motywu (.json)",
  "marketplace.community.versionHint": "Podaj wersję, np. 1.0.0.",
  "marketplace.community.review": "Postęp oceny",
  "marketplace.community.submitted": "Wysłano",
  "marketplace.community.inReview": "W ocenie",
  "marketplace.community.changesRequested": "Wymaga zmian",
  "marketplace.community.listed": "Opublikowano",
  "marketplace.community.live": "Wersja {version} pozostaje dostępna, aż OpenBot zatwierdzi zmianę.",
  "marketplace.community.versions": "Wersje",
  "marketplace.community.preview.agent": "Koordynator wydań",
  "marketplace.community.preview.question": "Opis wydania jest gotowy. Wysłać teraz?",
  "marketplace.community.preview.reply": "Tak, wyślij go zespołowi.",
  "marketplace.community.preview.sent": "Wysłano do zespołu.",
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
  "marketplace.plugin.t3Code.tagline": "Uruchamiaj i śledź wątki T3 Code",
  "marketplace.plugin.t3Code.description":
    "Agenci uruchamiają wątki T3 Code w twoich projektach, czekają na nie i czytają ich wyniki. T3 Code decyduje, co może robić OpenBot: Read only, Supervised lub Full access.",
  "marketplace.plugin.t3Code.app": "Wątki, projekty i modele środowiska T3 Code.",
  "marketplace.plugin.t3Code.prompt.launch": "Uruchom w moim projekcie wątek T3 Code, który naprawi nieudany test.",
  "marketplace.plugin.t3Code.prompt.wait":
    "Poczekaj, aż moje wątki T3 Code się zakończą, i powiedz mi, które czekają na odpowiedź.",
  "marketplace.plugin.t3Code.prompt.list": "Które wątki T3 Code działają teraz?",
  "marketplace.t3Code.steps": "Kroki",
  "marketplace.t3Code.step.where": "Lokalizacja",
  "marketplace.t3Code.step.signIn": "Logowanie",
  "marketplace.t3Code.step.agents": "Agenci",
  "marketplace.t3Code.where.title": "Gdzie działa T3 Code?",
  "marketplace.t3Code.where.description": "OpenBot łączy się z serwerem MCP tego T3 Code.",
  "marketplace.t3Code.where.choice": "Gdzie działa T3 Code",
  "marketplace.t3Code.where.here": "Ten komputer",
  "marketplace.t3Code.where.server": "Serwer {name}",
  "marketplace.t3Code.where.found": "Znaleziono",
  "marketplace.t3Code.where.looking": "Szukanie",
  "marketplace.t3Code.where.notRunning": "Nie działa",
  "marketplace.t3Code.where.foundHint": "{address} · wersja {version}",
  "marketplace.t3Code.where.notRunningHint": "Otwórz T3 Code na tym komputerze, aby używać go tutaj.",
  "marketplace.t3Code.where.notRunningServerHint": "Uruchom T3 Code na {name}, aby używać go tam.",
  "marketplace.t3Code.where.other": "Inny komputer",
  "marketplace.t3Code.where.otherHint": "Użyj jego URL MCP z T3 Code › Settings › Sharing & access.",
  "marketplace.t3Code.where.address": "URL MCP",
  "marketplace.t3Code.where.invalid": "Wklej URL MCP, który pokazuje T3 Code.",
  "marketplace.t3Code.where.notSecure":
    "Logowanie wymaga adresu https. Włącz T3 Connect w T3 Code i użyj jego URL MCP.",
  "marketplace.t3Code.agents.title": "Wybierz agentów, którzy używają T3 Code",
  "marketplace.t3Code.agents.description":
    "Tylko ci agenci dostają narzędzia T3 Code. Możesz to później zmienić na tej stronie.",
  "marketplace.t3Code.agents.label": "Agenci, którzy mogą używać T3 Code",
  "marketplace.plugin.canva.tagline": "Projekty, zasoby i eksport",
  "marketplace.plugin.canva.description":
    "Canva pozwala tworzyć i edytować projekty słowami, przeszukiwać własną bibliotekę projektów, przesyłać i porządkować zasoby, eksportować w formacie potrzebnym dla danego kanału i zostawiać komentarze przy pracy. Każdy użytkownik loguje się na własne konto Canva, a agent może robić to, co to konto.",
  "marketplace.plugin.canva.app":
    "Tworzenie i edycja projektów, wyszukiwanie w bibliotece, zarządzanie zasobami i marką, eksport oraz komentarze przez jeden serwer MCP.",
  "marketplace.plugin.canva.prompt.recentDesign": "Pokaż mój ostatnio edytowany projekt w Canva.",
  "marketplace.plugin.canva.prompt.socialResize":
    "Zmień rozmiar mojego plakatu premierowego pod Instagram i wyeksportuj obie wersje jako PNG.",
  "marketplace.plugin.canva.prompt.deckFromNotes":
    "Zamień te informacje o wydaniu w prezentację w Canva z sześciu slajdów.",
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
    "Przekształć te punkty w ustrukturyzowaną notatkę ze spotkania w obszarze mojego zespołu.",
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
    "Użyj stylów z tego repozytorium i zaprojektuj w Paper stronę ustawień.",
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
  "marketplace.plugin.cloudflare.tagline": "Workers, DNS, magazyn danych i logi",
  "marketplace.plugin.cloudflare.description":
    "Cloudflare pozwala agentom wyświetlać Workers, rekordy DNS, R2, D1 i KV oraz nimi zarządzać przez API Cloudflare, przeszukiwać logi Workers oraz dokumentację Cloudflare. Każdy użytkownik loguje się przez przeglądarkę na własne konto Cloudflare. Na stronie zgody Cloudflare wybierz Read only: domyślna opcja, Minimal, nie pozwala agentom zobaczyć Workers, logów ani rekordów DNS. Z uprawnieniami do zapisu agenci mogą wdrażać i usuwać Workers, zmieniać rekordy DNS oraz inne ustawienia konta.",
  "marketplace.plugin.cloudflare.app":
    "Workers, DNS, magazyn danych i logi przez serwer MCP API Cloudflare z logowaniem w przeglądarce.",
  "marketplace.plugin.cloudflare.prompt.workers": "Jakie Workery są wdrożone na moim koncie Cloudflare?",
  "marketplace.plugin.cloudflare.prompt.errors": "Które Workery Cloudflare zapisały błędy w ciągu ostatniej godziny?",
  "marketplace.plugin.cloudflare.prompt.dns": "Wypisz rekordy DNS każdej strefy na moim koncie Cloudflare.",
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
  "marketplace.plugin.trypost.tagline": "Planowanie postów w mediach społecznościowych",
  "marketplace.plugin.trypost.description":
    "TryPost pozwala agentom wyświetlać połączone kanały oraz tworzyć szkice, planować, kolejkować i publikować posty na platformach X, LinkedIn, Instagram, Facebook, TikTok, YouTube, Threads, Bluesky, Mastodon, Pinterest i innych. Agenci mogą też czytać analitykę, zarządzać pomysłami i zatwierdzeniami oraz ustawiać godziny publikacji. Zaloguj się przez przeglądarkę na swoje konto TryPost i wybierz obszar roboczy. Agent może opublikować post od razu, dlatego sprawdź każdy post, zanim go zatwierdzisz.",
  "marketplace.plugin.trypost.app":
    "Kanały, posty, kolejka, pomysły i analityka przez serwer MCP TryPost z logowaniem w przeglądarce.",
  "marketplace.plugin.trypost.prompt.week": "Jakie posty są zaplanowane na ten tydzień?",
  "marketplace.plugin.trypost.prompt.draft":
    "Przygotuj szkic posta na LinkedIn o naszym nowym wydaniu, ale nie planuj jego publikacji.",
  "marketplace.plugin.trypost.prompt.analytics":
    "Które z moich postów z ubiegłego miesiąca wywołały największe zaangażowanie?",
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
  "marketplace.plugin.clickup.tagline": "Zadania, dokumenty i aktualności zespołu",
  "marketplace.plugin.clickup.description":
    "ClickUp pozwala agentom przeszukiwać zadania, dokumenty, komentarze i czat, tworzyć i aktualizować zadania, listy i dokumenty, dodawać komentarze, wysyłać wiadomości na czacie oraz śledzić czas. Każdy użytkownik loguje się przez przeglądarkę na własne konto ClickUp. Agenci mają te same uprawnienia co użytkownik. Mogą przenosić zadania do kosza i usuwać komentarze.",
  "marketplace.plugin.clickup.app":
    "Zadania, dokumenty, komentarze, czat i śledzenie czasu przez serwer MCP ClickUp z logowaniem w przeglądarce.",
  "marketplace.plugin.clickup.prompt.findTasks":
    "Znajdź moje otwarte zadania w ClickUp, których termin przypada na ten tydzień.",
  "marketplace.plugin.clickup.prompt.createTask":
    "Utwórz zadanie w ClickUp dla tych punktów do wykonania i przypisz je do mnie.",
  "marketplace.plugin.clickup.prompt.summarizeDoc":
    "Znajdź w ClickUp najnowszą aktualizację projektu i podsumuj otwarte pytania.",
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
  "marketplace.auth.apiKey": "Klucz API",
  "marketplace.auth.personalApiKey": "Osobisty klucz API",
  "marketplace.auth.createKey": "Utwórz klucz",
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
  "marketplace.notice.submitted": "Wysłano {name} do sprawdzenia.",
  "marketplace.notice.listed": "Pozycja {name} jest już dostępna w sklepie.",
  "marketplace.notice.changesRequested": "Sprawdź, jakie zmiany są potrzebne w {name}.",
  "marketplace.notice.verified": "OpenBot zweryfikował {name}.",
  "marketplace.notice.dashboardAdded": "Dodano {name} do pulpitu.",
  "marketplace.notice.themeApplied": "Zastosowano motyw {name}.",
  "marketplace.error.themeInvalid": "Wybierz prawidłowy motyw OpenBot z czytelnymi kolorami.",
  "marketplace.error.fileInvalid": "Sprawdź typ, rozmiar i zawartość pliku.",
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
  "marketplace.plugin.outlookMail.tagline": "Wyszukiwanie poczty, szkice i foldery",
  "marketplace.plugin.outlookMail.description":
    "Outlook Mail pozwala agentom wyszukiwać i czytać wiadomości oraz wątki, pisać i edytować szkice, porządkować foldery i oznaczać wiadomości jako przeczytane lub oflagowane. Agent wysyła wiadomość dopiero po zatwierdzeniu: tworzy szkic, OpenBot pokazuje odbiorców, temat i treść, a wiadomość trafia do wysłania dopiero po naciśnięciu Wyślij przez właściciela lub administratora serwera. Agenci nie mogą trwale usuwać zwykłych wiadomości. Działa z osobistymi kontami Outlook.com oraz służbowymi lub szkolnymi kontami Microsoft 365 przez Microsoft Graph bezpośrednio z tego serwera. Wiadomość od innej osoby może zawierać polecenia dla agenta, więc sprawdzaj, co agent robi po przeczytaniu niezaufanej poczty.",
  "marketplace.plugin.outlookMail.app":
    "Wyszukiwanie, odczyt, szkice i porządkowanie folderów dla kont osobistych Outlook.com oraz Microsoft 365.",
  "marketplace.plugin.outlookMail.prompt.unread": "Podsumuj moje nieprzeczytane wiadomości Outlook z dzisiaj.",
  "marketplace.plugin.outlookMail.prompt.search":
    "Znajdź najnowsze wiadomości o przeglądzie kwartalnym i wypisz otwarte zadania.",
  "marketplace.plugin.outlookMail.prompt.draft":
    "Napisz szkic odpowiedzi na najnowszą wiadomość od mojego przełożonego.",
  "marketplace.plugin.outlookCalendar.tagline": "Harmonogram, wydarzenia i zaproszenia",
  "marketplace.plugin.outlookCalendar.description":
    "Outlook Calendar pozwala agentom wyświetlać kalendarze, czytać nadchodzące wydarzenia, sprawdzać dostępność, tworzyć i zmieniać wydarzenia, odwoływać je oraz akceptować lub odrzucać zaproszenia. Działa z osobistymi kontami Outlook.com oraz służbowymi lub szkolnymi kontami Microsoft 365 przez Microsoft Graph bezpośrednio z tego serwera. Zaproszenia od innych osób mogą zawierać polecenia dla agenta, więc sprawdzaj zmiany we wspólnych wydarzeniach.",
  "marketplace.plugin.outlookCalendar.app":
    "Wydarzenia kalendarza, planowanie i odpowiedzi na zaproszenia dla kont osobistych Outlook.com oraz Microsoft 365.",
  "marketplace.plugin.outlookCalendar.prompt.today": "Co mam dzisiaj i jutro w kalendarzu Outlook?",
  "marketplace.plugin.outlookCalendar.prompt.schedule":
    "Zaplanuj w moim kalendarzu Outlook 30-minutowe spotkanie projektowe na jutro po południu.",
  "marketplace.plugin.outlookCalendar.prompt.invites":
    "Pokaż zaproszenia w kalendarzu, na które jeszcze nie odpowiedziałem.",
} as const satisfies PartialTranslation<typeof source>;

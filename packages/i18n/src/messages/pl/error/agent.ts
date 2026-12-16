import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/agent";

export const messages = {
  "error.agent.followUpsChange": "Nie można zmienić proaktywności. Sprawdź dostęp i spróbuj ponownie.",
  "error.agent.followUpsStale": "Lista zmieniła się na innym urządzeniu. Wczytaj ją ponownie.",
  "error.agent.followUpsRead": "Nie można wczytać proaktywności.",
  "error.agent.historyUnavailable":
    "Historia jest niedostępna dla tego żądania. Odczytaj ponownie najnowszą historię lub użyj channel_history do pracy z kanałem.",
  "error.agent.historyArgumentsInvalid":
    "Nieprawidłowe argumenty historii: {detail} Popraw argumenty i spróbuj ponownie. openbot.tool_describe podaje schemat.",
  "error.agent.browserArgumentsInvalid":
    "Nieprawidłowe argumenty przeglądarki dla {tool}: {detail} {hint}Popraw argumenty i spróbuj ponownie. openbot.tool_describe podaje schemat.",
  "error.agent.browserArgumentsInvalidUser":
    "Agent użył nieprawidłowych argumentów przeglądarki. Poprawi wywołanie i będzie kontynuował.",
  "error.agent.browserArgumentsHintUrlWithoutTab":
    "Aby otworzyć nową stronę, wywołaj open tylko z url. Aby załadować URL w istniejącej karcie, wywołaj list_tabs, potem navigate z tabId i url. ",
  "error.agent.toolRequestInvalid":
    "Nieprawidłowe argumenty wyszukiwania narzędzi. Użyj zadeklarowanego schematu i oryginalnej kwalifikowanej nazwy narzędzia.",
  "error.agent.toolCallArgumentsNotObject":
    "Narzędzie nie zostało uruchomione. W tool_call pole arguments musi być obiektem JSON, a nie tekstem. Wyślij wywołanie ponownie z arguments jako obiektem.",
  "error.agent.toolCallDiscoveryTool":
    "Narzędzie nie zostało uruchomione. tool_call nie może uruchomić openbot.tool_search ani openbot.tool_describe. Wywołaj je bezpośrednio z tymi samymi argumentami.",
  "error.agent.toolCallEnvelopeKeys":
    "Narzędzie nie zostało uruchomione. tool_call przyjmuje tylko name i arguments. Umieść argumenty narzędzia w arguments jako obiekt i wyślij wywołanie ponownie.",
  "error.agent.toolCallMissingName":
    "Narzędzie nie zostało uruchomione. tool_call nie ma name. Wpisz w name pełną nazwę z tool_search, na przykład openbot.history_read, i wyślij wywołanie ponownie.",
  "error.agent.toolCallUnknownTool":
    "Narzędzie nie zostało uruchomione. tool_call nie znalazł narzędzia o tej nazwie. Użyj dokładnej pełnej nazwy z tool_search, na przykład openbot_browser.snapshot.",
  "error.agent.toolCallUnknownToolSuggest":
    "Narzędzie nie zostało uruchomione. tool_call nie znalazł narzędzia o tej nazwie. Pełna nazwa to prawdopodobnie {name}. Jeśli tak, wyślij wywołanie ponownie z tą nazwą.",
  "error.agent.toolCallNullValue":
    "Narzędzie nie zostało uruchomione. {name} wymaga obiektu lub listy w {paths}, ale każdy z tych elementów listy dotarł jako null. Wyślij wywołanie ponownie i podaj każdy z tych elementów jako ciąg znaków z jego JSON.",
  "error.agent.toolDescribeUnknownNames":
    "tool_describe nie znalazł narzędzia OpenBot o nazwie {names}. Opisuje tylko narzędzia OpenBot i przeglądarki, które podaje openbot.tool_search, a nie narzędzia MCP.",
  "error.agent.toolDescribeDiscoveryNames":
    "Wywołaj {names} bezpośrednio. tool_describe nie opisuje narzędzi wyszukiwania.",
  "error.agent.routineScheduleArgumentsInvalid":
    "Harmonogram rutyny jest nieprawidłowy: {detail} Popraw harmonogram i spróbuj ponownie. openbot.tool_describe podaje schemat.",
  "error.agent.approvalWhileDeleting": "Nie można udzielić zatwierdzenia podczas usuwania agenta.",
  "error.agent.accessLocalOnly": "Dostęp agenta można zmienić tylko na komputerze, na którym działa agent.",
  "error.agent.duplicateCleanupFailed": "Duplikowanie agenta nie powiodło się i nie udało się usunąć niepełnej kopii.",
  "error.agent.commitEffectsFailed": "Transakcja została zatwierdzona, ale jej zapisane efekty nie powiodły się.",
  "error.agent.settingsLocalOnly": "Ustawienia agenta można zmienić tylko na komputerze, na którym działa agent.",
  "error.agent.skillsLocalOnly": "Umiejętności można zmienić tylko na komputerze, na którym działa agent.",
  "error.agent.addLocalOnly": "Agentów można dodawać tylko na komputerze, na którym działają.",
  "error.agent.joinedServerUpdate": "Agenta na dołączonym serwerze nie można stąd zaktualizować.",
  "error.agent.searchQueryRequired": "Wymagane jest zapytanie wyszukiwania.",
  "error.agent.searchTimedOut": "Wyszukiwanie trwało zbyt długo. Użyj dokładniejszych słów i spróbuj ponownie.",
  "error.agent.searchBusy": "Trwa zbyt wiele wyszukiwań. Spróbuj ponownie za chwilę.",
  "error.agent.messageTooLong": "Wiadomość jest za długa.",
  "error.agent.messageOrAttachmentRequired": "Wymagana jest wiadomość lub załącznik.",
  "error.agent.promptAnswersTooLong": "Odpowiedzi na pytania są za długie.",
  "error.agent.gone": "Ten agent już nie istnieje.",
  "error.agent.instructionsTooLarge": "Plik instrukcji jest za duży, aby go tu otworzyć. Skróć go w edytorze tekstu.",
  "error.agent.instructionsOutside":
    "Plik instrukcji wskazuje miejsce poza obszarem roboczym agenta, więc OpenBot go nie otwiera.",
  "error.agent.instructionsReadFailed": "Nie udało się odczytać pliku instrukcji.",
  "error.agent.instructionsSaveFailed": "Nie udało się zapisać pliku instrukcji.",
  "error.agent.profileGenerationBusy": "Generowanie profilu już trwa. Spróbuj ponownie za chwilę.",
  "error.agent.instructionsChanged":
    "Agent zmienił plik instrukcji. Twoja ostatnia zmiana nie została zapisana. Wprowadź ją ponownie.",
  "error.agent.initialMessageRequired": "Wymagana jest wiadomość początkowa.",
  "error.agent.initialMessageTooLong": "Wiadomość początkowa jest za długa.",
  "error.agent.setupCleanupFailed": "Konfiguracja agenta nie powiodła się i nie udało się usunąć niepełnego agenta.",
  "error.agent.modelUnavailable": "Wybrany model agenta jest niedostępny.",
  "error.agent.modelProviderNotConnected":
    "Wybrany model agenta „{model}” jest niedostępny: {provider} nie jest połączony.",
  "error.agent.modelProviderFailed": "Wybrany model agenta „{model}” jest niedostępny. {provider} ma błąd: {detail}",
  "error.agent.modelProviderFailedCheck":
    "Wybrany model agenta „{model}” jest niedostępny. Sprawdź {provider} w Ustawienia serwera > Dostawcy, a potem spróbuj ponownie. Ostatni błąd: {detail}",
  "error.agent.modelProviderSignInRequired":
    "Wybrany model agenta „{model}” jest niedostępny: {provider} wymaga zalogowania. Zaloguj się do {provider} i spróbuj ponownie.",
  "error.agent.modelProviderNotInstalled":
    "Wybrany model agenta „{model}” jest niedostępny: {provider} nie jest zainstalowany.",
  "error.agent.modelProviderOutdated":
    "Wybrany model agenta „{model}” jest niedostępny: {provider} wymaga aktualizacji.",
  "error.agent.modelListEmpty":
    "Wybrany model agenta „{model}” jest niedostępny: {provider} nie zwrócił żadnych modeli. Ostatni błąd: {detail}",
  "error.agent.modelListEmptyNoError":
    "Wybrany model agenta „{model}” jest niedostępny: {provider} nie zwrócił żadnych modeli.",
  "error.agent.modelNotInProviderList":
    "Wybrany model agenta „{model}” jest niedostępny: {provider} nie ma go na liście.",
  "error.agent.modelVariantNotListed":
    "Wybrany model agenta „{model}” jest niedostępny: {provider} nie ma go na liście. Użyj jednej z wartości, które {provider} podaje dla tego modelu: {models}.",
  "error.agent.modelProviderMismatch": "Wybrany model nie należy do tego dostawcy.",
  "error.agent.modelNotListed": "Model „{model}” jest niedostępny. Dostępne modele: {models}.",
  "error.agent.providerNotListed":
    "Żaden model {provider} nie jest teraz dostępny. Wywołaj list_models, aby zobaczyć dostępne modele.",
  "error.agent.providerNotReady": "{provider} nie może teraz działać: {reason} Użytkownik naprawia to w {settings}.",
  "error.agent.providerOff": "{provider} jest wyłączony. Użytkownik włącza go w {settings}.",
  "error.agent.creatorModelNotListed":
    "Twojego modelu „{model}” nie ma teraz na liście modeli, więc nowy agent nie może na nim wystartować. Spróbuj ponownie za kilka sekund albo ustaw provider i model na model, który pokazuje list_models.",
  "error.agent.reasoningEffortUnsupported":
    "Model „{model}” nie obsługuje poziomu rozumowania „{effort}”. Obsługiwane poziomy: {efforts}.",
  "error.agent.reasoningEffortNotConfigurable":
    "Model „{model}” nie ma ustawienia poziomu rozumowania, więc nie można go zmienić.",
  "error.agent.noStartingModelInSettings":
    "{provider} nie ma dostępnego modelu i nie ma go też żaden inny zalogowany dostawca. Zaloguj się do dostawcy lub zmień domyślnego dostawcę w sekcji Ustawienia serwera → Dostawcy.",
  "error.agent.noStartingModel":
    "{provider} nie ma dostępnego modelu i nie ma go też żaden inny zalogowany dostawca. Zaloguj się do dostawcy lub zmień domyślnego dostawcę w sekcji „Dostawcy i uprawnienia”.",
  "error.agent.waitBeforeProviderChange": "Poczekaj, aż bieżąca tura i kolejka się zakończą, zanim zmienisz dostawcę.",
  "error.agent.waitForTasksBeforeProviderChange":
    "Zadania tego agenta są uruchomione. Przed zmianą dostawcy poczekaj, aż się zakończą, albo je zatrzymaj.",
  "error.agent.waitBeforeClearContext":
    "Poczekaj, aż bieżąca tura i kolejka się zakończą, zanim rozpoczniesz nowy czat.",
  "error.agent.waitBeforeCompactContext": "Zanim skompaktujesz kontekst, poczekaj na koniec aktywnej tury i kolejki.",
  "error.agent.waitBeforeDeleteHistory": "Poczekaj, aż bieżąca tura i kolejka się zakończą, zanim usuniesz historię.",
  "error.agent.compactContextUnavailable": "Ten agent nie może teraz skompaktować kontekstu.",
  "error.agent.unknown": "Nieznany agent: {id}",
  "error.agent.onlyUserWidensSettings":
    "Tylko użytkownik może dać agentowi pełny dostęp lub włączyć Sterowanie komputerem. Poproś użytkownika o zmianę w ustawieniach agenta.",
  "error.agent.queuedMessageCreateFailed": "Nie udało się utworzyć wiadomości w kolejce.",
  "error.agent.messageUnavailable": "Wiadomość nie jest już dostępna.",
  "error.agent.hostLimit": "Host może mieć maksymalnie {limit} agentów.",
  "error.agent.changedWhileDuplicating": "Agent zmienił się podczas duplikowania. Spróbuj ponownie.",
  "error.agent.duplicatedAgentGone": "Zduplikowany agent już nie istnieje.",
  "error.agent.stateCorrupt": "Stan agenta jest uszkodzony lub pochodzi z nowszej wersji OpenBot; odmowa nadpisania.",
  "error.agent.oldRoleField":
    "Zapisane profile agentów używają starego pola roli; zaktualizuj dane przed uruchomieniem OpenBot.",
  "error.agent.duplicateIds": "Stan agentów zawiera zduplikowane identyfikatory agentów; odmowa nadpisania.",
  "error.agent.copyNameFailed": "OpenBot nie mógł utworzyć unikalnej nazwy kopii agenta.",
  "error.agent.endpointRemoved": "Endpoint używany przez tego agenta został usunięty. Wybierz dla niego inny model.",
  "error.agent.turnStalled":
    "{provider} przestał odpowiadać, więc OpenBot zakończył tę turę. Wyślij wiadomość ponownie albo wybierz inny model.",
  "error.agent.stepStalled":
    "Krok „{detail}” długo nie robił postępów, więc OpenBot zakończył tę turę. Wyślij wiadomość ponownie.",
  "error.agent.promptCancelled": "{provider} anulował tę wiadomość, zanim się zaczęła. Wyślij wiadomość ponownie.",
  "error.agent.toolLoopStopped":
    "{provider} wiele razy powtórzył nieudany krok, więc OpenBot zatrzymał tę turę. Wyślij wiadomość ponownie lub wybierz inny model.",
  "error.agent.repeatedStepStopped":
    "{provider} wiele razy powtórzył ten sam krok, więc OpenBot zatrzymał tę turę. Wyślij wiadomość ponownie lub wybierz inny model.",
  "error.agent.answerCutOff":
    "Agent zatrzymał się przed ukończeniem odpowiedzi, więc odpowiedź jest niepełna. Wyślij wiadomość ponownie.",
  "error.agent.compactionConnectionLost":
    "Połączenie przerwało się, gdy agent kompaktował kontekst, więc zadanie się zatrzymało. Sprawdź połączenie z internetem, a potem wyślij wiadomość, aby kontynuować.",
  "error.agent.compactionConnectionLostAddress":
    "Połączenie przerwało się, gdy agent kompaktował kontekst, więc zadanie się zatrzymało. Sprawdź połączenie z internetem. Sprawdź też, czy {variable} w sekcji Zmienne w ustawieniach {provider} to adres API Twojej usługi modeli (często kończy się na /v1). Potem wyślij wiadomość.",
  "error.agent.compactionLoopStopped":
    "{provider} kompaktował kontekst raz za razem i za każdym razem był on zbyt pełny, aby kontynuować, więc OpenBot zatrzymał tę turę. Wybierz model z większym oknem kontekstu. Jeśli ty lub agent zmieniliście, kiedy {provider} kompaktuje, cofnij tę zmianę.",
  "error.agent.compactionLoopFreshSession":
    "{provider} kompaktował kontekst raz za razem i za każdym razem był on zbyt pełny, aby kontynuować, więc OpenBot zatrzymał tę turę. Twoja następna wiadomość rozpocznie nową sesję {provider} w tym czacie. Agent może zapomnieć część szczegółów wcześniejszej pracy, więc powtórz to, co ważne.",
  "error.agent.compactionRepeatStopped":
    "{provider} musiał wielokrotnie skracać ten czat w jednej turze, ponieważ plik lub wynik narzędzia nie mieści się w oknie kontekstu modelu. OpenBot zatrzymał tę turę. Poproś agenta o odczytanie mniejszej części pliku albo wybierz model z większym oknem kontekstu.",
  "error.agent.selectedGone": "Wybrany agent już nie istnieje.",
  "error.agent.profileEndpointsChanged": "Własne endpointy zmieniły się w trakcie generowania. Spróbuj ponownie.",
  "error.agent.profileInvalid": "Dostawca zwrócił nieprawidłowy profil. Spróbuj zmienić prompt.",
  "error.agent.profileSectionUnavailable":
    "Wygenerowana sekcja jest niedostępna. Spróbuj ponownie lub wybierz sekcję ręcznie.",
  "error.agent.profileTimedOut": "Przekroczono czas generowania profilu. Spróbuj ponownie.",
  "error.agent.profileDisconnected": "Dostawca rozłączył się podczas generowania profilu.",
  "error.agent.profileToolUse": "Dostawca próbował użyć narzędzia. Spróbuj zmienić prompt.",
  "error.agent.profileFailed": "Dostawca nie mógł wygenerować profilu. Spróbuj ponownie.",
  "error.agent.profileTooLarge": "Wygenerowany profil jest za duży. Użyj krótszego promptu.",
  "error.agent.profileNotStarted": "Dostawca nie mógł rozpocząć generowania profilu.",
  "error.agent.deletionBusy": "Usuwanie agenta już trwa.",
  "error.agent.stopBeforeDelete": "Zatrzymaj agenta i anuluj wiadomości w kolejce, zanim go usuniesz.",
  "error.agent.deleteIncomplete": "Nie udało się całkowicie usunąć danych agenta. Spróbuj ponownie usunąć agenta.",
  "error.agent.deleteFolderInUse":
    "Praca innego agenta nadal używa folderu tego agenta. Usuń agenta ponownie, gdy ta praca się zakończy, lub po ponownym uruchomieniu OpenBot.",
  "error.agent.deleteFolderLocked":
    "Inny program nadal używa folderu tego agenta, na przykład program uruchomiony przez agenta. Zamknij ten program lub uruchom ponownie komputer, na którym działa ten agent, a potem usuń agenta ponownie.",
  "error.agent.deleteFolderNoPermission":
    "OpenBot nie ma uprawnień do usunięcia niektórych plików w folderze tego agenta. Poproś administratora komputera, na którym działa ten agent, o ich usunięcie, a potem usuń agenta ponownie.",
  "error.agent.deleteWhenFolderFree":
    "Praca innego agenta nadal używa folderu tego agenta. OpenBot usunie tego agenta, gdy ta praca się zakończy.",
  "error.agent.duplicationBusy": "Ten agent jest już duplikowany.",
  "error.agent.waitBeforeDuplicate": "Poczekaj, aż agent skończy i opróżni kolejkę, zanim go zduplikujesz.",
  "error.agent.saveOtherAgent": "Ten zapis należy do innego agenta.",
  "error.agent.savedGone": "Zapisany agent już nie istnieje.",
  "error.agent.storedProfileUnreadable":
    "Zapisany profil agenta ma nieczytelną wartość „{field}”; zaktualizuj dane przed uruchomieniem OpenBot.",
  "error.agent.storedProfileUnreadableId":
    "Zapisany profil agenta {id} ma nieczytelną wartość „{field}”; zaktualizuj dane przed uruchomieniem OpenBot.",
  "error.agent.queueEditRejected": "Odrzucono edycję kolejki: {reason}",
  "error.agent.computerUseLocalOnly":
    "Sterowanie komputerem można zmienić tylko na komputerze, na którym działa agent.",
  "error.agent.automationLocalOnly": "Na lokalne skrypty można zezwolić tylko na komputerze, na którym działa agent.",
  "error.agent.newChatLocalOnly": "Tylko komputer, na którym działa agent, może pozwolić mu rozpoczynać nowe czaty.",
  "error.agent.quickAcknowledgementLocalOnly": "Tylko komputer, na którym działa agent, może zmienić to ustawienie.",
  "error.agent.sideQuestionBusy": "Trwa zbyt wiele pytań pobocznych. Spróbuj ponownie za chwilę.",
  "error.agent.sideQuestionFailed": "Agent nie mógł odpowiedzieć na pytanie poboczne. Spróbuj ponownie.",
  "error.agent.webSearchSignIn": "Wyszukiwanie w sieci wymaga zalogowania się do Codex kontem ChatGPT.",
  "error.agent.webSearchBusy": "Działa zbyt wiele wyszukiwań i pytań pobocznych. Spróbuj ponownie za chwilę.",
  "error.agent.webSearchFailed": "Wyszukiwanie w sieci nie zostało ukończone. Spróbuj ponownie.",
  "error.agent.busyMessageModeLocalOnly":
    "Zachowanie wiadomości podczas pracy agenta można ustawić tylko na komputerze, na którym działa agent.",
  "error.agent.backupModelsLocalOnly": "Modele zapasowe można ustawić tylko na komputerze, na którym działa agent.",
  "error.agent.backupModelsAtLimit":
    "Żaden model zapasowy nie może teraz przejąć pracy: każdy osiągnął limit użycia lub niedawno zawiódł. Modele jednego konta mogą mieć wspólny limit. Aby kontynuować teraz, dodaj model zapasowy od innego dostawcy lub z innego konta albo poczekaj na odnowienie limitu.",
  "error.agent.backupModelsWorkspaceOnly":
    "Żaden model zapasowy nie może przejąć pracy: w Windows i Linux modele zapasowe tego agenta nie działają z ustawieniem Tylko obszar roboczy. Zmień Dostęp na Pełny dostęp w ustawieniach agenta, dodaj model zapasowy od Claude lub ChatGPT albo poczekaj na odnowienie limitu.",
  "error.agent.taskLimitLocalOnly": "Limit zadań można ustawić tylko na komputerze, na którym działa agent.",
  "error.agent.localScriptsOff": "Ten agent nie zezwala na lokalne skrypty.",
  "error.agent.localScriptsRateLimited":
    "Lokalne skrypty wysłały do tego agenta {limit} żądań wiadomości lub rutyn w ciągu ostatniej godziny. Spróbuj ponownie później.",
  "error.agent.automationOff": "Ten agent nie zezwala lokalnym skryptom na uruchamianie jego rutyn.",
  "error.agent.automationPayloadTooLong": "Dane są dłuższe niż {limit} znaków.",
  "error.agent.automationRateLimited":
    "Lokalne skrypty uruchomiły rutyny tego agenta {limit} razy w ciągu ostatniej godziny. Spróbuj ponownie później.",
  "error.agent.workspaceOnlyMacOnly":
    "Tryb „Tylko obszar roboczy” jest dla tego dostawcy dostępny wyłącznie w macOS. Wybierz pełny dostęp w ustawieniach agenta.",
  "error.agent.lowMemory":
    "Na tym serwerze brakuje pamięci. Twoja wiadomość czeka w kolejce i ruszy, gdy pamięć się zwolni. Większy plan daje serwerowi więcej pamięci.",
  "error.agent.lowMemoryServer":
    "Na tym serwerze brakuje pamięci. Twoja wiadomość czeka w kolejce i ruszy, gdy pamięć się zwolni.",
  "error.agent.workspaceOnlyToolMissing":
    "Tryb „Tylko obszar roboczy” wymaga narzędzia {tool}, którego OpenBot nie znalazł. Zainstaluj je lub wybierz pełny dostęp w ustawieniach agenta.",
  "error.agent.codexSandboxUnavailable":
    "Tryb „Tylko obszar roboczy” wymaga piaskownicy Codex, której Codex nie może uruchomić na tym komputerze, więc polecenia agenta kończą się błędem. Wybierz „Najpierw pytaj” lub „Pełny dostęp” w ustawieniach agenta.",
  "error.agent.codexSandboxLinkRefused":
    "„Tylko obszar roboczy” nie może użyć jednego z folderów tego agenta, bo jego ścieżka prowadzi przez link, który agent z „Tylko obszar roboczy” może zmienić. Usuń ten link albo wybierz „Najpierw pytaj” lub „Pełny dostęp” w ustawieniach agenta.",
  "error.agent.claudeSandboxUnavailable":
    "Tryb „Tylko obszar roboczy” wymaga piaskownicy Claude, której Claude nie może uruchomić na tym komputerze: {reason}. Wybierz pełny dostęp lub innego dostawcę w ustawieniach agenta.",
  "error.agent.claudeNoSandbox":
    "Claude nie może używać piaskownicy na tym komputerze, więc tryb „Tylko obszar roboczy” z nim nie działa. Wybierz pełny dostęp lub innego dostawcę w ustawieniach agenta.",
  "error.agent.claudeSandboxBlocked":
    "Tryb „Tylko obszar roboczy” wymaga piaskownicy Claude, której Claude nie może uruchomić na tym komputerze, więc polecenia agenta kończą się błędem. Wybierz pełny dostęp lub innego dostawcę w ustawieniach agenta.",
  "error.agent.screenCaptureOff":
    "Przechwytywanie ekranu jest wyłączone dla tego agenta. Użytkownik może włączyć Sterowanie komputerem w ustawieniach agenta.",
  "error.agent.screenCaptureUnavailable": "Przechwytywanie ekranu nie jest dostępne na tym komputerze.",
  "error.agent.screenCaptureShared":
    "Przechwytywanie ekranu nie działa w rozmowie w Slacku, Discordzie lub Telegramie, ponieważ jego pliki trafiają do innych osób.",
  "error.agent.screenCaptureDeclined":
    "Użytkownik nie zezwolił na to przechwycenie ekranu. Nic nie zostało przechwycone.",
  "error.agent.creditMediaDeclined": "Użytkownik nie zezwolił na to generowanie. Nie wydano żadnych kredytów.",
  "error.agent.creditMediaNotSaved": "Plik został utworzony, ale OpenBot nie mógł zapisać go w czacie.",
  "error.agent.mcpToolDeclined":
    "Użytkownik nie zezwolił na to wywołanie narzędzia MCP. Narzędzie nie zostało uruchomione.",
  "error.agent.screenCaptureWindowMissing":
    "To okno nie jest teraz otwarte. Wywołaj list_capture_sources, aby pobrać bieżące identyfikatory okien.",
  "error.agent.screenCaptureDisplayMissing":
    "Ten wyświetlacz nie jest teraz podłączony. Wywołaj list_capture_sources, aby pobrać bieżące identyfikatory wyświetlaczy.",
  "error.agent.screenCaptureRegionOutside":
    "Obszar nie mieści się w jednym wyświetlaczu. Użyj punktów pulpitu w granicach jednego wyświetlacza z list_capture_sources.",
  "error.agent.screenCapturePermissionMissing":
    "OpenBot nie ma uprawnienia do nagrywania ekranu. Poproś użytkownika, aby otworzył Ustawienia systemowe > Prywatność i ochrona > Nagrywanie ekranu i dźwięku systemowego, włączył OpenBot, a potem zamknął i ponownie otworzył OpenBot.",
  "error.agent.screenCaptureListPermission":
    "OpenBot nie ma jeszcze uprawnienia do nagrywania ekranu, więc nie może wyświetlić listy okien. Aby przechwycić ekran, wywołaj capture_screen z target screen. Użytkownik najpierw zatwierdza przechwycenie, a potem macOS może poprosić go o uprawnienie.",
  "error.agent.screenCaptureEmptyWindows":
    "Windows zwrócił pusty obraz. Poproś użytkownika, aby odblokował komputer i zamknął chronione treści. Przechwytywanie ekranu może też blokować zasada organizacji.",
  "error.agent.screenCaptureFailed": "Przechwycenie ekranu nie powiodło się. Spróbuj ponownie.",
  "error.agent.screenCaptureDenied":
    "Twój pulpit nie pozwolił OpenBot zrobić zrzutu ekranu. Zezwól OpenBot na zrzuty ekranu w ustawieniach prywatności pulpitu, a potem spróbuj ponownie.",
  "error.agent.terminalNoAgent": "Folderu tego agenta nie ma na tym komputerze.",
  "error.agent.terminalFailed": "Nie udało się uruchomić terminala.",
  "error.agent.retryUnavailable": "Tej tury nie można teraz ponowić.",
  "error.agent.retryModelUnavailable": "Ten model nie jest teraz dostępny dla tego agenta.",
  "error.agent.memorySourceAccount": "Najpierw zaloguj się do aplikacji pamięci dla tego agenta.",
} as const satisfies PartialTranslation<typeof source>;

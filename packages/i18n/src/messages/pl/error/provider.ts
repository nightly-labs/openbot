import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/provider";

export const messages = {
  "error.provider.mcpConfig":
    "Nie udało się zarejestrować serwerów MCP w konfiguracji Codex. Sprawdź, czy plik config.toml Codex jest poprawny i zapisywalny, a potem uruchom ponownie OpenBot.",
  "error.provider.computerUseConfig":
    "Nie udało się zarejestrować Sterowania komputerem w konfiguracji Codex. Sprawdź, czy plik config.toml Codex jest poprawny i zapisywalny, a potem uruchom ponownie OpenBot. Aby kontynuować bez tej funkcji, wyłącz Sterowanie komputerem w ustawieniach członka zespołu.",
  "error.provider.codexUnresponsive": "Codex przestał odpowiadać, więc OpenBot zakończył jego proces.",
  "error.provider.acpUnresponsive": "{provider} nie odpowiedział na czas, więc OpenBot zakończył jego proces.",
  "error.provider.acpSignInLost":
    "{provider} utracił logowanie, więc OpenBot zakończył jego proces. Wyślij wiadomość ponownie.",
  "error.provider.acpRefusedUntilRestart":
    "{provider} odrzucił wiadomość, więc OpenBot zakończył jego proces. Wyślij wiadomość ponownie.",
  "error.provider.acpServerLost": "{provider} utracił połączenie. Wyślij wiadomość ponownie.",
  "error.provider.acpServerLostEnded": "{provider} utracił połączenie, więc OpenBot zakończył jego proces.",
  "error.provider.acpSettingsTimedOut": "{provider} nie odpowiedział na czas. Spróbuj ponownie za chwilę.",
  "error.provider.acpPlanUsedUp":
    "{provider} zgłasza, że limit Twojego planu się wyczerpał. Wybierz inny model lub przejdź na wyższy plan {provider}.",
  "error.provider.acpMcpNotLoaded":
    "{provider} nie załadował narzędzi OpenBot, więc ten agent nie może ich używać ani kontaktować się z członkami zespołu. Zasady zespołu {provider} mogą blokować lokalne serwery MCP. Poproś administratora zespołu o ich dopuszczenie, a potem spróbuj ponownie.",
  "error.provider.acpToolsNotLoaded":
    "{provider} wykonał tę wiadomość bez narzędzi OpenBot, więc agent nie mógł skontaktować się z członkami zespołu, użyć przeglądarki ani załączyć plików. Spróbuj ponownie.",
  "error.provider.acpOwnMcpServerFailed":
    "{provider} nie mógł uruchomić serwera MCP {name}, więc odpowiedź została przerwana. Ten serwer jest w Twoich ustawieniach {provider}, a nie w OpenBot. Usuń go tam lub napraw, a potem rozpocznij nowy czat.",
  "error.provider.endpointsReadOnly":
    "Zapisane endpointy zapisała nowsza wersja OpenBot albo nie można odczytać pliku. Zaktualizuj OpenBot, aby je zmienić.",
  "error.provider.endpointNoSecureStorage":
    "Ten komputer nie ma bezpiecznego magazynu, więc nie można zapisać klucza API ani nagłówka. Usuń je albo użyj endpointu, który nie wymaga danych logowania.",
  "error.provider.endpointDuplicate":
    "Endpoint z tym ID dostawcy jest już zapisany. Najpierw go usuń albo użyj innego ID.",
  "error.provider.endpointNotSaved": "Ten endpoint nie jest zapisany. Odśwież listę i spróbuj ponownie.",
  "error.provider.endpointKeyForNewAddress":
    "Adres ma nowy host lub port. Wpisz ponownie klucz API i nagłówki, aby zapisane wartości nie trafiły pod ten adres.",
  "error.provider.endpointSecretUnreadable":
    "Ten komputer nie może odczytać zapisanego klucza API i nagłówków. Wpisz ponownie klucz API i nagłówki, aby żadne z nich nie zostały utracone.",
  "error.provider.discoveryTimeout": "{host} nie odpowiedział na czas.",
  "error.provider.discoveryUnreachable": "Nie udało się połączyć z {host}.",
  "error.provider.discoveryRedirect": "{host} wysłał przekierowanie. Wpisz końcowy adres serwera.",
  "error.provider.discoveryRefused": "{host} odrzucił żądanie. Sprawdź klucz API i nagłówki.",
  "error.provider.discoveryHttp": "{host} odpowiedział kodem HTTP {status}.",
  "error.provider.discoveryTooLarge": "Lista modeli z {host} jest za duża.",
  "error.provider.discoveryInvalid": "{host} nie wysłał listy modeli zgodnej z OpenAI.",
  "error.provider.detectionSettingsReadOnly":
    "Ustawienia wykrywania zapisała nowsza wersja OpenBot albo nie można odczytać pliku. Zaktualizuj OpenBot, aby je zmienić.",
  "error.provider.detectionEntryInvalid":
    "Adres musi być URL-em http:// lub https:// bez hasła, a folder musi być ścieżką bezwzględną.",
  "error.provider.detectionEntriesTooMany": "Jest za dużo adresów lub folderów.",
  "error.provider.credentialFileUnreadable": "Nie można odczytać pliku danych logowania dostawcy.",
  "error.provider.credentialFileTooLarge": "Plik danych logowania dostawcy jest za duży.",
  "error.provider.environmentNameInvalid":
    "{name} nie jest poprawną nazwą zmiennej. Użyj liter, cyfr i _ i nie zaczynaj od cyfry.",
  "error.provider.environmentNameReserved": "OpenBot ustawia {name} dla tego dostawcy. Usuń tę zmienną.",
  "error.provider.environmentNameDuplicate": "{name} występuje na liście więcej niż raz.",
  "error.provider.environmentValueTooLong": "Wartość {name} jest za długa.",
  "error.provider.environmentTooMany": "Dostawca może mieć najwyżej {limit} zmiennych.",
  "error.provider.environmentSecretsTooLarge":
    "Poufne wartości są razem za długie. Zapisz krótsze wartości lub mniej wartości.",
  "error.provider.archiveSpecialFile": "Archiwum środowiska uruchomieniowego zawiera link lub plik specjalny.",
  "error.provider.archiveUnsafePath": "Archiwum środowiska uruchomieniowego zawiera niebezpieczną ścieżkę.",
  "error.provider.runtimeSpecialFile": "Środowisko uruchomieniowe zawiera link lub plik specjalny.",
  "error.provider.codexArchivePath": "Archiwum Codex ma nieoczekiwaną ścieżkę.",
  "error.provider.codexVersionUnexpected": "Nieoczekiwana wersja środowiska uruchomieniowego Codex.",
  "error.provider.claudeArchivePath": "Archiwum Claude ma nieoczekiwaną ścieżkę.",
  "error.provider.claudePackageMismatch": "Pakiet Claude nie pasuje do katalogu środowisk uruchomieniowych.",
  "error.provider.claudeChecksum": "Niezgodna suma kontrolna środowiska uruchomieniowego Claude.",
  "error.provider.claudeLicenseChecksum": "Niezgodna suma kontrolna licencji Claude.",
  "error.provider.opencodeArchivePath": "Archiwum OpenCode ma nieoczekiwaną ścieżkę.",
  "error.provider.opencodePackageMismatch": "Pakiet OpenCode nie pasuje do katalogu środowisk uruchomieniowych.",
  "error.provider.opencodeChecksum": "Niezgodna suma kontrolna środowiska uruchomieniowego OpenCode.",
  "error.provider.opencodeLicenseChecksum": "Niezgodna suma kontrolna licencji OpenCode.",
  "error.provider.grokChecksum": "Niezgodna suma kontrolna środowiska uruchomieniowego Grok.",
  "error.provider.grokLicenseChecksum": "Niezgodna suma kontrolna licencji Grok.",
  "error.provider.grokNoticesChecksum": "Niezgodna suma kontrolna informacji prawnych Grok.",
  "error.provider.bunArchivePath": "Archiwum Bun ma nieoczekiwaną ścieżkę.",
  "error.provider.bunPackageMismatch": "Pakiet Bun nie pasuje do katalogu środowisk uruchomieniowych.",
  "error.provider.bunChecksum": "Niezgodna suma kontrolna środowiska uruchomieniowego Bun.",
  "error.provider.bunLicenseChecksum": "Niezgodna suma kontrolna licencji Bun.",
  "error.provider.bunxDamaged": "Brak programu uruchamiającego menedżera pakietów Bun lub jest on uszkodzony.",
  "error.provider.releaseSourcesUnreachable":
    "Nie udało się połączyć ze źródłami wydań dostawców. Sprawdź połączenie i spróbuj ponownie.",
  "error.provider.runtimesUnsupported": "Środowiska uruchomieniowe dostawców nie są dostępne na tej platformie.",
  "error.provider.closing": "OpenBot się zamyka.",
  "error.provider.removeWhileOn": "Wyłącz dostawcę, zanim usuniesz jego pobrane pliki.",
  "error.provider.removeWhileDownloading": "Poczekaj na koniec pobierania, a potem je usuń.",
  "error.provider.removeIncomplete": "Program używa plików tego CLI. Zamknij go i spróbuj ponownie.",
  "error.provider.removeDownloadsFailed": "Nie udało się usunąć pobranych CLI: {providers}.",
  "error.provider.cliOverride": "Usuń jawnie ustawioną ścieżkę CLI, zanim zaktualizujesz CLI w OpenBot.",
  "error.provider.runtimeUpdateIncomplete": "Aktualizacja środowiska uruchomieniowego nie została ukończona.",
  "error.provider.downloadHttp": "Pobieranie środowiska uruchomieniowego nie powiodło się (HTTP {status}).",
  "error.provider.downloadNoData": "Pobieranie środowiska uruchomieniowego nie zwróciło danych.",
  "error.provider.downloadStalled":
    "Pobieranie zatrzymało się, ponieważ przez minutę nie dotarły żadne dane. Sprawdź połączenie z internetem, a potem spróbuj ponownie.",
  "error.provider.downloadUnreachable":
    "Nie udało się pobrać pliku środowiska uruchomieniowego. Sprawdź połączenie z internetem, a potem spróbuj ponownie.",
  "error.provider.downloadSize": "Pobrane środowisko uruchomieniowe ma nieoczekiwany rozmiar.",
  "error.provider.downloadIntegrity": "Pobrane środowisko uruchomieniowe nie przeszło kontroli integralności.",
  "error.provider.runtimeReplacing":
    "Nie udało się zainstalować środowiska uruchomieniowego, ponieważ inna instancja je zastępuje.",
  "error.provider.runtimeFilesInUse":
    "Nie udało się zainstalować środowiska uruchomieniowego, ponieważ inny program ma otwarte jego pliki. Zamknij go i spróbuj ponownie.",
  "error.provider.runtimeInstallFailed":
    "Pobieranie zakończyło się, ale OpenBot nie mógł zainstalować plików. Program antywirusowy lub inny program może je blokować. Spróbuj ponownie.",
  "error.provider.runtimeSetupFailed": "OpenBot nie mógł dokończyć konfiguracji. Spróbuj ponownie.",
  "error.provider.metadataHttp": "Pobieranie metadanych środowiska uruchomieniowego nie powiodło się (HTTP {status}).",
  "error.provider.metadataIntegrity": "Metadane środowiska uruchomieniowego nie przeszły kontroli integralności.",
  "error.provider.diskSpace": "Za mało wolnego miejsca na dysku dla tego dostawcy.",
  "error.provider.unexpectedVersion": "Środowisko uruchomieniowe dostawcy zwróciło nieoczekiwaną wersję.",
  "error.provider.metadataNoData": "Pobieranie metadanych środowiska uruchomieniowego nie zwróciło danych.",
  "error.provider.metadataTooLarge": "Metadane środowiska uruchomieniowego są za duże.",
  "error.provider.requestFailed": "Nie udało się pobrać {url}. {reason}",
  "error.provider.installRecordMismatch": "Zapis instalacji środowiska uruchomieniowego się nie zgadza.",
  "error.provider.runtimeChecksum": "Niezgodna suma kontrolna środowiska uruchomieniowego dostawcy.",
  "error.provider.codexReleaseShape": "Wydanie Codex ma nieoczekiwaną strukturę.",
  "error.provider.codexReleaseNoDownload": "Wydanie Codex nie ma weryfikowalnego pliku do pobrania dla tego komputera.",
  "error.provider.claudeReleaseShape": "Wydanie Claude ma nieoczekiwaną strukturę.",
  "error.provider.grokReleaseVersion": "Wydanie Grok ma nieoczekiwaną wersję.",
  "error.provider.blockedListShape": "Lista zablokowanych wersji ma nieoczekiwaną strukturę.",
  "error.provider.releaseNoDownload": "Wydanie {name} nie ma weryfikowalnego pliku do pobrania.",
  "error.provider.releaseSizeUnknown": "Rozmiar pliku wydania jest nieznany.",
  "error.provider.releaseMetadataNotObject": "Metadane wydania nie są obiektem JSON.",
  "error.provider.releaseCheckHttp": "Sprawdzanie wydania nie powiodło się (HTTP {status}).",
  "error.provider.releaseMetadataTooLarge": "Metadane wydania są za duże.",
  "error.provider.idInvalid": "ID dostawcy może zawierać tylko małe litery, cyfry, `-` lub `_`.",
  "error.provider.baseUrlInvalid": "Bazowy URL nie jest adresem URL.",
  "error.provider.baseUrlProtocol": "Bazowy URL musi zaczynać się od http:// lub https://.",
  "error.provider.baseUrlCredentials":
    "Bazowy URL nie może zawierać nazwy użytkownika ani hasła. Umieść dane logowania w nagłówku.",
  "error.provider.modelsRequired": "Wymagany jest co najmniej jeden model.",
  "error.provider.modelsTooMany": "Jest za dużo modeli.",
  "error.provider.modelIdCharacter": "ID modelu zawiera niedozwolony znak.",
  "error.provider.modelIdDuplicate": "Dwa modele mają to samo ID.",
  "error.provider.contextWindowInvalid": "Okno kontekstu modelu musi być liczbą całkowitą tokenów od {min} do {max}.",
  "error.provider.maxOutputInvalid": "Maksymalne wyjście modelu musi być liczbą całkowitą tokenów od {min} do {max}.",
  "error.provider.maxOutputAboveWindow": "Maksymalne wyjście modelu musi być mniejsze niż jego okno kontekstu.",
  "error.provider.reasoningEffortsInvalid": "Poziomy wysiłku modelu są nieprawidłowe.",
  "error.provider.inputsInvalid": "Rodzaje danych wejściowych modelu są nieprawidłowe.",
  "error.provider.headersTooMany": "Jest za dużo nagłówków.",
  "error.provider.headerNameCharacter": "Nazwa nagłówka zawiera znak niedozwolony w HTTP.",
  "error.provider.headerNameTooLong": "Nazwa nagłówka jest za długa.",
  "error.provider.headerNameDuplicate": "Dwa nagłówki mają tę samą nazwę.",
  "error.provider.headerValueInvalid": "Brak wartości nagłówka lub jest ona za długa.",
  "error.provider.headerValueMissing": "Wpisz wartość nagłówka {name}.",
  "error.provider.apiKeyTooLong": "Klucz API jest za długi.",
  "error.provider.localOnly": "Dostawców można zmieniać tylko na komputerze, na którym działają agenci.",
  "error.provider.keyRequired": "Klucz dostawcy jest wymagany.",
  "error.provider.keyTooLong": "Klucz dostawcy jest za długi.",
  "error.provider.keyInvalidCharacters": "Klucz dostawcy zawiera spację lub znak, którego klucz nie może zawierać.",
  "error.provider.noModel": "Wybrany dostawca nie ma dostępnego modelu.",
  "error.provider.noModelNamed": "Dostawca {provider} nie ma dostępnego modelu.",
  "error.provider.acpModelsNotLoaded": "{provider} nie wczytał swoich modeli. Wyślij wiadomość ponownie.",
  "error.provider.acpNoModels": "ACP CLI nie udostępnił żadnych modeli ACP. OpenBot nie zgaduje modelu zastępczego.",
  "error.provider.endpointRemoveBusy": "Zaczekaj na zakończenie aktywnej tury i kolejki, zanim usuniesz ten endpoint.",
  "error.provider.codexOutdated": "Codex CLI {version} jest za stary. OpenBot wymaga wersji 0.156.0 lub nowszej.",
  "error.provider.codexNotStarted": "Znaleziono Codex CLI, ale nie udało się go uruchomić.",
  "error.provider.codexNotStartedHint":
    "Znaleziono Codex CLI, ale nie udało się go uruchomić. Uruchom `codex --version` w nowym terminalu.",
  "error.provider.codexManagedNotStarted":
    "ChatGPT został pobrany, ale nie udało się go uruchomić. Pobierz go ponownie w OpenBot.",
  "error.provider.codexMissing": "ChatGPT nie jest pobrany. Pobierz go w OpenBot, aby kontynuować.",
  "error.provider.claudeOutdated": "Claude Code {version} jest za stary. OpenBot wymaga wersji 2.1.232 lub nowszej.",
  "error.provider.claudeNotStarted": "Znaleziono Claude CLI, ale nie udało się go uruchomić.",
  "error.provider.claudeNotStartedHint":
    "Znaleziono Claude CLI, ale nie udało się go uruchomić. Uruchom `claude --version` w nowym terminalu.",
  "error.provider.claudeManagedNotStarted":
    "Claude został pobrany, ale nie udało się go uruchomić. Pobierz go ponownie w OpenBot.",
  "error.provider.claudeMissing": "Claude nie jest pobrany. Pobierz go w OpenBot, aby kontynuować.",
  "error.provider.grokOutdated": "Grok CLI {version} jest za stary. OpenBot wymaga wersji 1.0.5 lub nowszej.",
  "error.provider.grokNotStarted": "Znaleziono Grok CLI, ale nie udało się go uruchomić.",
  "error.provider.grokNotStartedHint":
    "Znaleziono Grok CLI, ale nie udało się go uruchomić. Uruchom `grok --version` w nowym terminalu.",
  "error.provider.grokMissing": "Grok nie jest pobrany. Pobierz go w OpenBot, aby kontynuować.",
  "error.provider.opencodeNotStarted": "Nie udało się uruchomić OpenCode. Uruchom `opencode --version` w terminalu.",
  "error.provider.opencodeMissing": "OpenCode nie jest pobrany. Pobierz go w OpenBot, aby kontynuować.",
  "error.provider.codexVersionUnreadable": "Nie można odczytać wersji Codex CLI.",
  "error.provider.claudeVersionUnreadable": "Nie można odczytać wersji Claude CLI.",
  "error.provider.grokVersionUnreadable": "Nie można odczytać wersji Grok CLI.",
  "error.provider.opencodeVersionUnreadable": "Nie można odczytać wersji OpenCode CLI.",
  "error.provider.bunVersionUnreadable": "Nie można odczytać wersji środowiska uruchomieniowego Bun.",
  "error.provider.connectBeforeProfile": "Połącz wybranego dostawcę, zanim wygenerujesz profil.",
  "error.provider.cliNotReady": "{provider} CLI nie jest gotowy ani zalogowany.",
  "error.provider.cliTimedOut":
    "{provider} nie odpowiedział na czas. Komputer może być zajęty. OpenBot spróbuje ponownie.",
  "error.provider.cliTimedOutRefresh":
    "{provider} nie odpowiedział na czas. Komputer może być zajęty. Odśwież dostawców, aby spróbować ponownie.",
  "error.provider.stoppedBeforeStart":
    "{provider} zatrzymał się, zanim ta wiadomość się rozpoczęła. Wyślij wiadomość ponownie.",
  "error.provider.sessionStartTimedOut":
    "{provider} nie otworzył nowego czatu na czas, więc ta wiadomość się nie rozpoczęła. Na komputerze, na którym działa OpenBot, otwórz Dostawcy, wybierz {provider} i kliknij Uruchom ponownie. Potem spróbuj jeszcze raz.",
  "error.provider.sessionResumeTimedOut":
    "{provider} nie otworzył tego czatu na czas, więc ta wiadomość się nie rozpoczęła. Na komputerze, na którym działa OpenBot, otwórz Dostawcy, wybierz {provider} i kliknij Uruchom ponownie. Potem spróbuj jeszcze raz.",
  "error.provider.acpSessionOpenTimedOut":
    "{provider} nie otworzył tego czatu na czas, więc ta wiadomość się nie rozpoczęła. Wyślij wiadomość ponownie.",
  "error.provider.serviceUnreachable":
    "{provider} nie może połączyć się ze swoją usługą. Sprawdź połączenie z internetem. OpenBot spróbuje ponownie.",
  "error.provider.serviceUnreachableRefresh":
    "{provider} nie może połączyć się ze swoją usługą. Sprawdź połączenie z internetem, a potem odśwież dostawców.",
  "error.provider.serviceUnreachableTryAgain":
    "{provider} nie może połączyć się ze swoją usługą. Sprawdź połączenie z internetem, a potem spróbuj ponownie.",
  "error.provider.acpStartTimedOut":
    "{provider} nie zakończył uruchamiania w ciągu {seconds} s. Komputer może być zajęty.",
  "error.provider.acpModelsTimedOut":
    "{provider} nie podał listy modeli w ciągu {seconds} s. Komputer może być zajęty.",
  "error.provider.startStopped":
    "{provider} kilka razy z rzędu się nie uruchomił, więc OpenBot przestał próbować. Odśwież dostawców, aby spróbować ponownie.",
  "error.provider.startPaused":
    "{provider} kilka razy z rzędu się nie uruchomił. OpenBot spróbuje ponownie przy następnej wiadomości lub rutynie. Aby spróbować teraz, odśwież dostawców.",
  "error.provider.tempDiskSpace":
    "{provider} potrzebuje do uruchomienia co najmniej 1 GB wolnego miejsca na dysku. Zwolnij miejsce, a potem odśwież dostawców.",
  "error.provider.noCodeSignIn": "Dostawca {provider} nie obsługuje logowania kodem.",
  "error.provider.codeLoginNoLink": "Dostawca nie pokazał linku logowania. Spróbuj ponownie.",
  "error.provider.hostSignInEnded": "Logowanie do {provider} nie zostało ukończone. Spróbuj ponownie.",
  "error.provider.codeLoginNotWaiting": "Żadne logowanie nie czeka na kod. Rozpocznij logowanie ponownie.",
  "error.provider.codeLoginBadCode": "Wklej kod, który pokazuje strona logowania.",
  "error.provider.codeLoginRefused": "Dostawca nie przyjął kodu. Rozpocznij logowanie ponownie.",
  "error.provider.codeLoginUnsupported":
    "Ten serwer nie obsługuje logowania wklejonym kodem. Zaloguj się na komputerze serwera, w jego przeglądarce.",
  "error.provider.claudeLoginNotSaved":
    "Claude nie mógł zapisać logowania na Macu. Uruchom ponownie Maca, na którym działa OpenBot, a potem połącz Claude jeszcze raz.",
  "error.provider.cliBusyRetry": "{provider} CLI pracuje nad turą. Zaczekaj, aż skończy, i spróbuj ponownie.",
  "error.provider.cliSigningIn": "{provider} CLI się loguje. Dokończ lub anuluj logowanie, a potem zaktualizuj.",
  "error.provider.cliBusyUpdate": "{provider} CLI pracuje nad turą. Zaczekaj, aż skończy, a potem zaktualizuj.",
  "error.provider.cliSelectFailed": "Nie udało się wybrać zainstalowanego zarządzanego CLI.",
  "error.provider.noAuthenticatedAccount": "{provider} nie zwrócił uwierzytelnionego konta.",
  "error.provider.codexModelProvider":
    "Codex na tym komputerze używa innego dostawcy modeli, a ten dostawca nie używa logowania do ChatGPT ani klucza API OpenAI. Agenci ChatGPT mogą już używać tego dostawcy. Aby używać konta ChatGPT, ustaw z powrotem OpenAI jako dostawcę modeli w Codex.",
  "error.provider.signInExpired": "Logowanie do {provider} wygasło. Zaloguj się ponownie, aby kontynuować.",
  "error.provider.cliActivateFailed": "Nie udało się aktywować zarządzanego CLI.",
  "error.provider.noMainlandChinaSignIn": "{provider} nie ma logowania dla Chin kontynentalnych.",
  "error.provider.cliNewVersionNotStarted": "Nowa wersja się nie uruchomiła.",
  "error.provider.cliBusyReconnect": "{provider} CLI pracuje nad turą. Zaczekaj, aż skończy, a potem połącz ponownie.",
  "error.provider.cliBusySignOut": "CLI {provider} przetwarza turę. Poczekaj, aż skończy, a potem odłącz.",
  "error.provider.opencodeCredentialsRejected":
    "Dostawca modelu odrzucił klucz API. Popraw klucz OpenCode w Ustawieniach albo klucz dostawcy poleceniem `opencode auth login`. Potem spróbuj ponownie lub wybierz inny model.\n{detail}",
  "error.provider.opencodeAuthRequired":
    "OpenCode nie jest zalogowany u dostawcy modelu „{provider}”. Wybierz model z etykietą Darmowy albo połącz dostawcę: wklej klucz OpenCode Go w ustawieniach OpenCode albo uruchom `opencode auth login` w terminalu. Potem spróbuj ponownie.",
  "error.provider.opencodeAuthRequiredUnknown":
    "OpenCode nie jest zalogowany u dostawcy tego modelu. Wybierz model z etykietą Darmowy albo połącz dostawcę: wklej klucz OpenCode Go w ustawieniach OpenCode albo uruchom `opencode auth login` w terminalu. Potem spróbuj ponownie.",
  "error.provider.opencodeProviderRefused":
    "Dostawca modelu „{provider}” odrzucił żądanie. OpenCode ma klucz do tego dostawcy, więc przyczyną może być Twoja sieć: niektórzy dostawcy blokują VPN, serwery proxy lub niektóre kraje. Wyłącz VPN albo użyj innej sieci, a potem spróbuj ponownie. Jeśli błąd się powtarza, klucz może być nieprawidłowy: uruchom `opencode auth login` w terminalu i wpisz klucz ponownie.",
  "error.provider.opencodeProviderKeyRefused":
    "Dostawca modelu „{provider}” odrzucił klucz API, który OpenCode ma dla niego zapisany. Uruchom `opencode auth login` w terminalu i wpisz prawidłowy klucz tego dostawcy. Potem spróbuj ponownie.",
  "error.provider.opencodeFreeModelRefused":
    "OpenCode odrzucił ten darmowy model. Niektóre darmowe modele nie są dostępne w każdym kraju. Wybierz inny model z etykietą Darmowy albo wklej klucz OpenCode Go w ustawieniach OpenCode i wybierz model OpenCode Go.",
  "error.provider.customEndpointKeyRefused":
    "Endpoint „{provider}” odrzucił swój klucz API lub nagłówki. Wpisz je ponownie w Ustawieniach serwera → Dostawcy, a potem spróbuj ponownie.",
  "error.provider.customEndpointAccessRefused":
    "Endpoint „{provider}” odrzucił żądanie. Jego klucz API lub nagłówki mogą być błędne albo jego konto nie może używać tego modelu. Sprawdź je w Ustawieniach serwera → Dostawcy lub wybierz inny model. Potem spróbuj ponownie.",
  "error.provider.customEndpointKeyMissing":
    "Endpoint „{provider}” wymaga klucza API. Dodaj klucz w Ustawieniach serwera → Dostawcy, a potem spróbuj ponownie.",
  "error.provider.customEndpointEffortRefused":
    "Endpoint „{provider}” odrzucił wysiłek rozumowania tego modelu. W Ustawieniach serwera → Dostawcy edytuj „{provider}”. W polu Wysiłek zostaw tylko poziomy, które ten model przyjmuje, albo wybierz Bez rozumowania. Potem spróbuj ponownie.",
  "error.provider.customEndpointNotFound":
    "OpenBot nie może znaleźć {host}, adresu endpointu „{provider}”. Sprawdź jego bazowy URL w Ustawieniach serwera → Dostawcy. Jeśli adres jest poprawny, sprawdź połączenie sieciowe komputera, na którym działa OpenBot. Potem spróbuj ponownie.\n{detail}",
  "error.provider.customEndpointRefused":
    "Endpoint „{provider}” pod adresem {host} nie przyjął połączenia albo je zamknął. Upewnij się, że jego serwer działa i że nie blokuje go zapora ani proxy. Potem spróbuj ponownie.\n{detail}",
  "error.provider.customEndpointCertificate":
    "Komputer, na którym działa OpenBot, nie ufa certyfikatowi bezpieczeństwa endpointu „{provider}” pod adresem {host}. W Ustawieniach serwera → Dostawcy użyj adresu z zaufanym certyfikatem albo dodaj certyfikat do tego komputera. Potem spróbuj ponownie.\n{detail}",
  "error.provider.customEndpointUnreachable":
    "OpenBot nie mógł połączyć się z endpointem „{provider}” pod adresem {host}. Sprawdź jego bazowy URL w Ustawieniach serwera → Dostawcy oraz połączenie sieciowe komputera, na którym działa OpenBot. Potem spróbuj ponownie.\n{detail}",
  "error.provider.opencodeKeyExpired":
    "Twój klucz API OpenCode wygasł. Utwórz nowy klucz w OpenCode Console, wklej go w ustawieniach OpenCode, potem spróbuj ponownie.",
  "error.provider.opencodeKeyRefused":
    "OpenCode Go odrzucił Twój zapisany klucz API. Klucz mógł wygasnąć. Utwórz nowy klucz w OpenCode Console, wklej go w ustawieniach OpenCode, potem spróbuj ponownie.",
  "error.provider.opencodeOwnGoKeyRefused":
    "OpenCode nie użył klucza zapisanego w OpenBot. Użył innego klucza OpenCode Go, który OpenCode przechowuje sam, a OpenCode Go odrzucił ten klucz. Aby usunąć ten klucz, uruchom `opencode auth logout opencode-go` w terminalu na komputerze, na którym działa agent, i wybierz klucz. Potem spróbuj ponownie.",
  "error.provider.opencodeGoRequestRefused":
    "OpenCode Go odrzucił żądanie. Nowy klucz API tego nie naprawi. Twój plan OpenCode Go może być nieaktywny albo OpenCode Go może blokować Twoją sieć: niektóre usługi blokują VPN, serwery proxy lub niektóre kraje. Sprawdź w OpenCode Console, czy plan jest aktywny, albo wyłącz VPN, a potem spróbuj ponownie. Możesz też wybrać inny model.",
  "error.provider.opencodeServiceFailure":
    "OpenCode nie ukończył tej tury, ponieważ jego lokalna usługa uległa awarii. Spróbuj ponownie. Jeśli błąd się powtarza, połącz ponownie OpenCode w Ustawieniach.",
  "error.provider.opencodeStorageFailure":
    "OpenCode nie zapisał tej tury we własnym magazynie, więc tura została przerwana. Wyślij wiadomość ponownie. Jeśli zdarza się to często, uruchamiaj mniej agentów OpenCode jednocześnie i sprawdź, czy na dysku jest wolne miejsce.",
  "error.provider.opencodeEventTooLarge":
    "OpenCode zatrzymał się, ponieważ agent otworzył plik zbyt duży dla OpenCode. Zatrzymało to pracę wszystkich agentów OpenCode jednocześnie. Wyślij wiadomość ponownie. Poproś agentów, aby nie otwierali plików większych niż około 7 MB.",
  "error.provider.opencodeStillStarting": "OpenCode nie zakończył ładowania na czas. OpenBot spróbuje ponownie.",
  "error.provider.opencodeRateLimited":
    "Dostawca modelu odrzucił żądanie z powodu limitu zapytań. Zaczekaj kilka minut lub wybierz inny model, a potem spróbuj ponownie.\n{detail}",
  "error.provider.opencodeBilling":
    "Dostawca modelu odrzucił żądanie z powodu rozliczeń konta. Czekanie tego nie naprawi. Dodaj metodę płatności lub środki na koncie dostawcy albo wybierz inny model.\n{detail}",
  "error.provider.opencodeInvalidUpload":
    "Dostawca modelu OpenCode zgłosił nieprawidłowe żądanie przesłania. Wybierz inny model i kontynuuj. Sprawdź zapisane rutyny, zanim utworzysz je ponownie.\n{detail}",
  "error.provider.opencodeUnreadableContent":
    "Ten model nie może odczytać pliku lub obrazu w tym czacie. OpenBot rozpoczął nową sesję OpenCode z historią czatu. Wyślij wiadomość ponownie bez pliku albo wybierz model, który odczytuje pliki. Jeśli ten model dodano do własnego dostawcy, odznacz „Obrazy” przy „Przyjmuje” w jego ustawieniach.",
  "error.provider.opencodeOutOfMemory":
    "Serwerowi modelu zabrakło pamięci na ten czat. Zacznij nowy czat albo wczytaj model z mniejszą długością kontekstu i wpisz to samo okno w ustawieniach jego dostawcy w OpenBot.",
  "error.provider.opencodeContextTooSmall":
    "Ten czat nie mieści się w oknie kontekstu modelu. W Ollama lub LM Studio wczytaj model z większą długością kontekstu i wpisz to samo okno w ustawieniach jego dostawcy w OpenBot. Możesz też wybrać większy model.",
  "error.provider.opencodeTokensPerMinuteTooSmall":
    "Plan dostawcy modelu przyjmuje tylko {limit} tokenów na minutę. Ta wiadomość potrzebuje {requested} tokenów, bo zawiera też instrukcje i narzędzia agenta. Czekanie ani krótsza wiadomość tego nie naprawi. Wybierz inny model albo większy plan na koncie dostawcy.",
  "error.provider.opencodeFreeLimit":
    "Darmowe modele OpenCode osiągnęły limit użycia. Wszystkie darmowe modele mają wspólny limit. Aby kontynuować, wklej klucz OpenCode Go w ustawieniach OpenCode albo wybierz model innego dostawcy.",
  "error.provider.opencodeFreeLimitResetMinutes": {
    one: "Darmowe modele OpenCode osiągnęły limit użycia. Wszystkie darmowe modele mają wspólny limit, który nie jest powiązany z żadnym kontem. Limit zresetuje się za około {count} minutę. Aby kontynuować teraz, wklej klucz OpenCode Go w ustawieniach OpenCode albo wybierz model innego dostawcy.",
    few: "Darmowe modele OpenCode osiągnęły limit użycia. Wszystkie darmowe modele mają wspólny limit, który nie jest powiązany z żadnym kontem. Limit zresetuje się za około {count} minuty. Aby kontynuować teraz, wklej klucz OpenCode Go w ustawieniach OpenCode albo wybierz model innego dostawcy.",
    many: "Darmowe modele OpenCode osiągnęły limit użycia. Wszystkie darmowe modele mają wspólny limit, który nie jest powiązany z żadnym kontem. Limit zresetuje się za około {count} minut. Aby kontynuować teraz, wklej klucz OpenCode Go w ustawieniach OpenCode albo wybierz model innego dostawcy.",
    other:
      "Darmowe modele OpenCode osiągnęły limit użycia. Wszystkie darmowe modele mają wspólny limit, który nie jest powiązany z żadnym kontem. Limit zresetuje się za około {count} minuty. Aby kontynuować teraz, wklej klucz OpenCode Go w ustawieniach OpenCode albo wybierz model innego dostawcy.",
  },
  "error.provider.opencodeFreeLimitResetHours": {
    one: "Darmowe modele OpenCode osiągnęły limit użycia. Wszystkie darmowe modele mają wspólny limit, który nie jest powiązany z żadnym kontem. Limit zresetuje się za około {count} godzinę. Aby kontynuować teraz, wklej klucz OpenCode Go w ustawieniach OpenCode albo wybierz model innego dostawcy.",
    few: "Darmowe modele OpenCode osiągnęły limit użycia. Wszystkie darmowe modele mają wspólny limit, który nie jest powiązany z żadnym kontem. Limit zresetuje się za około {count} godziny. Aby kontynuować teraz, wklej klucz OpenCode Go w ustawieniach OpenCode albo wybierz model innego dostawcy.",
    many: "Darmowe modele OpenCode osiągnęły limit użycia. Wszystkie darmowe modele mają wspólny limit, który nie jest powiązany z żadnym kontem. Limit zresetuje się za około {count} godzin. Aby kontynuować teraz, wklej klucz OpenCode Go w ustawieniach OpenCode albo wybierz model innego dostawcy.",
    other:
      "Darmowe modele OpenCode osiągnęły limit użycia. Wszystkie darmowe modele mają wspólny limit, który nie jest powiązany z żadnym kontem. Limit zresetuje się za około {count} godziny. Aby kontynuować teraz, wklej klucz OpenCode Go w ustawieniach OpenCode albo wybierz model innego dostawcy.",
  },
  "error.provider.opencodeProviderFailed":
    "Wystąpił błąd po stronie dostawcy modelu. Twoje połączenie nie jest przyczyną. Spróbuj ponownie później lub wybierz inny model.\n{detail}",
  "error.provider.opencodeModelUnavailable":
    "Ten model nie jest dla Ciebie dostępny. Wybierz inny model dla tego agenta.\n{detail}",
  "error.provider.opencodeIncompleteReply":
    "Odpowiedź modelu została przerwana lub była nieprawidłowa. Wyślij wiadomość ponownie lub wybierz inny model.\n{detail}",
  "error.provider.opencodeOutputLimit":
    "Odpowiedź modelu trzy razy przekroczyła jego limit wyjścia, więc tura została zatrzymana. Wybierz mniejszy wysiłek lub inny model, a potem wyślij wiadomość ponownie.",
  "error.provider.opencodeOutputLimitEndpoint":
    "Odpowiedź modelu trzy razy przekroczyła jego limit wyjścia, więc tura została zatrzymana. W Ustawieniach otwórz Własny dostawca, kliknij Edytuj przy tym punkcie końcowym i ustaw większe Maks. wyjście dla tego modelu. Możesz też wybrać mniejszy wysiłek lub inny model.",
  "error.provider.opencodeReasoningOverlap":
    "OpenCode nie mógł odczytać rozumowania tego modelu przy tym poziomie wysiłku. Wybierz niższy wysiłek lub inny model, a potem wyślij wiadomość ponownie.",
  "error.provider.opencodeModelNotServed":
    "Dostawca modelu nie udostępnia teraz tego modelu Twojemu kontu. Wybierz inny model, a następnie wyślij wiadomość ponownie.",
  "error.provider.opencodeSafetyBlocked":
    "Dostawca modelu zablokował tę wiadomość z powodu swoich zasad bezpieczeństwa. Wyślij prośbę ponownie innymi słowami. Jeśli zablokuje też kolejne wiadomości, rozpocznij nowy czat lub wybierz inny model.",
  "error.provider.opencodeNetwork":
    "OpenCode nie połączył się z dostawcą modelu. Sprawdź połączenie sieciowe komputera, na którym działa OpenBot, a potem spróbuj ponownie.\n{detail}",
  "error.provider.codexStateBusy":
    "ChatGPT nadal przygotowuje swoją lokalną historię po wcześniejszym uruchomieniu. Poczekaj kilka minut, a potem spróbuj ponownie.",
  "error.provider.codexWorkspaceMissing":
    "{provider} nie zaakceptował wybranego obszaru roboczego. Zaloguj się ponownie i wybierz konto osobiste lub inny obszar roboczy.",
  "error.provider.codexThreadInUse":
    "Inna aplikacja Codex ma otwarty ten czat, na przykład aplikacja Codex na komputer, Codex CLI lub rozszerzenie IDE. Tylko jedna aplikacja naraz może pisać do czatu Codex. Zamknij czat w tamtej aplikacji, a potem wyślij wiadomość ponownie.",
  "error.provider.realtimeLimitZero":
    "Linux zatrzymał dostawcę, ponieważ OpenBot ma limit czasu procesora w czasie rzeczywistym równy 0. Ten limit pochodzi z Twojego systemu. Zainstaluj i uruchom rtkit (`rtkit-daemon`), uruchom `systemctl --user restart xdg-desktop-portal`, a potem uruchom ponownie OpenBot. Sam restart xdg-desktop-portal nie pomoże, dopóki brakuje rtkit.",
  "error.provider.cpuUnsupported": "Procesor tego komputera nie może uruchomić tego dostawcy. Użyj innego dostawcy.",
  "error.provider.largeMemoryPages":
    "Ten dostawca nie może działać na tym jądrze Linux, bo jądro używa stron pamięci większych niż 4 KiB, jak na Raspberry Pi 5 lub w Asahi Linux. Użyj jądra ze stronami 4 KiB albo innego dostawcy.",
  "error.provider.ipv6Missing":
    "Ten dostawca potrzebuje IPv6, a IPv6 jest wyłączone na tym komputerze. Włącz IPv6 i spróbuj ponownie. W WSL usuń ipv6.disable=1 z .wslconfig i uruchom wsl --shutdown.",
  "error.provider.windowsBlocked":
    "Ustawienia zabezpieczeń systemu Windows, takie jak Inteligentna kontrola aplikacji, nie pozwoliły uruchomić tego dostawcy. Użyj innego dostawcy.",
  "error.provider.opencodeDatabaseNewer":
    "OpenCode nie może otworzyć swojej bazy danych, ponieważ zmieniła ją nowsza wersja OpenCode. Zaktualizuj OpenCode do wersji 2 lub nowszej, a potem spróbuj ponownie.",
  "error.provider.grokDefaultModelNotAllowed":
    "Grok się nie uruchomił, ponieważ ustawienie allowed_models w jego konfiguracji nie zawiera jego domyślnego modelu. Dodaj domyślny model do allowed_models albo usuń allowed_models, a potem spróbuj ponownie.",
  "error.provider.opencodeNoAnswer":
    "Model OpenCode zakończył turę bez odpowiedzi. Spróbuj ponownie albo wybierz inny model.",
  "error.provider.opencodeReasoningWithoutAnswer":
    "Model OpenCode zakończył turę po rozumowaniu, bez odpowiedzi. Spróbuj ponownie albo wybierz inny model.",
  "error.provider.opencodeToolCallsAsText":
    "Model OpenCode zapisał swoje działania jako tekst i ich nie wykonał. Spróbuj ponownie albo wybierz inny model.",
  "error.provider.acpNoAnswer":
    "{provider} zakończył turę bez odpowiedzi. Wyślij wiadomość ponownie albo rozpocznij nowy czat.",
  "error.provider.teammateResultsNoAnswer":
    "{provider} otrzymał wyniki od członków zespołu, a potem zakończył turę bez odpowiedzi. Poproś agenta, aby kontynuował.",
  "error.provider.noAnswerAfterSteps":
    "{provider} wykonał kilka kroków, a potem zakończył turę bez odpowiedzi. Zanim wyślesz tę samą prośbę ponownie, zapytaj agenta, co zrobił.",
  "error.provider.stepsWithoutAnswer":
    "{provider} wykonał kilka kroków, ale nie odpowiedział. Zanim spróbujesz ponownie, zapytaj agenta, co zrobił.",
  "error.provider.acpRefusedNoReason": "{provider} zatrzymał się bez odpowiedzi. Wyślij wiadomość ponownie.",
  "error.provider.channelNoAnswer":
    "{provider} zakończył turę bez odpowiedzi. Na kanale kliknij Dalej, aby uruchomić zadanie ponownie, albo Przekaż, aby dać je innemu członkowi.",
  "error.provider.acpProcessStopped": "{provider} zatrzymał się przed odpowiedzią. Wyślij wiadomość ponownie.",
  "error.provider.acpProcessStoppedWithOutput":
    "{provider} zatrzymał się przed odpowiedzią. Wyślij wiadomość ponownie. Napisał: {detail}",
  "error.provider.lowMemoryStopped":
    "{provider} zatrzymał się, gdy na tym serwerze brakowało pamięci. Pozwól pracować mniejszej liczbie agentów naraz, a potem wyślij wiadomość ponownie.",
  "error.provider.lowMemoryStoppedHosted":
    "{provider} zatrzymał się, gdy na tym serwerze brakowało pamięci. Pozwól pracować mniejszej liczbie agentów naraz, a potem wyślij wiadomość ponownie. Większy plan daje serwerowi więcej pamięci.",
  "error.provider.chatgptPageFailed": "Nie udało się otworzyć strony połączenia ChatGPT.",
  "error.provider.noneReady": "Żaden dostawca agentów nie jest gotowy.",
  "error.provider.claudeTurnActive": "Zaczekaj na zakończenie aktywnej tury Claude, zanim odświeżysz jego kontekst.",
  "error.provider.codexLoginRequired": "Codex wymaga logowania subskrypcją ChatGPT. Uruchom `codex login`.",
  "error.provider.cliUpdateFailed": "Nie udało się zaktualizować {provider} CLI. {reason}",
  "error.provider.tryAgain": "Spróbuj ponownie.",
  "error.provider.noAgentProcess": "{provider} nie ma uruchomionego procesu dla tego agenta.",
  "error.provider.stoppedBeforeAgentProcess": "{provider} zatrzymał się przed uruchomieniem procesu agenta.",
  "error.provider.archiveUnreadable":
    "Nie można odczytać archiwum środowiska uruchomieniowego lub ma ono nieobsługiwany format.",
  "error.provider.antigravityMissing": "Gemini nie jest pobrany. Pobierz go w OpenBot, aby kontynuować.",
  "error.provider.antigravityNotStarted": "Znaleziono serwer Gemini, ale nie można odczytać jego wersji.",
  "error.provider.antigravityOverrideInvalid":
    "Serwer Gemini z OPENBOT_ANTIGRAVITY_PATH nie istnieje lub nie jest wykonywalny. Popraw ścieżkę lub usuń zmienną, a potem uruchom ponownie OpenBot.",
  "error.provider.antigravityVersionUnreadable": "Nie można odczytać wersji serwera Gemini.",
  "error.provider.antigravitySignIn": "Zaloguj się przez Google, aby używać Gemini.",
  "error.provider.antigravityModelAtCapacity":
    "Google nie ma teraz wolnej mocy dla tego modelu Gemini. Limit planu nie jest przyczyną. Spróbuj ponownie za kilka minut albo wybierz inny model.\n{detail}",
  "error.provider.antigravityRateLimited":
    "Gemini odrzucił żądanie, ponieważ osiągnięto limit zapytań lub limit planu. Zaczekaj kilka minut lub wybierz inny model, a potem spróbuj ponownie.\n{detail}",
  "error.provider.antigravityQuotaReached":
    "Google zgłasza, że osiągnięto limit użycia Gemini. Limit może dotyczyć jednego modelu, więc strona użycia planu może pokazywać jeszcze wolne zasoby. Wybierz inny model Gemini albo poczekaj na reset.\n{detail}",
  "error.provider.antigravityQuotaLocked":
    "Google zatrzymał grupę modeli w Twoim planie do resetu limitu. Inny model Gemini może mieć ten sam limit. Poczekaj na reset albo wybierz model innego dostawcy.\n{detail}",
  "error.provider.antigravityModelUnavailable":
    "Gemini nie może teraz użyć tego modelu. Wybierz inny model i spróbuj ponownie.\n{detail}",
  "error.provider.antigravityServiceFailure":
    "Usługa Gemini od Google nie ukończyła żądania. Spróbuj ponownie za kilka minut.\n{detail}",
  "error.provider.antigravitySignInRefused":
    "Google nie zaakceptował logowania do Gemini dla tego żądania. Wyślij wiadomość ponownie. Jeśli błąd się powtarza, połącz ponownie Gemini w Ustawieniach.\n{detail}",
  "error.provider.antigravityToolFormatRefused":
    "Gemini nie może odczytać formatu danych wejściowych narzędzia z jednej z Twoich aplikacji, więc ten agent nie odpowiedział. W Marketplace, Aplikacje wyłączaj po jednej aplikacji i wysyłaj wiadomość ponownie albo wybierz model innego dostawcy.",
  "error.provider.antigravityRequestRejected":
    "Gemini odrzucił to żądanie. Wybierz inny model i wyślij wiadomość ponownie. Jeśli znów się nie uda, rozpocznij nowy czat.\n{detail}",
  "error.provider.antigravityNetwork": "Gemini utracił połączenie z Google. Wyślij wiadomość ponownie. ({cause})",
  "error.provider.antigravitySessionRejected":
    "Gemini odrzucił to żądanie i nie podał przyczyny. Może to powodować element historii czatu, na przykład obraz otwarty przez agenta. OpenBot rozpoczął nową sesję Gemini z historią czatu. Spróbuj ponownie. Jeśli błąd się powtarza, wybierz inny model.",
  "error.provider.antigravityHistoryUnreadable":
    "Gemini nie mógł odczytać zapisanej historii tego czatu. OpenBot uruchomił nową sesję Gemini z historią czatu. Wyślij wiadomość ponownie.",
  "error.provider.acpTurnStuck":
    "{provider} nie zakończył poprzedniej tury, więc nie przyjął tej wiadomości. OpenBot rozpoczął nową sesję {provider} z historią czatu. Wyślij wiadomość ponownie.",
  "error.provider.antigravityLicenseRefused":
    "Google informuje, że Twoje konto nie ma licencji na ten model. Wybierz inny model i wyślij wiadomość ponownie.\n{detail}",
  "error.provider.antigravityLocationUnsupported":
    "Google nie pozwala Gemini działać z lokalizacji sieciowej komputera, na którym działa ten agent. Użyj Gemini na innym komputerze albo wybierz innego dostawcę dla tego agenta.\n{detail}",
  "error.provider.antigravityTurnStopped":
    "Gemini zatrzymał się z powodu błędu. Wyślij wiadomość ponownie. Jeśli znowu się zatrzyma, wybierz inny model lub innego dostawcę.",
  "error.provider.antigravityConnectionLost":
    "Gemini utracił połączenie ze swoim agentem i się zatrzymał. Wyślij wiadomość, aby kontynuować.",
  "error.provider.grokServiceFailure":
    "Usługa Grok jest przeciążona lub zgłasza błąd. Spróbuj ponownie za kilka minut albo wybierz inny model.",
  "error.provider.grokConnectionFailed":
    "Grok nie może połączyć się ze swoją usługą. Sprawdź połączenie z internetem, a potem wyślij wiadomość ponownie.",
  "error.provider.grokRefused":
    "Model Grok odmówił wykonania tej prośby. Zmień prośbę albo wybierz inny model dla tego agenta, a potem spróbuj ponownie.\n{detail}",
  "error.provider.antigravityRemoteWindowsSignIn":
    "Na hoście z Windows Gemini otwiera stronę Google na samym hoście. Połącz Gemini na komputerze hosta.",
  "error.provider.cursorArchivePath": "Archiwum Cursor zawiera nieoczekiwany plik.",
  "error.provider.cursorChecksum": "Niezgodna suma kontrolna środowiska uruchomieniowego Cursor.",
  "error.provider.cursorReleaseShape": "Wydanie Cursor ma nieoczekiwaną strukturę.",
  "error.provider.cursorMissing": "Cursor nie jest pobrany. Pobierz go w OpenBot, aby kontynuować.",
  "error.provider.cursorNotStarted": "Znaleziono agenta Cursor, ale nie można odczytać jego wersji.",
  "error.provider.cursorVersionUnreadable": "Nie można odczytać wersji agenta Cursor.",
  "error.provider.cursorSignIn": "Zaloguj się przez Cursor lub ustaw CURSOR_API_KEY, aby używać Cursor.",
  "error.provider.cursorSignInUnusable":
    "Cursor nie mógł połączyć się ze swoim serwerem przy użyciu Twojego logowania. Sprawdź połączenie z internetem, a potem zaloguj się ponownie do Cursor.",
  "error.provider.copilotAccountRefused":
    "GitHub nie pozwala temu kontu używać Copilot CLI. Ponowne zalogowanie nie pomoże. Poproś administratora swojej organizacji GitHub o włączenie zasady Copilot CLI albo sprawdź swój plan Copilot.",
  "error.provider.cursorNoModels":
    "Cursor nie wysłał listy modeli. Wybierz „Połącz”, aby ponownie zalogować się do Cursor. Jeśli ten komunikat nie znika, sprawdź, czy Twój plan Cursor obejmuje modele.",
  "error.provider.geminiNoModels":
    "Gemini nie wysłał listy modeli. Wybierz „Połącz”, aby ponownie zalogować się przez Google. Jeśli ten komunikat nie znika, sprawdź, czy Twoje konto Google może korzystać z Gemini.",
  "error.provider.clineArchivePath": "Archiwum Cline ma nieoczekiwaną ścieżkę.",
  "error.provider.clinePackageMismatch": "Pakiet Cline nie pasuje do katalogu środowisk uruchomieniowych.",
  "error.provider.clineChecksum": "Niezgodna suma kontrolna środowiska uruchomieniowego Cline.",
  "error.provider.clineLicenseChecksum": "Niezgodna suma kontrolna licencji Cline.",
  "error.provider.clineMissing": "Cline nie jest pobrany. Pobierz go w OpenBot, aby kontynuować.",
  "error.provider.clineOutdated": "Cline CLI {version} jest za stary. OpenBot wymaga wersji 3.0.68 lub nowszej.",
  "error.provider.clineNotStarted": "Nie udało się uruchomić Cline. Uruchom `cline --version` w terminalu.",
  "error.provider.clineVersionUnreadable": "Nie można odczytać wersji Cline CLI.",
  "error.provider.clineSignIn": "Zaloguj się przez Cline lub ustaw CLINE_API_KEY, aby używać Cline.",
  "error.provider.kimiArchivePath": "Archiwum Kimi ma nieoczekiwaną ścieżkę.",
  "error.provider.kimiChecksum": "Niezgodna suma kontrolna środowiska uruchomieniowego Kimi.",
  "error.provider.kimiLicenseChecksum": "Niezgodna suma kontrolna licencji Kimi.",
  "error.provider.kimiMissing": "Kimi nie jest pobrany. Pobierz go w OpenBot, aby kontynuować.",
  "error.provider.kimiOutdated": "Kimi CLI {version} jest za stary. OpenBot wymaga wersji 1.52.0 lub nowszej.",
  "error.provider.kimiNotStarted": "Nie udało się uruchomić Kimi. Uruchom `kimi --version` w terminalu.",
  "error.provider.kimiVersionUnreadable": "Nie można odczytać wersji Kimi CLI.",
  "error.provider.kimiSignIn": "Zaloguj się przez Kimi Code, aby używać Kimi.",
  "error.provider.devinSignIn": "Zaloguj się do Devin, aby z niego korzystać.",
  "error.provider.copilotSignIn": "Zaloguj się przez GitHub lub ustaw COPILOT_GITHUB_TOKEN, aby używać GitHub Copilot.",
  "error.provider.mistralSignIn": "Zaloguj się przez Mistral lub ustaw MISTRAL_API_KEY, aby używać Mistral.",
  "error.provider.hermesMissing": "Hermes Agent nie jest zainstalowany. Zainstaluj go i spróbuj ponownie.",
  "error.provider.hermesNotStarted": "Nie udało się uruchomić Hermes Agent. Uruchom `hermes --version` w terminalu.",
  "error.provider.hermesVersionUnreadable": "Nie można odczytać wersji Hermes Agent.",
  "error.provider.hermesSignIn":
    "Zaloguj się przez Nous Portal lub uruchom `hermes setup` w terminalu, aby używać Hermes.",
  "error.provider.hermesTurnFailed":
    "Hermes nie mógł dokończyć tej tury. Jeśli odpowiedź podaje powód, postępuj zgodnie z nią. Jeśli nie, serwer MCP tego agenta może być niedostępny: sprawdź go w Marketplace, Aplikacje, a potem wyślij wiadomość ponownie.",
  "error.provider.hermesProviderFailed":
    "Hermes nie mógł dokończyć tej tury, bo dostawca modelu zwrócił błąd. Postępuj zgodnie z komunikatem dostawcy poniżej albo wybierz inny model dla tego agenta, a potem wyślij wiadomość ponownie.\n{detail}",
  "error.provider.hermesRefused":
    "Hermes odrzucił tę wiadomość, zanim się zaczęła. Wyślij ją ponownie. Jeśli Hermes odrzuca każdą wiadomość, uruchom ponownie OpenBot na komputerze, na którym działa ten agent.",
  "error.provider.hermesConnectionLost":
    "Hermes utracił połączenie podczas tej wiadomości, więc nie wie, czy praca się zakończyła. Sprawdź, co zrobił agent, zanim wyślesz wiadomość ponownie.",
  "error.provider.hermesModelSwitchFailed":
    "Hermes nie mógł przełączyć się na ten model. Sprawdź nazwy modelu i dostawcy w wiadomości albo wybierz model dla tego agenta w selektorze modeli.",
  "error.provider.copilotThinkingRejected":
    "GitHub Copilot nie mógł użyć tego modelu: model nie przyjął jego ustawienia myślenia. Wybierz inny model dla tego agenta, a potem wyślij wiadomość ponownie.",
  "error.provider.copilotAnswerIncomplete":
    "Model zatrzymał się, zanim skończył odpowiedź. Wyślij wiadomość ponownie lub wybierz inny model dla tego agenta.",
  "error.provider.usageLimitReached": "Konto osiągnęło limit użycia.",
  "error.provider.claudeContextFull":
    "Ten czat stał się za długi dla Claude. OpenBot rozpoczął nową sesję Claude Code z historią czatu. Spróbuj ponownie.",
  "error.provider.codexContextFull":
    "Ten czat stał się za długi dla {provider}. OpenBot rozpoczął nową sesję {provider} z ostatnią historią czatu. Wyślij wiadomość ponownie. Jeśli ten komunikat pojawi się znowu, otwórz ustawienia agenta i rozpocznij nowy czat.",
  "error.provider.codexContextRestarted":
    "Ten czat stał się za długi dla {provider}. OpenBot rozpoczął nową sesję {provider} z ostatnią historią czatu i ponownie wysłał Twoją wiadomość.",
  "error.provider.claudeApiKeyNoCredit":
    "Klucz API Anthropic nie ma środków API. Plan Claude nie płaci za zapytania z kluczem API. Doładuj środki w Anthropic Console albo zaloguj się do Claude w Ustawieniach i wybierz konto Claude w menu modeli agenta.",
  "error.provider.claudeAccountNoCredit":
    "Saldo środków na koncie Claude jest za niskie. Niektóre zapytania, na przykład w trybie szybkim, korzystają ze środków na użycie, także gdy plan Claude ma jeszcze limit. Doładuj środki na użycie na koncie Claude albo wybierz inny model w menu modeli agenta.",
  "error.provider.claudeExternalApiKeyRefused":
    "Claude Code używa nieprawidłowego klucza API Anthropic zamiast Twojego planu Claude. Usuń klucz z ustawień Claude Code lub ze zmiennych środowiskowych, a następnie uruchom ponownie OpenBot.",
  "error.provider.claudeCustomEndpointBilling":
    "Claude Code wysyła zapytania do {host}, nie do Anthropic: ten adres API ustawiają ustawienia Claude Code lub zmienne środowiskowe. {host} odrzucił zapytanie z powodu salda konta, nie z powodu planu Claude. Doładuj konto {host} albo wybierz inny model w menu modeli agenta.\n{detail}",
  "error.provider.claudeServiceBlocked":
    "Usługa Claude zablokowała to zapytanie. Zwykle to krótki problem po stronie Claude, a nie problem z Twoim kontem. Wyślij wiadomość ponownie za kilka minut.",
  "error.provider.foreignReasoning":
    "Dostawca {provider} nie przyjął wcześniejszego rozumowania z tego czatu, ponieważ otrzymało je inne konto lub inny klucz API. OpenBot rozpoczął nową sesję {provider} z historią czatu. Spróbuj ponownie.",
  "error.provider.blankHistoryText":
    "Model nie przyjął tego czatu, ponieważ jego zapisana historia zawiera pustą wiadomość. OpenBot rozpoczął nową sesję {provider} z historią czatu. Spróbuj ponownie.",
  "error.provider.codexHistoryItemMissing":
    "Codex nie mógł kontynuować tego czatu, ponieważ w jego zapisanej historii brakuje elementu. OpenBot rozpoczął nową sesję Codex z historią czatu. Spróbuj ponownie.",
  "error.provider.codexRequestRefused":
    "{provider} odrzucił żądanie tego czatu i nie podał przyczyny. Może się to zdarzyć w długim czacie z wieloma obrazami. OpenBot rozpoczął nową sesję {provider} z historią czatu. Spróbuj ponownie.",
  "error.provider.codexSafetyBlocked":
    "{provider} zablokował tę wiadomość z powodu swoich zasad bezpieczeństwa: {reason} Agent już nie widzi tej wiadomości, więc nie zatrzyma ona twoich kolejnych wiadomości. Wyślij prośbę ponownie innymi słowami.",
  "error.provider.codexSafetyBlockedKept":
    "{provider} zablokował tę wiadomość z powodu swoich zasad bezpieczeństwa: {reason} Jeśli {provider} zablokuje także twoje kolejne wiadomości, rozpocznij nowy czat.",
  "error.provider.claudeSafetyBlocked":
    "{provider} zablokował tę wiadomość z powodu swoich zasad bezpieczeństwa. Agent już nie widzi tej wiadomości, więc nie zatrzyma ona twoich kolejnych wiadomości. Wyślij prośbę ponownie innymi słowami.",
  "error.provider.claudeSafetyBlockedKept":
    "{provider} zablokował tę wiadomość z powodu swoich zasad bezpieczeństwa. Jeśli {provider} zablokuje także twoje kolejne wiadomości, rozpocznij nowy czat.",
  "error.provider.codexAudioRefused":
    "Ten model nie może słuchać dźwięku, więc nie przyjął dźwięku z tego czatu. OpenBot rozpoczął nową sesję Codex z historią czatu. Aby kontynuować, wyślij prośbę ponownie i poproś agenta, aby pracował bez dźwięku. Aby sprawdzić dźwięk, wybierz w menu modeli agenta model, który może słuchać dźwięku.",
  "error.provider.codexAudioUnreadable":
    "Model nie mógł odczytać dźwięku w tym czacie. OpenBot rozpoczął nową sesję Codex z historią czatu. Spróbuj ponownie. Jeśli wysłano plik dźwiękowy, wyślij inny.",
  "error.provider.codexAccountSettingsUnreadable":
    "Codex nie mógł wczytać ustawień Twojego konta ChatGPT, więc agent się zatrzymał. Spróbuj ponownie. Jeśli znów się zatrzyma, wybierz Połącz ponownie dla ChatGPT w Ustawieniach serwera → Dostawcy.",
  "error.provider.imageTooSmall":
    "Model nie przyjął obrazu z tego czatu, ponieważ obraz jest za mały. OpenBot rozpoczął nową sesję {provider} z historią czatu. Spróbuj ponownie.",
  "error.provider.imageTooLarge":
    "Model nie przyjął obrazu z tego czatu, ponieważ obraz jest za duży. OpenBot rozpoczął nową sesję {provider} z historią czatu. Spróbuj ponownie.",
  "error.provider.imageCountLimit":
    "Model nie przyjął tego czatu, ponieważ czat zawiera za dużo obrazów. OpenBot rozpoczął nową sesję {provider} z historią czatu. Spróbuj ponownie.",
  "error.provider.imageCountLimitRepeated":
    "Model znowu nie przyjął tego czatu: czat zawiera za dużo obrazów. Zadanie otwiera więcej obrazów, niż ten model przyjmuje, więc nowa sesja nie pomoże. Wybierz Nowy czat i poproś agenta, aby w każdym kroku otwierał mniej obrazów, albo wybierz model, który przyjmuje więcej obrazów.",
  "error.provider.imageUnreadable":
    "Model nie mógł odczytać obrazu w tym czacie. OpenBot rozpoczął nową sesję {provider} z historią czatu. Spróbuj ponownie. Jeśli wysłano obraz, wyślij inny.",
  "error.provider.requestTooLarge":
    "Ten czat stał się za duży, aby wysłać go do modelu. Często powodują to obrazy w czacie. OpenBot rozpoczął nową sesję {provider} z historią czatu. Spróbuj ponownie.",
  "error.provider.opencodeSessionRejected":
    "OpenCode odrzucił żądanie i nie podał przyczyny. Może się to zdarzyć w długim czacie lub po zmianie modelu. OpenBot rozpoczął nową sesję OpenCode z historią czatu. Spróbuj ponownie. Jeśli błąd się powtarza, wybierz inny model lub niższy wysiłek.",
  "error.provider.opencodeInputRefused":
    "Model odrzucił treść tego czatu i nie podał przyczyny. Może to powodować plik w czacie, na przykład PDF lub obraz. OpenBot rozpoczął nową sesję OpenCode z historią czatu. Wyślij wiadomość ponownie bez pliku lub wybierz inny model.",
  "error.provider.opencodeCompactionFailed":
    "Model nie zdołał streścić tego długiego czatu, aby zwolnić miejsce w oknie kontekstu. OpenBot rozpoczął nową sesję OpenCode z historią czatu. Spróbuj ponownie. Jeśli błąd się powtarza, wybierz mocniejszy model.",
  "error.provider.museMcpStartupFault":
    "Muse nie mógł uruchomić serwera MCP i zablokował MCP w tej sesji. OpenBot rozpoczął nową sesję Muse z historią czatu. Spróbuj ponownie. Jeśli błąd się powtarza, wyłącz Sterowanie komputerem lub serwer MCP, który zawiódł, dla tego agenta.",
  "error.provider.claudeSessionMissing":
    "Claude Code nie znalazł zapisanej sesji tego czatu. OpenBot rozpoczął nową sesję Claude Code z historią czatu. Spróbuj ponownie.",
  "error.provider.claudeMcpHistoryRefused":
    "Model nie mógł odczytać wcześniejszego wywołania narzędzia w tym czacie. OpenBot rozpoczął nową sesję Claude Code z historią czatu. Spróbuj ponownie. Jeśli błąd się powtarza, wybierz inny model.",
  "error.provider.opencodeSessionMissing":
    "OpenCode nie znalazł zapisanej sesji tego czatu. OpenBot rozpoczął nową sesję OpenCode z historią czatu. Spróbuj ponownie.",
  "error.provider.sessionTurnLimit":
    "Usługa modelu pozwala tylko na stałą liczbę tur w jednej sesji, a ten czat ją osiągnął. OpenBot rozpoczął nową sesję {provider} z historią czatu. Spróbuj ponownie.",
  "error.provider.grokSignIn": "Uruchom `grok login` lub ustaw XAI_API_KEY, aby używać Grok.",
  "error.provider.acpSignInNoStart":
    "Dostawca się nie uruchomił, więc logowanie nie mogło się zacząć. Spróbuj ponownie lub uruchom ponownie OpenBot.",
  "error.provider.acpSignInTimedOut": "Upłynął limit czasu logowania.",
  "error.provider.acpSignInStopped": "Logowanie zatrzymało się przed zakończeniem.",
  "error.provider.geminiNoBrowserUseCode":
    "Ten komputer nie ma przeglądarki do logowania w Google. Wybierz „Zaloguj się kodem”, otwórz link na dowolnym urządzeniu, a potem wklej kod.",
  "error.provider.geminiOtherDeviceUseCode":
    "Gemini może pokazać stronę logowania tylko na komputerze, na którym działa. Wybierz „Zaloguj się kodem”, otwórz link na dowolnym urządzeniu, a potem wklej kod.",
  "error.provider.geminiOtherDeviceAccount":
    "Gemini może pokazać stronę logowania tylko na komputerze, na którym działa. Wybierz „Dodaj konto kodem”, otwórz link na dowolnym urządzeniu, a potem wklej kod.",
  "error.provider.geminiBrowserUnavailable":
    "Gemini nie otworzył strony logowania. Zainstaluj przeglądarkę i xdg-utils, a potem połącz się z sesji pulpitu na tym hoście. Serwer bez pulpitu nie może ukończyć tego logowania.",
  "error.provider.geminiBrowserOpenFailed":
    "Gemini nie otworzył strony logowania w przeglądarce. Sprawdź domyślną przeglądarkę, a potem połącz się ponownie.",
  "error.provider.acpSignInFailed": "Logowanie nie zostało ukończone.",
  "error.provider.acpSignInFailedReason": "Logowanie nie zostało ukończone: {reason}",
  "error.provider.acpSignInNetwork":
    "Logowanie nie mogło połączyć się z serwerem dostawcy. Sprawdź połączenie sieciowe i ustawienia DNS komputera, na którym działa OpenBot, a następnie spróbuj ponownie.",
  "error.provider.acpSignOutFailed": "Wylogowanie nie zostało ukończone.",
  "error.provider.acpSignOutFailedReason": "Wylogowanie nie zostało ukończone: {reason}",
  "error.provider.acpSignInMethodMissing":
    "Ten dostawca nie oferuje tego logowania na tym komputerze. Zaktualizuj dostawcę i spróbuj ponownie.",
  "error.provider.httpsSignInLinkOnly": "W przeglądarce można otworzyć tylko linki logowania HTTPS.",
  "error.provider.geminiKeyRefused":
    "Gemini odrzucił zapisany klucz API. Zastąp lub usuń klucz w Ustawieniach, a następnie połącz ponownie.",
  "error.provider.geminiKeyRateLimited":
    "Gemini odrzucił żądanie, ponieważ zapisany klucz API Gemini osiągnął limit zapytań lub swój limit użycia. Klucz jest używany zamiast Twojego planu Google. Zaczekaj kilka minut lub wybierz inny model, a potem spróbuj ponownie. Aby używać planu Google, usuń klucz w Ustawieniach.\n{detail}",
  "error.provider.geminiKeyQuotaZero":
    "Zapisany klucz API Gemini nie ma limitu użycia dla tego modelu. Klucz jest używany zamiast Twojego planu Google. Wybierz inny model lub usuń klucz w Ustawieniach, aby używać planu Google.\n{detail}",
  "error.provider.geminiAccountSettingsUnreadable":
    "Gemini nie może otworzyć pliku ustawień tego konta, więc nie może się zalogować. Usuń to konto i dodaj je ponownie.",
  "error.provider.geminiSettingsUnreadable":
    "Gemini nie może otworzyć swojego pliku ustawień na tym komputerze, więc nie może się zalogować. Zamknij inne aplikacje, które używają Gemini, a następnie zamknij i otwórz ponownie OpenBot.",
  "error.provider.geminiVerificationRequired":
    "Google musi zweryfikować twoje konto, zanim Gemini będzie mógł odpowiedzieć. Zweryfikuj konto Google w przeglądarce, a następnie wyślij wiadomość ponownie.",
  "error.provider.keyProviderRefused":
    "{provider} odrzucił zapisany klucz API. Zastąp lub usuń klucz w Ustawieniach, a następnie spróbuj ponownie.",
  "error.provider.keyProviderNoBalance":
    "Konto {provider} zapisanego klucza API nie ma środków. Doładuj konto, a następnie spróbuj ponownie.",
  "error.provider.keyProviderLowCredit":
    "Konto {provider} zapisanego klucza API nie ma dość środków na odpowiedź tego modelu. Doładuj konto albo wybierz inny model, a następnie spróbuj ponownie.",
  "error.provider.modelServiceRefused":
    "Usługa modelu odrzuciła żądanie. Wybierz inny model albo sprawdź swój dostęp do tego modelu w usłudze.",
  "error.provider.modelServiceRefusedReason":
    "Usługa modelu odrzuciła żądanie: {reason}. Wybierz inny model albo sprawdź swój dostęp do tego modelu w usłudze.",
  "error.provider.messageTooLarge":
    "OpenBot zatrzymał {provider}, ponieważ wysłał on wiadomość większą niż {limit} MB.",
  "error.provider.customAgentIdInvalid":
    "ID agenta może zawierać tylko małe litery, cyfry lub `-` i nie może być ID wbudowanego dostawcy.",
  "error.provider.customAgentEnvInvalid":
    "Nazwa zmiennej może zawierać litery, cyfry lub `_` i nie może zaczynać się od cyfry. Użyj każdej nazwy raz, maksymalnie 16 nazw.",
  "error.provider.customAgentUsagePromptInvalid":
    "Polecenie użycia musi być jednym wierszem o długości maksymalnie 256 znaków.",
  "error.provider.customAgentCommandInvalid":
    "Polecenie musi być pełną ścieżką, ścieżką zaczynającą się od ~/ albo nazwą polecenia bez spacji.",
  "error.provider.customAgentArgsInvalid":
    "Argument nie może zawierać podziału wiersza. Użyj maksymalnie 32 argumentów.",
  "error.provider.customAgentWindowsScript":
    "Polecenie .cmd lub .bat może mieć w argumentach tylko litery, cyfry i - _ . , : = @ + / \\.",
  "error.provider.customAgentNotFound": "OpenBot nie może znaleźć {command}. Wpisz pełną ścieżkę polecenia.",
  "error.provider.customAgentCheckTimedOut": "Agent nie odpowiedział w ciągu 20 sekund.",
  "error.provider.customAgentCheckStopped": "Agent zatrzymał się, zanim odpowiedział.",
  "error.provider.customAgentProtocolVersion": "Agent używa ACP w wersji {version}. OpenBot używa wersji 1.",
  "error.provider.customAgentCheckFailed": "Agent nie odpowiedział jak agent ACP.",
  "error.provider.customAgentRemoveBusy":
    "Zaczekaj na zakończenie aktywnej tury i kolejki, zanim usuniesz tego własnego agenta.",
  "error.provider.customAgentNone": "Nie zapisano żadnego własnego agenta.",
  "error.provider.customAgentMissing": "Ten własny agent nie jest już zapisany. Wybierz inny model.",
  "error.provider.customAgentSignIn": "Zaloguj się własnym poleceniem agenta, a potem spróbuj ponownie.",
  "error.provider.customAgentsReadOnly":
    "Zapisanych własnych agentów zapisała nowsza wersja OpenBot albo nie można odczytać pliku. Zaktualizuj OpenBot, aby ich zmienić.",
  "error.provider.customAgentNoSecureStorage":
    "Ten komputer nie ma bezpiecznego magazynu, więc nie można zapisać wartości środowiskowych. Usuń je i spróbuj ponownie.",
  "error.provider.customAgentNotSaved": "Ten własny agent nie jest zapisany. Odśwież listę i spróbuj ponownie.",
  "error.provider.customAgentWorkspaceOnly":
    "{reason}. Blokuje to tryb „Tylko obszar roboczy”. Wybierz „Pełny dostęp”.",
  "error.provider.customAgentModelsNotListed": "{agent} nie podał listy swoich modeli. {reason}",
  "error.provider.customAgentTooMany": "Możesz zapisać maksymalnie {count} własnych agentów.",
  "error.provider.customAgentEnvValueMissing": "Wpisz wartość dla {name}.",
  "error.provider.off": "Dostawca {provider} jest wyłączony w OpenBot. Najpierw włącz go w ustawieniach dostawców.",
  "error.provider.inUse": "Agent używa dostawcy {provider}. Zmień jego model, zanim wyłączysz tego dostawcę.",
  "error.provider.useBusy": "Zaczekaj na zakończenie sprawdzania dostawcy lub logowania, a potem spróbuj ponownie.",
  "error.provider.useSettingsReadOnly":
    "Nie można odczytać zapisanych ustawień dostawców. Zaktualizuj OpenBot, zanim je zmienisz.",
  "error.provider.useChangeFailed": "Nie udało się zmienić ustawienia dostawcy.",
  "error.provider.accountsUnsupported": "{provider} obsługuje tylko jedno konto.",
  "error.provider.accountPoolUnsupported":
    "{provider} nie może rozdzielać agentów między konta. Wybierz konto każdego agenta.",
  "error.provider.accountNeedsConnection": "Połącz {provider}, zanim dodasz kolejne konto.",
  "error.provider.usageResetUnsupported": "{provider} nie może resetować limitów użycia.",
  "error.provider.signOutUnsupported": "OpenBot nie może odłączyć logowania {provider}.",
  "error.provider.usageResetNotConnected":
    "Zaloguj się ponownie do tego konta {provider}, zanim zresetujesz jego użycie.",
  "error.provider.accountLimit": "Maksymalna liczba kont dla {provider} to {limit}.",
  "error.provider.accountNotFound": "Tego konta {provider} nie ma na tym komputerze. Odśwież i spróbuj ponownie.",
  "error.provider.accountAlreadyAdded": "To konto {provider} jest już połączone.",
  "error.provider.accountAlreadyAddedFromBrowser":
    "Google zalogował konto {provider}, które jest już połączone. Google używa konta zalogowanego w przeglądarce. Aby dodać inne konto, wybierz Dodaj konto kodem, a potem wybierz konto na stronie Google.",
  "error.provider.accountDefault": "Nie można usunąć pierwszego konta {provider}.",
  "error.provider.accountUsesKey":
    "To konto {provider} używa zapisanego klucza API i nie ma logowania. Zmień klucz w Ustawienia serwera → Dostawcy.",
  "error.provider.accountNeedsKey":
    "Nowe konto {provider} wymaga klucza API. Zaktualizuj OpenBot na tym urządzeniu, a potem dodaj konto ponownie.",
  "error.provider.accountKeyRefused": "{provider} nie przyjął tego klucza API. Sprawdź klucz i spróbuj ponownie.",
  "error.provider.accountKeyUnreachable":
    "OpenBot nie mógł połączyć się z {provider}, aby sprawdzić klucz API. Sprawdź połączenie z internetem i spróbuj ponownie.",
  "error.provider.accountKeySignedOut":
    "{provider} nie przyjmuje już klucza API tego konta. Podaj nowy klucz dla konta.",
  "error.provider.accountInUse": "Agent korzystający z tego konta pracuje. Spróbuj ponownie, gdy agent się zatrzyma.",
  "error.provider.accountsReadOnly":
    "Nie można odczytać zapisanych kont dostawców. Zaktualizuj OpenBot, zanim je zmienisz.",
  "error.provider.accountSignedOut": "To konto {provider} jest wylogowane. Zaloguj się ponownie.",
  "error.provider.sessionSettingUnavailable": "To ustawienie nie jest dostępne w bieżącej sesji dostawcy.",
  "error.provider.sessionSettingInvalid": "Ta wartość nie jest dostępna dla tego ustawienia.",
  "error.provider.sessionSettingsBusy": "Zaczekaj na zakończenie bieżącej tury, zanim zmienisz ustawienie sesji.",
  "error.provider.sessionSettingsTimedOut": "Sesja agenta nie odpowiedziała na czas. Spróbuj ponownie.",
  "error.provider.piOutdated":
    "Pi {version} jest za stary. Zainstaluj Pi 1.1.0 lub nowszy, aby mieć natywną obsługę RPC i MCP.",
  "error.provider.nativeMissing": "{provider} CLI nie jest zainstalowany. Pobierz go w Ustawieniach.",
  "error.provider.nativeNotStarted":
    "OpenBot znalazł zainstalowany przez Ciebie {provider}, ale nie uruchomił się. Zaktualizuj lub zainstaluj ponownie {provider}, a potem spróbuj jeszcze raz.",
  "error.provider.nativeManagedNotStarted":
    "{provider} nie uruchomił się na komputerze, na którym działa ten serwer. Uruchom ponownie OpenBot na tym komputerze. Jeśli nadal się nie uruchamia, wybierz Pomoc > Zgłoś problem.",
  "error.provider.nativeVersionUnreadable": "Nie udało się odczytać wersji {provider} CLI.",
  "error.provider.piSessionBusy": "Zaczekaj na zakończenie bieżącej tury Pi.",
  "error.provider.acpSessionBusy": "{provider} wciąż kończy zatrzymaną turę. Spróbuj ponownie za chwilę.",
  "error.provider.acpSettingsConflict":
    "{provider} zmienił ten czat, gdy OpenBot stosował jego ustawienia. Spróbuj ponownie.",
  "error.provider.acpSessionStale":
    "{provider} nie może wczytać najnowszej wersji tego czatu. Wyślij wiadomość ponownie.",
  "error.provider.acpModelNotOffered":
    "{provider} nie oferuje teraz modelu {model}. Wybierz inny model dla tego agenta i spróbuj ponownie.",
  "error.provider.piStopped": "Pi nie działa. Połącz Pi i spróbuj ponownie.",
  "error.provider.piStartTimeout":
    "Uruchamianie {provider} trwało zbyt długo. Uruchom ponownie {provider}, aby spróbować jeszcze raz.",
  "error.provider.piSessionMissing": "Plik sesji Pi nie jest dostępny na tym komputerze.",
  "error.provider.piResumeCancelled": "Pi anulował wznowienie sesji. Spróbuj ponownie.",
  "error.provider.piSessionIdentity": "Pi zwrócił inną sesję. Zapisana sesja nie została zastąpiona.",
  "error.provider.piExtensionFailed":
    "Pi zatrzymał się, ponieważ nie mógł wczytać rozszerzenia. Usuń lub zaktualizuj to rozszerzenie, a następnie spróbuj ponownie. {detail}",
  "error.provider.piThreadStopped":
    "Pi nieoczekiwanie zatrzymał się przed zakończeniem tej tury. Wyślij wiadomość, aby kontynuować.",
  "error.provider.piModelInvalid": "Wybierz model Pi, który zawiera nazwę dostawcy.",
  "error.provider.piToolInvalid": "Narzędzie zwróciło nieprawidłowy wynik.",
  "error.provider.piSignIn": "Użyj /login w Pi na komputerze hosta. Zamknij Pi po zakończeniu logowania.",
  "error.provider.museBusy": "Sesja Muse jest zajęta.",
  "error.provider.museStopped": "Klient Muse nie działa.",
  "error.provider.museUnexpectedProvider": "Muse zwrócił nieoczekiwanego dostawcę modelu.",
  "error.provider.museNoActiveTurn": "Muse nie ma aktywnej tury, którą można pokierować.",
  "error.provider.museInvalidProtocol": "Muse zwrócił nieprawidłową odpowiedź protokołu.",
  "error.provider.museNotStarted": "Muse się nie uruchomił.",
  "error.provider.museNativeWindows": "Muse wymaga natywnego pliku wykonywalnego w systemie Windows.",
  "error.provider.museStartTimeout": "Upłynął limit czasu inicjalizacji Muse.",
  "error.provider.museStartStopped": "Muse zatrzymał się podczas inicjalizacji.",
  "error.provider.museProtocolVersion": "Nieobsługiwana wersja protokołu Muse.",
  "error.provider.museHistoryRequired": "Muse musi zachowywać historię sesji.",
  "error.provider.museRequestUnsupported": "Nieobsługiwane żądanie serwera Muse.",
  "error.provider.museConnectionFailed":
    "Połączenie z Muse nie powiodło się. Wznów rozmowę, aby odzyskać jej zapisaną historię.",
  "error.provider.museChatStopped": "Muse zatrzymał się podczas tej odpowiedzi. Wyślij wiadomość ponownie.",
  "error.provider.museUnknownSession": "Nieznana sesja Muse.",
  "error.provider.museInvalidToolResult": "Nieprawidłowy wynik narzędzia OpenBot.",
  "error.provider.museMcpRequired": "Muse musi obsługiwać serwery MCP sesji.",
  "error.provider.museSessionMismatch": "Muse zwrócił inną sesję.",
  "error.provider.museCompactRejected": "Muse nie przyjął kompaktowania.",
  "error.provider.museTurnMismatch": "Muse zwrócił inną turę.",
  "error.provider.museHistoryMismatch": "Historia Muse obejmuje różne sesje.",
  "error.provider.museRecoveryFailed": "Muse nie może odzyskać brakujących zdarzeń.",
  "error.provider.museHistoryStalled": "Kursor historii Muse nie przesunął się.",
  "error.provider.museApprovalUnavailable": "Muse nie zaoferował tej odpowiedzi zatwierdzenia.",
  "error.provider.museHistoryOwner": "Historia Muse należy do innej sesji.",
  "error.provider.museHistoryMissing": "Muse nie zwrócił historii sesji.",
  "error.provider.museEmptyInput": "Muse potrzebuje tekstu lub obrazu.",
  "error.provider.museMethodUnsupported": "Muse nie obsługuje {method}.",
  "error.provider.museTurnFailed": "Tura Muse nie powiodła się.",
  "error.provider.museModelUnavailable":
    "Muse nie może użyć tego modelu. Muse może być niedostępny w kraju, w którym działa ten agent, albo to konto nie ma dostępu do modelu. Wybierz inny model i spróbuj ponownie.\n{detail}",
  "error.provider.museSavedKeyFailed":
    "Muse nie mógł ukończyć tego żądania. Muse używa zapisanego klucza Meta API, a nie Twojego logowania. Zastąp klucz lub usuń go w Ustawieniach, aby używać logowania.\n{detail}",
  "error.provider.museProfileUnsupported":
    "Muse nie może wygenerować profilu bez dostępu do zewnętrznych narzędzi. Wygeneruj profil innym dostawcą, a potem wybierz Muse dla agenta.",
  "error.provider.museAuthUnverified":
    "Uwierzytelnienie Muse nie jest zweryfikowane. Połącz się na komputerze hosta lub ustaw klucz API Meta.",
  "error.provider.museSignIn": "Zaloguj się do Muse na komputerze hosta, aby kontynuować.",
  "error.provider.inceptionSignIn": "Dodaj klucz API Inception, aby kontynuować.",
  "error.provider.deepseekSignIn": "Dodaj klucz API DeepSeek, aby kontynuować.",
  "error.provider.openrouterKeyLimit":
    "To żądanie przekracza limit wydatków zapisanego klucza API OpenRouter. Sprawdź limit na stronie Keys w OpenRouter.",
  "error.provider.openrouterInFlightBudget":
    "Aktywne żądania osiągnęły tymczasowy limit wydatków w OpenRouter. Poczekaj chwilę i spróbuj ponownie.",
  "error.provider.openrouterCreditLimit":
    "OpenRouter odrzucił to żądanie. W OpenRouter sprawdź limit klucza API w sekcji Keys i saldo w sekcji Credits. Możesz też wypróbować tańszy model.",
  "error.provider.openrouterSignIn": "Dodaj klucz API OpenRouter, aby kontynuować.",
  "error.provider.terminalLoginFailed":
    "Nie można otworzyć terminala logowania. Otwórz CLI dostawcy na tym hoście, zaloguj się tam, a potem odśwież dostawców.",
  "error.provider.nativeArchiveInvalid": "Pobrany plik dostawcy nie zawiera prawidłowej instalacji.",
  "error.provider.nativeChecksum": "Instalacja dostawcy nie przeszła kontroli integralności.",
  "error.provider.registryUnavailable": "Rejestr ACP nie jest dostępny. Spróbuj ponownie.",
  "error.provider.registryInvalid": "Rejestr ACP zwrócił nieprawidłowe dane.",
  "error.provider.registryMissing": "Tego agenta nie ma w rejestrze ACP.",
  "error.provider.registryBusy": "Instalacja tego agenta już trwa.",
  "error.provider.registryCancelled": "Instalacja agenta została anulowana.",
  "error.provider.registryPrerequisite": "Zainstaluj {tool} na hoście, zanim zainstalujesz tego agenta.",
  "error.provider.registryBindingChanged": "Własny agent zmienił się podczas instalacji. Spróbuj ponownie.",
  "error.provider.registryInstallFailed":
    "Instalacja agenta nie powiodła się. Poprzednia instalacja pozostała bez zmian.",
  "error.provider.hermesInstallFailed":
    "Nie udało się zainstalować Hermes Agent. Spróbuj ponownie albo użyj przewodnika instalacji.",
  "error.provider.hermesNeedsGitCurl": "Hermes Agent wymaga git i curl. Zainstaluj je, a potem spróbuj ponownie.",
  "error.provider.registryRemoveBusy":
    "Zaczekaj na zakończenie instalacji agenta i aktywnej pracy ACP, zanim go usuniesz.",
} as const satisfies PartialTranslation<typeof source>;

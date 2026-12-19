import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/provider";

export const messages = {
  "error.provider.mcpConfig":
    "OpenBot konnte die MCP-Server nicht in der Codex-Konfiguration registrieren. Prüfe, ob deine Codex-Datei config.toml gültig und beschreibbar ist, und starte OpenBot neu.",
  "error.provider.computerUseConfig":
    "OpenBot konnte die Computersteuerung nicht in der Codex-Konfiguration registrieren. Prüfe, ob deine Codex-Datei config.toml gültig und beschreibbar ist, und starte OpenBot neu. Du kannst die Computersteuerung in den Agenteneinstellungen ausschalten, um ohne sie fortzufahren.",
  "error.provider.codexUnresponsive": "Codex hat nicht mehr geantwortet, daher hat OpenBot den Prozess beendet.",
  "error.provider.acpUnresponsive":
    "{provider} hat nicht rechtzeitig geantwortet, daher hat OpenBot den Prozess beendet.",
  "error.provider.acpSignInLost":
    "{provider} hat seine Anmeldung verloren, daher hat OpenBot den Prozess beendet. Sende deine Nachricht erneut.",
  "error.provider.acpRefusedUntilRestart":
    "{provider} hat eine Nachricht abgelehnt, daher hat OpenBot den Prozess beendet. Sende deine Nachricht erneut.",
  "error.provider.acpServerLost": "{provider} hat die Verbindung verloren. Sende deine Nachricht erneut.",
  "error.provider.acpServerLostEnded": "{provider} hat die Verbindung verloren, daher hat OpenBot den Prozess beendet.",
  "error.provider.acpSettingsTimedOut": "{provider} hat nicht rechtzeitig geantwortet. Versuche es gleich noch einmal.",
  "error.provider.acpPlanUsedUp":
    "{provider} meldet, dass dein Tarif aufgebraucht ist. Wähle ein anderes Modell oder wechsle zu einem höheren {provider}-Tarif.",
  "error.provider.acpMcpNotLoaded":
    "{provider} hat die OpenBot-Tools nicht geladen, daher kann dieser Agent sie nicht nutzen und seine Teammitglieder nicht erreichen. Eine Team-Richtlinie von {provider} kann lokale MCP-Server blockieren. Bitte deinen Team-Admin, sie zu erlauben, und versuche es dann erneut.",
  "error.provider.acpToolsNotLoaded":
    "{provider} hat diese Nachricht ohne die OpenBot-Tools ausgeführt. Der Agent konnte daher seine Teammitglieder nicht erreichen, den Browser nicht nutzen und keine Dateien anhängen. Versuche es erneut.",
  "error.provider.acpOwnMcpServerFailed":
    "{provider} konnte den MCP-Server {name} nicht starten, daher wurde die Antwort beendet. Dieser Server ist in deinen eigenen {provider}-Einstellungen, nicht in OpenBot. Entferne oder repariere ihn dort und starte dann einen neuen Chat.",
  "error.provider.endpointsReadOnly":
    "Die gespeicherten Endpunkte wurden mit einer neueren OpenBot-Version geschrieben oder die Datei kann nicht gelesen werden. Aktualisiere OpenBot, um sie zu ändern.",
  "error.provider.endpointNoSecureStorage":
    "Dieser Computer hat keinen sicheren Speicher. Ein API-Schlüssel oder Header kann daher nicht gespeichert werden. Entferne sie oder verwende einen Endpunkt ohne Zugangsdaten.",
  "error.provider.endpointDuplicate":
    "Ein Endpunkt mit dieser Anbieter-ID ist bereits gespeichert. Entferne ihn zuerst oder verwende eine andere ID.",
  "error.provider.endpointNotSaved":
    "Dieser Endpunkt ist nicht gespeichert. Aktualisiere die Liste und versuche es erneut.",
  "error.provider.endpointKeyForNewAddress":
    "Die Adresse hat einen neuen Host oder Port. Gib den API-Schlüssel und die Header erneut ein, damit die gespeicherten Daten nicht dorthin gesendet werden.",
  "error.provider.endpointSecretUnreadable":
    "Dieser Computer kann den gespeicherten API-Schlüssel und die Header nicht lesen. Gib sie erneut ein, damit keine Daten verloren gehen.",
  "error.provider.discoveryTimeout": "{host} hat nicht rechtzeitig geantwortet.",
  "error.provider.discoveryUnreachable": "OpenBot konnte keine Verbindung zu {host} herstellen.",
  "error.provider.discoveryRedirect": "{host} hat eine Weiterleitung gesendet. Gib die endgültige Serveradresse ein.",
  "error.provider.discoveryRefused": "{host} hat die Anfrage abgelehnt. Prüfe den API-Schlüssel und die Header.",
  "error.provider.discoveryHttp": "{host} hat mit HTTP {status} geantwortet.",
  "error.provider.discoveryTooLarge": "Die Modellliste von {host} ist zu groß.",
  "error.provider.discoveryInvalid": "{host} hat keine mit OpenAI kompatible Modellliste gesendet.",
  "error.provider.detectionSettingsReadOnly":
    "Die Erkennungseinstellungen wurden mit einer neueren OpenBot-Version geschrieben oder die Datei kann nicht gelesen werden. Aktualisiere OpenBot, um sie zu ändern.",
  "error.provider.detectionEntryInvalid":
    "Eine Adresse muss eine http://- oder https://-URL ohne Passwort sein. Ein Ordner muss ein absoluter Pfad sein.",
  "error.provider.detectionEntriesTooMany": "Es gibt zu viele Adressen oder Ordner.",
  "error.provider.credentialFileUnreadable": "Die Zugangsdaten-Datei des Anbieters ist nicht lesbar.",
  "error.provider.credentialFileTooLarge": "Die Zugangsdaten-Datei des Anbieters ist zu groß.",
  "error.provider.environmentNameInvalid":
    "{name} ist kein gültiger Variablenname. Verwende Buchstaben, Ziffern und _, und beginne nicht mit einer Ziffer.",
  "error.provider.environmentNameReserved": "OpenBot setzt {name} für diesen Anbieter. Entferne diese Variable.",
  "error.provider.environmentNameDuplicate": "{name} steht mehr als einmal in der Liste.",
  "error.provider.environmentValueTooLong": "Der Wert von {name} ist zu lang.",
  "error.provider.environmentTooMany": "Ein Anbieter kann höchstens {limit} Variablen haben.",
  "error.provider.environmentSecretsTooLarge":
    "Die vertraulichen Werte sind zusammen zu lang. Speichere kürzere oder weniger Werte.",
  "error.provider.archiveSpecialFile": "Das Laufzeitarchiv enthält einen Link oder eine spezielle Datei.",
  "error.provider.archiveUnsafePath": "Das Laufzeitarchiv enthält einen unsicheren Pfad.",
  "error.provider.runtimeSpecialFile": "Die Laufzeit enthält einen Link oder eine spezielle Datei.",
  "error.provider.codexArchivePath": "Das Codex-Archiv hat einen unerwarteten Pfad.",
  "error.provider.codexVersionUnexpected": "Unerwartete Version der Codex-Laufzeit.",
  "error.provider.claudeArchivePath": "Das Claude-Archiv hat einen unerwarteten Pfad.",
  "error.provider.claudePackageMismatch": "Das Claude-Paket stimmt nicht mit dem Laufzeitkatalog überein.",
  "error.provider.claudeChecksum": "Die Prüfsumme der Claude-Laufzeit stimmt nicht überein.",
  "error.provider.claudeLicenseChecksum": "Die Prüfsumme der Claude-Lizenz stimmt nicht überein.",
  "error.provider.opencodeArchivePath": "Das OpenCode-Archiv hat einen unerwarteten Pfad.",
  "error.provider.opencodePackageMismatch": "Das OpenCode-Paket stimmt nicht mit dem Laufzeitkatalog überein.",
  "error.provider.opencodeChecksum": "Die Prüfsumme der OpenCode-Laufzeit stimmt nicht überein.",
  "error.provider.opencodeLicenseChecksum": "Die Prüfsumme der OpenCode-Lizenz stimmt nicht überein.",
  "error.provider.grokChecksum": "Die Prüfsumme der Grok-Laufzeit stimmt nicht überein.",
  "error.provider.grokLicenseChecksum": "Die Prüfsumme der Grok-Lizenz stimmt nicht überein.",
  "error.provider.grokNoticesChecksum": "Die Prüfsumme der Grok-Hinweise stimmt nicht überein.",
  "error.provider.bunArchivePath": "Das Bun-Archiv hat einen unerwarteten Pfad.",
  "error.provider.bunPackageMismatch": "Das Bun-Paket stimmt nicht mit dem Laufzeitkatalog überein.",
  "error.provider.bunChecksum": "Die Prüfsumme der Bun-Laufzeit stimmt nicht überein.",
  "error.provider.bunLicenseChecksum": "Die Prüfsumme der Bun-Lizenz stimmt nicht überein.",
  "error.provider.bunxDamaged": "Das Ausführungsprogramm des Bun-Paketmanagers fehlt oder ist beschädigt.",
  "error.provider.releaseSourcesUnreachable":
    "OpenBot konnte die Versionsquellen des Anbieters nicht erreichen. Prüfe die Verbindung und versuche es erneut.",
  "error.provider.runtimesUnsupported": "Anbieterlaufzeiten sind auf dieser Plattform nicht verfügbar.",
  "error.provider.closing": "OpenBot wird geschlossen.",
  "error.provider.removeWhileOn": "Schalte den Anbieter aus, bevor du seinen Download entfernst.",
  "error.provider.removeWhileDownloading": "Warte, bis der Download fertig ist, und entferne ihn dann.",
  "error.provider.removeIncomplete": "Ein Programm verwendet Dateien dieser CLI. Schließe es und versuche es erneut.",
  "error.provider.removeDownloadsFailed": "Die CLI-Downloads von {providers} konnten nicht entfernt werden.",
  "error.provider.cliOverride": "Entferne den ausdrücklich festgelegten CLI-Pfad, bevor du in OpenBot aktualisierst.",
  "error.provider.runtimeUpdateIncomplete": "Die Laufzeitaktualisierung wurde nicht abgeschlossen.",
  "error.provider.downloadHttp": "Der Laufzeitdownload ist mit HTTP {status} fehlgeschlagen.",
  "error.provider.downloadNoData": "Der Laufzeitdownload hat keine Daten zurückgegeben.",
  "error.provider.downloadStalled":
    "Der Download wurde angehalten, weil eine Minute lang keine Daten ankamen. Prüfe die Internetverbindung und versuche es dann erneut.",
  "error.provider.downloadUnreachable":
    "OpenBot konnte eine Laufzeitdatei nicht herunterladen. Prüfe die Internetverbindung und versuche es dann erneut.",
  "error.provider.downloadSize": "Der Laufzeitdownload hat eine unerwartete Größe.",
  "error.provider.downloadIntegrity": "Der Laufzeitdownload hat die Integritätsprüfung nicht bestanden.",
  "error.provider.runtimeReplacing":
    "Die Laufzeit konnte nicht installiert werden, da eine andere Instanz sie ersetzt.",
  "error.provider.runtimeFilesInUse":
    "Die Laufzeit konnte nicht installiert werden, da ein anderes Programm ihre Dateien geöffnet hat. Schließe es und versuche es erneut.",
  "error.provider.runtimeInstallFailed":
    "Der Download ist abgeschlossen, aber OpenBot konnte die Dateien nicht installieren. Antivirensoftware oder ein anderes Programm kann sie blockieren. Versuche es erneut.",
  "error.provider.runtimeSetupFailed": "OpenBot konnte die Einrichtung nicht abschließen. Versuche es erneut.",
  "error.provider.metadataHttp": "Der Download der Laufzeitmetadaten ist mit HTTP {status} fehlgeschlagen.",
  "error.provider.metadataIntegrity": "Die Laufzeitmetadaten haben die Integritätsprüfung nicht bestanden.",
  "error.provider.diskSpace": "Für diesen Anbieter ist nicht genug freier Speicherplatz vorhanden.",
  "error.provider.unexpectedVersion": "Die Anbieterlaufzeit hat eine unerwartete Version zurückgegeben.",
  "error.provider.metadataNoData": "Der Download der Laufzeitmetadaten hat keine Daten zurückgegeben.",
  "error.provider.metadataTooLarge": "Die Laufzeitmetadaten sind zu groß.",
  "error.provider.requestFailed": "OpenBot konnte {url} nicht herunterladen. {reason}",
  "error.provider.installRecordMismatch": "Der Installationseintrag der Laufzeit stimmt nicht überein.",
  "error.provider.runtimeChecksum": "Die Prüfsumme der Anbieterlaufzeit stimmt nicht überein.",
  "error.provider.codexReleaseShape": "Die Codex-Version hat eine unerwartete Struktur.",
  "error.provider.codexReleaseNoDownload": "Die Codex-Version hat keinen überprüfbaren Download für diesen Computer.",
  "error.provider.claudeReleaseShape": "Die Claude-Version hat eine unerwartete Struktur.",
  "error.provider.grokReleaseVersion": "Die Grok-Veröffentlichung hat eine unerwartete Version.",
  "error.provider.blockedListShape": "Die Liste gesperrter Versionen hat eine unerwartete Struktur.",
  "error.provider.releaseNoDownload": "Die Version von {name} hat keinen überprüfbaren Download.",
  "error.provider.releaseSizeUnknown": "Die Größe des Versionsdownloads ist unbekannt.",
  "error.provider.releaseMetadataNotObject": "Die Versionsmetadaten sind kein JSON-Objekt.",
  "error.provider.releaseCheckHttp": "Die Versionsprüfung ist mit HTTP {status} fehlgeschlagen.",
  "error.provider.releaseMetadataTooLarge": "Die Versionsmetadaten sind zu groß.",
  "error.provider.idInvalid": "Eine Anbieter-ID darf nur Kleinbuchstaben, Ziffern, `-` oder `_` enthalten.",
  "error.provider.baseUrlInvalid": "Die Basis-URL ist keine URL.",
  "error.provider.baseUrlProtocol": "Die Basis-URL muss mit http:// oder https:// beginnen.",
  "error.provider.baseUrlCredentials":
    "Die Basis-URL darf keinen Benutzernamen und kein Passwort enthalten. Setze die Zugangsdaten in einen Header.",
  "error.provider.modelsRequired": "Mindestens ein Modell ist erforderlich.",
  "error.provider.modelsTooMany": "Es gibt zu viele Modelle.",
  "error.provider.modelIdCharacter": "Eine Modell-ID enthält ein unzulässiges Zeichen.",
  "error.provider.modelIdDuplicate": "Zwei Modelle haben dieselbe ID.",
  "error.provider.contextWindowInvalid":
    "Das Kontextfenster eines Modells muss eine ganze Zahl von Tokens zwischen {min} und {max} sein.",
  "error.provider.maxOutputInvalid":
    "Die maximale Ausgabe eines Modells muss eine ganze Zahl von Tokens zwischen {min} und {max} sein.",
  "error.provider.maxOutputAboveWindow":
    "Die maximale Ausgabe eines Modells muss kleiner als sein Kontextfenster sein.",
  "error.provider.reasoningEffortsInvalid": "Der Denkaufwand eines Modells ist ungültig.",
  "error.provider.inputsInvalid": "Die Eingabearten eines Modells sind ungültig.",
  "error.provider.headersTooMany": "Es gibt zu viele Header.",
  "error.provider.headerNameCharacter": "Ein Headername enthält ein Zeichen, das HTTP nicht erlaubt.",
  "error.provider.headerNameTooLong": "Ein Headername ist zu lang.",
  "error.provider.headerNameDuplicate": "Zwei Header haben denselben Namen.",
  "error.provider.headerValueInvalid": "Ein Headerwert fehlt oder ist zu lang.",
  "error.provider.headerValueMissing": "Gib einen Wert für den Header {name} ein.",
  "error.provider.apiKeyTooLong": "Der API-Schlüssel ist zu lang.",
  "error.provider.localOnly": "Anbieter können nur auf dem Computer geändert werden, auf dem die Agenten laufen.",
  "error.provider.keyRequired": "Ein Anbieterschlüssel ist erforderlich.",
  "error.provider.keyTooLong": "Der Anbieterschlüssel ist zu lang.",
  "error.provider.keyInvalidCharacters":
    "Der Anbieterschlüssel enthält ein Leerzeichen oder ein Zeichen, das in einem Schlüssel nicht vorkommen kann.",
  "error.provider.noModel": "Der gewählte Anbieter hat kein verfügbares Modell.",
  "error.provider.noModelNamed": "{provider} hat kein verfügbares Modell.",
  "error.provider.acpModelsNotLoaded": "{provider} konnte seine Modelle nicht laden. Sende deine Nachricht erneut.",
  "error.provider.acpNoModels": "Die ACP CLI hat keine ACP-Modelle gemeldet. OpenBot wird kein Ersatzmodell erraten.",
  "error.provider.endpointRemoveBusy":
    "Warte, bis der aktive Durchlauf und die Warteschlange abgeschlossen sind, bevor du diesen Endpunkt entfernst.",
  "error.provider.codexOutdated": "Codex CLI {version} ist zu alt. OpenBot benötigt 0.156.0 oder neuer.",
  "error.provider.codexNotStarted": "Codex CLI wurde gefunden, konnte aber nicht gestartet werden.",
  "error.provider.codexNotStartedHint":
    "Codex CLI wurde gefunden, konnte aber nicht gestartet werden. Führe `codex --version` in einem neuen Terminal aus.",
  "error.provider.codexManagedNotStarted":
    "ChatGPT wurde heruntergeladen, konnte aber nicht gestartet werden. Lade es in OpenBot erneut herunter.",
  "error.provider.codexMissing": "ChatGPT wurde nicht heruntergeladen. Lade es in OpenBot herunter, um fortzufahren.",
  "error.provider.claudeOutdated": "Claude Code {version} ist zu alt. OpenBot benötigt 2.1.232 oder neuer.",
  "error.provider.claudeNotStarted": "Claude CLI wurde gefunden, konnte aber nicht gestartet werden.",
  "error.provider.claudeNotStartedHint":
    "Claude CLI wurde gefunden, konnte aber nicht gestartet werden. Führe `claude --version` in einem neuen Terminal aus.",
  "error.provider.claudeManagedNotStarted":
    "Claude wurde heruntergeladen, konnte aber nicht gestartet werden. Lade es in OpenBot erneut herunter.",
  "error.provider.claudeMissing": "Claude wurde nicht heruntergeladen. Lade es in OpenBot herunter, um fortzufahren.",
  "error.provider.grokOutdated": "Grok CLI {version} ist zu alt. OpenBot benötigt 1.0.5 oder neuer.",
  "error.provider.grokNotStarted": "Grok CLI wurde gefunden, konnte aber nicht gestartet werden.",
  "error.provider.grokNotStartedHint":
    "Grok CLI wurde gefunden, konnte aber nicht gestartet werden. Führe `grok --version` in einem neuen Terminal aus.",
  "error.provider.grokMissing": "Grok wurde nicht heruntergeladen. Lade es in OpenBot herunter, um fortzufahren.",
  "error.provider.opencodeNotStarted":
    "OpenCode konnte nicht starten. Führe `opencode --version` in einem Terminal aus.",
  "error.provider.opencodeMissing":
    "OpenCode wurde nicht heruntergeladen. Lade es in OpenBot herunter, um fortzufahren.",
  "error.provider.codexVersionUnreadable": "Die Version von Codex CLI konnte nicht gelesen werden.",
  "error.provider.claudeVersionUnreadable": "Die Version von Claude CLI konnte nicht gelesen werden.",
  "error.provider.grokVersionUnreadable": "Die Version von Grok CLI konnte nicht gelesen werden.",
  "error.provider.opencodeVersionUnreadable": "Die Version von OpenCode CLI konnte nicht gelesen werden.",
  "error.provider.bunVersionUnreadable": "Die Version der Bun-Laufzeit konnte nicht gelesen werden.",
  "error.provider.connectBeforeProfile": "Verbinde den gewählten Anbieter, bevor du ein Profil erstellst.",
  "error.provider.cliNotReady": "Die CLI von {provider} ist nicht bereit oder nicht angemeldet.",
  "error.provider.cliTimedOut":
    "{provider} hat nicht rechtzeitig geantwortet. Der Computer ist möglicherweise ausgelastet. OpenBot versucht es erneut.",
  "error.provider.cliTimedOutRefresh":
    "{provider} hat nicht rechtzeitig geantwortet. Der Computer ist möglicherweise ausgelastet. Aktualisiere die Anbieter, um es erneut zu versuchen.",
  "error.provider.stoppedBeforeStart":
    "{provider} wurde beendet, bevor diese Nachricht gestartet ist. Sende die Nachricht erneut.",
  "error.provider.sessionStartTimedOut":
    "{provider} hat nicht rechtzeitig einen neuen Chat geöffnet, daher ist diese Nachricht nicht gestartet. Öffne auf dem Computer, auf dem OpenBot läuft, Anbieter, wähle {provider} und klicke auf Neu starten. Versuche es dann erneut.",
  "error.provider.sessionResumeTimedOut":
    "{provider} hat diesen Chat nicht rechtzeitig geöffnet, daher ist diese Nachricht nicht gestartet. Öffne auf dem Computer, auf dem OpenBot läuft, Anbieter, wähle {provider} und klicke auf Neu starten. Versuche es dann erneut.",
  "error.provider.acpSessionOpenTimedOut":
    "{provider} hat diesen Chat nicht rechtzeitig geöffnet, daher ist diese Nachricht nicht gestartet. Sende die Nachricht erneut.",
  "error.provider.serviceUnreachable":
    "{provider} kann keine Verbindung zu seinem Dienst herstellen. Prüfe deine Internetverbindung. OpenBot versucht es erneut.",
  "error.provider.serviceUnreachableRefresh":
    "{provider} kann keine Verbindung zu seinem Dienst herstellen. Prüfe deine Internetverbindung und aktualisiere dann die Anbieter.",
  "error.provider.serviceUnreachableTryAgain":
    "{provider} kann keine Verbindung zu seinem Dienst herstellen. Prüfe deine Internetverbindung und versuche es dann erneut.",
  "error.provider.acpStartTimedOut":
    "{provider} wurde nicht innerhalb von {seconds} s fertig gestartet. Der Computer ist möglicherweise ausgelastet.",
  "error.provider.acpModelsTimedOut":
    "{provider} hat seine Modelle nicht innerhalb von {seconds} s aufgelistet. Der Computer ist möglicherweise ausgelastet.",
  "error.provider.startStopped":
    "{provider} ist mehrmals hintereinander nicht gestartet, daher versucht OpenBot es nicht mehr. Aktualisiere die Anbieter, um es erneut zu versuchen.",
  "error.provider.startPaused":
    "{provider} ist mehrmals hintereinander nicht gestartet. OpenBot versucht es mit der nächsten Nachricht oder Routine erneut. Aktualisiere die Anbieter, um es jetzt zu versuchen.",
  "error.provider.tempDiskSpace":
    "{provider} braucht zum Starten mindestens 1 GB freien Speicherplatz. Gib Speicherplatz frei und aktualisiere dann die Anbieter.",
  "error.provider.noCodeSignIn": "Bei {provider} ist keine Anmeldung mit einem Code möglich.",
  "error.provider.codeLoginNoLink": "Der Anbieter hat keinen Anmeldelink angezeigt. Versuche es erneut.",
  "error.provider.hostSignInEnded": "Die Anmeldung bei {provider} wurde nicht abgeschlossen. Versuche es erneut.",
  "error.provider.codeLoginNotWaiting": "Keine Anmeldung wartet auf einen Code. Starte die Anmeldung erneut.",
  "error.provider.codeLoginBadCode": "Füge den Code ein, den die Anmeldeseite anzeigt.",
  "error.provider.codeLoginRefused": "Der Anbieter hat den Code nicht akzeptiert. Starte die Anmeldung erneut.",
  "error.provider.codeLoginUnsupported":
    "Dieser Server unterstützt keine Anmeldung mit einem eingefügten Code. Melde dich im Browser auf dem Servercomputer an.",
  "error.provider.claudeLoginNotSaved":
    "Claude konnte die Anmeldung auf dem Mac nicht speichern. Starte den Mac, auf dem OpenBot läuft, neu und verbinde Claude dann erneut.",
  "error.provider.cliBusyRetry":
    "Die CLI von {provider} bearbeitet einen Durchlauf. Warte auf den Abschluss und versuche es erneut.",
  "error.provider.cliSigningIn":
    "Die CLI von {provider} meldet sich an. Beende die Anmeldung oder brich sie ab und aktualisiere dann.",
  "error.provider.cliBusyUpdate":
    "Die CLI von {provider} bearbeitet einen Durchlauf. Warte auf den Abschluss und aktualisiere dann.",
  "error.provider.cliSelectFailed": "OpenBot konnte die installierte verwaltete CLI nicht auswählen.",
  "error.provider.noAuthenticatedAccount": "{provider} hat kein authentifiziertes Konto zurückgegeben.",
  "error.provider.codexModelProvider":
    "Codex verwendet auf diesem Computer einen anderen Modellanbieter, und dieser Anbieter verwendet keine ChatGPT-Anmeldung und keinen OpenAI-API-Schlüssel. ChatGPT-Agenten können diesen Anbieter jetzt verwenden. Um dein ChatGPT-Konto zu verwenden, stelle den Modellanbieter von Codex wieder auf OpenAI.",
  "error.provider.signInExpired":
    "Deine Anmeldung bei {provider} ist abgelaufen. Melde dich erneut an, um fortzufahren.",
  "error.provider.cliActivateFailed": "OpenBot konnte die verwaltete CLI nicht aktivieren.",
  "error.provider.noMainlandChinaSignIn": "{provider} hat keine Anmeldung für Festlandchina.",
  "error.provider.cliNewVersionNotStarted": "Die neue Version ist nicht gestartet.",
  "error.provider.cliBusyReconnect":
    "Die CLI von {provider} bearbeitet einen Durchlauf. Warte auf den Abschluss und verbinde sie dann erneut.",
  "error.provider.cliBusySignOut":
    "Die {provider}-CLI arbeitet an einem Zug. Warte, bis er fertig ist, und trenne dann.",
  "error.provider.opencodeCredentialsRejected":
    "Der Modellanbieter hat den API-Schlüssel abgelehnt. Korrigiere den OpenCode-Schlüssel in den Einstellungen oder den Anbieterschlüssel mit `opencode auth login`. Versuche es dann erneut oder wähle ein anderes Modell.\n{detail}",
  "error.provider.opencodeAuthRequired":
    "OpenCode hat keine Anmeldung für den Modellanbieter „{provider}“. Wähle ein Modell mit der Markierung „Kostenlos“ oder verbinde den Anbieter: Füge einen OpenCode-Go-Schlüssel in den OpenCode-Einstellungen ein oder führe `opencode auth login` in einem Terminal aus. Versuche es dann erneut.",
  "error.provider.opencodeAuthRequiredUnknown":
    "OpenCode hat keine Anmeldung für den Anbieter dieses Modells. Wähle ein Modell mit der Markierung „Kostenlos“ oder verbinde den Anbieter: Füge einen OpenCode-Go-Schlüssel in den OpenCode-Einstellungen ein oder führe `opencode auth login` in einem Terminal aus. Versuche es dann erneut.",
  "error.provider.opencodeProviderRefused":
    "Der Modellanbieter „{provider}“ hat die Anfrage abgelehnt. OpenCode hat einen Schlüssel für diesen Anbieter, daher kann dein Netzwerk die Ursache sein: Manche Anbieter sperren VPNs, Proxys oder einige Länder. Schalte das VPN aus oder nutze ein anderes Netzwerk und versuche es dann erneut. Wenn der Fehler bleibt, ist der Schlüssel eventuell falsch: Führe `opencode auth login` in einem Terminal aus und gib den Schlüssel erneut ein.",
  "error.provider.opencodeProviderKeyRefused":
    "Der Modellanbieter „{provider}“ hat den API-Schlüssel abgelehnt, den OpenCode für ihn hat. Führe `opencode auth login` in einem Terminal aus und gib den richtigen Schlüssel für diesen Anbieter ein. Versuche es dann erneut.",
  "error.provider.opencodeFreeModelRefused":
    "OpenCode hat dieses kostenlose Modell abgelehnt. Manche kostenlosen Modelle sind nicht in jedem Land verfügbar. Wähle ein anderes Modell mit der Markierung „Kostenlos“ oder füge einen OpenCode-Go-Schlüssel in den OpenCode-Einstellungen ein und wähle ein OpenCode-Go-Modell.",
  "error.provider.customEndpointKeyRefused":
    "Der Endpunkt „{provider}“ hat seinen API-Schlüssel oder seine Header abgelehnt. Gib sie in Servereinstellungen → Anbieter erneut ein und versuche es dann erneut.",
  "error.provider.customEndpointAccessRefused":
    "Der Endpunkt „{provider}“ hat die Anfrage abgelehnt. Sein API-Schlüssel oder seine Header können falsch sein, oder sein Konto darf dieses Modell nicht nutzen. Prüfe sie in Servereinstellungen → Anbieter oder wähle ein anderes Modell. Versuche es dann erneut.",
  "error.provider.customEndpointKeyMissing":
    "Der Endpunkt „{provider}“ braucht einen API-Schlüssel. Füge den Schlüssel in Servereinstellungen → Anbieter hinzu und versuche es dann erneut.",
  "error.provider.customEndpointEffortRefused":
    "Der Endpunkt „{provider}“ hat den Denkaufwand dieses Modells abgelehnt. Bearbeite „{provider}“ in Servereinstellungen → Anbieter. Behalte unter Denkaufwand nur die Stufen, die dieses Modell annimmt, oder wähle Kein Nachdenken. Versuche es dann erneut.",
  "error.provider.customEndpointNotFound":
    "OpenBot findet {host} nicht, die Adresse des Endpunkts „{provider}“. Prüfe seine Basis-URL in Servereinstellungen → Anbieter. Wenn die Adresse stimmt, prüfe die Netzwerkverbindung des Computers, auf dem OpenBot läuft. Versuche es dann erneut.\n{detail}",
  "error.provider.customEndpointRefused":
    "Der Endpunkt „{provider}“ unter {host} hat die Verbindung nicht angenommen oder geschlossen. Stelle sicher, dass sein Server läuft und keine Firewall und kein Proxy ihn blockiert. Versuche es dann erneut.\n{detail}",
  "error.provider.customEndpointCertificate":
    "Dem Sicherheitszertifikat des Endpunkts „{provider}“ unter {host} vertraut der Computer, auf dem OpenBot läuft, nicht. Verwende in Servereinstellungen → Anbieter eine Adresse mit einem vertrauenswürdigen Zertifikat, oder füge das Zertifikat diesem Computer hinzu. Versuche es dann erneut.\n{detail}",
  "error.provider.customEndpointUnreachable":
    "OpenBot konnte keine Verbindung zum Endpunkt „{provider}“ unter {host} herstellen. Prüfe seine Basis-URL in Servereinstellungen → Anbieter und die Netzwerkverbindung des Computers, auf dem OpenBot läuft. Versuche es dann erneut.\n{detail}",
  "error.provider.opencodeKeyExpired":
    "Dein OpenCode-API-Schlüssel ist abgelaufen. Erstelle in der OpenCode Console einen neuen Schlüssel, füge ihn in den OpenCode-Einstellungen ein und versuche es dann erneut.",
  "error.provider.opencodeKeyRefused":
    "OpenCode Go hat deinen gespeicherten API-Schlüssel abgelehnt. Der Schlüssel ist vielleicht abgelaufen. Erstelle in der OpenCode Console einen neuen Schlüssel, füge ihn in den OpenCode-Einstellungen ein und versuche es dann erneut.",
  "error.provider.opencodeOwnGoKeyRefused":
    "OpenCode hat nicht den Schlüssel verwendet, den du in OpenBot gespeichert hast. Es hat einen anderen OpenCode-Go-Schlüssel verwendet, den OpenCode selbst speichert, und OpenCode Go hat diesen Schlüssel abgelehnt. Um diesen Schlüssel zu entfernen, führe `opencode auth logout opencode-go` in einem Terminal auf dem Computer aus, auf dem der Agent läuft, und wähle den Schlüssel. Versuche es dann erneut.",
  "error.provider.opencodeGoRequestRefused":
    "OpenCode Go hat die Anfrage abgelehnt. Ein neuer API-Schlüssel hilft hier nicht. Dein OpenCode-Go-Abo ist vielleicht nicht aktiv, oder OpenCode Go blockiert dein Netzwerk: Manche Dienste blockieren VPNs, Proxys oder bestimmte Länder. Prüfe in der OpenCode Console, ob dein Abo aktiv ist, oder schalte das VPN aus. Versuche es dann erneut. Du kannst auch ein anderes Modell wählen.",
  "error.provider.opencodeServiceFailure":
    "OpenCode konnte diesen Durchlauf nicht abschließen, da sein lokaler Dienst fehlgeschlagen ist. Versuche es erneut. Falls der Fehler weiter auftritt, verbinde OpenCode in den Einstellungen erneut.",
  "error.provider.opencodeStorageFailure":
    "OpenCode konnte diesen Durchlauf nicht in seinem eigenen Speicher sichern, deshalb wurde er beendet. Sende deine Nachricht erneut. Wenn das oft passiert, lass weniger OpenCode-Agenten gleichzeitig arbeiten und prüfe, ob auf dem Datenträger freier Platz ist.",
  "error.provider.opencodeEventTooLarge":
    "OpenCode wurde angehalten, weil ein Agent eine Datei geöffnet hat, die für OpenCode zu groß ist. Dadurch wurde die Arbeit aller OpenCode-Agenten gleichzeitig beendet. Sende deine Nachricht erneut. Sag deinen Agenten, dass sie keine Dateien über etwa 7 MB öffnen sollen.",
  "error.provider.opencodeStillStarting":
    "OpenCode wurde nicht rechtzeitig fertig geladen. OpenBot versucht es erneut.",
  "error.provider.opencodeRateLimited":
    "Der Modellanbieter hat die Anfrage wegen seiner Ratenbegrenzung abgelehnt. Warte einige Minuten oder wähle ein anderes Modell und versuche es erneut.\n{detail}",
  "error.provider.opencodeBilling":
    "Der Modellanbieter hat die Anfrage wegen der Kontoabrechnung abgelehnt. Warten behebt dies nicht. Füge im Anbieterkonto eine Zahlungsmethode oder Guthaben hinzu oder wähle ein anderes Modell.\n{detail}",
  "error.provider.opencodeInvalidUpload":
    "Der Modellanbieter von OpenCode hat eine ungültige Upload-Anfrage gemeldet. Wähle ein anderes Modell und fahre fort. Prüfe gespeicherte Routinen, bevor du sie erneut erstellst.\n{detail}",
  "error.provider.opencodeUnreadableContent":
    "Dieses Modell kann eine Datei oder ein Bild in diesem Chat nicht lesen. OpenBot hat eine neue OpenCode-Sitzung mit dem Chatverlauf gestartet. Sende deine Nachricht ohne die Datei erneut oder wähle ein Modell, das Dateien lesen kann. Wenn du dieses Modell zu einem eigenen Anbieter hinzugefügt hast, entferne in seinen Einstellungen bei „Akzeptiert“ die Auswahl „Bilder“.",
  "error.provider.opencodeOutOfMemory":
    "Dem Modellserver ist für diesen Chat der Speicher ausgegangen. Starte einen neuen Chat, oder lade das Modell mit einer kleineren Kontextlänge und trage dasselbe Fenster in OpenBot in den Einstellungen seines Anbieters ein.",
  "error.provider.opencodeContextTooSmall":
    "Dieser Chat passt nicht in das Kontextfenster des Modells. Lade das Modell in Ollama oder LM Studio mit einer größeren Kontextlänge und trage dasselbe Fenster in OpenBot in den Einstellungen seines Anbieters ein. Oder wähle ein größeres Modell.",
  "error.provider.opencodeTokensPerMinuteTooSmall":
    "Der Tarif des Modellanbieters erlaubt nur {limit} Tokens pro Minute. Diese Nachricht braucht {requested} Tokens, weil sie auch die Anweisungen und Werkzeuge des Agenten enthält. Warten oder eine kürzere Nachricht hilft nicht. Wähle ein anderes Modell oder einen größeren Tarif im Anbieterkonto.",
  "error.provider.opencodeFreeLimit":
    "Die kostenlosen OpenCode-Modelle haben ihr Nutzungslimit erreicht. Alle kostenlosen Modelle teilen sich dieses Limit. Um weiterzumachen, füge einen OpenCode-Go-Schlüssel in den OpenCode-Einstellungen ein oder wähle ein Modell eines anderen Anbieters.",
  "error.provider.opencodeFreeLimitResetMinutes": {
    one: "Die kostenlosen OpenCode-Modelle haben ihr Nutzungslimit erreicht. Alle kostenlosen Modelle teilen sich dieses Limit, und es ist an kein Konto gebunden. Es wird in etwa {count} Minute zurückgesetzt. Um jetzt weiterzumachen, füge einen OpenCode-Go-Schlüssel in den OpenCode-Einstellungen ein oder wähle ein Modell eines anderen Anbieters.",
    other:
      "Die kostenlosen OpenCode-Modelle haben ihr Nutzungslimit erreicht. Alle kostenlosen Modelle teilen sich dieses Limit, und es ist an kein Konto gebunden. Es wird in etwa {count} Minuten zurückgesetzt. Um jetzt weiterzumachen, füge einen OpenCode-Go-Schlüssel in den OpenCode-Einstellungen ein oder wähle ein Modell eines anderen Anbieters.",
  },
  "error.provider.opencodeFreeLimitResetHours": {
    one: "Die kostenlosen OpenCode-Modelle haben ihr Nutzungslimit erreicht. Alle kostenlosen Modelle teilen sich dieses Limit, und es ist an kein Konto gebunden. Es wird in etwa {count} Stunde zurückgesetzt. Um jetzt weiterzumachen, füge einen OpenCode-Go-Schlüssel in den OpenCode-Einstellungen ein oder wähle ein Modell eines anderen Anbieters.",
    other:
      "Die kostenlosen OpenCode-Modelle haben ihr Nutzungslimit erreicht. Alle kostenlosen Modelle teilen sich dieses Limit, und es ist an kein Konto gebunden. Es wird in etwa {count} Stunden zurückgesetzt. Um jetzt weiterzumachen, füge einen OpenCode-Go-Schlüssel in den OpenCode-Einstellungen ein oder wähle ein Modell eines anderen Anbieters.",
  },
  "error.provider.opencodeProviderFailed":
    "Beim Modellanbieter ist ein Fehler aufgetreten. Deine Verbindung ist nicht die Ursache. Versuche es später erneut oder wähle ein anderes Modell.\n{detail}",
  "error.provider.opencodeModelUnavailable":
    "Dieses Modell ist für dich nicht verfügbar. Wähle ein anderes Modell für diesen Agenten.\n{detail}",
  "error.provider.opencodeIncompleteReply":
    "Die Antwort des Modells wurde abgebrochen oder war ungültig. Sende deine Nachricht erneut oder wähle ein anderes Modell.\n{detail}",
  "error.provider.opencodeOutputLimit":
    "Die Antwort des Modells war dreimal länger als sein Ausgabelimit, darum wurde der Durchgang beendet. Wähle einen geringeren Aufwand oder ein anderes Modell und sende deine Nachricht erneut.",
  "error.provider.opencodeOutputLimitEndpoint":
    "Die Antwort des Modells war dreimal länger als sein Ausgabelimit, darum wurde der Durchgang beendet. Öffne in den Einstellungen Eigener Anbieter, klicke bei diesem Endpunkt auf Bearbeiten und lege für dieses Modell eine größere Max. Ausgabe fest. Oder wähle einen geringeren Aufwand oder ein anderes Modell.",
  "error.provider.opencodeReasoningOverlap":
    "OpenCode konnte das Denken dieses Modells bei diesem Aufwand nicht lesen. Wähle einen geringeren Aufwand oder ein anderes Modell und sende deine Nachricht dann erneut.",
  "error.provider.opencodeModelNotServed":
    "Der Modellanbieter stellt dieses Modell deinem Konto gerade nicht bereit. Wähle ein anderes Modell und sende deine Nachricht dann erneut.",
  "error.provider.opencodeSafetyBlocked":
    "Der Modellanbieter hat diese Nachricht wegen seiner Sicherheitsregeln blockiert. Sende deine Anfrage erneut mit anderen Worten. Wenn er auch deine nächsten Nachrichten blockiert, starte einen neuen Chat oder wähle ein anderes Modell.",
  "error.provider.opencodeNetwork":
    "OpenCode konnte keine Verbindung zum Modellanbieter herstellen. Prüfe die Netzwerkverbindung des Computers, auf dem OpenBot läuft, und versuche es erneut.\n{detail}",
  "error.provider.codexStateBusy":
    "ChatGPT bereitet nach einem früheren Start noch seinen lokalen Verlauf vor. Warte ein paar Minuten und versuche es dann erneut.",
  "error.provider.codexWorkspaceMissing":
    "{provider} hat den ausgewählten Workspace nicht angenommen. Melde dich erneut an und wähle dein persönliches Konto oder einen anderen Workspace.",
  "error.provider.codexThreadInUse":
    "Eine andere Codex-App hat diesen Chat geöffnet, zum Beispiel die Codex-Desktop-App, die Codex CLI oder eine IDE-Erweiterung. Nur eine App kann gleichzeitig in einen Codex-Chat schreiben. Schließe den Chat in dieser App und sende deine Nachricht dann erneut.",
  "error.provider.realtimeLimitZero":
    "Linux hat den Anbieter beendet, weil OpenBot ein Echtzeit-CPU-Limit von 0 hat. Das Limit kommt von deinem System. Installiere und starte rtkit (`rtkit-daemon`), führe `systemctl --user restart xdg-desktop-portal` aus und starte OpenBot dann neu. Ein Neustart von xdg-desktop-portal allein hilft nicht, solange rtkit fehlt.",
  "error.provider.cpuUnsupported":
    "Der Prozessor dieses Computers kann diesen Anbieter nicht ausführen. Verwende einen anderen Anbieter.",
  "error.provider.largeMemoryPages":
    "Dieser Anbieter kann auf diesem Linux-Kernel nicht laufen, weil der Kernel Speicherseiten größer als 4 KiB verwendet, wie auf dem Raspberry Pi 5 oder unter Asahi Linux. Verwende einen Kernel mit 4-KiB-Seiten oder einen anderen Anbieter.",
  "error.provider.ipv6Missing":
    "Dieser Anbieter braucht IPv6, und IPv6 ist auf diesem Computer ausgeschaltet. Schalte IPv6 ein und versuche es erneut. Unter WSL entferne ipv6.disable=1 aus .wslconfig und führe wsl --shutdown aus.",
  "error.provider.windowsBlocked":
    "Windows-Sicherheitseinstellungen wie die Intelligente App-Steuerung haben den Start dieses Anbieters verhindert. Verwende einen anderen Anbieter.",
  "error.provider.opencodeDatabaseNewer":
    "OpenCode konnte seine Datenbank nicht öffnen, weil eine neuere OpenCode-Version sie geändert hat. Aktualisiere OpenCode auf Version 2 oder neuer und versuche es dann erneut.",
  "error.provider.grokDefaultModelNotAllowed":
    "Grok ist nicht gestartet, weil die Einstellung allowed_models in seiner Konfiguration sein Standardmodell nicht enthält. Füge das Standardmodell zu allowed_models hinzu oder entferne allowed_models und versuche es dann erneut.",
  "error.provider.opencodeNoAnswer":
    "Das OpenCode-Modell hat den Durchlauf ohne Antwort beendet. Versuche es erneut oder wähle ein anderes Modell.",
  "error.provider.opencodeReasoningWithoutAnswer":
    "Das OpenCode-Modell hat den Durchlauf nach seinem Nachdenken ohne Antwort beendet. Versuche es erneut oder wähle ein anderes Modell.",
  "error.provider.opencodeToolCallsAsText":
    "Das OpenCode-Modell hat seine Aktionen als Text geschrieben und nicht ausgeführt. Versuche es erneut oder wähle ein anderes Modell.",
  "error.provider.acpNoAnswer":
    "{provider} hat den Durchlauf ohne Antwort beendet. Sende die Nachricht erneut oder starte einen neuen Chat.",
  "error.provider.teammateResultsNoAnswer":
    "{provider} hat die Ergebnisse seiner Teammitglieder erhalten und dann den Durchlauf ohne Antwort beendet. Bitte den Agenten, weiterzumachen.",
  "error.provider.noAnswerAfterSteps":
    "{provider} hat einige Schritte ausgeführt und den Durchgang dann ohne Antwort beendet. Frag den Agenten, was er getan hat, bevor du dieselbe Anfrage noch einmal sendest.",
  "error.provider.stepsWithoutAnswer":
    "{provider} hat einige Schritte ausgeführt, aber nicht geantwortet. Frag den Agenten, was er getan hat, bevor du es noch einmal versuchst.",
  "error.provider.acpRefusedNoReason": "{provider} hat ohne Antwort aufgehört. Sende die Nachricht erneut.",
  "error.provider.channelNoAnswer":
    "{provider} hat den Durchlauf ohne Antwort beendet. Klicke im Kanal auf „Weiter“, um die Aufgabe erneut auszuführen, oder auf „Neu zuweisen“, um sie einem anderen Mitglied zu geben.",
  "error.provider.acpProcessStopped": "{provider} wurde vor der Antwort beendet. Sende die Nachricht erneut.",
  "error.provider.acpProcessStoppedWithOutput":
    "{provider} wurde vor der Antwort beendet. Sende die Nachricht erneut. Ausgabe: {detail}",
  "error.provider.lowMemoryStopped":
    "{provider} wurde beendet, als dieser Server wenig freien Arbeitsspeicher hatte. Lass weniger Agenten gleichzeitig arbeiten und sende die Nachricht dann erneut.",
  "error.provider.lowMemoryStoppedHosted":
    "{provider} wurde beendet, als dieser Server wenig freien Arbeitsspeicher hatte. Lass weniger Agenten gleichzeitig arbeiten und sende die Nachricht dann erneut. Ein größerer Tarif gibt dem Server mehr Arbeitsspeicher.",
  "error.provider.chatgptPageFailed": "OpenBot konnte die ChatGPT-Verbindungsseite nicht öffnen.",
  "error.provider.noneReady": "Kein Agentenanbieter ist bereit.",
  "error.provider.claudeTurnActive":
    "Warte auf den Abschluss des aktiven Claude-Durchlaufs, bevor du seinen Kontext aktualisierst.",
  "error.provider.codexLoginRequired":
    "Codex erfordert eine Anmeldung mit einem ChatGPT-Abonnement. Führe `codex login` aus.",
  "error.provider.cliUpdateFailed": "OpenBot konnte die CLI von {provider} nicht aktualisieren. {reason}",
  "error.provider.tryAgain": "Versuche es erneut.",
  "error.provider.noAgentProcess": "{provider} hat keinen laufenden Prozess für diesen Agenten.",
  "error.provider.stoppedBeforeAgentProcess": "{provider} wurde gestoppt, bevor der Agentenprozess gestartet wurde.",
  "error.provider.archiveUnreadable":
    "Das Laufzeitarchiv kann nicht gelesen werden oder verwendet ein nicht unterstütztes Format.",
  "error.provider.antigravityMissing":
    "Gemini wurde nicht heruntergeladen. Lade es in OpenBot herunter, um fortzufahren.",
  "error.provider.antigravityNotStarted":
    "Der Gemini-Server wurde gefunden, aber seine Version kann nicht gelesen werden.",
  "error.provider.antigravityOverrideInvalid":
    "Der Gemini-Server in OPENBOT_ANTIGRAVITY_PATH fehlt oder ist nicht ausführbar. Korrigiere den Pfad oder entferne die Variable und starte OpenBot dann neu.",
  "error.provider.antigravityVersionUnreadable": "Die Version des Gemini-Servers konnte nicht gelesen werden.",
  "error.provider.antigravitySignIn": "Melde dich mit Google an, um Gemini zu verwenden.",
  "error.provider.antigravityModelAtCapacity":
    "Google hat für dieses Gemini-Modell gerade keine freie Kapazität. Das Kontingent deines Tarifs ist nicht die Ursache. Versuche es in ein paar Minuten erneut oder wähle ein anderes Modell.\n{detail}",
  "error.provider.antigravityRateLimited":
    "Gemini hat die Anfrage abgelehnt, weil ein Ratenlimit oder das Kontingent des Tarifs erreicht ist. Warte ein paar Minuten oder wähle ein anderes Modell und versuche es dann erneut.\n{detail}",
  "error.provider.antigravityQuotaReached":
    "Google meldet, dass ein Gemini-Nutzungslimit erreicht ist. Das Limit kann für ein einzelnes Modell gelten, daher kann die Nutzungsseite deines Tarifs noch Rest anzeigen. Wähle ein anderes Gemini-Modell oder warte auf das Zurücksetzen.\n{detail}",
  "error.provider.antigravityQuotaLocked":
    "Google hat eine Gruppe von Modellen in deinem Tarif bis zum Zurücksetzen des Limits gesperrt. Ein anderes Gemini-Modell kann dasselbe Limit haben. Warte auf das Zurücksetzen oder wähle ein Modell eines anderen Anbieters.\n{detail}",
  "error.provider.antigravityModelUnavailable":
    "Gemini kann dieses Modell gerade nicht verwenden. Wähle ein anderes Modell und versuche es dann erneut.\n{detail}",
  "error.provider.antigravityServiceFailure":
    "Der Gemini-Dienst von Google hat die Anfrage nicht abgeschlossen. Versuche es in ein paar Minuten erneut.\n{detail}",
  "error.provider.antigravitySignInRefused":
    "Google hat die Gemini-Anmeldung für diese Anfrage nicht akzeptiert. Sende deine Nachricht erneut. Wenn der Fehler bleibt, verbinde Gemini in den Einstellungen neu.\n{detail}",
  "error.provider.antigravityToolFormatRefused":
    "Gemini kann das Eingabeformat eines Tools aus einer deiner Apps nicht lesen, daher hat dieser Agent nicht geantwortet. Schalte unter Marktplatz, Apps jeweils eine App aus und sende deine Nachricht erneut, oder wähle ein Modell eines anderen Anbieters.",
  "error.provider.antigravityRequestRejected":
    "Gemini hat diese Anfrage abgelehnt. Wähle ein anderes Modell und sende deine Nachricht erneut. Wenn es wieder fehlschlägt, starte einen neuen Chat.\n{detail}",
  "error.provider.antigravityNetwork":
    "Gemini hat die Verbindung zu Google verloren. Sende deine Nachricht erneut. ({cause})",
  "error.provider.antigravitySessionRejected":
    "Gemini hat diese Anfrage abgelehnt und keinen Grund genannt. Ein Element im Chatverlauf kann die Ursache sein, zum Beispiel ein Bild, das der Agent geöffnet hat. OpenBot hat eine neue Gemini-Sitzung mit dem Chatverlauf gestartet. Versuche es erneut. Wenn der Fehler bleibt, wähle ein anderes Modell.",
  "error.provider.antigravityHistoryUnreadable":
    "Gemini konnte den gespeicherten Verlauf dieses Chats nicht lesen. OpenBot hat eine neue Gemini-Sitzung mit dem Chatverlauf gestartet. Sende deine Nachricht erneut.",
  "error.provider.acpTurnStuck":
    "{provider} hat seinen vorherigen Durchgang nicht beendet und diese Nachricht deshalb nicht angenommen. OpenBot hat eine neue {provider}-Sitzung mit dem Chatverlauf gestartet. Sende deine Nachricht erneut.",
  "error.provider.antigravityLicenseRefused":
    "Google sagt, dass dein Konto keine Lizenz für dieses Modell hat. Wähle ein anderes Modell und sende deine Nachricht erneut.\n{detail}",
  "error.provider.antigravityLocationUnsupported":
    "Google lässt Gemini am Netzwerkstandort des Computers, auf dem dieser Agent läuft, nicht arbeiten. Nutze Gemini auf einem anderen Computer oder wähle einen anderen Anbieter für diesen Agenten.\n{detail}",
  "error.provider.antigravityTurnStopped":
    "Gemini wurde wegen eines Fehlers beendet. Sende deine Nachricht erneut. Wenn es wieder stoppt, wähle ein anderes Modell oder einen anderen Anbieter.",
  "error.provider.antigravityConnectionLost":
    "Gemini hat die Verbindung zu seinem Agenten verloren und wurde beendet. Sende eine Nachricht, um fortzufahren.",
  "error.provider.grokServiceFailure":
    "Der Grok-Dienst ist ausgelastet oder hat einen Fehler. Versuche es in ein paar Minuten erneut oder wähle ein anderes Modell.",
  "error.provider.grokConnectionFailed":
    "Grok kann keine Verbindung zu seinem Dienst herstellen. Prüfe deine Internetverbindung und sende die Nachricht dann erneut.",
  "error.provider.grokRefused":
    "Das Grok-Modell hat diese Anfrage abgelehnt. Ändere die Anfrage oder wähle ein anderes Modell für diesen Agenten und versuche es dann erneut.\n{detail}",
  "error.provider.antigravityRemoteWindowsSignIn":
    "Auf einem Windows-Host öffnet Gemini die Google-Seite auf dem Host selbst. Verbinde Gemini auf dem Host-Computer.",
  "error.provider.cursorArchivePath": "Das Cursor-Archiv enthält eine unerwartete Datei.",
  "error.provider.cursorChecksum": "Die Prüfsumme der Cursor-Laufzeit stimmt nicht überein.",
  "error.provider.cursorReleaseShape": "Die Cursor-Version hat eine unerwartete Struktur.",
  "error.provider.cursorMissing": "Cursor wurde nicht heruntergeladen. Lade es in OpenBot herunter, um fortzufahren.",
  "error.provider.cursorNotStarted": "Der Cursor-Agent wurde gefunden, aber seine Version kann nicht gelesen werden.",
  "error.provider.cursorVersionUnreadable": "Die Version des Cursor-Agenten konnte nicht gelesen werden.",
  "error.provider.cursorSignIn": "Melde dich mit Cursor an oder setze CURSOR_API_KEY, um Cursor zu verwenden.",
  "error.provider.cursorSignInUnusable":
    "Cursor konnte sich mit deiner Anmeldung nicht mit seinem Server verbinden. Prüfe deine Internetverbindung und melde dich dann erneut bei Cursor an.",
  "error.provider.copilotAccountRefused":
    "GitHub erlaubt diesem Konto die Copilot CLI nicht. Eine erneute Anmeldung hilft nicht. Bitte den Administrator deiner GitHub-Organisation, die Copilot-CLI-Richtlinie zu aktivieren, oder prüfe deinen Copilot-Plan.",
  "error.provider.cursorNoModels":
    "Cursor hat seine Modellliste nicht gesendet. Wähle „Verbinden“, um dich erneut bei Cursor anzumelden. Wenn diese Meldung bleibt, prüfe, ob dein Cursor-Tarif Modelle enthält.",
  "error.provider.geminiNoModels":
    "Gemini hat seine Modellliste nicht gesendet. Wähle „Verbinden“, um dich erneut mit Google anzumelden. Wenn diese Meldung bleibt, prüfe, ob dein Google-Konto Gemini nutzen kann.",
  "error.provider.clineArchivePath": "Das Cline-Archiv hat einen unerwarteten Pfad.",
  "error.provider.clinePackageMismatch": "Das Cline-Paket stimmt nicht mit dem Laufzeitkatalog überein.",
  "error.provider.clineChecksum": "Die Prüfsumme der Cline-Laufzeit stimmt nicht überein.",
  "error.provider.clineLicenseChecksum": "Die Prüfsumme der Cline-Lizenz stimmt nicht überein.",
  "error.provider.clineMissing": "Cline wurde nicht heruntergeladen. Lade es in OpenBot herunter, um fortzufahren.",
  "error.provider.clineOutdated": "Cline CLI {version} ist zu alt. OpenBot benötigt 3.0.68 oder neuer.",
  "error.provider.clineNotStarted": "Cline konnte nicht starten. Führe `cline --version` in einem Terminal aus.",
  "error.provider.clineVersionUnreadable": "Die Version von Cline CLI konnte nicht gelesen werden.",
  "error.provider.clineSignIn": "Melde dich mit Cline an oder setze CLINE_API_KEY, um Cline zu verwenden.",
  "error.provider.kimiArchivePath": "Das Kimi-Archiv hat einen unerwarteten Pfad.",
  "error.provider.kimiChecksum": "Die Prüfsumme der Kimi-Laufzeit stimmt nicht überein.",
  "error.provider.kimiLicenseChecksum": "Die Prüfsumme der Kimi-Lizenz stimmt nicht überein.",
  "error.provider.kimiMissing": "Kimi wurde nicht heruntergeladen. Lade es in OpenBot herunter, um fortzufahren.",
  "error.provider.kimiOutdated": "Kimi CLI {version} ist zu alt. OpenBot benötigt 1.52.0 oder neuer.",
  "error.provider.kimiNotStarted": "Kimi konnte nicht starten. Führe `kimi --version` in einem Terminal aus.",
  "error.provider.kimiVersionUnreadable": "Die Version von Kimi CLI konnte nicht gelesen werden.",
  "error.provider.kimiSignIn": "Melde dich mit Kimi Code an, um Kimi zu verwenden.",
  "error.provider.devinSignIn": "Melde dich mit Devin an, um Devin zu verwenden.",
  "error.provider.copilotSignIn":
    "Melde dich mit GitHub an oder setze COPILOT_GITHUB_TOKEN, um GitHub Copilot zu verwenden.",
  "error.provider.mistralSignIn": "Melde dich mit Mistral an oder setze MISTRAL_API_KEY, um Mistral zu verwenden.",
  "error.provider.hermesMissing": "Hermes Agent ist nicht installiert. Installiere ihn und versuche es erneut.",
  "error.provider.hermesNotStarted":
    "Hermes Agent konnte nicht starten. Führe `hermes --version` in einem Terminal aus.",
  "error.provider.hermesVersionUnreadable": "Die Version von Hermes Agent kann nicht gelesen werden.",
  "error.provider.hermesSignIn":
    "Melde dich mit Nous Portal an oder führe `hermes setup` in einem Terminal aus, um Hermes zu verwenden.",
  "error.provider.hermesTurnFailed":
    "Hermes konnte diesen Durchlauf nicht abschließen. Wenn die Antwort einen Grund nennt, folge ihm. Sonst ist vielleicht ein MCP-Server dieses Agenten nicht erreichbar: Prüfe ihn unter Marketplace, Apps und sende deine Nachricht erneut.",
  "error.provider.hermesProviderFailed":
    "Hermes konnte diesen Durchlauf nicht abschließen, weil sein Modellanbieter einen Fehler gemeldet hat. Folge der Meldung des Anbieters unten oder wähle ein anderes Modell für diesen Agenten und sende deine Nachricht erneut.\n{detail}",
  "error.provider.hermesRefused":
    "Hermes hat diese Nachricht abgelehnt, bevor sie begann. Sende sie erneut. Wenn Hermes jede Nachricht ablehnt, starte OpenBot auf dem Computer neu, auf dem dieser Agent läuft.",
  "error.provider.hermesConnectionLost":
    "Hermes hat während dieser Nachricht die Verbindung verloren und weiß daher nicht, ob die Arbeit fertig ist. Prüfe, was der Agent getan hat, bevor du die Nachricht erneut sendest.",
  "error.provider.hermesModelSwitchFailed":
    "Hermes konnte nicht zu diesem Modell wechseln. Prüfe den Modell- und den Anbieternamen in deiner Nachricht oder wähle in der Modellauswahl ein Modell für diesen Agenten.",
  "error.provider.copilotThinkingRejected":
    "GitHub Copilot konnte dieses Modell nicht verwenden: Das Modell hat die Denk-Einstellung nicht akzeptiert. Wähle ein anderes Modell für diesen Agenten und sende deine Nachricht erneut.",
  "error.provider.copilotAnswerIncomplete":
    "Das Modell hat aufgehört, bevor seine Antwort vollständig war. Sende deine Nachricht erneut oder wähle ein anderes Modell für diesen Agenten.",
  "error.provider.usageLimitReached": "Das Konto hat sein Nutzungslimit erreicht.",
  "error.provider.claudeContextFull":
    "Dieser Chat ist für Claude zu lang geworden. OpenBot hat eine neue Claude-Code-Sitzung mit dem Chatverlauf gestartet. Versuche es erneut.",
  "error.provider.codexContextFull":
    "Dieser Chat ist für {provider} zu lang geworden. OpenBot hat eine neue {provider}-Sitzung mit dem letzten Chatverlauf gestartet. Sende deine Nachricht erneut. Wenn diese Meldung wieder erscheint, öffne die Einstellungen des Agenten und starte einen neuen Chat.",
  "error.provider.codexContextRestarted":
    "Dieser Chat ist für {provider} zu lang geworden. OpenBot hat eine neue {provider}-Sitzung mit dem letzten Chatverlauf gestartet und deine Nachricht erneut gesendet.",
  "error.provider.claudeApiKeyNoCredit":
    "Der Anthropic-API-Schlüssel hat kein API-Guthaben. Ein Claude-Abo bezahlt keine Anfragen mit einem API-Schlüssel. Lade Guthaben in der Anthropic Console auf, oder melde dich in den Einstellungen bei Claude an und wähle das Claude-Konto im Modellmenü des Agenten.",
  "error.provider.claudeAccountNoCredit":
    "Das Guthaben deines Claude-Kontos ist zu niedrig. Manche Anfragen, zum Beispiel im Schnellmodus, nutzen Nutzungsguthaben, auch wenn dein Claude-Abo noch Nutzung übrig hat. Lade Nutzungsguthaben in deinem Claude-Konto auf, oder wähle ein anderes Modell im Modellmenü des Agenten.",
  "error.provider.claudeExternalApiKeyRefused":
    "Claude Code nutzt statt deines Claude-Plans einen Anthropic-API-Schlüssel, der nicht gültig ist. Entferne den Schlüssel aus den Claude Code-Einstellungen oder den Umgebungsvariablen und starte OpenBot dann neu.",
  "error.provider.claudeCustomEndpointBilling":
    "Claude Code sendet Anfragen an {host}, nicht an Anthropic: Die Claude-Code-Einstellungen oder die Umgebungsvariablen legen diese API-Adresse fest. {host} hat die Anfrage wegen des Kontoguthabens abgelehnt, nicht wegen deines Claude-Abos. Lade Guthaben in deinem {host}-Konto auf, oder wähle ein anderes Modell im Modellmenü des Agenten.\n{detail}",
  "error.provider.claudeServiceBlocked":
    "Der Claude-Dienst hat diese Anfrage blockiert. Das ist meist ein kurzes Problem bei Claude, kein Problem mit deinem Konto. Sende die Nachricht in ein paar Minuten noch einmal.",
  "error.provider.foreignReasoning":
    "{provider} hat die früheren Überlegungen in diesem Chat nicht akzeptiert, da ein anderes Konto oder ein anderer API-Schlüssel sie erhalten hat. OpenBot hat eine neue {provider}-Sitzung mit dem Chatverlauf gestartet. Versuche es erneut.",
  "error.provider.blankHistoryText":
    "Das Modell hat diesen Chat nicht akzeptiert, da sein gespeicherter Verlauf eine leere Nachricht enthält. OpenBot hat eine neue {provider}-Sitzung mit dem Chatverlauf gestartet. Versuche es erneut.",
  "error.provider.codexHistoryItemMissing":
    "Codex konnte diesen Chat nicht fortsetzen, da ein Element in seinem gespeicherten Verlauf fehlt. OpenBot hat eine neue Codex-Sitzung mit dem Chatverlauf gestartet. Versuche es erneut.",
  "error.provider.codexRequestRefused":
    "{provider} hat die Anfrage für diesen Chat abgelehnt und keinen Grund genannt. Das kann in einem langen Chat mit vielen Bildern passieren. OpenBot hat eine neue {provider}-Sitzung mit dem Chatverlauf gestartet. Versuche es erneut.",
  "error.provider.codexSafetyBlocked":
    "{provider} hat diese Nachricht wegen seiner Sicherheitsregeln blockiert: {reason} Der Agent sieht diese Nachricht jetzt nicht mehr, daher hält sie deine nächsten Nachrichten nicht auf. Sende deine Anfrage erneut mit anderen Worten.",
  "error.provider.codexSafetyBlockedKept":
    "{provider} hat diese Nachricht wegen seiner Sicherheitsregeln blockiert: {reason} Wenn {provider} auch deine nächsten Nachrichten blockiert, starte einen neuen Chat.",
  "error.provider.claudeSafetyBlocked":
    "{provider} hat diese Nachricht wegen seiner Sicherheitsregeln blockiert. Der Agent sieht diese Nachricht jetzt nicht mehr, daher hält sie deine nächsten Nachrichten nicht auf. Sende deine Anfrage erneut mit anderen Worten.",
  "error.provider.claudeSafetyBlockedKept":
    "{provider} hat diese Nachricht wegen seiner Sicherheitsregeln blockiert. Wenn {provider} auch deine nächsten Nachrichten blockiert, starte einen neuen Chat.",
  "error.provider.codexAudioRefused":
    "Dieses Modell kann kein Audio anhören, darum hat es den Ton in diesem Chat nicht akzeptiert. OpenBot hat eine neue Codex-Sitzung mit dem Chatverlauf gestartet. Um fortzufahren, sende deine Anfrage erneut und bitte den Agenten, ohne den Ton zu arbeiten. Um Ton zu prüfen, wähle im Modellmenü des Agenten ein Modell, das Audio anhören kann.",
  "error.provider.codexAudioUnreadable":
    "Das Modell konnte den Ton in diesem Chat nicht lesen. OpenBot hat eine neue Codex-Sitzung mit dem Chatverlauf gestartet. Versuche es erneut. Wenn du eine Audiodatei gesendet hast, sende eine andere.",
  "error.provider.codexAccountSettingsUnreadable":
    "Codex konnte die Einstellungen deines ChatGPT-Kontos nicht laden, darum hat der Agent angehalten. Versuche es erneut. Wenn er wieder anhält, wähle für ChatGPT „Neu verbinden“ unter Servereinstellungen → Anbieter.",
  "error.provider.imageTooSmall":
    "Das Modell hat ein Bild in diesem Chat nicht akzeptiert, weil das Bild zu klein ist. OpenBot hat eine neue {provider}-Sitzung mit dem Chatverlauf gestartet. Versuche es erneut.",
  "error.provider.imageTooLarge":
    "Das Modell hat ein Bild in diesem Chat nicht akzeptiert, weil das Bild zu groß ist. OpenBot hat eine neue {provider}-Sitzung mit dem Chatverlauf gestartet. Versuche es erneut.",
  "error.provider.imageCountLimit":
    "Das Modell hat diesen Chat nicht akzeptiert, weil er zu viele Bilder enthält. OpenBot hat eine neue {provider}-Sitzung mit dem Chatverlauf gestartet. Versuche es erneut.",
  "error.provider.imageCountLimitRepeated":
    "Das Modell hat diesen Chat wieder nicht akzeptiert: Er enthält zu viele Bilder. Eine Aufgabe öffnet mehr Bilder, als dieses Modell akzeptiert, darum hilft eine neue Sitzung nicht. Wähle Neuer Chat und bitte den Agenten, pro Schritt weniger Bilder zu öffnen, oder wähle ein Modell für mehr Bilder.",
  "error.provider.imageUnreadable":
    "Das Modell konnte ein Bild in diesem Chat nicht lesen. OpenBot hat eine neue {provider}-Sitzung mit dem Chatverlauf gestartet. Versuche es erneut. Wenn du ein Bild gesendet hast, sende ein anderes.",
  "error.provider.requestTooLarge":
    "Dieser Chat ist zu groß geworden, um ihn an das Modell zu senden. Oft sind Bilder im Chat die Ursache. OpenBot hat eine neue {provider}-Sitzung mit dem Chatverlauf gestartet. Versuche es erneut.",
  "error.provider.opencodeSessionRejected":
    "OpenCode hat die Anfrage abgelehnt und keinen Grund genannt. Das kann in einem langen Chat oder nach einem Modellwechsel passieren. OpenBot hat eine neue OpenCode-Sitzung mit dem Chatverlauf gestartet. Versuche es erneut. Wenn der Fehler bleibt, wähle ein anderes Modell oder einen niedrigeren Aufwand.",
  "error.provider.opencodeInputRefused":
    "Das Modell hat den Inhalt dieses Chats abgelehnt und keinen Grund genannt. Eine Datei im Chat, etwa ein PDF oder ein Bild, kann die Ursache sein. OpenBot hat eine neue OpenCode-Sitzung mit dem Chatverlauf gestartet. Sende deine Nachricht ohne die Datei erneut oder wähle ein anderes Modell.",
  "error.provider.opencodeCompactionFailed":
    "Das Modell konnte diesen langen Chat nicht zusammenfassen, um Platz im Kontextfenster zu schaffen. OpenBot hat eine neue OpenCode-Sitzung mit dem Chatverlauf gestartet. Versuche es erneut. Wenn der Fehler bleibt, wähle ein stärkeres Modell.",
  "error.provider.museMcpStartupFault":
    "Muse konnte einen MCP-Server nicht starten und hat MCP in dieser Sitzung gesperrt. OpenBot hat eine neue Muse-Sitzung mit dem Chatverlauf gestartet. Versuche es erneut. Wenn der Fehler bleibt, schalte Computersteuerung oder den fehlerhaften MCP-Server für diesen Agenten aus.",
  "error.provider.claudeSessionMissing":
    "Claude Code hat die gespeicherte Sitzung dieses Chats nicht gefunden. OpenBot hat eine neue Claude-Code-Sitzung mit dem Chatverlauf gestartet. Versuche es erneut.",
  "error.provider.claudeMcpHistoryRefused":
    "Das Modell konnte einen früheren Toolaufruf in diesem Chat nicht lesen. OpenBot hat eine neue Claude-Code-Sitzung mit dem Chatverlauf gestartet. Versuche es erneut. Wenn der Fehler bleibt, wähle ein anderes Modell.",
  "error.provider.opencodeSessionMissing":
    "OpenCode hat die gespeicherte Sitzung dieses Chats nicht gefunden. OpenBot hat eine neue OpenCode-Sitzung mit dem Chatverlauf gestartet. Versuche es erneut.",
  "error.provider.sessionTurnLimit":
    "Der Modelldienst erlaubt nur eine feste Zahl von Runden pro Sitzung, und dieser Chat hat sie erreicht. OpenBot hat eine neue {provider}-Sitzung mit dem Chatverlauf gestartet. Versuche es erneut.",
  "error.provider.grokSignIn": "Führe `grok login` aus oder setze XAI_API_KEY, um Grok zu verwenden.",
  "error.provider.acpSignInNoStart":
    "Der Anbieter ist nicht gestartet, darum konnte die Anmeldung nicht beginnen. Versuche es erneut oder starte OpenBot neu.",
  "error.provider.acpSignInTimedOut": "Die Zeit für die Anmeldung ist abgelaufen.",
  "error.provider.acpSignInStopped": "Die Anmeldung wurde vor dem Abschluss gestoppt.",
  "error.provider.geminiNoBrowserUseCode":
    "Dieser Computer hat keinen Browser für die Google-Anmeldung. Wähle „Mit Code anmelden“, öffne den Link auf einem beliebigen Gerät und füge dann den Code ein.",
  "error.provider.geminiOtherDeviceUseCode":
    "Gemini zeigt seine Anmeldeseite nur auf dem Computer, auf dem es läuft. Wähle „Mit Code anmelden“, öffne den Link auf einem beliebigen Gerät und füge dann den Code ein.",
  "error.provider.geminiOtherDeviceAccount":
    "Gemini zeigt seine Anmeldeseite nur auf dem Computer, auf dem es läuft. Wähle „Konto mit Code hinzufügen“, öffne den Link auf einem beliebigen Gerät und füge dann den Code ein.",
  "error.provider.geminiBrowserUnavailable":
    "Gemini konnte die Anmeldeseite nicht öffnen. Installiere einen Browser und xdg-utils und verbinde dich dann aus einer Desktop-Sitzung auf diesem Host. Ein Server ohne Desktop kann diese Anmeldung nicht abschließen.",
  "error.provider.geminiBrowserOpenFailed":
    "Gemini konnte die Anmeldeseite nicht in deinem Browser öffnen. Prüfe deinen Standardbrowser und verbinde dich dann erneut.",
  "error.provider.acpSignInFailed": "Die Anmeldung wurde nicht abgeschlossen.",
  "error.provider.acpSignInFailedReason": "Die Anmeldung wurde nicht abgeschlossen: {reason}",
  "error.provider.acpSignInNetwork":
    "Die Anmeldung konnte den Server des Anbieters nicht erreichen. Prüfe die Netzwerkverbindung und die DNS-Einstellungen des Computers, auf dem OpenBot läuft, und versuche es dann erneut.",
  "error.provider.acpSignOutFailed": "Die Abmeldung wurde nicht abgeschlossen.",
  "error.provider.acpSignOutFailedReason": "Die Abmeldung wurde nicht abgeschlossen: {reason}",
  "error.provider.acpSignInMethodMissing":
    "Dieser Anbieter bietet diese Anmeldung auf diesem Computer nicht an. Aktualisiere den Anbieter und versuche es dann erneut.",
  "error.provider.httpsSignInLinkOnly": "Im Browser können nur HTTPS-Anmeldelinks geöffnet werden.",
  "error.provider.geminiKeyRefused":
    "Gemini hat den gespeicherten API-Schlüssel abgelehnt. Ersetze oder entferne den Schlüssel in den Einstellungen und verbinde dich dann erneut.",
  "error.provider.geminiKeyRateLimited":
    "Gemini hat die Anfrage abgelehnt, weil dein gespeicherter Gemini-API-Schlüssel ein Ratenlimit oder sein Kontingent erreicht hat. Der Schlüssel wird statt deines Google-Tarifs verwendet. Warte ein paar Minuten oder wähle ein anderes Modell und versuche es dann erneut. Um deinen Google-Tarif zu verwenden, entferne den Schlüssel in den Einstellungen.\n{detail}",
  "error.provider.geminiKeyQuotaZero":
    "Dein gespeicherter Gemini-API-Schlüssel hat kein Kontingent für dieses Modell. Der Schlüssel wird statt deines Google-Tarifs verwendet. Wähle ein anderes Modell oder entferne den Schlüssel in den Einstellungen, um deinen Google-Tarif zu verwenden.\n{detail}",
  "error.provider.geminiAccountSettingsUnreadable":
    "Gemini kann die Einstellungsdatei dieses Kontos nicht öffnen und sich deshalb nicht anmelden. Entferne dieses Konto und füge es erneut hinzu.",
  "error.provider.geminiSettingsUnreadable":
    "Gemini kann seine Einstellungsdatei auf diesem Computer nicht öffnen und sich deshalb nicht anmelden. Beende die anderen Apps, die Gemini verwenden, und starte OpenBot dann neu.",
  "error.provider.geminiVerificationRequired":
    "Google muss dein Konto bestätigen, bevor Gemini antworten kann. Bestätige dein Google-Konto in einem Browser und sende deine Nachricht dann erneut.",
  "error.provider.keyProviderRefused":
    "{provider} hat den gespeicherten API-Schlüssel abgelehnt. Ersetze oder entferne den Schlüssel in den Einstellungen und versuche es dann erneut.",
  "error.provider.keyProviderNoBalance":
    "Das {provider}-Konto des gespeicherten API-Schlüssels hat kein Guthaben. Lade Guthaben auf das Konto und versuche es dann erneut.",
  "error.provider.keyProviderLowCredit":
    "Das {provider}-Konto des gespeicherten API-Schlüssels hat nicht genug Guthaben für eine Antwort dieses Modells. Lade Guthaben auf das Konto oder wähle ein anderes Modell und versuche es dann erneut.",
  "error.provider.modelServiceRefused":
    "Der Modelldienst hat die Anfrage abgelehnt. Wähle ein anderes Modell oder prüfe deinen Zugriff auf dieses Modell beim Dienst.",
  "error.provider.modelServiceRefusedReason":
    "Der Modelldienst hat die Anfrage abgelehnt: {reason}. Wähle ein anderes Modell oder prüfe deinen Zugriff auf dieses Modell beim Dienst.",
  "error.provider.messageTooLarge":
    "OpenBot hat {provider} gestoppt, da eine Nachricht mit mehr als {limit} MB gesendet wurde.",
  "error.provider.customAgentIdInvalid":
    "Eine Agenten-ID darf nur Kleinbuchstaben, Ziffern oder `-` enthalten und darf nicht die ID eines integrierten Anbieters sein.",
  "error.provider.customAgentEnvInvalid":
    "Ein Variablenname darf nur Buchstaben, Ziffern oder `_` enthalten und nicht mit einer Ziffer beginnen. Verwende jeden Namen einmal und höchstens 16 Namen.",
  "error.provider.customAgentUsagePromptInvalid": "Ein Nutzungsbefehl muss eine Zeile mit höchstens 256 Zeichen sein.",
  "error.provider.customAgentCommandInvalid":
    "Der Befehl muss ein vollständiger Pfad, ein mit ~/ beginnender Pfad oder ein Befehlsname ohne Leerzeichen sein.",
  "error.provider.customAgentArgsInvalid":
    "Ein Argument darf keinen Zeilenumbruch enthalten. Verwende höchstens 32 Argumente.",
  "error.provider.customAgentWindowsScript":
    "Ein .cmd- oder .bat-Befehl erlaubt in seinen Argumenten nur Buchstaben, Zahlen und - _ . , : = @ + / \\.",
  "error.provider.customAgentNotFound":
    "OpenBot kann {command} nicht finden. Gib den vollständigen Pfad des Befehls ein.",
  "error.provider.customAgentCheckTimedOut": "Der Agent hat innerhalb von 20 Sekunden nicht geantwortet.",
  "error.provider.customAgentCheckStopped": "Der Agent wurde gestoppt, bevor er geantwortet hat.",
  "error.provider.customAgentProtocolVersion":
    "Der Agent verwendet ACP-Version {version}. OpenBot verwendet Version 1.",
  "error.provider.customAgentCheckFailed": "Der Agent hat nicht als ACP-Agent geantwortet.",
  "error.provider.customAgentRemoveBusy":
    "Warte, bis der aktive Durchlauf und die Warteschlange abgeschlossen sind, bevor du diesen benutzerdefinierten Agenten entfernst.",
  "error.provider.customAgentNone": "Es ist kein benutzerdefinierter Agent gespeichert.",
  "error.provider.customAgentMissing":
    "Dieser benutzerdefinierte Agent ist derzeit nicht gespeichert. Wähle ein anderes Modell.",
  "error.provider.customAgentSignIn": "Melde dich mit dem eigenen Befehl des Agenten an und versuche es erneut.",
  "error.provider.customAgentsReadOnly":
    "Die gespeicherten benutzerdefinierten Agenten wurden mit einer neueren OpenBot-Version geschrieben oder die Datei kann nicht gelesen werden. Aktualisiere OpenBot, um sie zu ändern.",
  "error.provider.customAgentNoSecureStorage":
    "Dieser Computer hat keinen sicheren Speicher. Umgebungswerte können daher nicht gespeichert werden. Entferne sie und versuche es erneut.",
  "error.provider.customAgentNotSaved":
    "Dieser benutzerdefinierte Agent ist nicht gespeichert. Aktualisiere die Liste und versuche es erneut.",
  "error.provider.customAgentWorkspaceOnly": "{reason}. „Nur Arbeitsbereich“ blockiert das. Versuche „Voller Zugriff“.",
  "error.provider.customAgentModelsNotListed": "{agent} hat seine Modelle nicht aufgelistet. {reason}",
  "error.provider.customAgentTooMany": "Du kannst höchstens {count} benutzerdefinierte Agenten speichern.",
  "error.provider.customAgentEnvValueMissing": "Gib einen Wert für {name} ein.",
  "error.provider.off":
    "{provider} ist in OpenBot ausgeschaltet. Schalte den Anbieter zuerst in den Anbietereinstellungen ein.",
  "error.provider.inUse": "Ein Agent verwendet {provider}. Ändere sein Modell, bevor du diesen Anbieter ausschaltest.",
  "error.provider.useBusy": "Warte, bis die Anbieterprüfung oder Anmeldung abgeschlossen ist, und versuche es erneut.",
  "error.provider.useSettingsReadOnly":
    "Die gespeicherten Anbietereinstellungen können nicht gelesen werden. Aktualisiere OpenBot, bevor du sie änderst.",
  "error.provider.useChangeFailed": "OpenBot konnte die Anbietereinstellung nicht ändern.",
  "error.provider.accountsUnsupported": "{provider} unterstützt nur ein Konto.",
  "error.provider.accountPoolUnsupported":
    "{provider} kann Agenten nicht auf mehrere Konten verteilen. Wähle das Konto jedes Agenten.",
  "error.provider.accountNeedsConnection": "Verbinde {provider}, bevor du ein weiteres Konto hinzufügst.",
  "error.provider.usageResetUnsupported": "{provider} kann Nutzungslimits nicht zurücksetzen.",
  "error.provider.signOutUnsupported": "OpenBot kann die {provider}-Anmeldung nicht trennen.",
  "error.provider.usageResetNotConnected":
    "Melde dich erneut bei diesem {provider}-Konto an, bevor du seine Nutzung zurücksetzt.",
  "error.provider.accountLimit": "{provider} unterstützt höchstens {limit} Konten.",
  "error.provider.accountNotFound":
    "Dieses {provider}-Konto ist nicht auf diesem Computer. Aktualisiere und versuche es erneut.",
  "error.provider.accountAlreadyAdded": "Dieses {provider}-Konto ist bereits verbunden.",
  "error.provider.accountAlreadyAddedFromBrowser":
    "Google hat ein {provider}-Konto angemeldet, das bereits verbunden ist. Google nutzt das Konto, mit dem du im Webbrowser angemeldet bist. Um ein anderes Konto hinzuzufügen, wähle Konto mit Code hinzufügen und dann das Konto auf der Google-Seite.",
  "error.provider.accountDefault": "Das erste {provider}-Konto kann nicht entfernt werden.",
  "error.provider.accountUsesKey":
    "Dieses {provider}-Konto verwendet den gespeicherten API-Schlüssel und hat keine Anmeldung. Ändere den Schlüssel in Servereinstellungen → Anbieter.",
  "error.provider.accountNeedsKey":
    "Ein neues {provider}-Konto braucht einen API-Schlüssel. Aktualisiere OpenBot auf diesem Gerät und füge das Konto dann erneut hinzu.",
  "error.provider.accountKeyRefused":
    "{provider} hat diesen API-Schlüssel nicht akzeptiert. Prüfe den Schlüssel und versuche es erneut.",
  "error.provider.accountKeyUnreachable":
    "OpenBot konnte {provider} nicht erreichen, um den API-Schlüssel zu prüfen. Prüfe die Internetverbindung und versuche es erneut.",
  "error.provider.accountKeySignedOut":
    "{provider} akzeptiert den API-Schlüssel dieses Kontos nicht mehr. Gib dem Konto einen neuen Schlüssel.",
  "error.provider.accountInUse":
    "Ein Agent mit diesem Konto arbeitet gerade. Versuche es erneut, wenn der Agent anhält.",
  "error.provider.accountsReadOnly":
    "Die gespeicherten Anbieterkonten können nicht gelesen werden. Aktualisiere OpenBot, bevor du sie änderst.",
  "error.provider.accountSignedOut": "Dieses {provider}-Konto ist abgemeldet. Melde dich erneut an.",
  "error.provider.sessionSettingUnavailable": "Diese Einstellung ist in der aktuellen Anbietersitzung nicht verfügbar.",
  "error.provider.sessionSettingInvalid": "Dieser Wert ist für die Einstellung nicht verfügbar.",
  "error.provider.sessionSettingsBusy":
    "Warte, bis der aktuelle Durchlauf endet, bevor du eine Sitzungseinstellung änderst.",
  "error.provider.sessionSettingsTimedOut":
    "Die Sitzung des Agenten hat nicht rechtzeitig geantwortet. Versuche es erneut.",
  "error.provider.piOutdated":
    "Pi {version} ist zu alt. Installiere Pi 1.1.0 oder neuer für native RPC- und MCP-Unterstützung.",
  "error.provider.nativeMissing": "Die {provider} CLI ist nicht installiert. Lade sie in den Einstellungen herunter.",
  "error.provider.nativeNotStarted":
    "OpenBot hat dein installiertes {provider} gefunden, aber es ist nicht gestartet. Aktualisiere {provider} oder installiere es neu und versuche es dann noch einmal.",
  "error.provider.nativeManagedNotStarted":
    "{provider} ist auf dem Computer, auf dem dieser Server läuft, nicht gestartet. Starte OpenBot auf diesem Computer neu. Wenn es dann noch nicht startet, wähle Hilfe > Problem melden.",
  "error.provider.nativeVersionUnreadable": "Die Version der {provider} CLI konnte nicht gelesen werden.",
  "error.provider.piSessionBusy": "Warte, bis der aktuelle Pi-Durchlauf endet.",
  "error.provider.acpSessionBusy":
    "{provider} beendet noch einen gestoppten Durchlauf. Versuche es gleich noch einmal.",
  "error.provider.acpSettingsConflict":
    "{provider} hat diesen Chat geändert, während OpenBot seine Einstellungen übernommen hat. Versuche es erneut.",
  "error.provider.acpSessionStale":
    "{provider} konnte die neueste Version dieses Chats nicht laden. Sende deine Nachricht noch einmal.",
  "error.provider.acpModelNotOffered":
    "{provider} bietet {model} gerade nicht an. Wähle ein anderes Modell für diesen Agenten und versuche es erneut.",
  "error.provider.piStopped": "Pi läuft nicht. Verbinde Pi und versuche es erneut.",
  "error.provider.piStartTimeout":
    "{provider} hat zu lange zum Starten gebraucht. Starte {provider} neu, um es erneut zu versuchen.",
  "error.provider.piSessionMissing": "Die Pi-Sitzungsdatei ist auf diesem Computer nicht verfügbar.",
  "error.provider.piResumeCancelled": "Pi hat das Fortsetzen der Sitzung abgebrochen. Versuche es erneut.",
  "error.provider.piSessionIdentity":
    "Pi hat eine andere Sitzung zurückgegeben. Die gespeicherte Sitzung wurde nicht ersetzt.",
  "error.provider.piExtensionFailed":
    "Pi wurde beendet, weil eine Erweiterung nicht geladen werden konnte. Entferne oder aktualisiere diese Erweiterung und versuche es erneut. {detail}",
  "error.provider.piThreadStopped":
    "Pi wurde unerwartet beendet, bevor dieser Durchgang fertig war. Sende eine Nachricht, um fortzufahren.",
  "error.provider.piModelInvalid": "Wähle ein Pi-Modell, das seinen Anbieter enthält.",
  "error.provider.piToolInvalid": "Das Werkzeug hat ein ungültiges Ergebnis zurückgegeben.",
  "error.provider.piSignIn":
    "Verwende /login in Pi auf dem Host-Computer. Schließe Pi, wenn die Anmeldung abgeschlossen ist.",
  "error.provider.museBusy": "Die Muse-Sitzung ist beschäftigt.",
  "error.provider.museStopped": "Der Muse-Client läuft nicht.",
  "error.provider.museUnexpectedProvider": "Muse hat einen unerwarteten Modellanbieter zurückgegeben.",
  "error.provider.museNoActiveTurn": "Muse hat keinen aktiven Durchlauf zum Steuern.",
  "error.provider.museInvalidProtocol": "Muse hat eine ungültige Protokollantwort zurückgegeben.",
  "error.provider.museNotStarted": "Muse wurde nicht gestartet.",
  "error.provider.museNativeWindows": "Muse benötigt unter Windows eine native ausführbare Datei.",
  "error.provider.museStartTimeout": "Die Initialisierung von Muse hat zu lange gedauert.",
  "error.provider.museStartStopped": "Muse wurde während der Initialisierung beendet.",
  "error.provider.museProtocolVersion": "Nicht unterstützte Muse-Protokollversion.",
  "error.provider.museHistoryRequired": "Muse muss den Sitzungsverlauf behalten.",
  "error.provider.museRequestUnsupported": "Nicht unterstützte Muse-Serveranfrage.",
  "error.provider.museConnectionFailed":
    "Die Verbindung zu Muse ist fehlgeschlagen. Setze die Unterhaltung fort, um ihren gespeicherten Verlauf wiederherzustellen.",
  "error.provider.museChatStopped": "Muse wurde während dieser Antwort beendet. Sende deine Nachricht noch einmal.",
  "error.provider.museUnknownSession": "Unbekannte Muse-Sitzung.",
  "error.provider.museInvalidToolResult": "Ungültiges OpenBot-Werkzeugergebnis.",
  "error.provider.museMcpRequired": "Muse muss MCP-Server pro Sitzung unterstützen.",
  "error.provider.museSessionMismatch": "Muse hat eine andere Sitzung zurückgegeben.",
  "error.provider.museCompactRejected": "Muse hat die Komprimierung nicht akzeptiert.",
  "error.provider.museTurnMismatch": "Muse hat einen anderen Durchlauf zurückgegeben.",
  "error.provider.museHistoryMismatch": "Der Muse-Verlauf hat Sitzungen überschritten.",
  "error.provider.museRecoveryFailed": "Muse konnte die fehlenden Ereignisse nicht wiederherstellen.",
  "error.provider.museHistoryStalled": "Der Muse-Verlaufscursor ist nicht weitergerückt.",
  "error.provider.museApprovalUnavailable": "Muse hat diese Genehmigungsantwort nicht angeboten.",
  "error.provider.museHistoryOwner": "Der Muse-Verlauf gehört zu einer anderen Sitzung.",
  "error.provider.museHistoryMissing": "Muse hat keinen Sitzungsverlauf zurückgegeben.",
  "error.provider.museEmptyInput": "Muse benötigt Text oder ein Bild.",
  "error.provider.museMethodUnsupported": "Muse unterstützt {method} nicht.",
  "error.provider.museTurnFailed": "Der Muse-Durchlauf ist fehlgeschlagen.",
  "error.provider.museModelUnavailable":
    "Muse kann dieses Modell nicht verwenden. Muse ist im Land, in dem dieser Agent läuft, möglicherweise nicht verfügbar, oder dieses Konto hat keinen Zugriff auf das Modell. Wähle ein anderes Modell und versuche es dann erneut.\n{detail}",
  "error.provider.museSavedKeyFailed":
    "Muse konnte diese Anfrage nicht abschließen. Muse nutzt deinen gespeicherten Meta-API-Schlüssel, nicht deine Anmeldung. Ersetze den Schlüssel oder entferne ihn in den Einstellungen, um deine Anmeldung zu nutzen.\n{detail}",
  "error.provider.museProfileUnsupported":
    "Muse kann ohne Zugriff auf externe Werkzeuge kein Profil erstellen. Verwende einen anderen Anbieter, um das Profil zu erstellen, und wähle dann Muse für den Agenten.",
  "error.provider.museAuthUnverified":
    "Die Muse-Authentifizierung ist nicht bestätigt. Verbinde dich auf dem Host-Computer oder lege einen Meta-API-Schlüssel fest.",
  "error.provider.museSignIn": "Melde dich auf dem Host-Computer bei Muse an, um fortzufahren.",
  "error.provider.inceptionSignIn": "Füge einen Inception-API-Schlüssel hinzu, um fortzufahren.",
  "error.provider.deepseekSignIn": "Füge einen DeepSeek-API-Schlüssel hinzu, um fortzufahren.",
  "error.provider.openrouterKeyLimit":
    "Diese Anfrage überschreitet das Ausgabenlimit des gespeicherten OpenRouter-API-Schlüssels. Prüfe das Limit in OpenRouter unter „Keys“.",
  "error.provider.openrouterInFlightBudget":
    "Deine laufenden Anfragen haben das vorübergehende Ausgabenlimit von OpenRouter erreicht. Warte kurz und versuche es erneut.",
  "error.provider.openrouterCreditLimit":
    "OpenRouter hat diese Anfrage abgelehnt. Prüfe in OpenRouter das Limit des API-Schlüssels unter „Keys“ und das Guthaben unter „Credits“. Du kannst auch ein günstigeres Modell ausprobieren.",
  "error.provider.openrouterSignIn": "Füge einen OpenRouter-API-Schlüssel hinzu, um fortzufahren.",
  "error.provider.terminalLoginFailed":
    "Das Anmeldeterminal konnte nicht geöffnet werden. Öffne die Anbieter-CLI auf diesem Host, melde dich dort an und aktualisiere dann die Anbieter.",
  "error.provider.nativeArchiveInvalid": "Der Anbieter-Download enthält keine gültige Installation.",
  "error.provider.nativeChecksum": "Die Anbieterinstallation hat die Integritätsprüfung nicht bestanden.",
  "error.provider.registryUnavailable": "Die ACP-Registry ist nicht verfügbar. Versuche es erneut.",
  "error.provider.registryInvalid": "Die ACP-Registry hat ungültige Daten zurückgegeben.",
  "error.provider.registryMissing": "Dieser Agent ist nicht in der ACP-Registry.",
  "error.provider.registryBusy": "Für diesen Agenten läuft bereits eine Installation.",
  "error.provider.registryCancelled": "Die Installation des Agenten wurde abgebrochen.",
  "error.provider.registryPrerequisite": "Installiere {tool} auf dem Host, bevor du diesen Agenten installierst.",
  "error.provider.registryBindingChanged":
    "Der benutzerdefinierte Agent hat sich während der Installation geändert. Versuche es erneut.",
  "error.provider.registryInstallFailed":
    "Die Installation des Agenten ist fehlgeschlagen. Die vorherige Installation ist unverändert.",
  "error.provider.hermesInstallFailed":
    "Hermes Agent wurde nicht installiert. Versuche es erneut oder nutze die Installationsanleitung.",
  "error.provider.hermesNeedsGitCurl":
    "Hermes Agent braucht git und curl. Installiere sie und versuche es dann erneut.",
  "error.provider.registryRemoveBusy":
    "Warte, bis die Installation des Agenten und laufende ACP-Arbeit abgeschlossen sind, bevor du ihn entfernst.",
} as const satisfies PartialTranslation<typeof source>;
